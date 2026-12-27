import React, { useRef, useState, useEffect } from 'react';
import {
  X,
  Settings,
  Download,
  Upload,
  Volume2,
  Vibrate,
  ShieldCheck,
  QrCode,
  Moon,
  Clock,
  BellRing,
  Bot,
  Sparkles,
  CheckCircle2,
  ExternalLink,
  Calendar,
  BookOpen,
  AlertCircle,
  Lock,
  KeyRound,
  Smartphone,
  BatteryCharging,
  Cloud,
  Server,
  RefreshCw,
  Radio,
  Headphones,
} from 'lucide-react';
import QRCode from 'qrcode';
import type { UserState, AppSettings, WeekendPreset, DayWorkRhythm } from '../../types';
import { db } from '../../db/db';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
const NotificationSoundsModal = lazyWithRetry(
  () => import('./NotificationSoundsModal').then((m) => ({ default: m.NotificationSoundsModal })),
  'NotificationSoundsModal'
);
import {
  exportDatabaseToJson,
  downloadBackupFile,
  importDatabaseFromJson,
  encryptBackupPayload,
  decryptBackupPayload,
} from '../../utils/backup';
import { authService } from '../../services/authService';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { notificationService } from '../../services/notificationService';
import { accountabilityNotificationManager } from '../../services/accountabilityNotificationManager';
import { autonomousNotificationScheduler } from '../../services/autonomousNotificationScheduler';
import { serverSync, type ServerSyncStatus } from '../../services/serverSyncService';
import { useTranslation } from '../../i18n/LanguageContext';
import { aiCoach } from '../../services/aiCoachService';
import {
  WEEKEND_PRESETS_INFO,
  WEEKEND_PRESET_MAPS,
  DEFAULT_WORK_RHYTHM_CONFIG,
  DAYS_AR,
} from '../../utils/workRhythm';

interface SettingsBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  userState: UserState | undefined;
  onOpenBatteryGuide?: () => void;
}

