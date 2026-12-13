import { Capacitor } from '@capacitor/core';

export type NativePlatform = 'android' | 'ios' | 'web';

type HapticsModule = typeof import('@capacitor/haptics');
type LocalNotificationsModule = typeof import('@capacitor/local-notifications');
type AppModule = typeof import('@capacitor/app');
type StatusBarModule = typeof import('@capacitor/status-bar');
type SplashScreenModule = typeof import('@capacitor/splash-screen');

let hapticsPromise: Promise<HapticsModule> | null = null;
let localNotificationsPromise: Promise<LocalNotificationsModule> | null = null;
let appPluginPromise: Promise<AppModule> | null = null;
let statusBarPromise: Promise<StatusBarModule> | null = null;
let splashScreenPromise: Promise<SplashScreenModule> | null = null;

/**
 * Returns true when running inside a Capacitor native container (Android / iOS).
 * Safe to call in SSR, Node/Vitest, and standard browsers.
 */
export function isNative(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Returns the active runtime platform ('android' | 'ios' | 'web').
 */
export function platform(): NativePlatform {
  try {
    if (typeof window === 'undefined') return 'web';
    const current = Capacitor.getPlatform();
    if (current === 'android' || current === 'ios') {
      return current;
    }
    return 'web';
  } catch {
    return 'web';
  }
}

/**
 * Lazy-load @capacitor/haptics only in native runtime so web bundles remain lean.
 */
export async function getHaptics(): Promise<HapticsModule | null> {
  if (!isNative()) return null;
  if (!hapticsPromise) {
    hapticsPromise = import('@capacitor/haptics');
  }
  return hapticsPromise;
}

/**
 * Lazy-load @capacitor/local-notifications only in native runtime.
 */
export async function getLocalNotifications(): Promise<LocalNotificationsModule | null> {
  if (!isNative()) return null;
  if (!localNotificationsPromise) {
    localNotificationsPromise = import('@capacitor/local-notifications');
  }
  return localNotificationsPromise;
}

/**
 * Lazy-load @capacitor/app only in native runtime.
 */
export async function getAppPlugin(): Promise<AppModule | null> {
  if (!isNative()) return null;
  if (!appPluginPromise) {
    appPluginPromise = import('@capacitor/app');
  }
  return appPluginPromise;
}

/**
 * Lazy-load @capacitor/status-bar only in native runtime.
 */
export async function getStatusBar(): Promise<StatusBarModule | null> {
  if (!isNative()) return null;
  if (!statusBarPromise) {
    statusBarPromise = import('@capacitor/status-bar');
  }
  return statusBarPromise;
}

/**
 * Lazy-load @capacitor/splash-screen only in native runtime.
 */
export async function getSplashScreen(): Promise<SplashScreenModule | null> {
  if (!isNative()) return null;
  if (!splashScreenPromise) {
    splashScreenPromise = import('@capacitor/splash-screen');
  }
  return splashScreenPromise;
}
