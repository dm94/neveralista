import {Vibration} from 'react-native';

function vibrate(duration: number): void {
  try {
    Vibration.vibrate(duration);
  } catch {
    // Devices without a vibrator ignore the request.
  }
}

export function hapticLight(): void {
  vibrate(15);
}

export function hapticSuccess(): void {
  vibrate(30);
}
