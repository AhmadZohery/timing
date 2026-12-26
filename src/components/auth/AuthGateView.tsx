import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Lock,
  User,
  KeyRound,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Globe,
  Fingerprint,
  Users,
  CheckCircle2,
  Plus,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import {
  authService,
  isMasterOwnerIdentity,
  type LocalAccountSummary,
} from '../../services/authService';
import { db } from '../../db/db';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';
import { AdaptiveSheetModal } from '../../ui/AdaptiveSheetModal';
import { notify } from '../../ui/toast';

interface AuthGateViewProps {
  onAuthenticated: () => void;
}

export const AuthGateView: React.FC<AuthGateViewProps> = ({ onAuthenticated }) => {
  const { language, isRTL, toggleLanguage } = useTranslation();
  const isAr = language === 'ar';

  const [isLoading, setIsLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [isPinMode, setIsPinMode] = useState(false);

  // Multi-Account on Device State
  const [localAccounts, setLocalAccounts] = useState<LocalAccountSummary[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [showAccountPicker, setShowAccountPicker] = useState<boolean>(false);
  const [lockoutCooldown, setLockoutCooldown] = useState<number>(0);

  // Setup / Register Form State
  const [setupName, setSetupName] = useState('');
  const [setupUsername, setSetupUsername] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirmPass, setSetupConfirmPass] = useState('');
  const [setupPin, setSetupPin] = useState('');

  // Login Form State
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // UI state
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Safe local account reset dialog state (2-step explicit confirmation)
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [resetConfirmStep, setResetConfirmStep] = useState<1 | 2>(1);
  const [isResettingAccount, setIsResettingAccount] = useState(false);

  // Initialize and load accounts on this device
  useEffect(() => {
    const initAuth = async () => {
      const exists = await authService.hasRegisteredAccount();
      if (!exists) {
        setAuthMode('register');
      } else {
        setAuthMode('login');
        const accounts = await authService.getAvailableLocalAccounts();
        setLocalAccounts(accounts);

        const lastActive = await authService.getLastActiveAccount();
        if (lastActive) {
          setSelectedAccountId(lastActive.id);
          setLoginUsername(lastActive.username);
          if (lastActive.pinHash) {
            setIsPinMode(true);
            const lockout = authService.getPinLockoutInfo(lastActive.id);
            if (lockout.cooldownRemainingSeconds > 0) {
              setLockoutCooldown(lockout.cooldownRemainingSeconds);
            }
          } else {
            setIsPinMode(false);
          }
        } else if (accounts.length > 0) {
          setSelectedAccountId(accounts[0].id);
          setLoginUsername(accounts[0].username);
          if (accounts[0].hasPin) {
            setIsPinMode(true);
          }
        }
      }
      setIsLoading(false);
    };

    initAuth();
  }, []);

  // Cooldown countdown timer for brute-force rate limiting
  useEffect(() => {
    if (lockoutCooldown <= 0) return;
    const timer = setInterval(() => {
      setLockoutCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutCooldown]);

  const selectedAccount =
    localAccounts.find((a) => a.id === selectedAccountId) ||
    localAccounts[0] ||
    null;

  const handleSelectAccount = (acc: LocalAccountSummary) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setSelectedAccountId(acc.id);
    setLoginUsername(acc.username);
    setShowAccountPicker(false);
    setErrorMsg(null);
    setLoginPin('');
    if (acc.hasPin) {
      setIsPinMode(true);
      const lockout = authService.getPinLockoutInfo(acc.id);
      if (lockout.cooldownRemainingSeconds > 0) {
        setLockoutCooldown(lockout.cooldownRemainingSeconds);
      }
    } else {
      setIsPinMode(false);
    }
  };

  const handleRegisterOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!setupUsername.trim()) {
      setErrorMsg(isAr ? 'يرجى إدخال اسم المستخدم' : 'Please enter a username');
      return;
    }
    if (setupPassword.length < 4) {
      setErrorMsg(isAr ? 'كلمة المرور يجب أن تكون 4 أحرف أو أرقام على الأقل' : 'Password must be at least 4 characters');
      return;
    }
    if (setupPassword !== setupConfirmPass) {
      setErrorMsg(isAr ? 'كلمتا المرور غير متطابقتين' : 'Passwords do not match');
      return;
    }

    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsSubmitting(true);

    try {
      const cleanDisplayName = setupName.trim() || (isAr ? 'مستخدم جديد' : 'New User');
      const cleanUser = setupUsername.trim();
      const pinVal = setupPin.trim() || undefined;

      const res = await authService.registerNewUser(cleanDisplayName, cleanUser, setupPassword, pinVal);

      if (res.success) {
        soundSynth.playCompletionChime();
        haptic.vibrateSprintCelebration();
        onAuthenticated();
      } else {
        soundSynth.playWarningSound();
        haptic.vibrateWarning();
        setErrorMsg(res.error || (isAr ? 'حدث خطأ أثناء إنشاء الحساب' : 'Failed to register account'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isPinMode && lockoutCooldown > 0) {
      setErrorMsg(
        isAr
          ? `يرجى الانتظار (${lockoutCooldown} ثانية) قبل المحاولة مجدداً أو الدخول بكلمة المرور.`
          : `Please wait (${lockoutCooldown}s) before trying again or sign in with password.`
      );
      return;
    }

    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsSubmitting(true);

    try {
      if (isPinMode) {
        const pinRes = await authService.loginWithPin(loginPin, selectedAccountId || loginUsername, rememberMe);
        if (pinRes.success) {
          soundSynth.playCompletionChime();
          haptic.vibrateSprintCelebration();
          onAuthenticated();
        } else {
          soundSynth.playWarningSound();
          haptic.vibrateWarning();
          setErrorMsg(pinRes.error || (isAr ? 'رمز الـ PIN غير صحيح' : 'Invalid PIN'));
          if (pinRes.cooldownRemainingSeconds) {
            setLockoutCooldown(pinRes.cooldownRemainingSeconds);
          }
          if (pinRes.requiresPassword) {
            setIsPinMode(false);
          }
        }
      } else {
        const loginRes = await authService.login(loginUsername, loginPassword, rememberMe);
        if (loginRes.success) {
          soundSynth.playCompletionChime();
          haptic.vibrateSprintCelebration();
          onAuthenticated();
        } else {
          soundSynth.playWarningSound();
          haptic.vibrateWarning();
          setErrorMsg(loginRes.error || (isAr ? 'اسم المستخدم أو كلمة المرور غير صحيحة' : 'Invalid credentials'));
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCloseResetDialog = () => {
    if (isResettingAccount) return;
    setShowResetDialog(false);
    setResetConfirmStep(1);
  };

  const handleConfirmLocalAccountReset = async () => {
    if (isResettingAccount) return;
    soundSynth.playTactileClick();
    haptic.vibrateWarning();
    setIsResettingAccount(true);

    try {
      // Clear ONLY local auth credentials & session keys (never silently wipe personal logs/prayers)
      await db.auth_accounts.clear();
      authService.logout();
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('midmar_auth_session');
          localStorage.removeItem('midmar_auth_persistent_session');
          localStorage.removeItem('midmar_last_active_account_id');
          localStorage.removeItem('midmar_last_activity_ts');
          localStorage.removeItem('midmar_pin_attempts_map');
          localStorage.removeItem('midmar_explicit_locked');
        }
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.removeItem('midmar_auth_session');
          sessionStorage.removeItem('midmar_explicit_locked');
        }
      } catch {
        // Ignore restricted storage environments
      }

      setLocalAccounts([]);
      setSelectedAccountId('');
      setShowAccountPicker(false);
      setLoginUsername('');
      setLoginPassword('');
      setLoginPin('');
      setIsPinMode(false);
      setLockoutCooldown(0);
      setErrorMsg(null);
      setShowResetDialog(false);
      setResetConfirmStep(1);
      setAuthMode('register');

      notify.info(
        isAr
          ? 'تمت إعادة ضبط الحساب المحلي بأمان — يمكنك الآن إنشاء حساب جديد'
          : 'Local account reset safely — you can now create a new account'
      );
    } catch {
      notify.error(
        isAr
          ? 'تعذّرت إعادة ضبط الحساب المحلي، يرجى المحاولة مرة أخرى'
          : 'Could not reset local account, please try again'
      );
    } finally {
      setIsResettingAccount(false);
    }
  };

  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-opaline-canvas dark:bg-plum-deep flex items-center justify-center text-plum-royal dark:text-solar-gold font-bold text-xs">
        <div className="flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-plum-soft dark:bg-white/10 border border-plum-border dark:border-solar-gold/30 flex items-center justify-center animate-spin">
            <Lock className="w-5 h-5 text-plum-royal dark:text-solar-gold" />
          </div>
          <span>جاري فتح مساحتك الخاصة...</span>
        </div>
      </div>
    );
  }

  return (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      className="min-h-screen w-full bg-opaline-canvas dark:bg-plum-deep text-plum-deep dark:text-zinc-100 flex flex-col justify-between px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] relative overflow-hidden select-none"
    >
      {/* Subtle Edition 3 ambient radial glow (GPU-friendly, zero blur filter) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(75%_45%_at_50%_0%,rgba(63,35,75,0.10)_0%,rgba(212,155,53,0.05)_42%,transparent_75%)] dark:bg-[radial-gradient(75%_45%_at_50%_0%,rgba(212,155,53,0.16)_0%,rgba(18,110,85,0.08)_45%,transparent_75%)]"
      />

      {/* Top Bar: Brand and Language Toggle */}
      <header className="relative z-10 w-full max-w-md mx-auto flex items-center justify-between pt-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl plum-cockpit text-solar-gold flex items-center justify-center font-bold text-base">
            مِ
          </div>
          <div>
            <h1 className="text-base font-bold text-plum-deep dark:text-white flex items-center gap-2">
              <span>مِضمار</span>
              <span className="text-[11px] font-semibold text-solar-gold-ink dark:text-solar-gold px-2.5 py-0.5 rounded-full bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/30">
                {isAr ? 'رفيق يومك' : 'Daily Companion'}
              </span>
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            toggleLanguage();
          }}
          aria-label={isAr ? 'Switch language to English' : 'تغيير اللغة إلى العربية'}
          className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-2xl opaline-glass text-xs font-bold text-plum-royal dark:text-zinc-200 hover:bg-plum-soft/80 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5 text-plum-royal dark:text-solar-gold" />
          <span>{isAr ? 'English' : 'عربي'}</span>
        </button>
      </header>

      {/* Main Authentication Card */}
      <main className="relative z-10 w-full max-w-md mx-auto my-auto py-6">
        <div className="rounded-[28px] opaline-glass overflow-hidden">
          {/* Edition 3 Plum Cockpit Brand Hero Header */}
          <div className="plum-cockpit relative overflow-hidden p-6 sm:p-7 text-center space-y-2.5 text-white border-0 border-b border-solar-gold/25">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_65%_at_100%_0%,rgba(212,155,53,0.22)_0%,transparent_72%)]"
            />
            <div className="relative z-10 w-14 h-14 mx-auto rounded-2xl bg-solar-gold/15 border border-solar-gold/35 flex items-center justify-center text-solar-gold shadow-inner">
              <ShieldCheck className="w-7 h-7" />
            </div>

            <h2 className="relative z-10 text-xl sm:text-2xl font-bold text-white">
              {authMode === 'register'
                ? isAr
                  ? 'أهلاً بك في مِضمار'
                  : 'Welcome to Midmar'
                : isAr
                ? 'مرحباً بعودتك'
                : 'Welcome Back'}
            </h2>

            <p className="relative z-10 text-xs text-white/80 max-w-xs mx-auto leading-relaxed">
              {authMode === 'register'
                ? isAr
                  ? 'أنشئ حسابك المحلي لحفظ صلواتك وعاداتك ومهامك بأمان تام على جهازك'
                  : 'Create your local account to organize your prayers, habits, and daily focus'
                : isAr
                ? 'سجّل دخولك لمتابعة صلواتك، محطات تركيزك، وعاداتك اليومية'
                : 'Sign in to continue your daily prayers, focus stations, and habits'}
            </p>
          </div>

          <div className="p-5 sm:p-7 space-y-5">
            {/* Error Banner */}
            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/45 border border-rose-200 dark:border-rose-500/35 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2 animate-fade-in"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Dual Tabs: Login vs Register */}
            <div className="flex items-center p-1 rounded-2xl bg-plum-soft/85 dark:bg-white/[0.06] border border-plum-border dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setAuthMode('login');
                  setErrorMsg(null);
                }}
                className={`min-h-[44px] flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  authMode === 'login'
                    ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep shadow-sm'
                    : 'text-plum-royal/75 dark:text-zinc-300 hover:text-plum-deep dark:hover:text-white'
                }`}
              >
                {isAr ? '🔑 تسجيل الدخول' : '🔑 Sign In'}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setAuthMode('register');
                  setErrorMsg(null);
                }}
                className={`min-h-[44px] flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  authMode === 'register'
                    ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep shadow-sm'
                    : 'text-plum-royal/75 dark:text-zinc-300 hover:text-plum-deep dark:hover:text-white'
                }`}
              >
                {isAr ? '✨ إنشاء حساب جديد' : '✨ Sign Up'}
              </button>
            </div>

            {authMode === 'register' ? (
              /* 1. REGISTRATION FORM (Create Account) */
              <form onSubmit={handleRegisterOwner} className="space-y-4 text-xs">
                <div className="space-y-1.5">
                  <label className="block text-plum-deep dark:text-zinc-200 font-bold">
                    {isAr ? 'الاسم الكريم أو اللقب:' : 'Full Name / Display Name:'}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-plum-royal/55 dark:text-zinc-400" />
                    <input
                      type="text"
                      required
                      value={setupName}
                      onChange={(e) => setSetupName(e.target.value)}
                      placeholder={isAr ? 'الاسم الكريم أو اللقب' : 'Full Name or Title'}
                      className="w-full min-h-[44px] ps-9 pe-3 py-2.5 rounded-2xl bg-white dark:bg-plum-deep/80 border border-plum-border dark:border-white/15 text-plum-deep dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-plum-royal dark:focus:border-solar-gold focus:ring-2 focus:ring-plum-royal/20 dark:focus:ring-solar-gold/30"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-plum-deep dark:text-zinc-200 font-bold">
                    {isAr ? 'اسم المستخدم (لتسجيل الدخول):' : 'Username (for login):'}
                  </label>
                  <div className="relative">
                    <Fingerprint className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-plum-royal/55 dark:text-zinc-400" />
                    <input
                      type="text"
                      required
                      value={setupUsername}
                      onChange={(e) => setSetupUsername(e.target.value)}
                      placeholder="user123"
                      className="w-full min-h-[44px] ps-9 pe-3 py-2.5 rounded-2xl bg-white dark:bg-plum-deep/80 border border-plum-border dark:border-white/15 text-plum-deep dark:text-white font-mono placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-plum-royal dark:focus:border-solar-gold focus:ring-2 focus:ring-plum-royal/20 dark:focus:ring-solar-gold/30"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-plum-deep dark:text-zinc-200 font-bold">
                    {isAr ? 'كلمة المرور:' : 'Password:'}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-plum-royal/55 dark:text-zinc-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full min-h-[44px] ps-9 pe-11 py-2.5 rounded-2xl bg-white dark:bg-plum-deep/80 border border-plum-border dark:border-white/15 text-plum-deep dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-plum-royal dark:focus:border-solar-gold focus:ring-2 focus:ring-plum-royal/20 dark:focus:ring-solar-gold/30"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label={showPassword ? (isAr ? 'إخفاء كلمة المرور' : 'Hide password') : (isAr ? 'إظهار كلمة المرور' : 'Show password')}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center absolute end-0 top-1/2 -translate-y-1/2 text-plum-royal/60 dark:text-zinc-400 hover:text-plum-deep dark:hover:text-zinc-200 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-plum-deep dark:text-zinc-200 font-bold">
                    {isAr ? 'تأكيد كلمة المرور:' : 'Confirm Password:'}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-plum-royal/55 dark:text-zinc-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={setupConfirmPass}
                      onChange={(e) => setSetupConfirmPass(e.target.value)}
                      placeholder="••••••••"
                      className="w-full min-h-[44px] ps-9 pe-3 py-2.5 rounded-2xl bg-white dark:bg-plum-deep/80 border border-plum-border dark:border-white/15 text-plum-deep dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-plum-royal dark:focus:border-solar-gold focus:ring-2 focus:ring-plum-royal/20 dark:focus:ring-solar-gold/30"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  <label className="text-plum-royal dark:text-zinc-300 font-bold flex items-center justify-between gap-2">
                    <span>{isAr ? 'رمز PIN رقمي سريع (اختياري 4-6 أرقام):' : 'Quick Numeric PIN (optional 4-6 digits):'}</span>
                    <span className="text-[11px] text-solar-gold-ink dark:text-solar-gold font-semibold">دخول سريع</span>
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-plum-royal/55 dark:text-zinc-400" />
                    <input
                      type="password"
                      dir="ltr"
                      maxLength={6}
                      value={setupPin}
                      onChange={(e) => setSetupPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="1234"
                      className="w-full min-h-[44px] ps-9 pe-3 py-2.5 rounded-2xl bg-white dark:bg-plum-deep/80 border border-plum-border dark:border-white/15 text-plum-deep dark:text-white font-mono tabular-nums placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-plum-royal dark:focus:border-solar-gold focus:ring-2 focus:ring-plum-royal/20 dark:focus:ring-solar-gold/30"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[48px] py-3.5 px-4 rounded-full bg-plum-royal hover:bg-plum-deep text-white dark:bg-solar-gold dark:hover:bg-solar-gold/90 dark:text-plum-deep font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all transform active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  <span>{isAr ? 'إنشاء الحساب وتأمين المنظومة' : 'Create Account & Secure'}</span>
                  <ArrowIcon className="w-4 h-4" />
                </button>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      setAuthMode('login');
                      setErrorMsg(null);
                    }}
                    className="min-h-[44px] px-2 text-xs text-plum-royal dark:text-solar-gold hover:underline font-bold cursor-pointer"
                  >
                    {isAr ? 'لديك حساب بالفعل؟ سجل دخولك الآن' : 'Already have an account? Sign in'}
                  </button>
                </div>
              </form>
            ) : (
              /* 2. LOGIN FORM (Returning User) */
              <form onSubmit={handleLogin} className="space-y-4 text-xs">
                {/* Selected Account Identity Pill & Multi-Account Switcher */}
                {selectedAccount && (
                  <div className="p-3 rounded-2xl bg-plum-soft/65 dark:bg-white/[0.05] border border-plum-border dark:border-white/10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <div className="w-10 h-10 rounded-2xl bg-plum-royal text-solar-gold border border-solar-gold/35 flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
                        {selectedAccount.displayName ? selectedAccount.displayName.charAt(0) : '👤'}
                      </div>
                      <div className="overflow-hidden">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-plum-deep dark:text-white text-xs truncate">{selectedAccount.displayName}</span>
                          {selectedAccount.isOwner && isMasterOwnerIdentity(selectedAccount.username, selectedAccount.email) && (
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-solar-gold-soft dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/35 font-semibold">
                              {isAr ? 'المالك 👑' : 'Owner 👑'}
                            </span>
                          )}
                          {selectedAccount.hasPin && (
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-mist dark:bg-emerald-jewel/25 text-emerald-jewel dark:text-emerald-mist border border-emerald-jewel/25 font-semibold">
                              PIN 🔑
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 truncate">@{selectedAccount.username}</p>
                      </div>
                    </div>

                    {localAccounts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          soundSynth.playTactileClick();
                          haptic.vibrateLight();
                          setShowAccountPicker((prev) => !prev);
                        }}
                        className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white dark:bg-white/10 hover:bg-plum-soft dark:hover:bg-white/15 text-plum-royal dark:text-solar-gold text-xs font-bold transition-all shrink-0 flex items-center gap-1 cursor-pointer border border-plum-border dark:border-white/15"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>{showAccountPicker ? (isAr ? 'إخفاء' : 'Hide') : (isAr ? 'تبديل' : 'Switch')}</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Multi-Account Drawer */}
                {showAccountPicker && (
                  <div className="p-3 rounded-2xl bg-opaline-canvas dark:bg-plum-deep/70 border border-plum-border dark:border-solar-gold/25 space-y-2 animate-fade-in">
                    <div className="flex items-center justify-between text-[11px] font-bold text-plum-royal/80 dark:text-zinc-300 pb-1.5 border-b border-plum-border/80 dark:border-white/10">
                      <span>{isAr ? 'اختر الحساب المطلوب على هذا الجهاز:' : 'Select Account on this device:'}</span>
                      <span className="text-[11px] font-mono tabular-nums text-solar-gold-ink dark:text-solar-gold">({localAccounts.length} {isAr ? 'حسابات' : 'accounts'})</span>
                    </div>

                    <div className="grid gap-1.5 max-h-48 overflow-y-auto pe-1">
                      {localAccounts.map((acc) => {
                        const isCurrent = acc.id === selectedAccountId;
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => handleSelectAccount(acc)}
                            className={`min-h-[44px] w-full p-2.5 rounded-xl text-start transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                              isCurrent
                                ? 'bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/45 text-plum-deep dark:text-solar-gold'
                                : 'bg-white dark:bg-white/[0.04] hover:bg-plum-soft/60 dark:hover:bg-white/[0.08] border border-plum-border/70 dark:border-white/10 text-plum-deep dark:text-zinc-200'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs ${
                                isCurrent
                                  ? 'bg-plum-royal text-solar-gold dark:bg-solar-gold dark:text-plum-deep'
                                  : 'bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-zinc-200'
                              }`}>
                                {acc.displayName.charAt(0)}
                              </div>
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-xs">{acc.displayName}</span>
                                  {acc.isOwner && isMasterOwnerIdentity(acc.username, acc.email) && <span className="text-[11px] text-solar-gold-ink dark:text-solar-gold font-mono">👑</span>}
                                </div>
                                <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">@{acc.username}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {acc.hasPin ? (
                                <span className="text-[11px] text-emerald-jewel dark:text-emerald-mist font-mono flex items-center gap-0.5">
                                  <span>🔑</span>
                                  <span className="hidden sm:inline">PIN</span>
                                </span>
                              ) : (
                                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono flex items-center gap-0.5">
                                  <span>🔒</span>
                                  <span className="hidden sm:inline">Password</span>
                                </span>
                              )}
                              {isCurrent && <CheckCircle2 className="w-4 h-4 text-emerald-jewel dark:text-solar-gold" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-1.5 border-t border-plum-border/80 dark:border-white/10 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          soundSynth.playTactileClick();
                          haptic.vibrateLight();
                          setAuthMode('register');
                          setShowAccountPicker(false);
                        }}
                        className="min-h-[44px] text-xs text-plum-royal dark:text-solar-gold hover:underline font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isAr ? 'إضافة / تسجيل حساب جديد' : 'Add New Account'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Toggle Mode: Password vs PIN */}
                <div className="flex items-center justify-center gap-1.5 p-1 rounded-2xl bg-plum-soft/75 dark:bg-white/[0.05] border border-plum-border dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      setIsPinMode(false);
                      setErrorMsg(null);
                    }}
                    className={`min-h-[44px] flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      !isPinMode
                        ? 'bg-white dark:bg-plum-royal text-plum-deep dark:text-solar-gold border border-plum-border dark:border-solar-gold/35 shadow-2xs'
                        : 'text-plum-royal/70 dark:text-zinc-400 hover:text-plum-deep dark:hover:text-zinc-200'
                    }`}
                  >
                    {isAr ? 'كلمة المرور' : 'Password'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      setIsPinMode(true);
                      setErrorMsg(null);
                    }}
                    className={`min-h-[44px] flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      isPinMode
                        ? 'bg-white dark:bg-plum-royal text-plum-deep dark:text-solar-gold border border-plum-border dark:border-solar-gold/35 shadow-2xs'
                        : 'text-plum-royal/70 dark:text-zinc-400 hover:text-plum-deep dark:hover:text-zinc-200'
                    }`}
                  >
                    {isAr ? 'رمز الـ PIN السريع' : 'Quick PIN'}
                  </button>
                </div>

                {!isPinMode ? (
                  <>
                    <div className="space-y-1.5">
                      <label className="block text-plum-deep dark:text-zinc-200 font-bold">
                        {isAr ? 'اسم المستخدم أو البريد الإلكتروني:' : 'Username or Email:'}
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-plum-royal/55 dark:text-zinc-400" />
                        <input
                          type="text"
                          required
                          value={loginUsername}
                          onChange={(e) => setLoginUsername(e.target.value)}
                          placeholder={isAr ? 'اسم المستخدم أو البريد الإلكتروني' : 'Username or email'}
                          className="w-full min-h-[44px] ps-9 pe-3 py-2.5 rounded-2xl bg-white dark:bg-plum-deep/80 border border-plum-border dark:border-white/15 text-plum-deep dark:text-white font-mono placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-plum-royal dark:focus:border-solar-gold focus:ring-2 focus:ring-plum-royal/20 dark:focus:ring-solar-gold/30"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-plum-deep dark:text-zinc-200 font-bold">
                        {isAr ? 'كلمة المرور:' : 'Password:'}
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-plum-royal/55 dark:text-zinc-400" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full min-h-[44px] ps-9 pe-11 py-2.5 rounded-2xl bg-white dark:bg-plum-deep/80 border border-plum-border dark:border-white/15 text-plum-deep dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-plum-royal dark:focus:border-solar-gold focus:ring-2 focus:ring-plum-royal/20 dark:focus:ring-solar-gold/30"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((p) => !p)}
                          aria-label={showPassword ? (isAr ? 'إخفاء كلمة المرور' : 'Hide password') : (isAr ? 'إظهار كلمة المرور' : 'Show password')}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center absolute end-0 top-1/2 -translate-y-1/2 text-plum-royal/60 dark:text-zinc-400 hover:text-plum-deep dark:hover:text-zinc-200 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-3 py-2">
                    <div className="text-center space-y-1">
                      <label className="block text-plum-deep dark:text-zinc-200 font-bold">
                        {isAr
                          ? `أدخل رمز الـ PIN لحساب (${selectedAccount?.displayName || loginUsername}):`
                          : `Enter Quick PIN for (${selectedAccount?.displayName || loginUsername}):`}
                      </label>
                      <p className="text-[11px] text-emerald-jewel dark:text-emerald-mist font-mono">
                        {isAr ? '🔒 مشفر بـ Salt مستقل ومحمي ضد التخمين' : '🔒 Scoped cryptographic PIN'}
                      </p>
                    </div>

                    {lockoutCooldown > 0 ? (
                      <div className="p-3.5 rounded-2xl bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/40 text-solar-gold-ink dark:text-solar-gold text-xs text-center space-y-1.5 animate-fade-in">
                        <p className="font-bold flex items-center justify-center gap-1.5 tabular-nums">
                          <span>⏳</span>
                          <span>{isAr ? `تجميد مؤقت: يرجى الانتظار (${lockoutCooldown} ثانية)` : `Cooldown: please wait (${lockoutCooldown}s)`}</span>
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            soundSynth.playTactileClick();
                            setIsPinMode(false);
                          }}
                          className="min-h-[44px] px-2 text-xs text-plum-royal dark:text-solar-gold underline font-bold cursor-pointer"
                        >
                          {isAr ? 'الدخول بكلمة المرور الرئيسية الآن' : 'Sign in with Master Password'}
                        </button>
                      </div>
                    ) : (
                      <div className="relative max-w-[200px] mx-auto">
                        <input
                          type="password"
                          dir="ltr"
                          maxLength={6}
                          autoFocus
                          required
                          disabled={lockoutCooldown > 0}
                          value={loginPin}
                          onChange={(e) => setLoginPin(e.target.value.replace(/\D/g, ''))}
                          placeholder="••••"
                          className="w-full min-h-[48px] py-3 text-center text-xl font-mono tabular-nums tracking-[0.5em] rounded-2xl bg-white dark:bg-plum-deep/80 border-2 border-plum-royal/40 dark:border-solar-gold/45 text-plum-deep dark:text-solar-gold focus:border-plum-royal dark:focus:border-solar-gold focus:ring-2 focus:ring-plum-royal/20 dark:focus:ring-solar-gold/30 disabled:opacity-40"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Remember me toggle */}
                <div className="flex items-center justify-between pt-1">
                  <label className="min-h-[44px] flex items-center gap-2 text-zinc-600 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-plum-border dark:border-white/25 bg-white dark:bg-plum-deep text-plum-royal dark:text-solar-gold accent-plum-royal dark:accent-solar-gold"
                    />
                    <span>{isAr ? 'تذكر تسجيل دخولي على هذا الجهاز' : 'Remember me on this device'}</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[48px] py-3.5 px-4 rounded-full bg-plum-royal hover:bg-plum-deep text-white dark:bg-solar-gold dark:hover:bg-solar-gold/90 dark:text-plum-deep font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all transform active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  <span>{isAr ? 'دخول آمن وفك القفل' : 'Unlock Workspace'}</span>
                  <ArrowIcon className="w-4 h-4" />
                </button>

                <div className="text-center pt-1 flex flex-col items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      setAuthMode('register');
                      setErrorMsg(null);
                    }}
                    className="min-h-[44px] px-2 text-xs text-plum-royal dark:text-solar-gold hover:underline font-bold cursor-pointer"
                  >
                    {isAr ? 'ليس لديك حساب؟ أنشئ حساباً جديداً الآن بضغطة زر' : "Don't have an account? Sign up now"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      setResetConfirmStep(1);
                      setShowResetDialog(true);
                    }}
                    className="min-h-[44px] px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:text-plum-royal dark:hover:text-solar-gold transition-colors cursor-pointer rounded-xl"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {isAr
                        ? 'نسيت كلمة المرور / إعادة ضبط الحساب المحلي؟'
                        : 'Forgot password / Reset local account?'}
                    </span>
                  </button>
                </div>
              </form>
            )}

            {/* Security badge footer */}
            <div className="pt-3.5 border-t border-plum-border/80 dark:border-white/10 text-center">
              <span className="text-[11px] text-zinc-600 dark:text-zinc-400 flex items-center justify-center gap-1.5 font-medium">
                <Lock className="w-3.5 h-3.5 text-emerald-jewel dark:text-emerald-mist shrink-0" />
                <span>
                  {isAr
                    ? 'تشفير محلي صارم SHA-256 لا ينقل أي كلمة سر لأي خادم خارجي'
                    : 'Zero-knowledge SHA-256 local cryptographic hashing'}
                </span>
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* Safe Local Account Reset Confirmation Dialog (2-step explicit confirmation) */}
      <AdaptiveSheetModal
        isOpen={showResetDialog}
        onClose={handleCloseResetDialog}
        title={isAr ? 'إعادة ضبط الحساب المحلي' : 'Reset Local Account'}
        subtitle={
          isAr
            ? 'إزالة قفل الحساب المحلي والعودة لإنشاء حساب جديد'
            : 'Clear local account lock and return to Sign Up'
        }
        maxWidthClassName="max-w-md"
        backHandlerId="auth-local-reset-dialog"
      >
        <div dir={isRTL ? 'rtl' : 'ltr'} className="space-y-4 text-sm leading-relaxed">
          {resetConfirmStep === 1 ? (
            <>
              <div className="p-3.5 rounded-2xl bg-solar-gold-soft/85 dark:bg-solar-gold/15 border border-solar-gold/35 text-plum-deep dark:text-zinc-100 flex items-start gap-3">
                <AlertTriangle
                  className="w-5 h-5 text-solar-gold-ink dark:text-solar-gold shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1.5 text-xs leading-relaxed">
                  <p className="font-bold text-plum-deep dark:text-solar-gold">
                    {isAr
                      ? 'لا يمكن استرجاع كلمة المرور لأن التشفير محلي بالكامل'
                      : 'Passwords cannot be recovered because encryption is strictly local'}
                  </p>
                  <p className="text-zinc-700 dark:text-zinc-300">
                    {isAr
                      ? 'إعادة الضبط تزيل بيانات قفل الحساب المحلي والجلسة على هذا الجهاز وتعيدك مباشرة إلى شاشة إنشاء حساب جديد. يرجى الانتباه أن مسح البيانات المحلية يزيل السجلات المحلية غير المنسوخة احتياطياً عند البدء من جديد.'
                      : 'Resetting clears your local account credentials and session on this device and returns you straight to the Sign Up screen. Please note that clearing local data removes unbacked-up local records.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCloseResetDialog}
                  className="min-h-[44px] px-4 py-2.5 rounded-full bg-plum-soft/80 dark:bg-white/10 hover:bg-plum-soft dark:hover:bg-white/15 text-plum-deep dark:text-zinc-100 text-xs font-bold transition-colors cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    setResetConfirmStep(2);
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-full bg-plum-royal hover:bg-plum-deep text-white dark:bg-solar-gold dark:hover:bg-solar-gold/90 dark:text-plum-deep text-xs font-bold transition-colors cursor-pointer"
                >
                  {isAr ? 'متابعة إعادة الضبط' : 'Continue to Reset'}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/45 border border-rose-200 dark:border-rose-500/35 text-rose-950 dark:text-rose-100 flex items-start gap-3">
                <AlertTriangle
                  className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1.5 text-xs leading-relaxed">
                  <p className="font-bold">
                    {isAr ? 'تأكيد نهائي قبل المتابعة' : 'Final confirmation before proceeding'}
                  </p>
                  <p className="text-rose-800 dark:text-rose-200">
                    {isAr
                      ? 'سيتم مسح الحساب المحلي والجلسة الحالية على هذا الجهاز فقط، والانتقال فوراً إلى شاشة إنشاء حساب جديد.'
                      : 'Only local account credentials and the current session on this device will be cleared, returning you immediately to Sign Up.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={isResettingAccount}
                  onClick={() => {
                    soundSynth.playTactileClick();
                    setResetConfirmStep(1);
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-full bg-plum-soft/80 dark:bg-white/10 hover:bg-plum-soft dark:hover:bg-white/15 text-plum-deep dark:text-zinc-100 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isAr ? 'تراجع' : 'Go Back'}
                </button>
                <button
                  type="button"
                  disabled={isResettingAccount}
                  onClick={() => {
                    void handleConfirmLocalAccountReset();
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-full bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isResettingAccount
                    ? isAr
                      ? 'جاري إعادة الضبط...'
                      : 'Resetting...'
                    : isAr
                    ? 'تأكيد إعادة ضبط الحساب المحلي'
                    : 'Confirm Local Account Reset'}
                </button>
              </div>
            </>
          )}
        </div>
      </AdaptiveSheetModal>

      {/* Footer */}
      <footer className="relative z-10 w-full text-center py-3 text-[11px] text-zinc-600 dark:text-zinc-400 space-y-1">
        <div>
          <span>{isAr ? 'كافة الحقوق محفوظة © 2026 لمؤسسة ' : 'All Rights Reserved © 2026 '}</span>
          <a
            href="https://fikradm.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-plum-royal dark:text-solar-gold font-bold hover:underline"
          >
            فكرة دي إم (FikraDM.com)
          </a>
        </div>
        <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
          {isAr
            ? 'مِضمار • رفيق يومك للصلوات والتركيز والعادات'
            : 'Midmar • Your Daily Companion for Prayers, Focus & Habits'}
        </div>
      </footer>
    </div>
  );
};
