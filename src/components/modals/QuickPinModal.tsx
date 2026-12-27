import React, { useState, useEffect, useRef } from 'react';
import {
  KeyRound,
  ShieldCheck,
  User,
  CheckCircle2,
  Trash2,
  Lock,
  Sparkles,
  Eye,
  EyeOff,
} from 'lucide-react';
import { authService } from '../../services/authService';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';
import { notify } from '../../ui/toast';
import { AdaptiveSheetModal } from '../../ui/AdaptiveSheetModal';
import type { AuthAccount } from '../../types';

interface QuickPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProfileUpdated?: () => void;
}

export const QuickPinModal: React.FC<QuickPinModalProps> = ({
  isOpen,
  onClose,
  onProfileUpdated,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [activeTab, setActiveTab] = useState<'pin' | 'profile'>('pin');
  const [account, setAccount] = useState<AuthAccount | null>(null);
  const [loading, setLoading] = useState(true);

  // PIN Form State
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);

  // Profile Form State
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');

  // Status & Feedback
  const [isSubmitting, setIsSubmitting] = useState(false);
  const pinInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPin('');
    setConfirmPin('');

    const loadData = async () => {
      setLoading(true);
      const acc = await authService.getCurrentAccount();
      setAccount(acc);
      if (acc) {
        setDisplayName(acc.displayName || '');
        setUsername(acc.username || '');
        setEmail(acc.email || '');
      }
      setLoading(false);
    };

    loadData();
  }, [isOpen]);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanPin = pin.trim();
    if (cleanPin.length < 4 || cleanPin.length > 6) {
      soundSynth.playWarningSound();
      haptic.vibrateWarning();
      notify.error(isAr ? 'يجب أن يتكون رمز الـ PIN من 4 إلى 6 أرقام' : 'PIN must be 4 to 6 digits');
      return;
    }

    if (cleanPin !== confirmPin.trim()) {
      soundSynth.playWarningSound();
      haptic.vibrateWarning();
      notify.error(isAr ? 'رمز الـ PIN وتأكيده غير متطابقين' : 'PIN and confirmation do not match');
      return;
    }

    setIsSubmitting(true);
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    try {
      const res = await authService.setPin(cleanPin);
      if (res.success) {
        soundSynth.playCompletionChime();
        haptic.vibrateSprintCelebration();
        notify.success(isAr ? 'تم تحديث وحفظ رمز الـ PIN بنجاح! 🔑' : 'Quick PIN updated successfully! 🔑');
        setPin('');
        setConfirmPin('');
        const updated = await authService.getCurrentAccount();
        setAccount(updated);
        onClose();
      } else {
        soundSynth.playWarningSound();
        haptic.vibrateWarning();
        notify.error(res.error || (isAr ? 'فشل حفظ رمز PIN' : 'Failed to update PIN'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemovePin = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsSubmitting(true);

    try {
      const res = await authService.removePin();
      if (res.success) {
        soundSynth.playCompletionChime();
        haptic.vibrateSprintCelebration();
        notify.success(
          isAr ? 'تم حذف رمز الـ PIN بنجاح. الدخول الآن بكلمة المرور فقط.' : 'PIN removed successfully.'
        );
        const updated = await authService.getCurrentAccount();
        setAccount(updated);
        onClose();
      } else {
        soundSynth.playWarningSound();
        haptic.vibrateWarning();
        notify.error(res.error || (isAr ? 'فشل حذف رمز PIN' : 'Failed to remove PIN'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanName = displayName.trim();
    const cleanUser = username.trim();

    if (!cleanName) {
      soundSynth.playWarningSound();
      haptic.vibrateWarning();
      notify.error(isAr ? 'يرجى إدخال اسمك الكريم أو لقبك' : 'Please enter your display name');
      return;
    }

    if (!cleanUser) {
      soundSynth.playWarningSound();
      haptic.vibrateWarning();
      notify.error(isAr ? 'يرجى إدخال اسم المستخدم لتسجيل الدخول' : 'Please enter a username');
      return;
    }

    setIsSubmitting(true);
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    try {
      const res = await authService.updateAccountProfile(cleanName, cleanUser, email.trim() || undefined);
      if (res.success) {
        soundSynth.playCompletionChime();
        haptic.vibrateSprintCelebration();
        notify.success(isAr ? 'تم تحديث بيانات الحساب والاسم بنجاح! ✨' : 'Profile updated successfully! ✨');
        const updated = await authService.getCurrentAccount();
        setAccount(updated);
        onProfileUpdated?.();
        onClose();
      } else {
        soundSynth.playWarningSound();
        haptic.vibrateWarning();
        notify.error(res.error || (isAr ? 'فشل تحديث البيانات' : 'Failed to update profile'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    soundSynth.playTactileClick();
    onClose();
  };

  return (
    <AdaptiveSheetModal
      isOpen={isOpen}
      onClose={handleClose}
      title={isAr ? 'إدارة الـ PIN والبيانات الشخصية' : 'Quick PIN & Identity'}
      subtitle={
        isAr
          ? 'تعديل رمز الدخول السريع أو تغيير اسمك واسم المستخدم'
          : 'Manage your fast numeric PIN and account identity'
      }
      variant="obsidian"
      backHandlerId="app-quick-pin"
      maxWidthClassName="max-w-md"
      closeLabel={isAr ? 'إغلاق' : 'Close'}
      initialFocusRef={pinInputRef}
      contentClassName="space-y-4"
      footer={
        <p className="text-[11px] text-white/60 flex items-center justify-center gap-1.5 font-mono text-center">
          <Lock className="w-3.5 h-3.5 text-emerald-mist shrink-0" />
          <span>{isAr ? 'البيانات تشفر محلياً مع المزامنة التلقائية مع خادمك' : 'Locally encrypted & automatically synced'}</span>
        </p>
      }
    >
      {/* Tab Switcher */}
      <div className="flex items-center p-1 rounded-2xl bg-white/[0.06] border border-white/[0.12]">
        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
            setActiveTab('pin');
          }}
          className={`flex-1 min-h-[44px] py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            activeTab === 'pin'
              ? 'bg-solar-gold text-plum-deep shadow-md'
              : 'text-white/75 hover:text-white'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>{isAr ? 'رمز PIN السريع' : 'Quick PIN'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
            setActiveTab('profile');
          }}
          className={`flex-1 min-h-[44px] py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            activeTab === 'profile'
              ? 'bg-solar-gold text-plum-deep shadow-md'
              : 'text-white/75 hover:text-white'
          }`}
        >
          <User className="w-3.5 h-3.5" />
          <span>{isAr ? 'الاسم والحساب' : 'Profile & Name'}</span>
        </button>
      </div>

      {loading ? (
        <div className="py-8 text-center text-xs text-white/70 flex items-center justify-center gap-2">
          <div className="w-4 h-4 rounded-full border-2 border-solar-gold border-t-transparent animate-spin" />
          <span>{isAr ? 'جاري قراءة البيانات...' : 'Loading account...'}</span>
        </div>
      ) : activeTab === 'pin' ? (
        /* TAB 1: PIN MANAGEMENT */
        <div className="space-y-4">
          {/* Current PIN status pill */}
          <div className="p-3 rounded-2xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs min-w-0">
              <ShieldCheck className={`w-4 h-4 shrink-0 ${account?.pinHash ? 'text-emerald-mist' : 'text-white/45'}`} />
              <span className="text-white/85 truncate">
                {account?.pinHash
                  ? isAr
                    ? 'رمز PIN سريع مفعل حالياً'
                    : 'Quick PIN is currently active'
                  : isAr
                  ? 'لم يتم تعيين رمز PIN بعد'
                  : 'No PIN set currently'}
              </span>
            </div>
            {account?.pinHash && (
              <button
                type="button"
                onClick={handleRemovePin}
                disabled={isSubmitting}
                className="min-h-[44px] px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Trash2 className="w-3 h-3" />
                <span>{isAr ? 'إلغاء الـ PIN' : 'Remove'}</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSavePin} className="space-y-3.5 text-xs">
            <div className="space-y-1.5">
              <label className="block text-white/85 font-bold">
                {isAr ? 'رمز PIN الجديد (4 إلى 6 أرقام):' : 'New PIN (4-6 digits):'}
              </label>
              <div className="relative">
                <input
                  ref={pinInputRef}
                  type={showPin ? 'text' : 'password'}
                  maxLength={6}
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full min-h-[48px] px-12 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.15] text-solar-gold font-mono tabular-nums text-center tracking-[0.5em] text-lg focus:outline-none focus:ring-2 focus:ring-solar-gold/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((p) => !p)}
                  aria-label={isAr ? (showPin ? 'إخفاء الرمز' : 'إظهار الرمز') : showPin ? 'Hide PIN' : 'Show PIN'}
                  className="absolute end-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white/60 hover:text-white cursor-pointer"
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-white/85 font-bold">
                {isAr ? 'تأكيد رمز PIN الجديد:' : 'Confirm New PIN:'}
              </label>
              <div className="relative">
                <input
                  type={showPin ? 'text' : 'password'}
                  maxLength={6}
                  required
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.15] text-solar-gold font-mono tabular-nums text-center tracking-[0.5em] text-lg focus:outline-none focus:ring-2 focus:ring-solar-gold/50"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || pin.length < 4}
              className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-solar-gold hover:bg-solar-gold/90 text-plum-deep font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-solar-gold/20 transition-all cursor-pointer disabled:opacity-40"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isAr ? 'حفظ رمز الـ PIN الجديد' : 'Save New PIN'}</span>
            </button>
          </form>
        </div>
      ) : (
        /* TAB 2: PROFILE & NAME MANAGEMENT */
        <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
          <div className="space-y-1.5">
            <label className="block text-white/85 font-bold">
              {isAr ? 'الاسم الكريم أو اللقب المعروض:' : 'Display Name:'}
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={isAr ? 'أدخل اسمك الكريم' : 'Your display name'}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.15] text-white focus:outline-none focus:ring-2 focus:ring-solar-gold/50"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-white/85 font-bold">
              {isAr ? 'اسم المستخدم لتسجيل الدخول:' : 'Username:'}
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="username"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.15] text-white font-mono focus:outline-none focus:ring-2 focus:ring-solar-gold/50"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-white/85 font-bold">
              {isAr ? 'البريد الإلكتروني (اختياري):' : 'Email (optional):'}
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.15] text-white focus:outline-none focus:ring-2 focus:ring-solar-gold/50"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-solar-gold hover:bg-solar-gold/90 text-plum-deep font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-solar-gold/20 transition-all cursor-pointer disabled:opacity-40"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isAr ? 'حفظ وتحديث بيانات الحساب' : 'Save Changes'}</span>
          </button>
        </form>
      )}
    </AdaptiveSheetModal>
  );
};