export const SettingsBackupModal: React.FC<SettingsBackupModalProps> = ({
  isOpen,
  onClose,
  userState,
  onOpenBatteryGuide,
}) => {
  const { t, isRTL, language } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [showQrSync, setShowQrSync] = useState(false);
  const [pasteSyncText, setPasteSyncText] = useState('');
  const [notificationMsg, setNotificationMsg] = useState<string | null>(null);
  const [isSoundTonesModalOpen, setIsSoundTonesModalOpen] = useState(false);

  // Server Sync & Web Push Hub state
  const [serverStatus, setServerStatus] = useState<ServerSyncStatus>(() => serverSync.getStatus());
  const [isPushSubscribed, setIsPushSubscribed] = useState<boolean>(false);
  const [isSyncingPush, setIsSyncingPush] = useState<boolean>(false);
  const [isSyncingPull, setIsSyncingPull] = useState<boolean>(false);
  const [isCheckingServer, setIsCheckingServer] = useState<boolean>(false);
  const [isTestingServerPush, setIsTestingServerPush] = useState<boolean>(false);
  const [serverSyncMsg, setServerSyncMsg] = useState<{ text: string; success: boolean } | null>(null);
  const [isTestingLockscreen, setIsTestingLockscreen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const unsub = serverSync.subscribe((st) => {
      setServerStatus(st);
    });
    serverSync.isPushSubscribed().then(setIsPushSubscribed);
    return unsub;
  }, [isOpen]);

  const handleCheckServer = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsCheckingServer(true);
    try {
      const isUp = await serverSync.checkServerAvailability();
      const isSub = await serverSync.isPushSubscribed();
      setIsPushSubscribed(isSub);
      setServerSyncMsg({
        success: isUp,
        text: isUp
          ? (language === 'ar' ? 'السيرفر متصل وجاهز للمزامنة السحابية ✔' : 'Server connected & online ✔')
          : (language === 'ar' ? 'السيرفر غير متصل (يعمل محلياً 100%)' : 'Server unreachable (local mode)'),
      });
    } finally {
      setIsCheckingServer(false);
      setTimeout(() => setServerSyncMsg(null), 3500);
    }
  };

  const handlePushToServer = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsSyncingPush(true);
    setServerSyncMsg(null);
    try {
      const res = await serverSync.pushToServer();
      setServerSyncMsg({ success: res.success, text: res.message });
      if (res.success) {
        soundSynth.playCompletionChime();
        haptic.vibrateSprintCelebration();
      } else {
        soundSynth.playWarningSound();
        haptic.vibrateWarning();
      }
    } finally {
      setIsSyncingPush(false);
      setTimeout(() => setServerSyncMsg(null), 4000);
    }
  };

  const handlePullFromServer = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsSyncingPull(true);
    setServerSyncMsg(null);
    try {
      const res = await serverSync.pullFromServer();
      setServerSyncMsg({ success: res.success, text: res.message });
      if (res.success) {
        soundSynth.playCompletionChime();
        haptic.vibrateSprintCelebration();
        setTimeout(() => window.location.reload(), 1500);
      } else {
        soundSynth.playWarningSound();
        haptic.vibrateWarning();
      }
    } finally {
      setIsSyncingPull(false);
      setTimeout(() => setServerSyncMsg(null), 4000);
    }
  };

  const handleRegisterPushDevice = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const ok = await serverSync.ensurePushSubscription();
    setIsPushSubscribed(ok);
    if (ok) {
      soundSynth.playCompletionChime();
      haptic.vibrateSprintCelebration();
      setServerSyncMsg({
        success: true,
        text: language === 'ar' ? 'تم تسجيل وتفعيل إشعارات قفل الشاشة للجهاز بنجاح 🔔' : 'Device registered for lockscreen push 🔔',
      });
    } else {
      soundSynth.playWarningSound();
      haptic.vibrateWarning();
      setServerSyncMsg({
        success: false,
        text: language === 'ar' ? 'تعذر تسجيل الجهاز (تأكد من إذن الإشعارات واتصال السيرفر)' : 'Failed to register push device',
      });
    }
    setTimeout(() => setServerSyncMsg(null), 4000);
  };

  const handleTestServerLockscreenPush = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsTestingServerPush(true);
    setServerSyncMsg({
      success: true,
      text: language === 'ar' ? '⏳ تم إرسال أمر التجربة.. اقفل شاشة هاتفك الآن للتأكد (رنين خلال 5 ثوانٍ)' : 'Test push sent! Lock phone now (fires in 5s)...',
    });
    try {
      const res = await serverSync.sendTestLockscreenPush(5);
      if (!res.success) {
        setServerSyncMsg({ success: false, text: res.message });
      }
    } finally {
      setIsTestingServerPush(false);
      setTimeout(() => setServerSyncMsg(null), 6000);
    }
  };

  // Security & Authentication state
  const session = authService.getSession();
  const [currPassword, setCurrPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPin, setNewPin] = useState('');
  const [autoLockMin, setAutoLockMin] = useState<number>(() => authService.getAutoLockMinutes());
  const [securityStatus, setSecurityStatus] = useState<string | null>(null);
  const [backupPassword, setBackupPassword] = useState('');

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const res = await authService.changePassword(currPassword, newPassword);
    if (res.success) {
      soundSynth.playCompletionChime();
      haptic.vibrateSprintCelebration();
      setSecurityStatus(language === 'ar' ? 'تم تغيير كلمة المرور بنجاح ✔' : 'Password changed ✔');
      setCurrPassword('');
      setNewPassword('');
    } else {
      soundSynth.playWarningSound();
      haptic.vibrateWarning();
      setSecurityStatus(res.error || (language === 'ar' ? 'فشل التغيير' : 'Failed'));
    }
    setTimeout(() => setSecurityStatus(null), 3500);
  };

  const handleUpdatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const res = await authService.setPin(newPin);
    if (res.success) {
      soundSynth.playCompletionChime();
      haptic.vibrateSprintCelebration();
      setSecurityStatus(language === 'ar' ? 'تم تعيين رمز الـ PIN السريع بنجاح ✔' : 'Quick PIN updated ✔');
      setNewPin('');
    } else {
      soundSynth.playWarningSound();
      haptic.vibrateWarning();
      setSecurityStatus(res.error || (language === 'ar' ? 'فشل الحفظ' : 'Failed'));
    }
    setTimeout(() => setSecurityStatus(null), 3500);
  };

  const handleChangeAutoLock = (min: number) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setAutoLockMin(min);
    authService.setAutoLockMinutes(min);
  };

  // AI Coach API state
  const [aiApiKey, setAiApiKey] = useState('');
  const [aiProvider, setAiProvider] = useState<'gemini' | 'openai' | 'deepseek' | 'custom'>('gemini');
  const [aiModel, setAiModel] = useState('gemini-2.0-flash');
  const [aiEnabled, setAiEnabled] = useState(true);
  const [isTestingAi, setIsTestingAi] = useState(false);
  const [aiTestResult, setAiTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // Load AI config
  useEffect(() => {
    aiCoach.getConfig().then((cfg) => {
      if (cfg) {
        setAiApiKey(cfg.apiKey || '');
        setAiProvider(cfg.provider || 'gemini');
        setAiModel(cfg.model || (cfg.provider === 'deepseek' ? 'deepseek-chat' : 'gemini-2.0-flash'));
        setAiEnabled(cfg.enabled ?? true);
      }
    });
  }, []);

  const handleSaveAi = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    await aiCoach.saveConfig({
      provider: aiProvider,
      apiKey: aiApiKey.trim(),
      model: aiModel,
      enabled: aiEnabled,
    });
    setAiTestResult({
      success: true,
      message: language === 'ar' ? 'تم حفظ إعدادات الـ API بنجاح ✔' : 'AI configuration saved ✔',
    });
    setTimeout(() => setAiTestResult(null), 3500);
  };

  const handleTestAi = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsTestingAi(true);
    setAiTestResult(null);
    try {
      const res = await aiCoach.testConnection({
        provider: aiProvider,
        apiKey: aiApiKey.trim(),
        model: aiModel,
        enabled: aiEnabled,
      });
      setAiTestResult(res);
      if (res.success) {
        soundSynth.playCompletionChime();
        haptic.vibrateSprintCelebration();
        await aiCoach.saveConfig({
          provider: aiProvider,
          apiKey: aiApiKey.trim(),
          model: aiModel,
          enabled: aiEnabled,
        });
      }
    } finally {
      setIsTestingAi(false);
    }
  };

  // Generate QR Code when QR sync is opened
  useEffect(() => {
    if (showQrSync && qrCanvasRef.current) {
      exportDatabaseToJson().then((jsonStr) => {
        if (qrCanvasRef.current) {
          QRCode.toCanvas(qrCanvasRef.current, jsonStr, {
            width: 220,
            margin: 2,
            color: {
              dark: '#0f172a',
              light: '#ffffff',
            },
          }).catch((err) => {
            console.warn('QR code generation warning:', err);
          });
        }
      });
    }
  }, [showQrSync]);

  if (!isOpen) return null;

  const handleUpdateSettings = async (partial: Partial<AppSettings>) => {
    if (!userState) return;
    soundSynth.playTactileClick();

    const updatedSettings = { ...userState.settings, ...partial };
    await db.user_state.update(userState.id, { settings: updatedSettings });
    autonomousNotificationScheduler.scheduleAllUpcomingAlarms().catch(() => {});
  };

  const handleExportBackup = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    let jsonStr = await exportDatabaseToJson();
    if (backupPassword.trim()) {
      try {
        jsonStr = await encryptBackupPayload(jsonStr, backupPassword.trim());
      } catch (err) {
        console.error('Failed to encrypt backup:', err);
        // Never silently fall back to an unencrypted file when the user asked for encryption.
        setImportStatus(
          language === 'ar'
            ? '❌ تعذّر تشفير النسخة الاحتياطية، ولم يتم تنزيل أي ملف. جرّب متصفحاً حديثاً أو صدّر بدون كلمة مرور.'
            : '❌ Backup encryption failed, so no file was downloaded. Try a modern browser or export without a password.'
        );
        return;
      }
    }
    downloadBackupFile(jsonStr);
  };

  const handleExportMarkdown = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const logs = await db.daily_logs.toArray();
    const goals = await db.goals.toArray();
    const quran = await db.quran_progress.toArray();
    const book = await db.book_progress.toArray();

    let md = `# مِضمار (Midmar) - Markdown Archives & Daily Logs\n`;
    md += `Export Date: ${new Date().toISOString()}\n\n`;
    md += `## 🌟 Habit & Operating Statistics\n`;
    md += `- Current Streak: ${userState?.streakDays || 0} days\n`;
    md += `- Total Points: ${userState?.totalPoints || 0} XP\n`;
    md += `- Streak Shields: ${userState?.streakShields || 0}\n`;
    md += `- Resilience Badges (MVD): ${userState?.resilienceBadges || 0}\n\n`;

    md += `## 📖 Reading & Spiritual Focus\n`;
    if (quran[0]) {
      md += `### ${quran[0].surah}\n- Page: ${quran[0].currentPage} / ${quran[0].totalPages}\n`;
    }
    if (book[0]) {
      md += `### ${book[0].title}\n- Page: ${book[0].currentPage} / ${book[0].totalPages}\n`;
    }
    md += `\n## 🎯 Macro Goals Velocity\n`;
    goals.forEach((g) => {
      md += `- **${g.title}** (${g.category}): ${g.currentValue} / ${g.targetValue} ${g.unit}\n`;
    });

    md += `\n## 📝 Daily Retrospectives\n`;
    logs.forEach((log) => {
      md += `### Date: ${log.date}\n`;
      md += `- Completed Stations: ${log.completedStations.join(', ')}\n`;
      if (log.voiceNotes) md += `- **Voice Reflection**: ${log.voiceNotes}\n`;
      if (log.goldenNugget) md += `- **Golden Nugget**: ${log.goldenNugget}\n`;
      if (log.tomorrowAnchor) md += `- **Tomorrow Anchor**: ${log.tomorrowAnchor}\n`;
      md += `\n---\n\n`;
    });

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `midmar-lifeos-${new Date().toISOString().split('T')[0]}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      let text = await file.text();
      try {
        const parsed = JSON.parse(text);
        if (parsed.encrypted) {
          if (!backupPassword.trim()) {
            setImportStatus(
              language === 'ar'
                ? '⚠️ هذا الملف مشفر بكلمة مرور! اكتب كلمة المرور في خانة التشفير أولاً ثم اختر الملف مجدداً.'
                : '⚠️ File is encrypted! Enter password in the encryption field first.'
            );
            return;
          }
          text = await decryptBackupPayload(text, backupPassword.trim());
        }
      } catch (err: any) {
        if (err?.name === 'OperationError') {
          setImportStatus(
            language === 'ar'
              ? '❌ كلمة المرور غير صحيحة لفك تشفير هذا الملف.'
              : '❌ Incorrect decryption password.'
          );
          return;
        }
      }

      const success = await importDatabaseFromJson(text);
      if (success) {
        soundSynth.playCompletionChime();
        haptic.vibrateSprintCelebration();
        setImportStatus(language === 'ar' ? 'تم استيراد البيانات بنجاح! جاري التحديث...' : 'Imported successfully! Reloading...');
        setTimeout(() => window.location.reload(), 1200);
      } else {
        setImportStatus(language === 'ar' ? 'فشل في قراءة ملف النسخ الاحتياطي.' : 'Failed to read backup file.');
      }
    } catch {
      setImportStatus(language === 'ar' ? 'حدث خطأ أثناء تحميل الملف أو كلمة المرور غير مطابقة.' : 'Error loading backup file or wrong password.');
    }
  };

  const handleApplyPasteSync = async () => {
    if (!pasteSyncText.trim()) return;
    soundSynth.playTactileClick();

    const success = await importDatabaseFromJson(pasteSyncText.trim());
    if (success) {
      soundSynth.playCompletionChime();
      haptic.vibrateSprintCelebration();
      setImportStatus(language === 'ar' ? 'تمت المزامنة بنجاح! جاري التحديث...' : 'Sync applied! Reloading...');
      setTimeout(() => window.location.reload(), 1200);
    } else {
      setImportStatus(language === 'ar' ? 'النص البرمجي للمزامنة غير صالح.' : 'Invalid sync payload.');
    }
  };

  const handleTestActionableNotification = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    const granted = await notificationService.requestPermission();
    if (granted) {
      setNotificationMsg(t('notification_permission_granted'));
      await notificationService.showStationAlert(
        language === 'ar' ? 'مِضمار | تنبيه جلسة التعلم والتركيز' : 'Midmar | Learning Session Alert',
        language === 'ar' ? 'حان موعد الـ 20 دقيقة المخصصة للدراسة المعمارية!' : 'Your 20-minute deep work session is ready!',
        'WORK_START'
      );
    } else {
      setNotificationMsg(t('notification_permission_denied'));
    }

    setTimeout(() => setNotificationMsg(null), 3500);
  };

  const handleTestAccountability = async (type: 'prayer' | 'wird' | 'checkin') => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    const success = await accountabilityNotificationManager.testNotification(type);
    if (success) {
      setNotificationMsg(
        type === 'prayer'
          ? (language === 'ar' ? 'تم إرسال تجربة إشعار استدراك الصلاة بنجاح 🕌' : 'Late prayer alert sent 🕌')
          : type === 'wird'
          ? (language === 'ar' ? 'تم إرسال تجربة تذكير ورد سورة البقرة بنجاح 📖' : 'Late Quran wird alert sent 📖')
          : (language === 'ar' ? 'تم إرسال تجربة تذكير إغلاق اليوم بنجاح 🌙' : 'Daily review alert sent 🌙')
      );
    } else {
      setNotificationMsg(t('notification_permission_denied'));
    }

    setTimeout(() => setNotificationMsg(null), 3500);
  };

  const handleTestLockscreenAlarm = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsTestingLockscreen(true);
    setNotificationMsg(
      language === 'ar' ? '⏳ جاري ضبط تنبيه الشاشة المقفلة...' : 'Scheduling lockscreen test alarm...'
    );

    try {
      const res = await autonomousNotificationScheduler.testLockscreenAlarm(10);
      setNotificationMsg(res.message);
      if (res.success) {
        soundSynth.playCompletionChime();
        haptic.vibrateSprintCelebration();
      } else {
        soundSynth.playWarningSound();
        haptic.vibrateWarning();
      }
    } catch (e: any) {
      setNotificationMsg(e?.message || 'Error scheduling lockscreen test');
    } finally {
      setIsTestingLockscreen(false);
      setTimeout(() => setNotificationMsg(null), 8000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 animate-fade-in transition-colors duration-200">
      {/* Backdrop - Click outside to close */}
      <div
        className="fixed inset-0 bg-plum-deep/70 backdrop-blur-sm cursor-pointer"
        onClick={() => {
          soundSynth.playTactileClick();
          haptic.vibrateLight();
          onClose();
        }}
      />
      <div className="relative z-10 w-full max-w-3xl rounded-3xl bg-opaline-canvas dark:bg-zinc-950 border border-plum-border dark:border-white/10 shadow-2xl max-h-[92dvh] overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="p-5 sm:p-6 plum-cockpit border-b border-white/10 flex items-center justify-between text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-solar-gold/20 text-solar-gold border border-solar-gold/35 shrink-0">
              <Settings className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white">
                {t('settings_modal_title')}
              </h3>
              <p className="text-xs text-plum-soft/90 font-medium">{t('settings_modal_sub')}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="touch-target min-w-11 min-h-11 flex items-center justify-center p-2 rounded-full bg-white/10 text-plum-soft hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
            aria-label={t('close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 md:p-8 space-y-6 overflow-y-auto flex-1 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {/* Behavioral & Hardware Controls */}
          <div className="p-4 rounded-2xl opaline-glass space-y-3">
            <h4 className="text-xs font-bold text-plum-deep dark:text-zinc-200">{t('settings_haptics_title')}</h4>

          {/* Fajr Grace Period Toggle */}
          <div className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
            <span className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-jewel dark:text-emerald-300" />
              <span>{t('fajr_grace_label')}</span>
            </span>
            <input
              type="checkbox"
              checked={userState?.settings?.fajrGracePeriodActive ?? true}
              onChange={(e) => handleUpdateSettings({ fajrGracePeriodActive: e.target.checked })}
              className="w-4 h-4 accent-emerald-jewel cursor-pointer"
            />
          </div>

          {/* OLED Burn-in Protection Toggle */}
          <div className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
            <span className="flex items-center gap-2">
              <Moon className="w-4 h-4 text-plum-royal dark:text-plum-border" />
              <span>{t('oled_protect_label')}</span>
            </span>
            <input
              type="checkbox"
              checked={userState?.settings?.oledBurnInProtect ?? true}
              onChange={(e) => handleUpdateSettings({ oledBurnInProtect: e.target.checked })}
              className="w-4 h-4 accent-plum-royal cursor-pointer"
            />
          </div>

          {/* Sound & Haptics */}
          <div className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
            <span className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold" />
              <span>{t('sound_fx_label')}</span>
            </span>
            <input
              type="checkbox"
              checked={userState?.settings?.soundEnabled ?? true}
              onChange={(e) => handleUpdateSettings({ soundEnabled: e.target.checked })}
              className="w-4 h-4 accent-solar-gold cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
            <span className="flex items-center gap-2">
              <Vibrate className="w-4 h-4 text-plum-royal dark:text-plum-border" />
              <span>{t('smartwatch_vibrate_label')}</span>
            </span>
            <input
              type="checkbox"
              checked={userState?.settings?.vibrationEnabled ?? true}
              onChange={(e) => handleUpdateSettings({ vibrationEnabled: e.target.checked })}
              className="w-4 h-4 accent-plum-royal cursor-pointer"
            />
          </div>

          {/* Differentiated Cognitive Notification Tones Entry Button */}
          <div className="pt-1.5 border-t border-plum-border dark:border-white/10">
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                setIsSoundTonesModalOpen(true);
              }}
              className="w-full min-h-[44px] p-3 rounded-xl bg-solar-gold-soft border border-solar-gold/25 dark:bg-solar-gold/10 hover:border-solar-gold/50 transition-all flex items-center justify-between gap-3 text-start cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold flex items-center justify-center shrink-0 border border-solar-gold/30 group-hover:scale-105 transition-transform">
                  <Headphones className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold text-plum-deep dark:text-zinc-100 truncate">
                      {language === 'ar' ? 'تخصيص نغمات الإشعارات والأذان' : 'Customize Notification & Adhan Tones'}
                    </p>
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-solar-gold/25 text-solar-gold-ink dark:text-solar-gold shrink-0">
                      جديد 🎵
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 line-clamp-1">
                    {language === 'ar'
                      ? 'التمييز الصوتي الإدراكي (نغمات خاصة للصلاة، السبرنتات، الأوراد، الاستراحات)'
                      : 'Cognitive acoustic identity for prayers, sprints, wirts, and breaks'}
                  </p>
                </div>
              </div>

              <div className="text-xs font-bold text-solar-gold-ink dark:text-solar-gold shrink-0 flex items-center gap-1 transition-transform">
                <span>{language === 'ar' ? 'تخصيص' : 'Customize'}</span>
                <span>{isRTL ? '←' : '→'}</span>
              </div>
            </button>
          </div>
        </div>

        {/* Work Rhythm & Weekend Settings ("نظام أيام العمل والعطلات الأسبوعية") */}
        {(() => {
          const currentRhythmConfig = userState?.settings?.workRhythmConfig || DEFAULT_WORK_RHYTHM_CONFIG;
          const currentPreset: WeekendPreset = currentRhythmConfig.preset || 'friday_saturday';
          const currentDayTypes: Record<number, DayWorkRhythm> =
            currentRhythmConfig.dayTypes || WEEKEND_PRESET_MAPS[currentPreset] || WEEKEND_PRESET_MAPS.friday_saturday;

          return (
            <div className="p-4 rounded-2xl opaline-glass space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-jewel dark:text-emerald-300" />
                  <h4 className="text-xs font-bold text-plum-deep dark:text-zinc-200">
                    {language === 'ar' ? 'نظام أيام العمل والعطلات الأسبوعية' : 'Work Schedule & Weekends'}
                  </h4>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-mist dark:bg-emerald-jewel/20 text-emerald-jewel dark:text-emerald-300 border border-emerald-jewel/15">
                  {WEEKEND_PRESETS_INFO.find((p) => p.id === currentPreset)?.badge || 'مخصص'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {language === 'ar'
                  ? 'اختر النظام المناسب لنمط حياتك، أو انقر على أي يوم لتخصيصه بنفسك لحماية شعلتك وراحتك دون ضغط:'
                  : 'Choose your weekly rhythm or click on any day to customize your schedule and protect your streak:'}
              </p>

              {/* Presets Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {WEEKEND_PRESETS_INFO.map((p) => {
                  const isSelected = currentPreset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        haptic.vibrateLight();
                        const nextDayTypes = p.id !== 'custom' ? { ...WEEKEND_PRESET_MAPS[p.id] } : currentDayTypes;
                        handleUpdateSettings({
                          workRhythmConfig: {
                            ...currentRhythmConfig,
                            preset: p.id,
                            dayTypes: nextDayTypes,
                            saturdayType: nextDayTypes[6] === 'half_day' ? 'half_day' : nextDayTypes[6] === 'rest_day' ? 'off' : 'full_day',
                            sundayType: nextDayTypes[0] === 'rest_day' ? 'rest_day' : nextDayTypes[0] === 'half_day' ? 'half_day' : 'full_day',
                          },
                        });
                      }}
                      className={`min-h-[44px] p-2.5 rounded-xl border text-start transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-mist dark:bg-emerald-jewel/15 border-emerald-jewel/50 text-plum-deep dark:text-emerald-100 ring-1 ring-emerald-jewel/40 font-bold'
                          : 'bg-white dark:bg-zinc-900 border-plum-border dark:border-white/10 text-zinc-700 dark:text-zinc-300 hover:border-emerald-jewel/40'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate">{p.titleAr}</span>
                        {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-jewel dark:text-emerald-300 shrink-0" />}
                      </div>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block mt-0.5 line-clamp-1">
                        {p.descAr}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Interactive 7-Day Matrix */}
              <div className="space-y-1.5 pt-2 border-t border-plum-border dark:border-white/10">
                <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 block">
                  {language === 'ar' ? 'تخصيص أيام الأسبوع (انقر لتبديل حالة أي يوم):' : 'Customize Days (tap to cycle):'}
                </span>
                <div className="grid grid-cols-7 gap-1 text-center">
                  {[0, 1, 2, 3, 4, 5, 6].map((dayIdx) => {
                    const dayType = currentDayTypes[dayIdx] || 'full_day';
                    const isRest = dayType === 'rest_day';
                    const isHalf = dayType === 'half_day';
                    const isFri = dayType === 'friday_special';

                    return (
                      <button
                        key={dayIdx}
                        type="button"
                        onClick={() => {
                          soundSynth.playTactileClick();
                          haptic.vibrateLight();
                          const next: DayWorkRhythm =
                            dayType === 'full_day' ? 'half_day' : dayType === 'half_day' ? 'rest_day' : 'full_day';
                          const updatedDayTypes = {
                            ...currentDayTypes,
                            [dayIdx]: next,
                          };
                          handleUpdateSettings({
                            workRhythmConfig: {
                              ...currentRhythmConfig,
                              preset: 'custom',
                              dayTypes: updatedDayTypes,
                              saturdayType: updatedDayTypes[6] === 'half_day' ? 'half_day' : updatedDayTypes[6] === 'rest_day' ? 'off' : 'full_day',
                              sundayType: updatedDayTypes[0] === 'rest_day' ? 'rest_day' : updatedDayTypes[0] === 'half_day' ? 'half_day' : 'full_day',
                            },
                          });
                        }}
                        className={`min-h-[44px] p-1.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer text-xs select-none active:scale-95 ${
                          isRest
                            ? 'bg-emerald-mist dark:bg-emerald-jewel/20 border-emerald-jewel/30 text-emerald-jewel dark:text-emerald-200 font-bold'
                            : isHalf
                            ? 'bg-solar-gold-soft dark:bg-solar-gold/15 border-solar-gold/30 text-solar-gold-ink dark:text-solar-gold font-bold'
                            : isFri
                            ? 'bg-plum-soft dark:bg-plum-royal/30 border-plum-border dark:border-white/15 text-plum-royal dark:text-plum-border font-bold'
                            : 'bg-white dark:bg-zinc-900 border-plum-border dark:border-white/10 text-zinc-700 dark:text-zinc-300'
                        }`}
                        title="انقر للتبديل بين (عمل كامل / نصف يوم / عطلة)"
                      >
                        <span className="text-[11px] font-bold">{DAYS_AR[dayIdx]}</span>
                        <span className="text-[11px] leading-snug">
                          {isRest ? '🌴 عطلة' : isHalf ? '⚡ نصف' : isFri ? '🕌 سنن' : '🎯 عمل'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Smart Late Accountability Reminders Card ("تنبيهات الاستدراك الذكية عند التأخر") */}
        <div className="p-4 rounded-2xl opaline-glass space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-solar-gold-soft dark:bg-solar-gold/15 text-solar-gold-ink dark:text-solar-gold flex items-center justify-center shrink-0">
                <AlertCircle className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h4 className="text-xs font-bold text-plum-deep dark:text-zinc-200">
                    {language === 'ar' ? 'تنبيهات المتابعة والاستدراك الإضافية (اختيارية)' : 'Extra Accountability & Follow-Up Alerts'}
                  </h4>
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-mist dark:bg-emerald-jewel/20 text-emerald-jewel dark:text-emerald-300 text-[11px] font-bold">
                    {userState?.settings?.accountabilityNotificationsEnabled === true
                      ? (language === 'ar' ? 'مُفعّلة' : 'Active')
                      : (language === 'ar' ? 'وضع الهدوء 🔕 (الأساسيات فقط)' : 'Calm Mode 🔕')}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                  {language === 'ar'
                    ? 'افتراضياً يصلك تنبيه واحد هادئ عند دخول وقت الصلاة ومنبهاتك الخاصة فقط. فعّل هذا الخيار إذا أردت تنبيهات متابعة إضافية.'
                    : 'By default only 1 calm alert per prayer + your custom alarms fire. Enable this only if you want extra follow-up alerts.'}
                </p>
              </div>
            </div>

            {/* Master Toggle (Strictly opt-in: false by default) */}
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={userState?.settings?.accountabilityNotificationsEnabled === true}
                onChange={(e) =>
                  handleUpdateSettings({ accountabilityNotificationsEnabled: e.target.checked })
                }
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-plum-border peer-focus:outline-none rounded-full peer dark:bg-zinc-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-plum-border after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-zinc-600 peer-checked:bg-solar-gold"></div>
            </label>
          </div>

          {/* 1-Tap Calm Mode & Purge Spam Button */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={async () => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                const remaining = await autonomousNotificationScheduler.purgeAndResetToCalmMode();
                setNotificationMsg(
                  language === 'ar'
                    ? `🔕 تم تفعيل وضع الهدوء ومسح جميع الإشعارات المزعجة! (مجدول الآن ${remaining} تنبيه أساسي فقط)`
                    : `🔕 Calm Mode active! Purged spam alerts (${remaining} essential alerts scheduled)`
                );
                setTimeout(() => setNotificationMsg(null), 5000);
              }}
              className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-emerald-mist hover:bg-emerald-jewel/15 dark:bg-emerald-jewel/15 dark:hover:bg-emerald-jewel/25 border border-emerald-jewel/25 text-emerald-jewel dark:text-emerald-300 text-[11px] font-bold flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-98"
            >
              <span>🔕</span>
              <span>
                {language === 'ar'
                  ? 'تفعيل وضع الهدوء فوراً ومسح أي إشعارات متكررة معلقة'
                  : 'Activate Calm Mode & Purge Pending Spam Alerts'}
              </span>
            </button>
          </div>

          {/* Sub-toggles (shown only if master explicitly enabled) */}
          {userState?.settings?.accountabilityNotificationsEnabled === true && (
            <div className="space-y-2.5 pt-2 border-t border-plum-border dark:border-white/10 animate-fade-in">
              {/* Late Prayer Toggle */}
              <div className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
                <span className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-emerald-jewel dark:text-emerald-300 shrink-0" />
                  <span>
                    {language === 'ar'
                      ? 'تذكير استدراك الصلاة المتأخرة (إذا مضت 45 دقيقة دون تسجيل)'
                      : 'Remind me if a prayer is overdue / unrecorded'}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={userState?.settings?.latePrayerReminderEnabled === true}
                  onChange={(e) =>
                    handleUpdateSettings({ latePrayerReminderEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-emerald-jewel cursor-pointer"
                />
              </div>

              {/* Late Quran Wird Toggle */}
              <div className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
                <span className="flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold shrink-0" />
                  <span>
                    {language === 'ar'
                      ? 'تذكير ورد سورة البقرة المباركة (إذا انتصف النهار أو أقبل المساء دون إتمام)'
                      : 'Remind me of daily Surah Al-Baqarah wird at midday & evening'}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={userState?.settings?.lateWirdReminderEnabled === true}
                  onChange={(e) =>
                    handleUpdateSettings({ lateWirdReminderEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-solar-gold cursor-pointer"
                />
              </div>

              {/* Late Check-in Toggle */}
              <div className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
                <span className="flex items-center gap-2">
                  <Moon className="w-3.5 h-3.5 text-plum-royal dark:text-plum-border shrink-0" />
                  <span>
                    {language === 'ar'
                      ? 'تذكير تفقد حصاد اليوم وإغلاق المحطات (مساءً عند 21:30)'
                      : 'Remind me for evening retrospective & day check-in'}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={userState?.settings?.lateCheckinReminderEnabled === true}
                  onChange={(e) =>
                    handleUpdateSettings({ lateCheckinReminderEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-plum-royal cursor-pointer"
                />
              </div>

              {/* Sunnah Fasting Toggle */}
              <div className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
                <span className="flex items-center gap-2">
                  <Moon className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold shrink-0" />
                  <span>
                    {language === 'ar'
                      ? 'تنبيهات صيام السنن النبوية (ليلة الاثنين والخميس، والأيام البيض 13 و 14 و 15)'
                      : 'Remind me before Monday, Thursday & White Days fasting'}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={userState?.settings?.sunnahFastingRemindersEnabled === true}
                  onChange={(e) =>
                    handleUpdateSettings({ sunnahFastingRemindersEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-solar-gold cursor-pointer"
                />
              </div>

              {/* Morning & Evening Adhkar Toggle */}
              <div className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
                <span className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-jewel dark:text-emerald-300 shrink-0" />
                  <span>
                    {language === 'ar'
                      ? 'أذكار الصباح والمساء النبوية (بعد الشروق وبعد العصر)'
                      : 'Morning & Evening prophetic Adhkar alerts'}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={userState?.settings?.morningEveningAdhkarRemindersEnabled === true}
                  onChange={(e) =>
                    handleUpdateSettings({ morningEveningAdhkarRemindersEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-emerald-jewel cursor-pointer"
                />
              </div>

              {/* Schedule Stations Transition Toggle */}
              <div className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
                <span className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-plum-royal dark:text-plum-border shrink-0" />
                  <span>
                    {language === 'ar'
                      ? 'تنبيهات محطات اليوم والجدول (بدء ساعات العمل، تمرين الرياضة، الاستعداد للنوم)'
                      : 'Station & schedule transitions (Work start, Workout, Bedtime)'}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={userState?.settings?.scheduleStationRemindersEnabled === true}
                  onChange={(e) =>
                    handleUpdateSettings({ scheduleStationRemindersEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-plum-royal cursor-pointer"
                />
              </div>

              {/* Custom Reminders Engine Toggle */}
              <div className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
                <span className="flex items-center gap-2">
                  <BellRing className="w-3.5 h-3.5 text-plum-royal dark:text-plum-border shrink-0" />
                  <span>
                    {language === 'ar'
                      ? 'تنبيهات المهام والمنبهات المخصصة المسجلة'
                      : 'Custom task & timed user reminders'}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={userState?.settings?.customRemindersEnabled ?? true}
                  onChange={(e) =>
                    handleUpdateSettings({ customRemindersEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-plum-royal cursor-pointer"
                />
              </div>

              {/* Interactive Test Triggers */}
              <div className="pt-2">
                <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 block mb-1.5">
                  {language === 'ar' ? 'اختبار الإشعارات فوراً على جهازك:' : 'Instant test on your device:'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleTestAccountability('prayer')}
                    className="min-h-[44px] px-3 py-1 rounded-lg bg-emerald-mist dark:bg-emerald-jewel/20 border border-emerald-jewel/25 text-[11px] font-bold text-emerald-jewel dark:text-emerald-300 hover:bg-emerald-jewel/15 transition-colors cursor-pointer"
                  >
                    {language === 'ar' ? '🕌 تجربة صلاة متأخرة' : '🕌 Test Late Prayer'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTestAccountability('wird')}
                    className="min-h-[44px] px-3 py-1 rounded-lg bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/30 text-[11px] font-bold text-solar-gold-ink dark:text-solar-gold hover:bg-solar-gold/20 transition-colors cursor-pointer"
                  >
                    {language === 'ar' ? '📖 تجربة ورد البقرة' : '📖 Test Baqarah Wird'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTestAccountability('checkin')}
                    className="min-h-[44px] px-3 py-1 rounded-lg bg-plum-soft dark:bg-plum-royal/30 border border-plum-border dark:border-white/15 text-[11px] font-bold text-plum-royal dark:text-plum-border hover:bg-plum-border/60 transition-colors cursor-pointer"
                  >
                    {language === 'ar' ? '🌙 تجربة إغلاق اليوم' : '🌙 Test Day Check-in'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Actionable Notifications & Autonomous Lockscreen Alarms */}
        <div className="p-4 rounded-2xl opaline-glass space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-plum-royal dark:text-plum-border font-bold text-xs">
              <BellRing className="w-4 h-4" />
              <span>{language === 'ar' ? 'محرك التنبيهات المستقلة خلف الشاشة (Background Alarms)' : 'Autonomous Background Alarms'}</span>
            </div>
            <span className="text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-md bg-plum-soft dark:bg-plum-royal/30 text-plum-royal dark:text-plum-border border border-plum-border dark:border-white/10">
              {language === 'ar' ? 'مجدول لـ 48 ساعة' : '48h Pre-scheduled'}
            </span>
          </div>

          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {language === 'ar'
              ? 'يستخدم مِضمار تقنية جدولة منبهات النظام (Notification Triggers & Service Worker) لجدولة الصلوات مسبقاً، لترن حتى عند إغلاق المتصفح أو قفل الشاشة دون الحاجة لفتح الموقع.'
              : 'Midmar uses OS AlarmManager (Notification Triggers & SW Queue) to pre-schedule alarms, firing even when screen is locked or browser is closed.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={handleTestLockscreenAlarm}
              disabled={isTestingLockscreen}
              className="min-h-[44px] py-2.5 px-3 rounded-xl bg-solar-gold hover:bg-solar-gold/90 text-plum-deep font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md disabled:opacity-50"
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>
                {isTestingLockscreen
                  ? (language === 'ar' ? 'جاري ضبط المنبه...' : 'Setting alarm...')
                  : (language === 'ar' ? '📱 تجربة التنبيه والشاشة مقفلة (10 ثوانٍ)' : '📱 Test Lockscreen Alarm (10s)')}
              </span>
            </button>

            <button
              type="button"
              onClick={handleTestActionableNotification}
              className="min-h-[44px] py-2.5 px-3 rounded-xl bg-plum-royal hover:bg-plum-deep text-white font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
            >
              <BellRing className="w-4 h-4 shrink-0" />
              <span>{language === 'ar' ? '🔔 تجربة إشعار فوري' : '🔔 Send Instant Alert'}</span>
            </button>
          </div>

          {onOpenBatteryGuide && (
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                onOpenBatteryGuide();
              }}
              className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-plum-soft/60 hover:bg-plum-soft dark:bg-zinc-900 dark:hover:bg-zinc-800 text-plum-deep dark:text-zinc-200 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer border border-plum-border dark:border-white/10"
            >
              <BatteryCharging className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold shrink-0" />
              <span>{language === 'ar' ? '🔋 استثناء مِضمار من توفير شحن البطارية (Battery Whitelist)' : '🔋 Battery Optimization Whitelist Guide'}</span>
            </button>
          )}

          {notificationMsg && (
            <div className="p-2.5 rounded-lg text-xs bg-emerald-mist dark:bg-emerald-jewel/20 text-emerald-jewel dark:text-emerald-300 border border-emerald-jewel/25 font-bold animate-fade-in flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-jewel dark:text-emerald-300" />
              <span>{notificationMsg}</span>
            </div>
          )}
        </div>

        {/* Cloud Server Sync & Web Push Hub (Docker / Coolify Persistent Storage) */}
        <div className="p-4 rounded-2xl opaline-glass space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-plum-royal dark:text-plum-border font-bold text-xs">
              <Server className="w-4 h-4" />
              <span>{language === 'ar' ? 'السيرفر الخاص والمزامنة السحابية (Docker / Coolify)' : 'Private Server Sync & Web Push'}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  serverStatus.isServerAvailable ? 'bg-emerald-jewel animate-pulse' : 'bg-zinc-400'
                }`}
              />
              <span className="text-[11px] font-bold font-mono text-zinc-600 dark:text-zinc-400">
                {serverStatus.isServerAvailable
                  ? (language === 'ar' ? 'السيرفر متصل 🟢' : 'Online 🟢')
                  : (language === 'ar' ? 'وضع محلي ⚪' : 'Local Mode ⚪')}
              </span>
            </div>
          </div>

          {/* Privacy & Zero-Cloud Guarantee Badge */}
          <div className="p-2.5 rounded-xl bg-emerald-mist dark:bg-emerald-jewel/15 border border-emerald-jewel/20 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-4 h-4 text-emerald-jewel dark:text-emerald-300 shrink-0" />
              <div className="min-w-0">
                <span className="text-xs font-bold text-emerald-jewel dark:text-emerald-200 block truncate">
                  {language === 'ar'
                    ? 'نظام تشغيل محلي 100% وبخصوصية تامة'
                    : '100% Private On-Device Operating System'}
                </span>
                <span className="text-[11px] text-zinc-600 dark:text-zinc-300 block truncate">
                  {language === 'ar'
                    ? 'كافة البيانات والخطط تُعالج وتُخزن على جهازك دون إرسالها لأي طرف ثالث'
                    : 'All plans and data processed and stored on-device without third-party sharing'}
                </span>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {language === 'ar'
              ? 'اربط تطبيقك بحاوية Docker / Coolify الخاصة بك لمزامنة مساراتك، مهامك، وسجلاتك وحمايتها، وتشغيل تنبيهات قفل الشاشة الدقيقة (Web Push).'
              : 'Sync your study tracks, tasks, and logs with your private Docker/Coolify server, and enable OS-level lockscreen push alarms.'}
          </p>

          {/* Sync Actions (Push & Pull) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handlePushToServer}
              disabled={isSyncingPush}
              className="min-h-[44px] py-2.5 px-3 rounded-xl bg-plum-royal hover:bg-plum-deep text-white font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md disabled:opacity-50"
            >
              <Cloud className="w-4 h-4 shrink-0" />
              <span>
                {isSyncingPush
                  ? (language === 'ar' ? 'جاري رفع البيانات...' : 'Pushing...')
                  : (language === 'ar' ? '☁️ مزامنة ورفع البيانات للسيرفر' : '☁️ Push Data to Server')}
              </span>
            </button>

            <button
              type="button"
              onClick={handlePullFromServer}
              disabled={isSyncingPull}
              className="min-h-[44px] py-2.5 px-3 rounded-xl bg-white dark:bg-zinc-900 hover:bg-plum-soft dark:hover:bg-zinc-800 border border-plum-border dark:border-white/10 text-plum-deep dark:text-zinc-200 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4 shrink-0 text-plum-royal dark:text-plum-border" />
              <span>
                {isSyncingPull
                  ? (language === 'ar' ? 'جاري الاسترجاع...' : 'Pulling...')
                  : (language === 'ar' ? '📥 استرجاع البيانات من السيرفر' : '📥 Pull from Server')}
              </span>
            </button>
          </div>

          {/* Web Push Device Registration & Test */}
          <div className="pt-2 border-t border-plum-border dark:border-white/10 space-y-2">
            <div className="flex items-center justify-between text-xs gap-2 flex-wrap">
              <span className="font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold" />
                <span>{language === 'ar' ? 'إشعارات قفل الشاشة من السيرفر (Web Push VAPID):' : 'Server Lockscreen Push (VAPID):'}</span>
              </span>
              <span
                className={`text-[11px] font-mono px-2 py-0.5 rounded-md font-bold ${
                  isPushSubscribed
                    ? 'bg-emerald-mist dark:bg-emerald-jewel/20 text-emerald-jewel dark:text-emerald-300'
                    : 'bg-solar-gold-soft dark:bg-solar-gold/15 text-solar-gold-ink dark:text-solar-gold'
                }`}
              >
                {isPushSubscribed
                  ? (language === 'ar' ? 'الجهاز مسجل ومفعل ✔' : 'Subscribed ✔')
                  : (language === 'ar' ? 'غير مسجل' : 'Not Subscribed')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleRegisterPushDevice}
                className="min-h-[44px] py-2 px-3 rounded-xl bg-plum-soft/60 hover:bg-plum-soft dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-plum-border dark:border-white/10 text-plum-deep dark:text-zinc-200 font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5 text-plum-royal dark:text-plum-border" />
                <span>{language === 'ar' ? 'تفعيل / تجديد اشتراك الجهاز' : 'Register / Refresh Push'}</span>
              </button>

              <button
                type="button"
                onClick={handleTestServerLockscreenPush}
                disabled={isTestingServerPush}
                className="min-h-[44px] py-2 px-3 rounded-xl bg-solar-gold-soft hover:bg-solar-gold/25 dark:bg-solar-gold/15 dark:hover:bg-solar-gold/25 border border-solar-gold/30 text-solar-gold-ink dark:text-solar-gold font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Smartphone className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold" />
                <span>{language === 'ar' ? 'تجربة إشعار السيرفر (5 ثوانٍ)' : 'Test Server Push (5s)'}</span>
              </button>
            </div>
          </div>

          {/* Check Server Button & Status text */}
          <div className="flex items-center justify-between text-[11px] pt-1 border-t border-plum-border/60 dark:border-white/10">
            <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
              {serverStatus.lastSyncedAt
                ? `${language === 'ar' ? 'آخر مزامنة:' : 'Last sync:'} ${new Date(serverStatus.lastSyncedAt).toLocaleTimeString()}`
                : (language === 'ar' ? 'لم تتم المزامنة بعد' : 'No sync recorded')}
            </span>

            <button
              type="button"
              onClick={handleCheckServer}
              disabled={isCheckingServer}
              className="min-h-[44px] text-plum-royal dark:text-solar-gold hover:underline flex items-center gap-1 font-bold cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${isCheckingServer ? 'animate-spin' : ''}`} />
              <span>{language === 'ar' ? 'فحص الاتصال بالسيرفر' : 'Check Server Status'}</span>
            </button>
          </div>

          {serverSyncMsg && (
            <div
              className={`p-2.5 rounded-lg text-xs font-bold animate-fade-in flex items-center gap-2 ${
                serverSyncMsg.success
                  ? 'bg-emerald-mist dark:bg-emerald-jewel/20 text-emerald-jewel dark:text-emerald-300 border border-emerald-jewel/25'
                  : 'bg-plum-soft dark:bg-plum-royal/25 text-plum-royal dark:text-plum-border border border-plum-border dark:border-white/15'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{serverSyncMsg.text}</span>
            </div>
          )}
        </div>

        {/* Local QR Code Zero-Cloud Sync */}
        <div className="p-4 rounded-2xl opaline-glass space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-jewel dark:text-emerald-300 font-bold text-xs">
              <QrCode className="w-4 h-4" />
              <span>{t('qr_sync_title')}</span>
            </div>
            <button
              onClick={() => setShowQrSync(!showQrSync)}
              className="min-h-[44px] text-[11px] text-emerald-jewel dark:text-emerald-300 underline cursor-pointer font-bold"
            >
              {showQrSync ? t('hide_qr') : t('generate_qr')}
            </button>
          </div>

          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {t('qr_sync_desc')}
          </p>

          {showQrSync && (
            <div className="flex flex-col items-center justify-center p-3 bg-white rounded-xl space-y-2 border border-plum-border shadow-sm">
              <canvas ref={qrCanvasRef} className="max-w-[200px]" />
              <span className="text-[11px] text-plum-deep font-mono font-bold">
                {t('scan_qr_hint')}
              </span>
            </div>
          )}

          {/* Paste Raw Sync Code */}
          <div className="space-y-1 pt-1">
            <textarea
              rows={2}
              placeholder={language === 'ar' ? 'أو الصق كود المزامنة السريعة هنا...' : 'Or paste raw sync payload here...'}
              value={pasteSyncText}
              onChange={(e) => setPasteSyncText(e.target.value)}
              className="w-full p-2 rounded-lg bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/10 text-[11px] text-plum-deep dark:text-zinc-200 font-mono resize-none focus:outline-none focus:border-emerald-jewel"
            />
            {pasteSyncText && (
              <button
                onClick={handleApplyPasteSync}
                className="w-full min-h-[44px] py-1.5 rounded-lg bg-emerald-jewel hover:bg-emerald-jewel/90 text-white text-xs font-bold transition-all cursor-pointer"
              >
                {t('paste_sync_btn')}
              </button>
            )}
          </div>
        </div>

        {/* AI Behavioral Coach API Key Configuration Box */}
        <div className="p-4 rounded-2xl opaline-glass space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-plum-deep dark:text-zinc-200 font-bold text-xs">
              <Bot className="w-4 h-4 text-plum-royal dark:text-plum-border" />
              <span>{isRTL ? 'إعدادات المرشد الذكي (AI Coach API)' : 'AI Behavioral Coach API'}</span>
            </div>

            <label className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer">
              <span>{isRTL ? 'تفعيل' : 'Enabled'}</span>
              <input
                type="checkbox"
                checked={aiEnabled}
                onChange={(e) => setAiEnabled(e.target.checked)}
                className="w-4 h-4 accent-plum-royal cursor-pointer"
              />
            </label>
          </div>

          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {isRTL
              ? 'اربط مفتاح Google Gemini API المجاني تماماً لتمكين المرشد الذكي من فهم سياقك وتفكيك مهامك الصعبة. يُحفظ المفتاح محلياً في جهازك فقط دون أي خوادم خارجية.'
              : 'Connect free Google Gemini API to empower the coach. Stored 100% locally on your device.'}
          </p>

          {/* Provider Selector: Gemini vs DeepSeek vs OpenAI */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-plum-soft/60 dark:bg-zinc-900 border border-plum-border dark:border-white/10">
            <button
              type="button"
              onClick={() => {
                setAiProvider('gemini');
                setAiModel('gemini-2.0-flash');
              }}
              className={`flex-1 min-h-[44px] py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                aiProvider === 'gemini'
                  ? 'bg-white dark:bg-zinc-800 text-plum-royal dark:text-solar-gold shadow-2xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-plum-deep dark:hover:text-zinc-200'
              }`}
            >
              Google Gemini
            </button>
            <button
              type="button"
              onClick={() => {
                setAiProvider('deepseek');
                setAiModel('deepseek-chat');
              }}
              className={`flex-1 min-h-[44px] py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                aiProvider === 'deepseek'
                  ? 'bg-white dark:bg-zinc-800 text-plum-royal dark:text-solar-gold shadow-2xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-plum-deep dark:hover:text-zinc-200'
              }`}
            >
              🐋 DeepSeek (V3/R1)
            </button>
            <button
              type="button"
              onClick={() => {
                setAiProvider('openai');
                setAiModel('gpt-4o-mini');
              }}
              className={`flex-1 min-h-[44px] py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                aiProvider === 'openai'
                  ? 'bg-white dark:bg-zinc-800 text-plum-royal dark:text-solar-gold shadow-2xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-plum-deep dark:hover:text-zinc-200'
              }`}
            >
              OpenAI
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="password"
                placeholder={
                  aiProvider === 'deepseek'
                    ? isRTL
                      ? 'أدخل مفتاح DeepSeek API هنا (sk-...)'
                      : 'Enter DeepSeek API key (sk-...)'
                    : aiProvider === 'openai'
                    ? 'Enter OpenAI API key (sk-...)'
                    : isRTL
                    ? 'أدخل مفتاح Gemini API هنا (AIzaSy...)'
                    : 'Enter Gemini API key...'
                }
                value={aiApiKey}
                onChange={(e) => setAiApiKey(e.target.value)}
                className="flex-1 min-h-[44px] py-2 px-3 rounded-lg bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/10 text-xs font-mono text-plum-deep dark:text-zinc-100 focus:outline-hidden focus:border-plum-royal dark:focus:border-solar-gold"
              />

              <button
                type="button"
                onClick={handleTestAi}
                disabled={!aiApiKey.trim() || isTestingAi}
                className="min-h-[44px] py-2 px-3.5 rounded-lg bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold dark:text-plum-deep dark:hover:bg-solar-gold/90 text-white font-bold text-xs flex items-center gap-1.5 transition-all disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isTestingAi ? (isRTL ? 'جاري الفحص...' : 'Testing...') : (isRTL ? 'فحص وحفظ ⚡' : 'Test & Save ⚡')}</span>
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <a
                href={
                  aiProvider === 'deepseek'
                    ? 'https://platform.deepseek.com/api_keys'
                    : aiProvider === 'openai'
                    ? 'https://platform.openai.com/api-keys'
                    : 'https://aistudio.google.com/app/apikey'
                }
                target="_blank"
                rel="noreferrer"
                className="text-plum-royal dark:text-solar-gold font-semibold hover:underline flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" />
                <span>
                  {aiProvider === 'deepseek'
                    ? isRTL
                      ? 'احصل على مفتاح DeepSeek API من المنصة'
                      : 'Get DeepSeek API Key'
                    : aiProvider === 'openai'
                    ? 'Get OpenAI API Key'
                    : isRTL
                    ? 'احصل على مفتاح Gemini مجاناً بدون بطاقة بنكية'
                    : 'Get free Gemini API Key (No credit card)'}
                </span>
              </a>

              {aiApiKey && (
                <button
                  type="button"
                  onClick={() => {
                    setAiApiKey('');
                    handleSaveAi();
                  }}
                  className="text-zinc-500 hover:text-plum-royal dark:hover:text-solar-gold text-[11px] cursor-pointer"
                >
                  {isRTL ? 'مسح المفتاح' : 'Clear Key'}
                </button>
              )}
            </div>

            {aiTestResult && (
              <div
                className={`p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                  aiTestResult.success
                    ? 'bg-emerald-mist dark:bg-emerald-jewel/20 text-emerald-jewel dark:text-emerald-300 border border-emerald-jewel/25'
                    : 'bg-plum-soft dark:bg-plum-royal/25 text-plum-royal dark:text-plum-border border border-plum-border dark:border-white/15'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{aiTestResult.message}</span>
              </div>
            )}
          </div>
        </div>

        {/* Security & Authentication Management */}
        <div className="p-4 rounded-2xl opaline-glass space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-plum-deep dark:text-zinc-200 font-bold text-xs">
              <Lock className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold" />
              <span>{language === 'ar' ? 'الأمان وحساب تسجيل الدخول' : 'Security & Access Credentials'}</span>
            </div>
            {session && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-solar-gold-soft dark:bg-solar-gold/15 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/25">
                @{session.username} ({session.displayName})
              </span>
            )}
          </div>

          {securityStatus && (
            <div className="p-2.5 rounded-lg text-xs bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/30 text-solar-gold-ink dark:text-solar-gold">
              {securityStatus}
            </div>
          )}

          {/* 1. Change Password Form */}
          <form onSubmit={handleChangePassword} className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/10 space-y-2.5 text-xs">
            <span className="font-bold text-plum-deep dark:text-zinc-200 block">
              {language === 'ar' ? 'تغيير كلمة مرور الحساب:' : 'Change Account Password:'}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="password"
                required
                value={currPassword}
                onChange={(e) => setCurrPassword(e.target.value)}
                placeholder={language === 'ar' ? 'كلمة المرور الحالية' : 'Current Password'}
                className="min-h-[44px] px-3 py-2 rounded-lg bg-opaline-canvas dark:bg-zinc-950 border border-plum-border dark:border-white/10 text-plum-deep dark:text-white"
              />
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={language === 'ar' ? 'كلمة المرور الجديدة' : 'New Password'}
                className="min-h-[44px] px-3 py-2 rounded-lg bg-opaline-canvas dark:bg-zinc-950 border border-plum-border dark:border-white/10 text-plum-deep dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-4 py-1.5 rounded-lg bg-solar-gold hover:bg-solar-gold/90 text-plum-deep font-bold text-xs cursor-pointer"
            >
              {language === 'ar' ? 'حفظ كلمة المرور الجديدة' : 'Save New Password'}
            </button>
          </form>

          {/* 2. Quick PIN & Auto-Lock */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {/* PIN Setup */}
            <form onSubmit={handleUpdatePin} className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/10 space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-plum-deep dark:text-zinc-200">
                <KeyRound className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold" />
                <span>{language === 'ar' ? 'رمز الـ PIN السريع (4-6 أرقام):' : 'Quick Numeric PIN:'}</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  maxLength={6}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full min-h-[44px] px-3 py-1.5 rounded-lg bg-opaline-canvas dark:bg-zinc-950 border border-plum-border dark:border-white/10 text-plum-deep dark:text-white font-mono tabular-nums"
                />
                <button
                  type="submit"
                  disabled={!newPin || newPin.length < 4}
                  className="min-h-[44px] px-3 py-1.5 rounded-lg bg-plum-soft hover:bg-plum-border/70 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-plum-deep dark:text-white font-bold disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {language === 'ar' ? 'حفظ' : 'Save'}
                </button>
              </div>
            </form>

            {/* Auto Lock Timer */}
            <div className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/10 space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-plum-deep dark:text-zinc-200">
                <Clock className="w-3.5 h-3.5 text-plum-royal dark:text-plum-border" />
                <span>{language === 'ar' ? 'القفل التلقائي عند الخمول:' : 'Auto-Lock Inactivity:'}</span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {[
                  { label: language === 'ar' ? 'معطل' : 'Off', value: 0 },
                  { label: '15د', value: 15 },
                  { label: '30د', value: 30 },
                  { label: '60د', value: 60 },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleChangeAutoLock(opt.value)}
                    className={`min-h-[44px] py-1.5 rounded-lg font-bold tabular-nums text-[11px] cursor-pointer transition-colors ${
                      autoLockMin === opt.value
                        ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep'
                        : 'bg-plum-soft/60 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-plum-soft dark:hover:bg-zinc-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* JSON Backup & Restore Box (100% Free / Zero Cloud) */}
        <div className="p-4 rounded-2xl opaline-glass space-y-3">
          <div className="flex items-center gap-2 text-plum-deep dark:text-zinc-200 font-bold text-xs">
            <ShieldCheck className="w-4 h-4 text-emerald-jewel dark:text-emerald-300" />
            <span>{t('json_backup_title')}</span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={handleExportBackup}
              className="min-h-[44px] py-2.5 px-3 rounded-lg bg-emerald-mist hover:bg-emerald-jewel/15 dark:bg-emerald-jewel/20 dark:hover:bg-emerald-jewel/30 border border-emerald-jewel/25 text-emerald-jewel dark:text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t('export_json')}</span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] py-2.5 px-3 rounded-lg bg-plum-soft hover:bg-plum-border/60 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-plum-deep dark:text-zinc-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{t('import_json')}</span>
            </button>
          </div>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".json"
            className="hidden"
          />

          {/* Optional Military-Grade AES-GCM-256 Encryption */}
          <div className="pt-2 border-t border-plum-border dark:border-white/10 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold" />
                <span>{language === 'ar' ? 'تشفير اختياري بكلمة مرور (AES-256):' : 'Optional Password Encryption (AES-256):'}</span>
              </span>
            </div>
            <input
              type="password"
              value={backupPassword}
              onChange={(e) => setBackupPassword(e.target.value)}
              placeholder={language === 'ar' ? 'اتركه فارغاً للتصدير العادي، أو اكتب كلمة مرور للتشفير...' : 'Leave blank for plain JSON, or type password to encrypt...'}
              className="w-full min-h-[44px] px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/10 text-[11px] text-plum-deep dark:text-white"
            />
            {backupPassword && (
              <p className="text-[11px] text-emerald-jewel dark:text-emerald-300 font-bold animate-fade-in">
                🔒 {language === 'ar' ? 'سيتم تشفير النسخة محلياً بخوارزمية AES-GCM-256 قبل التحميل.' : 'Backup will be encrypted with AES-GCM-256 locally.'}
              </p>
            )}
          </div>

          {importStatus && (
            <p className="text-xs text-solar-gold-ink dark:text-solar-gold text-center font-medium animate-fade-in">{importStatus}</p>
          )}
        </div>

        {/* Obsidian / Markdown Export Box */}
        <div className="p-4 rounded-2xl opaline-glass space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-plum-deep dark:text-zinc-200 font-bold text-xs">
              <Download className="w-4 h-4 text-plum-royal dark:text-plum-border" />
              <span>{t('markdown_export_title')}</span>
            </div>
          </div>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {t('markdown_export_desc')}
          </p>
          <button
            onClick={handleExportMarkdown}
            className="w-full min-h-[44px] py-2.5 px-3 rounded-lg bg-plum-soft hover:bg-plum-border/60 dark:bg-plum-royal/25 dark:hover:bg-plum-royal/35 border border-plum-border dark:border-white/15 text-plum-royal dark:text-plum-border font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{t('export_markdown')} (.md)</span>
          </button>
        </div>

        {/* Close Button */}
        <button
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold dark:text-plum-deep dark:hover:bg-solar-gold/90 text-white font-bold text-xs transition-all cursor-pointer"
        >
          {t('close')}
        </button>

        {/* Cognitive Notification Tones Customization Modal */}
        {isSoundTonesModalOpen && (
          <React.Suspense fallback={null}>
            <NotificationSoundsModal
              isOpen={isSoundTonesModalOpen}
              onClose={() => setIsSoundTonesModalOpen(false)}
              userState={userState}
            />
          </React.Suspense>
        )}
        </div>
      </div>
    </div>
  );
};
