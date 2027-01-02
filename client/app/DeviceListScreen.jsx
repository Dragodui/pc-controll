import { useState } from "react";
import {
    ActivityIndicator,
    Platform,
    ScrollView,
    StatusBar,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { Ellipsis, Search, X } from "lucide-react-native";

import { colors, styles } from "./styles";
import { Button, CursorIcon, Dialog, Field, IconButton } from "./ui";

// The iOS number pad has no dot, so an IP address needs another keyboard there.
const ADDRESS_KEYBOARD = Platform.select({
    ios: "numbers-and-punctuation",
    web: "decimal-pad",
    default: "numeric",
});

export default function DeviceListScreen({ app }) {
    const [menuDevice, setMenuDevice] = useState(null);

    const statusOf = (device) => {
        if (app.status === "Connecting" && app.activeDevice?.id === device.id)
            return "Connecting…";
        if (!device.online) return "Not responding";
        return device.pass ? "Ready" : "Needs password";
    };

    // The computer used last is almost always the one wanted now.
    const [recent, ...others] = [...app.devices].sort(
        (a, b) => (b.lastUsed ?? 0) - (a.lastUsed ?? 0),
    );

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" />
            <View style={styles.list}>
                {recent && (
                    <Text accessibilityRole="header" style={[styles.title, styles.listTitle]}>
                        Computers
                    </Text>
                )}
                <ScrollView contentContainerStyle={styles.listContent}>
                    {recent ? (
                        <View style={styles.hero}>
                            <CursorIcon
                                color={colors.accentDeep}
                                size={250}
                                style={styles.heroCursor}
                            />
                            <TouchableOpacity
                                accessibilityRole="button"
                                style={styles.heroPress}
                                onPress={() => app.handleDevicePress(recent)}
                            >
                                <Text numberOfLines={2} style={styles.heroName}>
                                    {recent.name}
                                </Text>
                                <Text style={styles.heroStatus}>
                                    {statusOf(recent)} · {recent.ip}
                                </Text>
                            </TouchableOpacity>
                            <IconButton
                                icon={Ellipsis}
                                label={`More about ${recent.name}`}
                                color={colors.onAccent}
                                style={styles.heroMore}
                                onPress={() => setMenuDevice(recent)}
                            />
                        </View>
                    ) : (
                        <View style={styles.empty}>
                            <CursorIcon color={colors.accent} size={112} />
                            <Text accessibilityRole="header" style={styles.title}>
                                Turn this phone into a trackpad
                            </Text>
                            <Text style={[styles.body, { color: colors.muted, lineHeight: 24 }]}>
                                Open PC Control on your computer. Keep both on the
                                same Wi-Fi, then search.
                            </Text>
                        </View>
                    )}

                    {others.length > 0 && (
                        <View style={styles.group}>
                            {others.map((device, index) => {
                                const status = statusOf(device);
                                return (
                                    <View
                                        key={device.id}
                                        style={[styles.row, index > 0 && styles.rowDivider]}
                                    >
                                        <TouchableOpacity
                                            accessibilityRole="button"
                                            style={styles.rowPress}
                                            onPress={() => app.handleDevicePress(device)}
                                        >
                                            <Text numberOfLines={1} style={styles.strong}>
                                                {device.name}
                                            </Text>
                                            <Text
                                                style={[
                                                    styles.small,
                                                    status === "Ready" && { color: colors.ok },
                                                ]}
                                            >
                                                {status}
                                            </Text>
                                        </TouchableOpacity>
                                        <IconButton
                                            icon={Ellipsis}
                                            label={`More about ${device.name}`}
                                            onPress={() => setMenuDevice(device)}
                                        />
                                    </View>
                                );
                            })}
                        </View>
                    )}
                </ScrollView>

                <View style={styles.listActions}>
                    <Button
                        title={app.isScanning ? "Searching your Wi-Fi…" : "Find computers"}
                        kind={recent ? undefined : "primary"}
                        disabled={app.isScanning}
                        onPress={app.smartScan}
                        icon={
                            app.isScanning ? (
                                <ActivityIndicator color={colors.text} />
                            ) : (
                                <Search color={colors.text} size={20} />
                            )
                        }
                    />
                    <Button
                        title="Add by address"
                        kind="quiet"
                        onPress={() => app.setAddModalVisible(true)}
                    />
                </View>
            </View>

            {app.toast && (
                <View style={styles.toast} accessibilityLiveRegion="polite">
                    <Text style={styles.toastText}>{app.toast.text}</Text>
                    {app.toast.undo && (
                        <TouchableOpacity
                            accessibilityRole="button"
                            style={styles.toastAction}
                            onPress={app.toast.undo}
                        >
                            <Text style={styles.toastActionText}>Undo</Text>
                        </TouchableOpacity>
                    )}
                </View>
            )}

            <Dialog visible={app.isPassPromptVisible} onClose={app.closePassPrompt}>
                <Text accessibilityRole="header" style={styles.sheetTitle}>
                    Connect to {app.tempDevice?.name}
                </Text>
                <Text style={styles.small}>
                    The password is shown in the PC Control window on that computer.
                </Text>
                <Field
                    label="Password"
                    secure
                    autoFocus
                    invalid={!!app.passError}
                    value={app.promptPass}
                    onChangeText={app.setPromptPass}
                    onSubmitEditing={app.savePasswordAndConnect}
                />
                {!!app.passError && (
                    <Text accessibilityLiveRegion="polite" style={styles.error}>
                        {app.passError}
                    </Text>
                )}
                <View style={styles.buttonRow}>
                    <Button title="Cancel" style={{ flex: 1 }} onPress={app.closePassPrompt} />
                    <Button
                        title="Connect"
                        kind="primary"
                        style={{ flex: 1 }}
                        onPress={app.savePasswordAndConnect}
                    />
                </View>
            </Dialog>

            <Dialog visible={app.isAddModalVisible} onClose={app.closeAddModal}>
                <Text accessibilityRole="header" style={styles.sheetTitle}>
                    Add by address
                </Text>
                <Text style={styles.small}>
                    The PC Control window on the computer shows all three.
                </Text>
                <View style={{ flexDirection: "row", gap: 10 }}>
                    <Field
                        label="IP address"
                        style={{ flex: 1, minWidth: 0 }}
                        placeholder="192.168.1.20"
                        autoFocus
                        invalid={!!app.addError}
                        value={app.newIp}
                        onChangeText={app.setNewIp}
                        keyboardType={ADDRESS_KEYBOARD}
                    />
                    <Field
                        label="Port"
                        style={{ width: 92 }}
                        value={app.newPort}
                        onChangeText={app.setNewPort}
                        keyboardType="numeric"
                    />
                </View>
                <Field
                    label="Password"
                    secure
                    value={app.newPass}
                    onChangeText={app.setNewPass}
                    onSubmitEditing={app.addManualDevice}
                />
                {!!app.addError && (
                    <Text accessibilityLiveRegion="polite" style={styles.error}>
                        {app.addError}
                    </Text>
                )}
                <View style={styles.buttonRow}>
                    <Button title="Cancel" style={{ flex: 1 }} onPress={app.closeAddModal} />
                    <Button
                        title="Add"
                        kind="primary"
                        style={{ flex: 1 }}
                        onPress={app.addManualDevice}
                    />
                </View>
            </Dialog>

            <Dialog bottom visible={!!menuDevice} onClose={() => setMenuDevice(null)}>
                <View style={styles.sheetHead}>
                    <Text
                        accessibilityRole="header"
                        numberOfLines={1}
                        style={[styles.sheetTitle, { flex: 1 }]}
                    >
                        {menuDevice?.name}
                    </Text>
                    <IconButton icon={X} label="Close" onPress={() => setMenuDevice(null)} />
                </View>
                <Text style={styles.small}>
                    {menuDevice?.ip}, port {menuDevice?.port}
                </Text>
                <Button
                    title="Remove from list"
                    textColor={colors.danger}
                    style={{ marginTop: 18 }}
                    onPress={() => {
                        app.removeDevice(menuDevice.id);
                        setMenuDevice(null);
                    }}
                />
            </Dialog>
        </View>
    );
}
