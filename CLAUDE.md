# CLAUDE.md

Remote control of a PC from a phone. Go server + native C input backend (`server/`), Expo/React Native client (`client/`).

## Layout

- `server/cmd/main.go` — CLI entrypoint, calls `internal/server.Run()`.
- `server/cmd/desktop/main.go` — Fyne tray app entrypoint (`--hidden` starts in the tray).
- `server/internal/server` — service core: `New(Options)`, `Start()`, `Stop(ctx)`, `Clients()`; emits `events.Event` to a handler. `Run()` is the CLI wrapper (signals, banner).
- `server/internal/events` — event kinds + nil-safe `Handler.Emit`.
- `server/internal/appconfig` — desktop settings as JSON in `os.UserConfigDir()/pc-control/config.json`; first run imports `.env`.
- `server/internal/desktop` — Fyne UI; `instance.go` is the single-instance socket (`$XDG_RUNTIME_DIR/pc-control-desktop.sock`, tcp 47812 on Windows): `app.go` (window), `theme.go` (palette from the macOS-style design, light/dark tokens), `widgets.go` (toggle switch, grouped rows with hairlines, section headers), `controller.go` (server lifecycle + log ring), per-OS hints, autostart via `emersion/go-autostart`. Icon embedded from `assets/icon.png`. Design source: a Claude Design export; keep new UI inside the row/group vocabulary.
- `server/internal/webui` — serves the embedded browser client at `/` (build tag `webui`, `dist/` copied there by `make web`, gitignored); placeholder page without the tag. `qr.go`: `/qr.png` and `QRPNG()` for the window (`skip2/go-qrcode`); the encoded URL comes from `server.ClientURL()` and carries `?pass=` so a scan auto-connects.
- `client/app/discovery.js` / `discovery.web.js` — platform split: mDNS on native, `hostDevice()` from `location.host` on web. `client/public/` holds `manifest.json`, `sw.js`, PWA icons.
- `server/internal/wsapi` — WS handler (`/ws`): JSON `protocol.Command` → `input.Backend` calls, token checked per message, tracks connected clients. Not to be confused with `internal/webui`, which serves the browser client.
- `server/internal/input` — Go `Backend` interface, `DefaultBackend()` resolves it once; `cbackend.go` is the cgo bridge (build tag `cgo && pcinput`), `cbackend_disabled.go` the fallback. `pcinput_bridge.c` `#include`s every C source so cgo compiles them in one unit.
- `server/internal/config` — env config; `dotenv.go` reads `.env` from cwd or next to the executable without overriding existing env vars.
- `server/native/pcinput/` — C library. `platform_windows.c` (SendInput), `platform_linux_uinput.c` (uinput, clipboard paste for Unicode), `platform_macos.c` (CGEvent). `backend_detect.c` picks by OS or `PCINPUT_BACKEND`.
- `server/scripts/` — `preflight.sh` (host checks), `fake-phone.js` (replays phone WS commands, Node ≥22, no deps), `keylog.py` (reads raw events from the virtual device), `install-uinput.sh`, `test-phone.sh`.
- `client/app/useRemoteControl.js` — the phone side of the protocol; `send()` adds `token`. `session` ref = accepted device the user has not left; while set, a lost socket is retried instead of returning to the list. Returning from background always replaces the socket (it can report OPEN while dead).
- `client/app/RemoteControlApp.jsx` — picks `DeviceListScreen.jsx` or `TrackpadScreen.jsx`; shared pieces (`Button`, `Field`, `Dialog`, `CursorIcon`) in `ui.jsx`, palette and styles in `styles.js` (accent equals the icon and the desktop window). Dialogs with inputs and the typing bar sit at the top so the phone keyboard never covers them.
- `client/modules/volume-keys` — local Expo module (Android only, autolinked from `modules/`): consumes the volume buttons through `ReactActivityHandler` while enabled and emits `onVolumeKey`. JS side: `client/app/volumeKeys.js`, a no-op on iOS and web. Changing it needs a new APK.
- `client/plugins/withAbiFilters.js` — Expo config plugin, arm64-only APK.
- `server/tools/icongen` — draws the shared icon; `make icons` regenerates the tray PNG and `client/assets/*` (app, adaptive, splash). Edit the generator, not the PNGs.
- `.github/workflows/build.yml` — builds linux/windows/macOS binaries + APK; `v*` tags publish a release.

## Protocol

WebSocket JSON: `{type, x, y, key, value, button, token}`. Types: `auth` (handshake, no input), `move`, `scroll`, `click` (button `left|right|middle`), `type_string` (value), `tap`/`key_down`/`key_up` (key `alt|backspace|command|enter|shift|space|tab|volume_up|volume_down`). The token is checked on every message; the first accepted one makes the socket a listed client and gets `{"type":"auth_ok"}` back. A wrong token gets `{"type":"auth_error"}` and the server closes the socket, so clients can report it and guessing costs a reconnect. mDNS service `_remotepad._tcp`.

## Commands

All from `server/`:

