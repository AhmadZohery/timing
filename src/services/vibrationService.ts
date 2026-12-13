import { getHaptics, isNative } from '../platform/native';

type NativeHapticSpec =
  | { kind: 'impact'; style: 'light' | 'medium' }
  | { kind: 'notification'; type: 'success' | 'warning' }
  | { kind: 'selection' };

// Unified Haptic Controller: Capacitor Haptics on native APK/iOS, Navigator Vibration API on web
class VibrationService {
  private hasVibration(): boolean {
    if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return false;
    if ((navigator as any).userActivation && !(navigator as any).userActivation.hasBeenActive) {
      return false;
    }
    return true;
  }

  private async triggerNative(spec: NativeHapticSpec): Promise<void> {
    try {
      const mod = await getHaptics();
      if (!mod) return;
      const { Haptics, ImpactStyle, NotificationType } = mod;
      if (spec.kind === 'impact') {
        await Haptics.impact({
          style: spec.style === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light,
        });
      } else if (spec.kind === 'notification') {
        await Haptics.notification({
          type: spec.type === 'warning' ? NotificationType.Warning : NotificationType.Success,
        });
      } else {
        await Haptics.selectionChanged();
      }
    } catch {
      // Ignore native haptic errors when unavailable or disabled by OS settings
    }
  }

  private trigger(pattern: number | number[], nativeSpec: NativeHapticSpec): void {
    if (isNative()) {
      void this.triggerNative(nativeSpec);
      return;
    }
    if (this.hasVibration()) {
      try {
        navigator.vibrate(pattern);
      } catch {}
    }
  }

  // Work micro sprint completion: Discreet double-buzz
  public vibrateWorkDone() {
    this.trigger([100, 60, 100], { kind: 'notification', type: 'success' });
  }

  // Grand sprint / Session completion: Deep celebration crescendo pattern
  public vibrateSprintCelebration() {
    this.trigger([180, 80, 180, 80, 350], { kind: 'notification', type: 'success' });
  }

  // Loss aversion penalty or urgent alert
  public vibrateWarning() {
    this.trigger([350], { kind: 'notification', type: 'warning' });
  }

  // Medium tap haptic
  public vibrateMedium() {
    this.trigger(60, { kind: 'impact', style: 'medium' });
  }

  // Double buzz haptic (e.g. 10s warning)
  public vibrateDouble() {
    this.trigger([70, 50, 70], { kind: 'notification', type: 'warning' });
  }

  // Subtle tap haptic
  public vibrateLight() {
    this.trigger(25, { kind: 'impact', style: 'light' });
  }

  // Haute-Horlogerie Mechanical Chronograph Click (crisp 12ms tactile impulse)
  public vibrateChronographClick() {
    this.trigger(12, { kind: 'selection' });
  }

  // Silk Glide: ultra-micro 8ms tick for smooth scrolling / stepper nudges
  public vibrateSilkGlide() {
    this.trigger(8, { kind: 'selection' });
  }

  // Vault Lock: heavy twin-thud [40, 30, 80] for completing milestones or locking records
  public vibrateVaultLock() {
    this.trigger([40, 30, 80], { kind: 'impact', style: 'medium' });
  }

  // Cardiac Heartbeat Pulse: [50, 100, 30] for recovery tests and mindful breathing
  public vibrateHeartbeatPulse() {
    this.trigger([50, 100, 30], { kind: 'impact', style: 'light' });
  }

  // VisionOS Dynamic Island liquid expansion haptic
  public vibrateIslandOpen() {
    this.trigger([10, 20, 8], { kind: 'impact', style: 'light' });
  }

  // VisionOS Dynamic Island magnetic latch snap
  public vibrateIslandClose() {
    this.trigger(12, { kind: 'selection' });
  }
}

export const haptic = new VibrationService();
