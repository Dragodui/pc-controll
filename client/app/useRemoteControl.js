import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, AppState, PermissionsAndroid, Platform } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Network from 'expo-network';
import * as Haptics from 'expo-haptics';
import { canDiscover, hostDevice, mdnsDiscover, passwordFromURL } from './discovery';
import { captureVolumeKeys } from './volumeKeys';

const SERVER_PORT = 1212;

// A phone that just woke up may need a few seconds to rejoin Wi-Fi.
const CONNECT_TIMEOUT_MS = 5000;
const RECONNECT_DELAYS_MS = [500, 1000, 2000, 4000];

// The field only shows what was typed, so it is emptied now and then.
const MAX_TYPED = 200;

const TOAST_MS = 3000;
const UNDO_MS = 6000;

const fadeTo = (value, toValue) =>
  Animated.timing(value, { toValue, duration: 150, useNativeDriver: Platform.OS !== 'web' }).start();

// React Native's Alert is a no-op in the browser, so the web build would show
// nothing at all. Route messages to the native dialog or to window.alert.
const notify = (title, message) => {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
};

export function useRemoteControl() {
  const [currentScreen, setCurrentScreen] = useState('list');
  const [devices, setDevices] = useState([]);
  const [activeDevice, setActiveDevice] = useState(null);
  const [isScanning, setIsScanning] = useState(false);

  const [isAddModalVisible, setAddModalVisible] = useState(false);
  const [isSensModalVisible, setSensModalVisible] = useState(false);
  const [isPassPromptVisible, setPassPromptVisible] = useState(false);

  const [newIp, setNewIp] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newPort, setNewPort] = useState(SERVER_PORT.toString());
  const [promptPass, setPromptPass] = useState('');
  const [tempDevice, setTempDevice] = useState(null);
  const [passError, setPassError] = useState('');
  const [addError, setAddError] = useState('');
  const [toast, setToast] = useState(null);

  const [status, setStatus] = useState('Offline');
  const [sensitivity, setSensitivity] = useState(1.5);
  const [scrollSensitivity, setScrollSensitivity] = useState(0.5);
  const [smoothFactor, setSmoothFactor] = useState(0.7);
  const [deadzone, setDeadzone] = useState(0.6);

  // Animated values, not state: a render in the middle of a gesture would
  // rebuild the gesture objects under the finger.
  const hintOpacity = useRef(new Animated.Value(1)).current;
  const switcherOpacity = useRef(new Animated.Value(0)).current;
  const hintShown = useRef(true);
  const toastTimer = useRef(null);

  const altTabStep = useRef(0);
  const ws = useRef(null);
  // Device whose password was accepted and that the user has not left. While it
  // is set, a lost connection is retried instead of returning to the list.
  const session = useRef(null);
  const connectTimer = useRef(null);
  const retryTimer = useRef(null);
  const retryCount = useRef(0);
  const inputRef = useRef(null);
  const prevInputText = useRef('');
  const pendingMove = useRef({ x: 0, y: 0 });
  const pendingScroll = useRef({ x: 0, y: 0 });
  const scrollAccum = useRef(0);
  const smoothMove = useRef({ x: 0, y: 0 });
  const appState = useRef(AppState.currentState);
  const wasInBackground = useRef(false);

  // Changes the saved list. Takes a function, because callers can run before
  // the `devices` they closed over has settled.
  const updateDevices = (change) => {
    setDevices((prev) => {
      const updated = change(prev);
      AsyncStorage.setItem('devices', JSON.stringify(updated));
      return updated;
    });
  };

  const showToast = (text, undo) => {
    clearTimeout(toastTimer.current);
    setToast({ text, undo });
    toastTimer.current = setTimeout(() => setToast(null), undo ? UNDO_MS : TOAST_MS);
  };

  const hideHint = () => {
    if (!hintShown.current) return;
    hintShown.current = false;
    fadeTo(hintOpacity, 0);
  };

  const send = (data) => {
    if (ws.current?.readyState === WebSocket.OPEN && activeDevice) {
      ws.current.send(JSON.stringify({ ...data, token: activeDevice.pass }));
    }
  };

  // Clears ws.current before closing, so late events of the old socket are
  // recognised as stale and cannot disturb a newer connection.
  const dropSocket = () => {
    clearTimeout(connectTimer.current);
    clearTimeout(retryTimer.current);
    const socket = ws.current;
    ws.current = null;
    socket?.close();
  };

  // The socket opens for anyone; the server confirms the password with an
  // auth_ok reply. Until that arrives the trackpad stays hidden, so a wrong
  // password is reported instead of silently dropping every command.
  const connectToDevice = (device) => {
    dropSocket();
    if (session.current?.id !== device.id) {
      session.current = null;
      retryCount.current = 0;
    }
    setActiveDevice(device);
    setStatus(session.current ? 'Reconnecting' : 'Connecting');

    const socket = new WebSocket(`ws://${device.ip}:${device.port}/ws`);
    ws.current = socket;

    const handleLost = () => {
      if (ws.current !== socket) return;
      dropSocket();
      if (session.current) {
        scheduleReconnect();
        return;
      }
      setStatus('Offline');
      setCurrentScreen('list');
      showToast(`${device.name} did not answer`);
    };
    connectTimer.current = setTimeout(handleLost, CONNECT_TIMEOUT_MS);

    socket.onopen = () => {
      if (ws.current === socket) socket.send(JSON.stringify({ type: 'auth', token: device.pass }));
    };

    socket.onmessage = (event) => {
      if (ws.current !== socket) return;
      let reply;
      try {
        reply = JSON.parse(event.data);
      } catch {
        return;
      }
      if (reply.type === 'auth_ok') {
        clearTimeout(connectTimer.current);
        if (!session.current) {
          hintShown.current = true;
          hintOpacity.setValue(1);
          updateDevices((prev) => prev.map((item) => (
            item.id === device.id ? { ...item, online: true, lastUsed: Date.now() } : item
          )));
        }
        session.current = device;
        retryCount.current = 0;
        setStatus('Connected');
        setCurrentScreen('control');
      } else if (reply.type === 'auth_error') {
        session.current = null;
        dropSocket();
        handleWrongPassword(device);
      }
    };

    socket.onclose = handleLost;
  };

  // Keeps trying until it works or the user leaves the trackpad. Nothing is
  // scheduled in the background; returning to the app reconnects at once.
  const scheduleReconnect = () => {
    setStatus('Reconnecting');
    if (appState.current === 'background') return;
    const delay = RECONNECT_DELAYS_MS[Math.min(retryCount.current, RECONNECT_DELAYS_MS.length - 1)];
    retryCount.current += 1;
    retryTimer.current = setTimeout(() => {
      if (session.current) connectToDevice(session.current);
    }, delay);
  };

  // Forget the password that was refused and ask for it again.
  const handleWrongPassword = (device) => {
    setCurrentScreen('list');
    setActiveDevice(null);
    setStatus('Offline');
    updateDevices((prev) => prev.map((item) => (item.id === device.id ? { ...item, pass: '' } : item)));
    setTempDevice(device);
    setPassError(`${device.name} refused this password. Check it and try again.`);
    setPassPromptVisible(true);
  };

  const ensureAndroidDiscoveryPermissions = async () => {
    if (Platform.OS !== 'android') return true;

    const permissions = [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
    if (Platform.Version >= 33 && PermissionsAndroid.PERMISSIONS.NEARBY_WIFI_DEVICES) {
      permissions.push(PermissionsAndroid.PERMISSIONS.NEARBY_WIFI_DEVICES);
    }

    const results = await PermissionsAndroid.requestMultiple(permissions);
    return permissions.every((permission) => results[permission] === PermissionsAndroid.RESULTS.GRANTED);
  };

  // Merges only the result into the current list: it may have changed while
  // the requests were running.
  const checkOnlineStatus = async (list) => {
    const online = new Map(await Promise.all(list.map(async (dev) => {
      try {
        const controller = new AbortController();
        const id = setTimeout(() => controller.abort(), 1000);
        const resp = await fetch(`http://${dev.ip}:${dev.port}/health`, { signal: controller.signal });
        clearTimeout(id);
        return [dev.id, resp.ok];
      } catch {
        return [dev.id, false];
      }
    })));
    setDevices((prev) => prev.map((dev) => (online.has(dev.id) ? { ...dev, online: online.get(dev.id) } : dev)));
  };

  const loadData = async () => {
    const savedDevices = await AsyncStorage.getItem('devices');
    const savedSens = await AsyncStorage.getItem('sensitivity');
    const savedScrollSens = await AsyncStorage.getItem('scrollSensitivity');
    const savedSmooth = await AsyncStorage.getItem('smoothFactor');
    const savedDeadzone = await AsyncStorage.getItem('deadzone');

    if (savedSens) setSensitivity(parseFloat(savedSens));
    if (savedScrollSens) setScrollSensitivity(parseFloat(savedScrollSens));
    if (savedSmooth) setSmoothFactor(parseFloat(savedSmooth));
    if (savedDeadzone) setDeadzone(parseFloat(savedDeadzone));
    let list = savedDevices ? JSON.parse(savedDevices) : [];
    // Web build: the server that serves this page is a device by definition.
    const host = hostDevice();
    let autoConnect = null;
    if (host) {
      const scannedPass = passwordFromURL();
      const known = list.find((d) => d.ip === host.ip && d.port === host.port);
      const device = { ...host, ...known, pass: scannedPass || known?.pass || '' };
      list = [device, ...list.filter((d) => d !== known)];
      await AsyncStorage.setItem('devices', JSON.stringify(list));
      // Scanned the QR: skip the device list and open the trackpad straight away.
      if (scannedPass) autoConnect = device;
    }
    if (list.length) {
      setDevices(list);
      checkOnlineStatus(list);
    }
    if (autoConnect) connectToDevice(autoConnect);
  };

  const smartScan = async () => {
    setIsScanning(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const hasPermissions = await ensureAndroidDiscoveryPermissions();
      if (!hasPermissions) {
        notify('Permission needed', 'Android needs location or nearby devices permission for local network discovery.');
        return;
      }

      const mdnsDevices = await mdnsDiscover();
      // Browsers do not expose the local IP; scan the subnet of the page's host instead.
      const ipAddr = canDiscover ? await Network.getIpAddressAsync() : hostDevice()?.ip;
      const scanPromises = [];

      if (ipAddr && /^\d+\.\d+\.\d+\.\d+$/.test(ipAddr)) {
        const subnet = ipAddr.substring(0, ipAddr.lastIndexOf('.'));
        for (let i = 1; i < 255; i++) {
          const testIp = `${subnet}.${i}`;
          scanPromises.push(fetch(`http://${testIp}:${SERVER_PORT}/health`).then((res) => (res.ok ? testIp : null)).catch(() => null));
        }
      }

      const foundIps = (await Promise.all(scanPromises)).filter((ip) => ip !== null);
      const subnetDevices = foundIps.map((ip) => ({
        id: `${ip}:${SERVER_PORT}`,
        name: ip,
        ip,
        port: SERVER_PORT,
        pass: '',
        online: true,
      }));

      const isSame = (a) => (b) => a.ip === b.ip && a.port === b.port;
      const found = [...mdnsDevices, ...subnetDevices];
      updateDevices((prev) => found.reduce(
        (list, device) => (list.some(isSame(device)) ? list : [...list, device]),
        prev.map((device) => (found.some(isSame(device)) ? { ...device, online: true } : device)),
      ));
      if (found.every((device) => devices.some(isSame(device)))) showToast('No new computers found');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      notify('Error', 'Check network connection');
    } finally {
      setIsScanning(false);
    }
  };

  const handleDevicePress = (device) => {
    if (!device.pass || device.pass === '') {
      setTempDevice(device);
      setPassError('');
      setPassPromptVisible(true);
      return;
    }
    connectToDevice(device);
  };

  const closePassPrompt = () => {
    setPassPromptVisible(false);
    setPromptPass('');
    setPassError('');
  };

  const savePasswordAndConnect = () => {
    if (!promptPass) {
      setPassError('Enter the password');
      return;
    }
    const device = { ...tempDevice, pass: promptPass };
    updateDevices((prev) => prev.map((item) => (item.id === device.id ? { ...item, pass: promptPass } : item)));
    closePassPrompt();
    connectToDevice(device);
  };

  const closeAddModal = () => {
    setAddModalVisible(false);
    setNewIp('');
    setNewPass('');
    setNewPort(SERVER_PORT.toString());
    setAddError('');
  };

  const addManualDevice = () => {
    const ip = newIp.trim();
    const port = Number(newPort);
    if (!ip) {
      setAddError('Enter the IP address');
      return;
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      setAddError('The port is a number from 1 to 65535');
      return;
    }
    const device = { id: Date.now().toString(), name: ip, ip, port, pass: newPass, online: false };
    updateDevices((prev) => [...prev, device]);
    closeAddModal();
    checkOnlineStatus([device]);
  };

  const removeDevice = (deviceId) => {
    const index = devices.findIndex((device) => device.id === deviceId);
    if (index < 0) return;
    const removed = devices[index];
    updateDevices((prev) => prev.filter((device) => device.id !== deviceId));
    showToast(`${removed.name} removed`, () => {
      clearTimeout(toastTimer.current);
      setToast(null);
      updateDevices((prev) => (
        prev.some((device) => device.id === deviceId) ? prev : [...prev.slice(0, index), removed, ...prev.slice(index)]
      ));
    });
  };

  const disconnectToList = () => {
    session.current = null;
    dropSocket();
    setStatus('Offline');
    setSensModalVisible(false);
    setCurrentScreen('list');
    setActiveDevice(null);
    checkOnlineStatus(devices);
  };

  const clearTyped = () => {
    prevInputText.current = '';
    inputRef.current?.clear();
  };

  const handleType = (text) => {
    const prev = prevInputText.current;
    if (text.length > prev.length) {
      const newChars = text.slice(prev.length);
      send({ type: 'type_string', value: newChars });
    }
    prevInputText.current = text;
    if (text.length > MAX_TYPED) clearTyped();
  };

  const switchLang = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    send({ type: 'key_down', key: 'command' });
    send({ type: 'tap', key: 'space' });
    send({ type: 'key_up', key: 'command' });
  };

  const persistSetting = (key) => (value) => AsyncStorage.setItem(key, value.toString());

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      appState.current = nextAppState;
      if (nextAppState === 'background') {
        wasInBackground.current = true;
        clearTimeout(retryTimer.current);
        return;
      }
      if (nextAppState !== 'active' || !wasInBackground.current) return;
      wasInBackground.current = false;
      // A socket that slept with the phone can still report OPEN although the
      // connection is gone, so replace it without looking at readyState.
      if (session.current) {
        retryCount.current = 0;
        connectToDevice(session.current);
      }
    });

    return () => subscription.remove();
  }, []);

  // The phone's volume buttons control the PC only while it is connected.
  useEffect(() => {
    if (currentScreen !== 'control' || status !== 'Connected') return undefined;
    return captureVolumeKeys((direction) => send({ type: 'tap', key: `volume_${direction}` }));
  }, [currentScreen, status, activeDevice]);

  useEffect(() => {
    loadData();
    return () => {
      session.current = null;
      clearTimeout(toastTimer.current);
      dropSocket();
    };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      if (ws.current?.readyState !== WebSocket.OPEN) {
        // Do not replay swipes made while reconnecting as one big jump.
        pendingMove.current = { x: 0, y: 0 };
        pendingScroll.current = { x: 0, y: 0 };
        return;
      }
      const move = pendingMove.current;
      const scroll = pendingScroll.current;
      pendingMove.current = { x: 0, y: 0 };
      pendingScroll.current = { x: 0, y: 0 };

      if (move.x !== 0 || move.y !== 0) {
        const alpha = 1 - smoothFactor;
        smoothMove.current.x = smoothMove.current.x * smoothFactor + move.x * alpha;
        smoothMove.current.y = smoothMove.current.y * smoothFactor + move.y * alpha;
        send({ type: 'move', x: smoothMove.current.x, y: smoothMove.current.y });
      }

      if (scroll.y !== 0) {
        scrollAccum.current += scroll.y;
      }
      if (scrollAccum.current !== 0) {
        const pixelsPerTick = 18;
        const ticks = Math.trunc(scrollAccum.current / pixelsPerTick);
        if (ticks !== 0) {
          const clamped = Math.max(-3, Math.min(3, ticks));
          send({ type: 'scroll', x: 0, y: clamped });
          scrollAccum.current -= ticks * pixelsPerTick;
        }
        scrollAccum.current *= 0.85;
        if (Math.abs(scrollAccum.current) < 0.5) scrollAccum.current = 0;
      }
    }, 16);

    return () => clearInterval(interval);
  }, [smoothFactor, activeDevice]);

  const moveGesture = Gesture.Pan().minPointers(1).maxPointers(1).onChange((event) => {
    hideHint();
    pendingMove.current.x += event.changeX * sensitivity;
    pendingMove.current.y += event.changeY * sensitivity;
  });

  const scrollGesture = Gesture.Pan().minPointers(2).maxPointers(2).onChange((event) => {
    hideHint();
    pendingScroll.current.y += event.changeY * scrollSensitivity;
  });

  const leftClickGesture = Gesture.Tap().minPointers(1).onEnd(() => {
    hideHint();
    send({ type: 'click', button: 'left' });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  });

  const rightClickGesture = Gesture.Tap().minPointers(2).maxDuration(250).maxDistance(15).onEnd(() => {
    hideHint();
    send({ type: 'click', button: 'right' });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  });

  const trackpadGesture = Gesture.Simultaneous(
    Gesture.Exclusive(moveGesture, leftClickGesture),
    Gesture.Exclusive(scrollGesture, rightClickGesture),
  );

  const switcherGesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .onBegin(() => {
      altTabStep.current = 0;
      fadeTo(switcherOpacity, 1);
      send({ type: 'key_down', key: 'alt' });
      send({ type: 'tap', key: 'tab' });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    })
    .onChange((event) => {
      const step = Math.round(event.translationX / 70);
      if (step !== altTabStep.current) {
        const diff = step - altTabStep.current;
        if (diff > 0) {
          for (let i = 0; i < diff; i++) send({ type: 'tap', key: 'tab' });
        } else {
          for (let i = 0; i < -diff; i++) {
            send({ type: 'key_down', key: 'shift' });
            send({ type: 'tap', key: 'tab' });
            send({ type: 'key_up', key: 'shift' });
          }
        }
        altTabStep.current = step;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    })
    .onFinalize(() => {
      fadeTo(switcherOpacity, 0);
      send({ type: 'key_up', key: 'alt' });
    });

  return {
    activeDevice,
    addError,
    addManualDevice,
    clearTyped,
    closeAddModal,
    closePassPrompt,
    currentScreen,
    devices,
    disconnectToList,
    handleDevicePress,
    handleType,
    hintOpacity,
    inputRef,
    isAddModalVisible,
    isPassPromptVisible,
    isScanning,
    isSensModalVisible,
    newIp,
    newPass,
    newPort,
    passError,
    persistSetting,
    promptPass,
    removeDevice,
    savePasswordAndConnect,
    scrollSensitivity,
    send,
    sensitivity,
    setAddModalVisible,
    setNewIp,
    setNewPass,
    setNewPort,
    setPromptPass,
    setScrollSensitivity,
    setSensModalVisible,
    setSensitivity,
    setSmoothFactor,
    smartScan,
    smoothFactor,
    status,
    switchLang,
    switcherGesture,
    switcherOpacity,
    tempDevice,
    toast,
    trackpadGesture,
  };
}
