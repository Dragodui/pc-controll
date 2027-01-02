import { useState } from "react";
import {
    Modal,
    Pressable,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { Icon } from "lucide-react-native";

import { colors, styles } from "./styles";

// The arrow from the app icon, on lucide's 24x24 grid.
const CURSOR = [
    [
        "path",
        {
            key: "cursor",
            d: "M4.2 0v21.3l5.3-4.9 3.3 7.4 3.3-1.7-3.3-6.9h7z",
        },
    ],
];

export function CursorIcon({ color, size, style }) {
    return (
        <Icon
            iconNode={CURSOR}
            color="none"
            fill={color}
            size={size}
            style={style}
        />
    );
}

export function IconButton({ icon: Glyph, label, color = colors.text, size = 24, style, ...rest }) {
    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={label}
            style={[styles.iconButton, style]}
            {...rest}
        >
            <Glyph color={color} size={size} />
        </TouchableOpacity>
    );
}

export function Button({ title, kind, icon, textColor, style, ...rest }) {
    const color =
        textColor ??
        (kind === "primary"
            ? colors.onAccent
            : kind === "quiet"
              ? colors.link
              : colors.text);
    return (
        <TouchableOpacity
            accessibilityRole="button"
            style={[
                styles.button,
                kind === "primary" && styles.buttonPrimary,
                kind === "quiet" && styles.buttonQuiet,
                style,
            ]}
            {...rest}
        >
            {icon}
            <Text style={[styles.strong, { color }]}>{title}</Text>
        </TouchableOpacity>
    );
}

export function Field({ label, invalid, secure, style, ...rest }) {
    const [revealed, setRevealed] = useState(false);
    return (
        <View style={[styles.field, style]}>
            <Text style={styles.fieldLabel}>{label}</Text>
            <TextInput
                accessibilityLabel={label}
                style={[
                    styles.input,
                    secure && { paddingRight: 76 },
                    invalid && styles.inputInvalid,
                ]}
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry={secure && !revealed}
                {...rest}
            />
            {secure && (
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={revealed ? "Hide password" : "Show password"}
                    style={styles.inputReveal}
                    onPress={() => setRevealed(!revealed)}
                >
                    <Text style={[styles.fieldLabel, { color: colors.link, marginBottom: 0 }]}>
                        {revealed ? "Hide" : "Show"}
                    </Text>
                </TouchableOpacity>
            )}
        </View>
    );
}

// Closes on a tap outside and on the system back button.
export function Dialog({ visible, onClose, bottom, children }) {
    return (
        <Modal
            visible={visible}
            animationType="fade"
            transparent
            onRequestClose={onClose}
        >
            <View style={[styles.scrim, bottom ? styles.scrimBottom : styles.scrimTop]}>
                <Pressable
                    accessible={false}
                    focusable={false}
                    style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
                    onPress={onClose}
                />
                <View style={bottom ? styles.sheet : styles.dialog}>{children}</View>
            </View>
        </Modal>
    );
}
