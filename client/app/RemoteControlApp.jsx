import DeviceListScreen from "./DeviceListScreen";
import TrackpadScreen from "./TrackpadScreen";
import { useRemoteControl } from "./useRemoteControl";

export default function RemoteControlApp() {
    const app = useRemoteControl();
    return app.currentScreen === "list" ? (
        <DeviceListScreen app={app} />
    ) : (
        <TrackpadScreen app={app} />
    );
}