```bash
make                 # binary for this OS → dist/
make linux windows   # cross-compile (windows needs x86_64-w64-mingw32-gcc)
make darwin          # only on a Mac
make install         # Linux per-user install: ~/.local/bin + launcher entry + icon
make web             # expo export -p web → internal/webui/dist; every Go target depends on it
make desktop         # Fyne tray app; Linux needs libgl1-mesa-dev xorg-dev libxkbcommon-dev libwayland-dev; windows build adds -H=windowsgui
make apk             # expo prebuild + gradle → dist/pc-control-client.apk
make preflight       # host checks; run before blaming code
make test-phone      # preflight + fake-phone + log review
go build -tags "pcinput webui" ./...   # pcinput: native backend; webui: embedded browser client
docker compose up -d --build   # Linux only; pass WAYLAND_DISPLAY/XDG_RUNTIME_DIR from the shell
```

Client: `pnpm`, not npm. Expo Go does not work (native `react-native-zeroconf`).

## Gotchas

- Never emit an event while holding a mutex that the handler may re-enter: `server.Start` and `desktop.controller.start` unlock before `Emit`, because the UI handler calls back into `Running()`/`Clients()`. Two deadlocks came from this.
- UI updates from goroutines go through `fyne.Do`; before `app.Run()` on the main goroutine it executes inline.
- Test the desktop app in isolation with `XDG_CONFIG_HOME=<tmp> PC_CONTROL_INSTANCE_SOCKET=<tmp>/i.sock WS_PORT=1515 ./dist/pc-control-desktop` (the socket override bypasses the single-instance guard; do not override `XDG_RUNTIME_DIR`, Wayland lives there); for a screenshot without touching the user's screen use the offscreen render: `PCC_RENDER_OUT=/tmp/win.png go test -tags "pcinput webui" ./internal/desktop -run TestRenderWindow` (monospace text measures wrong there; fine in the real window).
- Linux key codes are QWERTY-ordered, not alphabetical. Never compute `KEY_A + n`; use the table in `platform_linux_uinput.c`.
- `/dev/uinput` must be group-accessible and `PC_CONTROL_INPUT_GID` in `server/.env` must equal `stat -c %g /dev/uinput`. Wrong gid → `pcinput backend is unavailable ... permission denied`, server still starts with a dead backend. `make install-uinput` fixes it.
- Firewall blocks the phone silently: no log line at all. `preflight.sh` checks ufw/firewalld.
- The `apk` Makefile target runs Gradle with `env -u MAKEFLAGS -u MAKELEVEL -u MFLAGS`: ndk-build is make and inherits our flags otherwise.
- `platform_macos.c` compiles in CI on `macos-latest`; there is no macOS SDK on the dev machine. Syntax-check locally with a stub header if needed. `PC_KEY_ALT` is Command on macOS on purpose (Alt+Tab bar → Cmd+Tab).
- `golang.org/x/net` must stay recent; the 2020 version fails to link on darwin with Go 1.24.
- `.env` values may contain spaces unquoted (`PC_NAME=My PC`). Shell scripts parse it line by line, never `source` it.
- Autostart entries store the path of the binary that enabled them. Testing from `dist/` and toggling "Open at startup" points autostart at `dist/`; `make install` re-registers it to `~/.local/bin`.
- Headless check of the web client without the Chrome extension: `google-chrome-stable --headless=new --virtual-time-budget=8000 --screenshot=/tmp/a.png "http://127.0.0.1:<port>/?pass=<pass>"`, then look for `client connected` in the server log.
- `Alert.alert` is a no-op in react-native-web; use `showToast()` in `useRemoteControl.js`, or `notify()` for messages that must be dismissed (it falls back to `window.alert`).
- Feedback shown during a gesture (`hintOpacity`, `switcherOpacity`) uses `Animated.Value`, not state: a render mid-gesture rebuilds the gesture objects.
- Suppressing `make web` output (`| tail -0`) hides an expo failure and leaves a stale bundle embedded in the binary; check `grep -c <new symbol> internal/webui/dist/_expo/static/js/web/*.js` after changing the client.
- `pkill -f "pc-control-server"` from a shell whose own command line contains that string kills the shell too; match the running copy with `pgrep -f "[s]rv/..."` or run test servers in their own directory and port.
- Testing the web client in a browser on the same PC creates a feedback loop: the server presses Enter into the focused browser, which re-triggers the focused button. Buttons that send keys are `focusable={false}`; still, prefer a phone or watch `keylog.py` (it now picks the newest pcinput device; `KEYLOG_DEV` overrides).
- Docker image sets `PCINPUT_BACKEND=linux-uinput`, has `wl-copy` and `xclip`.

## Conventions

- Commits: Conventional Commits (`feat:`, `fix:`, `build:`, `ci:`, `docs:`), scope in parentheses when useful. Don't commit unless asked.
- C: C99, `-Wall -Wextra -Wpedantic` clean, `pc_set_errorf` for errors, return `PCINPUT_*` codes. Each platform file wrapped in its `#ifdef`.
- Go: `gofmt`, no new dependencies without reason (the `.env` parser is hand-written for that reason).
- Docs in English; README is user-facing, keep it in sync when behavior changes.
