import { requireOptionalNativeModule } from 'expo';

// Android only (modules/volume-keys). iOS and browsers do not let an app take
// over the volume buttons, so the module is absent there.
const VolumeKeys = requireOptionalNativeModule('VolumeKeys');

// Calls onPress('up' | 'down') instead of changing the phone's own volume.
// Returns a function that gives the buttons back to the phone.
export function captureVolumeKeys(onPress) {
  if (!VolumeKeys) return () => {};
  const subscription = VolumeKeys.addListener('onVolumeKey', ({ direction }) => onPress(direction));
  VolumeKeys.setEnabled(true);
  return () => {
    VolumeKeys.setEnabled(false);
    subscription.remove();
  };
}
