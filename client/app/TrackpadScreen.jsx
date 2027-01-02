import { useEffect, useState } from "react";
import {
    Animated,
    BackHandler,
    StatusBar,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import Slider from "@react-native-community/slider";
import {
    GestureDetector,
    GestureHandlerRootView,
} from "react-native-gesture-handler";
import {
    ChevronLeft,
    ChevronRight,
    Keyboard as KeyboardIcon,
    Languages,
    Mouse,
    MousePointer2,
    SlidersHorizontal,
    X,
} from "lucide-react-native";

import { colors, styles } from "./styles";
import { Button, IconButton } from "./ui";

function Hint({ icon: Glyph, title, text }) {
    return (
        <View style={styles.hintRow}>
            <Glyph color={colors.padText} size={32} />
            <View>
                <Text style={styles.hintTitle}>{title}</Text>
                <Text style={styles.hintText}>{text}</Text>
            </View>
        </View>
    );
}

function TuningSlider({ label, display, ...rest }) {
    return (
        <>
            <View style={styles.sliderHead}>
                <Text style={styles.body}>{label}</Text>
                <Text style={[styles.body, { color: colors.muted, fontVariant: ["tabular-nums"] }]}>
                    {display}
                </Text>
            </View>
            <Slider
                accessibilityLabel={label}
                style={styles.slider}
                minimumTrackTintColor={colors.accent}
                maximumTrackTintColor={colors.muted}
                thumbTintColor={colors.text}
                {...rest}
            />
        </>
    );
}

export default function TrackpadScreen({ app }) {
    const [isTyping, setTyping] = useState(false);
    const connected = app.status === "Connected";
    const { isSensModalVisible, setSensModalVisible } = app;

    useEffect(() => {
        if (!isSensModalVisible) return undefined;
        const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
            setSensModalVisible(false);
            return true;
        });
        return () => subscription.remove();
    }, [isSensModalVisible, setSensModalVisible]);

    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <View style={styles.container}>
                <StatusBar barStyle="light-content" />
                <View style={styles.header}>
                    <IconButton
                        icon={ChevronLeft}
                        label="Back to computers"
                        size={28}
                        onPress={app.disconnectToList}
                    />
                    <View style={styles.headerText}>
                        <Text numberOfLines={1} style={styles.strong}>
                            {app.activeDevice?.name}
                        </Text>
                        <Text accessibilityLiveRegion="polite" style={styles.small}>
                            {connected ? "Connected" : "Reconnecting…"}
                        </Text>
                    </View>
                    <IconButton
                        icon={Languages}
                        label="Switch keyboard language on the PC"
                        focusable={false}
                        onPress={app.switchLang}
                    />
                    <IconButton
                        icon={SlidersHorizontal}
                        label="Pointer settings"
                        onPress={() => setSensModalVisible(!isSensModalVisible)}
                    />
                </View>

                {/* Above the pad, so the phone keyboard cannot cover it. */}
                <View style={isTyping ? styles.typeBar : styles.typeBarHidden}>
                    <TextInput
                        ref={app.inputRef}
                        accessibilityLabel="Text sent to the PC"
                        style={[styles.input, styles.typeInput]}
                        placeholder="Goes straight to the PC"
                        placeholderTextColor={colors.muted}
                        onFocus={() => setTyping(true)}
                        onBlur={() => {
                            setTyping(false);
                            app.clearTyped();
                        }}
                        onChangeText={app.handleType}
                        onKeyPress={(event) => {
                            if (event.nativeEvent.key === "Backspace")
                                app.send({ type: "tap", key: "backspace" });
                            if (event.nativeEvent.key === "Enter")
                                app.send({ type: "tap", key: "enter" });
                        }}
                        autoCorrect={false}
                        autoCapitalize="none"
                    />
                    <Button
                        title="Done"
                        focusable={false}
                        onPress={() => app.inputRef.current?.blur()}
                    />
                </View>

                <GestureDetector gesture={app.trackpadGesture}>
                    <View style={[styles.touchpad, !connected && styles.touchpadLost]}>
                        {connected ? (
                            <Animated.View
                                pointerEvents="none"
                                style={[styles.padMessage, { opacity: app.hintOpacity }]}
                            >
                                <Hint
                                    icon={MousePointer2}
                                    title="One finger moves"
                                    text="Tap to click"
                                />
                                <Hint
                                    icon={Mouse}
                                    title="Two fingers scroll"
                                    text="Tap for right-click"
                                />
                            </Animated.View>
                        ) : (
                            <View pointerEvents="none" style={[styles.padMessage, { gap: 8 }]}>
                                <Text style={styles.sheetTitle}>Connection lost</Text>
                                <Text style={styles.small}>
                                    Trying again. Check that the PC is awake and on the
                                    same Wi-Fi.
                                </Text>
                            </View>
                        )}
                    </View>
                </GestureDetector>

                <View style={[styles.dock, !connected && styles.dockLost]}>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Type on the PC"
                        focusable={false}
                        style={[styles.key, styles.keySquare]}
                        onPress={() => app.inputRef.current?.focus()}
                    >
                        <KeyboardIcon color={colors.text} size={24} />
                    </TouchableOpacity>

                    <GestureDetector gesture={app.switcherGesture}>
                        <View
                            accessibilityLabel="Switch window: hold, slide, release"
                            style={[styles.key, styles.switcher]}
                        >
                            <ChevronLeft color={colors.muted} size={18} />
                            <Text style={styles.strong}>Alt + Tab</Text>
                            <ChevronRight color={colors.muted} size={18} />
                            <Animated.View
                                pointerEvents="none"
                                style={[styles.switcherActive, { opacity: app.switcherOpacity }]}
                            >
                                <Text numberOfLines={1} style={styles.switcherActiveText}>
                                    Slide, then release
                                </Text>
                            </Animated.View>
                        </View>
                    </GestureDetector>

                    <TouchableOpacity
                        accessibilityRole="button"
                        // Web: not keyboard-focusable, otherwise the Enter the server
                        // presses re-triggers this button when the browser runs on the same PC.
                        focusable={false}
                        style={[styles.key, styles.keyEnter]}
                        onPress={() => app.send({ type: "tap", key: "enter" })}
                    >
                        <Text style={styles.strong}>Enter</Text>
                    </TouchableOpacity>
                </View>

                {isSensModalVisible && (
                    <View style={[styles.sheet, styles.tuning]}>
                        <View style={styles.sheetHead}>
                            <Text accessibilityRole="header" style={styles.sheetTitle}>
                                Pointer settings
                            </Text>
                            <IconButton
                                icon={X}
                                label="Close"
                                onPress={() => setSensModalVisible(false)}
                            />
                        </View>
                        <Text style={styles.small}>
                            Try it on the trackpad above while you adjust.
                        </Text>
                        <TuningSlider
                            label="Pointer speed"
                            display={`${app.sensitivity.toFixed(1)}×`}
                            minimumValue={0.5}
                            maximumValue={5}
                            step={0.1}
                            value={app.sensitivity}
                            onValueChange={app.setSensitivity}
                            onSlidingComplete={app.persistSetting("sensitivity")}
                        />
                        <TuningSlider
                            label="Scroll speed"
                            display={`${app.scrollSensitivity.toFixed(1)}×`}
                            minimumValue={0.1}
                            maximumValue={3}
                            step={0.1}
                            value={app.scrollSensitivity}
                            onValueChange={app.setScrollSensitivity}
                            onSlidingComplete={app.persistSetting("scrollSensitivity")}
                        />
                        <TuningSlider
                            label="Smoothing"
                            display={`${Math.round(app.smoothFactor * 100)}%`}
                            minimumValue={0}
                            maximumValue={0.9}
                            step={0.05}
                            value={app.smoothFactor}
                            onValueChange={app.setSmoothFactor}
                            onSlidingComplete={app.persistSetting("smoothFactor")}
                        />
                    </View>
                )}
            </View>
        </GestureHandlerRootView>
    );
}
