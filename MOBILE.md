# Midmar LifeOS (مِضمار) — Mobile Native Build & Testing Guide

Midmar runs **100% locally** as a PWA on the web and wraps cleanly into a native **Android** (and **iOS**) app via **Capacitor 7** (`appId: app.midmar.lifeos`, `webDir: dist`).

All native plugin calls live in `src/platform/` and are guarded by `isNative()` (`Capacitor.isNativePlatform()`) with lazy dynamic imports so the web bundle stays light and browser-only paths remain unchanged.

---

## 1. Prerequisites

- **Node.js 22+** and `npm ci`
- **Android Studio** (SDK 35+, Android Build-Tools, Java 21) for Android builds
- **Xcode 15+** (macOS only) + CocoaPods / Swift Package Manager for iOS builds

---

## 2. Build & Run on Android Locally

```bash
# 1. Install exact pinned dependencies
npm ci

# 2. Build the production web bundle into dist/
npm run build

# 3. Scaffold the native Android project (first time only; android/ is gitignored)
npx cap add android

# 4. Copy dist/ and sync Capacitor plugins + config into android/
npx cap sync android

# 5. Open Android Studio to run on an emulator or USB device
npx cap open android
```

> Every time you change TypeScript/CSS/HTML in `src/`, run `npm run build && npx cap sync android` before pressing Run in Android Studio.

For notification status bar icons locally, copy the monochrome badge into Android drawable resources:
```bash
mkdir -p android/app/src/main/res/drawable
cp public/icons/notification-badge-96x96.png android/app/src/main/res/drawable/ic_stat_midmar.png
```

---

## 3. Android Permissions & Manifest Notes

CI (`.github/workflows/build-apk.yml`) automatically injects the required permissions into `android/app/src/main/AndroidManifest.xml` during `cap add android`:

- `android.permission.INTERNET`
- `android.permission.WAKE_LOCK`
- `android.permission.VIBRATE`
- `android.permission.POST_NOTIFICATIONS` (Android 13+ runtime prompt via `@capacitor/local-notifications`)
- `android.permission.SCHEDULE_EXACT_ALARM` (Android 12+ exact Adhan/reminder alarms via `AlarmManager`)
- `android.permission.RECEIVE_BOOT_COMPLETED` (restores scheduled local notifications after device reboot)

If running locally after `npx cap add android`, ensure those `<uses-permission>` lines exist in `android/app/src/main/AndroidManifest.xml` (note: `@capacitor/local-notifications` merges `POST_NOTIFICATIONS`, `WAKE_LOCK`, and `RECEIVE_BOOT_COMPLETED` automatically via Gradle manifest merger, while `SCHEDULE_EXACT_ALARM` and `VIBRATE` should be declared in the app manifest).

### Exact Alarms & Battery Optimization
1. On **Android 13+**, granting notification permission is separate from **Alarms & reminders** (`SCHEDULE_EXACT_ALARM`). `nativeNotifications.requestPermission()` checks `checkExactNotificationSetting()` and opens the system **Alarms & reminders** settings screen via `changeExactNotificationSetting()` if denied.
2. On OEM skins (Xiaomi MIUI, Samsung One UI, Huawei EMUI, Oppo ColorOS), ask users to set Battery usage to **Unrestricted** so Android does not defer Doze wakeups beyond the 9-minute OS window (`allowWhileIdle: true` is set on all scheduled local notifications).

---

## 4. Testing Adhan & Reminders in the Background

1. Install the debug or signed release APK on a **physical Android device** (emulators can sleep differently and omit real vibration motors).
2. Open Midmar, finish onboarding/auth, and set your prayer location.
3. Open **Quick Reminder** (`تذكير سريع`) or **Settings → Battery Guide** and tap:
   - **Send Instant Notification** (verifies channel `midmar-alarms` and monochrome icon).
   - **Test Lockscreen Alarm (5s / 10s)** — immediately **lock the phone screen** or swipe the app away from Recents and wait 5–10 seconds.
4. Verify the notification appears on the lockscreen, and test tapping:
   - Notification body (opens the target station).
   - **صليت في وقتها / تم بحمد الله** (`mark_prayed` / `mark_done` action button — awards points via `notificationActionRouter.ts` on both warm resume and cold boot).
   - **تذكير بعد 10د** (`snooze` — reschedules the alarm 10 minutes later).
5. Verify hardware **Back button** closes open sheets/modals one layer at a time (LIFO), steps back through station history, and minimizes the app at the root without killing audio.

---

## 5. CI Signed APK Build

`.github/workflows/build-apk.yml` installs exact dependencies with `npm ci`, builds `dist/`, scaffolds Android via `npx cap add android`, patches version codes/icons/permissions, syncs with `npx cap sync android`, builds `assembleRelease`, and signs with GitHub Secrets (`ANDROID_KEYSTORE_*`). Signing steps never generate fallback keys.

---

## 6. iOS Notes

Capacitor plugins installed (`@capacitor/app`, `@capacitor/haptics`, `@capacitor/local-notifications`, `@capacitor/splash-screen`, `@capacitor/status-bar`) support iOS out of the box:

```bash
npm run build
npx cap add ios      # macOS only, first time
npx cap sync ios
npx cap open ios
```

- **Status Bar:** Ensure `UIViewControllerBasedStatusBarAppearance` is `YES` in `ios/App/App/Info.plist` (Capacitor default). `syncNativeStatusBar()` skips Android-only `setBackgroundColor()` on iOS and relies on `overlaysWebView: true` + `env(safe-area-inset-*)`.
- **Local Notifications on iOS:** `checkExactNotificationSetting` / `changeExactNotificationSetting` are Android-only and are cleanly skipped on `ios`. Action types (`midmar_prayer`, `midmar_done_snooze`, etc.) are registered via `UNNotificationCategory` when `LocalNotifications.registerActionTypes()` runs.
- **Limit:** iOS allows at most **64 pending local notifications** per app (`UNUserNotificationCenter`); Midmar's 36–48h rolling window stays well under that cap (~10–25 notifications).
