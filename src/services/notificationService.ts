import { isNative } from '../platform/native';
import { nativeNotifications } from '../platform/nativeNotifications';

// Web Notification API with Actionable Buttons for Android & Wear OS
class NotificationService {
  public async requestPermission(): Promise<boolean> {
    if (isNative()) {
      return (await nativeNotifications.requestPermission()) === 'granted';
    }
    if (!('Notification' in window)) return false;
    if (Notification.permission === 'granted') return true;

    const perm = await Notification.requestPermission();
    return perm === 'granted';
  }

  // Show actionable notification via native LocalNotifications or Service Worker registration
  public async showStationAlert(
    title: string,
    body: string,
    type: 'WORK_START' | 'GYM_ALERT' | 'EVENING_START'
  ) {
    let actions: any[] = [];
    const stationId =
      type === 'WORK_START'
        ? 'WORK_MICRO_SPRINT'
        : type === 'GYM_ALERT'
        ? 'GYM_ANCHOR'
        : 'EVENING_SPRINT';

    if (type === 'WORK_START') {
      actions = [
        { action: 'start_timer', title: 'بدء الآن ▶' },
        { action: 'defer_to_buffer', title: 'تأجيل للبافر ⏱' },
      ];
    } else if (type === 'GYM_ALERT') {
      actions = [
        { action: 'mark_done', title: 'تم بالإنجاز ✔' },
        { action: 'start_timer', title: 'بدء 10 ضغطات ▶' },
      ];
    } else {
      actions = [
        { action: 'start_timer', title: 'بدء الجلسة ▶' },
      ];
    }

    if (isNative()) {
      if (!(await nativeNotifications.hasPermission())) return;
      await nativeNotifications.showImmediate({
        id: `station_alert_${type}_${Date.now()}`,
        tag: 'station-alert',
        title,
        body,
        url: `/?station=${stationId}`,
        actions,
        data: { type, stationId, scheduledAt: Date.now(), url: `/?station=${stationId}` },
      });
      return;
    }

    if (!('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.ready;

    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    try {
      await reg.showNotification(title, {
        body,
        icon: `${origin}/icons/icon-192x192.png`,
        badge: `${origin}/icons/notification-badge-96x96.png`,
        tag: 'station-alert',
        renotify: true,
        data: { type, stationId, scheduledAt: Date.now(), url: `/?station=${stationId}` },
        actions,
      } as any);
    } catch (err) {
      console.warn('Could not show actionable notification:', err);
    }
  }
}

export const notificationService = new NotificationService();
