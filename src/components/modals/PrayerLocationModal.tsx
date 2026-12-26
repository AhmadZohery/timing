import React, { Suspense, useState, useMemo, useEffect } from 'react';
import { lazyWithRetry } from '../../utils/lazyWithRetry';

const QiblaGlobe = lazyWithRetry(
  () => import('../../ui/QiblaGlobe').then((m) => ({ default: m.QiblaGlobe })),
  'QiblaGlobe'
);
import {
  MapPin,
  Compass,
  Search,
  Check,
  X,
  Info,
  Globe2,
  Volume2,
  VolumeX,
  BellRing,
  Play,
  Pause,
  Headphones,
} from 'lucide-react';
import { db } from '../../db/db';
import type { UserState, PrayerLocationConfig, PrayerAudioSettings } from '../../types';
import {
  PRESET_CITIES,
  CALCULATION_METHODS,
  detectDefaultCityFromTimezone,
  calculateQiblaDirection,
  resolveLocationFromCoordinates,
  type PresetCity,
  MUADHIN_OPTIONS,
} from '../../utils/prayerCalculator';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { NotificationSoundsModal } from './NotificationSoundsModal';
import { notify } from '../../ui/toast';

export { MUADHIN_OPTIONS };

export interface PrayerLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  userState?: UserState;
  onLocationUpdated?: (cityTitle: string) => void;
}

export const PrayerLocationModal: React.FC<PrayerLocationModalProps> = ({
  isOpen,
  onClose,
  userState,
  onLocationUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<'location' | 'adhan'>('location');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLocatingGps, setIsLocatingGps] = useState(false);

  // Adhan state
  const prayerAudio = userState?.settings?.prayerAudioSettings || {
    adhanEnabled: false,
    adhanUserExplicitlyOptedIn: false,
    muadhin: 'makkah',
    chimeWhenDisabled: 'rast_minaret',
    prePrayerAlertEnabled: true,
    prePrayerAlertMinutes: 10,
  };
  const [adhanEnabled, setAdhanEnabled] = useState(
    Boolean(prayerAudio.adhanEnabled && prayerAudio.adhanUserExplicitlyOptedIn)
  );
  const [selectedMuadhin, setSelectedMuadhin] = useState(prayerAudio.muadhin || 'makkah');
  const [selectedChime, setSelectedChime] = useState(prayerAudio.chimeWhenDisabled || 'rast_minaret');
  const [prePrayerAlert, setPrePrayerAlert] = useState(prayerAudio.prePrayerAlertEnabled ?? true);
  const [prePrayerMins, setPrePrayerMins] = useState(prayerAudio.prePrayerAlertMinutes || 10);

  const [previewAudio, setPreviewAudio] = useState<HTMLAudioElement | null>(null);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [activeChimePreview, setActiveChimePreview] = useState<string | null>(null);
  const [isSoundTonesModalOpen, setIsSoundTonesModalOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (previewAudio) {
        previewAudio.pause();
      }
    };
  }, [previewAudio]);

  const togglePlayPreview = (url: string) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    if (isPlayingPreview && previewAudio) {
      previewAudio.pause();
      previewAudio.currentTime = 0;
      setIsPlayingPreview(false);
      return;
    }
    if (previewAudio) {
      previewAudio.pause();
    }
    const aud = new Audio(url);
    aud.volume = 0.85;
    aud.play().catch(() => {});
    aud.onended = () => setIsPlayingPreview(false);
    setPreviewAudio(aud);
    setIsPlayingPreview(true);
  };

  const togglePlayChimePreview = (chimeId: string) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    if (activeChimePreview === chimeId) {
      setActiveChimePreview(null);
      return;
    }
    if (previewAudio) {
      previewAudio.pause();
      setIsPlayingPreview(false);
    }
    setActiveChimePreview(chimeId);
    soundSynth.playPrayerSpiritualChime(chimeId);
    setTimeout(() => {
      setActiveChimePreview((curr) => (curr === chimeId ? null : curr));
    }, 2400);
  };

  const handleUpdateAdhanSettings = async (partial: Partial<PrayerAudioSettings>) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    if (partial.adhanEnabled === false) {
      soundSynth.stopAthanAudio();
    }
    const nextAdhanEnabled = partial.adhanEnabled !== undefined ? partial.adhanEnabled : adhanEnabled;
    const updated: PrayerAudioSettings = {
      adhanEnabled: nextAdhanEnabled,
      adhanUserExplicitlyOptedIn: nextAdhanEnabled,
      muadhin: selectedMuadhin,
      chimeWhenDisabled: selectedChime,
      prePrayerAlertEnabled: prePrayerAlert,
      prePrayerAlertMinutes: prePrayerMins,
      ...partial,
      ...(partial.adhanEnabled !== undefined
        ? { adhanUserExplicitlyOptedIn: Boolean(partial.adhanEnabled) }
        : {}),
    };
    if (partial.adhanEnabled !== undefined) setAdhanEnabled(partial.adhanEnabled);
    if (partial.muadhin !== undefined) setSelectedMuadhin(partial.muadhin);
    if (partial.chimeWhenDisabled !== undefined) setSelectedChime(partial.chimeWhenDisabled);
    if (partial.prePrayerAlertEnabled !== undefined) setPrePrayerAlert(partial.prePrayerAlertEnabled);
    if (partial.prePrayerAlertMinutes !== undefined) setPrePrayerMins(partial.prePrayerAlertMinutes);

    if (userState) {
      await db.user_state.update(userState.id, {
        'settings.prayerAudioSettings': updated,
      });
    }
  };

  const fallbackCity = detectDefaultCityFromTimezone();
  const currentLoc = userState?.settings?.prayerLocation;
  const activeCityId = currentLoc?.city || fallbackCity.id;
  const activeMethod = currentLoc?.calculationMethod || fallbackCity.defaultMethod;
  const currentLat = currentLoc?.latitude ?? fallbackCity.lat;
  const currentLng = currentLoc?.longitude ?? fallbackCity.lng;
  const qiblaAngle = useMemo(() => calculateQiblaDirection(currentLat, currentLng), [currentLat, currentLng]);

  if (!isOpen) return null;

  const filteredCities = PRESET_CITIES.filter(
    (c) =>
      c.nameAr.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.nameEn.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSelectCity = async (city: PresetCity) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    const config: PrayerLocationConfig = {
      city: city.id,
      latitude: city.lat,
      longitude: city.lng,
      calculationMethod: city.defaultMethod,
    };

    if (userState) {
      await db.user_state.update(userState.id, {
        'settings.prayerLocation': config,
      });
    }

    soundSynth.playCompletionChime();
    if (onLocationUpdated) {
      onLocationUpdated(city.nameAr);
    }
    onClose();
  };

  const handleSelectMethod = async (methodId: PrayerLocationConfig['calculationMethod']) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    if (userState && currentLoc) {
      await db.user_state.update(userState.id, {
        'settings.prayerLocation.calculationMethod': methodId,
      });
    }
  };

  const handleUseGps = () => {
    if (!('geolocation' in navigator)) {
      notify.error('خاصية تحديد الموقع الجغرافي غير مدعومة في متصفحك.');
      return;
    }

    setIsLocatingGps(true);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const resolved = resolveLocationFromCoordinates(latitude, longitude);

        if (userState) {
          await db.user_state.update(userState.id, {
            'settings.prayerLocation': resolved.config,
          });
        }

        setIsLocatingGps(false);
        soundSynth.playCompletionChime();
        haptic.vibrateSprintCelebration();

        if (onLocationUpdated) {
          onLocationUpdated(resolved.displayLabelAr);
        }
        onClose();
      },
      (err) => {
        setIsLocatingGps(false);
        const errorDetail =
          err.code === 1
            ? 'تم رفض إذن الموقع. يمكنك اختيار مدينتك من القائمة أدناه.'
            : err.message;
        notify.error(`تعذر الحصول على الموقع: ${errorDetail}`);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="إعدادات القبلة، المواقيت وصوت الأذان"
      className="fixed inset-0 z-[90] flex items-center justify-center p-2.5 sm:p-4 animate-fade-in"
    >
      {/* Backdrop - Click outside to close */}
      <div
        className="fixed inset-0 bg-plum-deep/65 backdrop-blur-sm cursor-pointer"
        onClick={() => {
          soundSynth.playTactileClick();
          haptic.vibrateLight();
          onClose();
        }}
      />
      <div
        className="relative z-10 w-full sm:max-w-xl bg-opaline-canvas dark:bg-zinc-950 rounded-[28px] shadow-2xl border border-plum-border/80 dark:border-white/10 overflow-hidden max-h-[90dvh] flex flex-col"
        dir="rtl"
      >
        {/* Mobile Pull Handle */}
        <div className="w-full flex justify-center pt-3 pb-1 sm:hidden plum-cockpit border-0">
          <div className="w-12 h-1.5 bg-white/30 rounded-full" />
        </div>

        {/* Modal Header (Edition 3 Plum Cockpit) */}
        <div className="px-6 py-4 plum-cockpit border-0 border-b border-solar-gold/25 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-solar-gold/20 text-solar-gold border border-solar-gold/35 shadow-inner">
              <MapPin className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">
                إعدادات القبلة، المواقيت وصوت الأذان
              </h3>
              <p className="text-[11px] text-white/75">
                حساب فلكي دقيق وخيارات التنبيهات والأذان لمختلف المؤذنين
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="touch-target w-11 h-11 rounded-full bg-white/10 text-white hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-6 pt-3 pb-2.5 border-b border-plum-border/70 dark:border-white/10 flex items-center gap-2 bg-plum-soft/45 dark:bg-plum-deep/40">
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              setActiveTab('location');
            }}
            className={`min-h-[44px] flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'location'
                ? 'bg-emerald-jewel text-white shadow-sm'
                : 'text-plum-deep dark:text-zinc-300 hover:bg-plum-soft dark:hover:bg-white/10'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>الموقع والقبلة</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              setActiveTab('adhan');
            }}
            className={`min-h-[44px] flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'adhan'
                ? 'bg-plum-royal text-white shadow-sm'
                : 'text-plum-deep dark:text-zinc-300 hover:bg-plum-soft dark:hover:bg-white/10'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>صوت الأذان والتنبيه المسبق</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {activeTab === 'adhan' ? (
            /* ADHAN & PRE-PRAYER NOTIFICATION SETTINGS */
            <div className="space-y-5 animate-fade-in">
              {/* Adhan Toggle Card */}
              <div className="p-4 rounded-2xl opaline-glass bg-solar-gold-soft/75 dark:bg-solar-gold/12 border-solar-gold/30 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold flex items-center justify-center shrink-0">
                      {adhanEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-white">
                        تشغيل صوت الأذان عند دخول الفريضة
                      </h4>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                        يمكنك إيقافه لمنع الإحراج في بيئات العمل والأماكن العامة
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label="تبديل صوت الأذان"
                    onClick={() => handleUpdateAdhanSettings({ adhanEnabled: !adhanEnabled })}
                    className={`touch-target w-12 h-6.5 rounded-full transition-colors p-1 cursor-pointer flex items-center shrink-0 ${
                      adhanEnabled ? 'bg-solar-gold justify-end' : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
                    }`}
                  >
                    <div className="w-4.5 h-4.5 rounded-full bg-white shadow-md" />
                  </button>
                </div>
              </div>

              {/* 10-Minute Pre-Prayer Reminder */}
              <div className="p-4 rounded-2xl opaline-glass space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist flex items-center justify-center shrink-0">
                      <BellRing className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-white">
                        تنبيه اقتراب الصلاة المسبق (للاستعداد والوضوء)
                      </h4>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                        إشعار ورنين هادئ قبل الأذان لإدراك تكبيرة الإحرام
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label="تبديل التنبيه المسبق"
                    onClick={() => handleUpdateAdhanSettings({ prePrayerAlertEnabled: !prePrayerAlert })}
                    className={`touch-target w-12 h-6.5 rounded-full transition-colors p-1 cursor-pointer flex items-center shrink-0 ${
                      prePrayerAlert ? 'bg-emerald-jewel justify-end' : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
                    }`}
                  >
                    <div className="w-4.5 h-4.5 rounded-full bg-white shadow-md" />
                  </button>
                </div>

                {prePrayerAlert && (
                  <div className="pt-2 border-t border-plum-border/60 dark:border-white/10 flex items-center justify-between text-xs gap-2">
                    <span className="font-bold text-plum-deep dark:text-zinc-300">وقت التنبيه قبل الأذان:</span>
                    <div className="flex items-center gap-1.5">
                      {[5, 10, 15].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => handleUpdateAdhanSettings({ prePrayerAlertMinutes: mins })}
                          className={`touch-target-y px-3 py-1.5 rounded-xl text-xs font-mono font-bold tabular-nums transition-all cursor-pointer ${
                            prePrayerMins === mins
                              ? 'bg-emerald-jewel text-white shadow-xs'
                              : 'bg-plum-soft/75 dark:bg-zinc-800 text-plum-deep dark:text-zinc-300'
                          }`}
                        >
                          {mins} دقيقة
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Muadhin Voice Selector (When Adhan is Enabled) */}
              {adhanEnabled ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-plum-deep dark:text-zinc-200">
                      اختر صوت المؤذن المفضل:
                    </label>
                    <span className="text-[11px] text-solar-gold-ink dark:text-solar-gold font-bold">
                      الافتراضي: الحرم المكي الشريف 🕋
                    </span>
                  </div>
                  <div className="space-y-2">
                    {MUADHIN_OPTIONS.map((m) => {
                      const isSelected = selectedMuadhin === m.id;
                      const isThisPlaying = isPlayingPreview && previewAudio?.src === m.audioUrl;
                      return (
                        <div
                          key={m.id}
                          onClick={() => handleUpdateAdhanSettings({ muadhin: m.id })}
                          className={`p-3 rounded-2xl transition-all flex items-center justify-between gap-3 cursor-pointer border ${
                            isSelected
                              ? 'bg-solar-gold-soft dark:bg-solar-gold/15 border-solar-gold/55 ring-1 ring-solar-gold/30'
                              : 'opaline-glass hover:border-plum-royal/35'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <span className="text-xl">{m.icon}</span>
                            <div className="truncate">
                              <p className="text-xs font-bold text-plum-deep dark:text-white truncate">
                                {m.nameAr}
                              </p>
                              <span className="text-[11px] text-solar-gold-ink dark:text-solar-gold font-mono">
                                {isSelected ? 'المؤذن المعتمد حالياً ✔' : 'انقر للاختيار'}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePlayPreview(m.audioUrl);
                            }}
                            className={`touch-target-y px-3 py-2 rounded-xl border flex items-center gap-1 text-[11px] font-bold shrink-0 transition-colors cursor-pointer ${
                              isThisPlaying
                                ? 'bg-solar-gold text-plum-deep border-solar-gold'
                                : 'bg-plum-soft/75 dark:bg-zinc-800 text-plum-deep dark:text-zinc-200 border-plum-border dark:border-white/10'
                            }`}
                          >
                            {isThisPlaying ? (
                              <>
                                <Pause className="w-3.5 h-3.5 fill-current" />
                                <span>إيقاف</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>استماع</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* Spiritual Prayer Chime Selector (Active when Full Adhan Audio is Disabled) */
                <div className="p-4 rounded-2xl opaline-glass bg-emerald-mist/75 dark:bg-emerald-jewel/20 border-emerald-jewel/30 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-jewel/15 text-emerald-jewel dark:text-emerald-mist flex items-center justify-center shrink-0">
                      <BellRing className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-emerald-jewel dark:text-emerald-mist">
                        الرنين الروحي النبوي البديل للصلاة (مفعّل تلقائياً)
                      </h4>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
                        نغمات مئذنة وقورة وخافتة بدلاً من إيقاف التنبيه بالكامل، لتذكيرك بالصلاة في بيئة العمل دون إحراج
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    {[
                      {
                        id: 'rast_minaret',
                        nameAr: 'مقام الرست النبوي الشريف (مآذن الحرمين)',
                        descAr: 'نغمات مئذنة توافقية مقدسة (D4 → G4 → A4 → D5)',
                        isDefault: true,
                      },
                      {
                        id: 'andalusian_peace',
                        nameAr: 'رنين السكينة الأندلسية (432Hz)',
                        descAr: 'تردد طبيعي دافئ مفعم بالخشوع والسكينة',
                      },
                      {
                        id: 'serenity_chime',
                        nameAr: 'رنين الخشوع والوقار الصافي',
                        descAr: 'نغمات هادئة صافية لا تقطع حبل التركيز بعنف',
                      },
                    ].map((chime) => {
                      const isSelected = selectedChime === chime.id;
                      const isPlaying = activeChimePreview === chime.id;
                      return (
                        <div
                          key={chime.id}
                          onClick={() => handleUpdateAdhanSettings({ chimeWhenDisabled: chime.id as any })}
                          className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                            isSelected
                              ? 'bg-white dark:bg-emerald-jewel/30 border-emerald-jewel shadow-xs'
                              : 'bg-white/75 dark:bg-zinc-900/60 border-plum-border/70 dark:border-white/10 hover:border-emerald-jewel/50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <span className="text-xl">📿</span>
                            <div className="truncate">
                              <div className="flex items-center gap-1.5">
                                <p className="text-xs font-bold text-plum-deep dark:text-white truncate">
                                  {chime.nameAr}
                                </p>
                                {chime.isDefault && (
                                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-mist dark:bg-emerald-jewel/40 text-emerald-jewel dark:text-emerald-mist font-bold">
                                    الموصى به
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-emerald-jewel dark:text-emerald-mist font-mono">
                                {isSelected ? 'الرنين المعتمد حالياً ✔' : chime.descAr}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePlayChimePreview(chime.id);
                            }}
                            className={`touch-target-y px-3 py-2 rounded-xl border flex items-center gap-1 text-[11px] font-bold shrink-0 transition-colors cursor-pointer ${
                              isPlaying
                                ? 'bg-emerald-jewel text-white border-emerald-jewel shadow-md animate-pulse'
                                : 'bg-plum-soft/75 dark:bg-zinc-800 text-plum-deep dark:text-zinc-200 border-plum-border dark:border-white/10'
                            }`}
                          >
                            {isPlaying ? (
                              <>
                                <Pause className="w-3.5 h-3.5 fill-current" />
                                <span>إيقاف</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>استماع</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Full Cognitive Tones Hub Entry Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    setIsSoundTonesModalOpen(true);
                  }}
                  className="w-full min-h-[44px] p-3.5 rounded-2xl opaline-glass bg-solar-gold-soft/80 dark:bg-solar-gold/12 border-solar-gold/35 hover:border-solar-gold transition-all flex items-center justify-between gap-3 text-start cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold flex items-center justify-center shrink-0 border border-solar-gold/35 group-hover:scale-105 transition-transform">
                      <Headphones className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-plum-deep dark:text-white truncate">
                          تخصيص جميع نغمات التطبيق الإدراكية
                        </p>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold shrink-0">
                          نظام كامل 🎧
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400 line-clamp-1">
                        نغمات خاصة ومميزة لإتمام السبرنتات، انتهاء الاستراحة، الأوراد، الماء، والشعلة
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-bold text-solar-gold-ink dark:text-solar-gold shrink-0">
                    فتح الإعدادات ←
                  </span>
                </button>
              </div>
            </div>
          ) : (
            /* LOCATION, GPS & QIBLA SETTINGS (ORIGINAL TAB) */
            <>
          {/* How dynamic calculation works banner */}
          <div className="p-3.5 rounded-2xl opaline-glass bg-plum-soft/75 dark:bg-plum-royal/25 border-plum-border dark:border-plum-royal/45 text-xs text-plum-deep dark:text-zinc-200 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-plum-royal dark:text-solar-gold">
              <Info className="w-4 h-4 text-plum-royal dark:text-solar-gold" />
              <span>كيف تعمل مواقيت الصلاة والإشعارات في مضمار؟</span>
            </div>
            <p className="text-[11px] leading-relaxed text-zinc-700 dark:text-zinc-300">
              يتم حساب مواقيت الصلاة فلكياً يومياً بناءً على تاريخ اليوم وإحداثيات موقعك بدقة متناهية. ثم يقوم النظام بجدولة الإشعارات تلقائياً:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1 text-[11px] font-bold text-center tabular-nums">
              <span className="p-1.5 rounded-xl bg-white/85 dark:bg-zinc-900/80 border border-plum-border dark:border-white/10">
                🕌 وقت الأذان (0د)
              </span>
              <span className="p-1.5 rounded-xl bg-white/85 dark:bg-zinc-900/80 border border-plum-border dark:border-white/10">
                ⏳ بعد ربع ساعة (+15د)
              </span>
              <span className="p-1.5 rounded-xl bg-white/85 dark:bg-zinc-900/80 border border-plum-border dark:border-white/10">
                🤍 بعد نصف ساعة (+30د)
              </span>
              <span className="p-1.5 rounded-xl bg-emerald-mist dark:bg-emerald-jewel/30 border border-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist">
                🕌 الجمعة (+120د)
              </span>
            </div>
          </div>

          {/* Interactive 3D Qibla Globe (lazy WebGL ~6KB, arc to Makkah) */}
          <div className="rounded-3xl plum-cockpit p-3.5 flex flex-col items-center gap-1.5">
            <Suspense
              fallback={
                <div className="w-[168px] h-[168px] rounded-full bg-plum-deep/60 border border-solar-gold/25 animate-pulse" />
              }
            >
              <QiblaGlobe latitude={currentLat} longitude={currentLng} size={168} dark />
            </Suspense>
            <span className="text-[11px] font-bold text-solar-gold">
              اتجاه القبلة نحو مكة المكرمة
            </span>
          </div>

          {/* 1-Tap GPS Auto Detection */}
          <div>
            <button
              type="button"
              onClick={handleUseGps}
              disabled={isLocatingGps}
              className="w-full min-h-[44px] py-3 px-4 rounded-2xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all transform active:scale-98 disabled:opacity-50 cursor-pointer"
            >
              <Compass className={`w-4 h-4 ${isLocatingGps ? 'animate-spin' : ''}`} />
              <span>
                {isLocatingGps
                  ? 'جارٍ جلب إحداثيات موقعك عبر GPS...'
                  : '📍 تحديد موقعي الحالي عبر GPS (بنقرة واحدة)'}
              </span>
            </button>
          </div>

          {/* Qibla Direction Realtime Geodesic Card */}
          <div className="p-3.5 rounded-2xl opaline-glass bg-emerald-mist/75 dark:bg-emerald-jewel/20 border-emerald-jewel/30 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="relative w-10 h-10 rounded-full bg-white dark:bg-emerald-jewel/30 flex items-center justify-center border border-emerald-jewel/35 shadow-inner shrink-0">
                <Compass
                  className="w-5 h-5 text-emerald-jewel dark:text-emerald-mist transition-transform duration-700 ease-out"
                  style={{ transform: `rotate(${qiblaAngle}deg)` }}
                />
                <div className="absolute -top-1 text-[11px] font-bold text-solar-gold-ink dark:text-solar-gold">N</div>
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-plum-deep dark:text-zinc-100">
                    اتجاه القبلة الشريفة (الكعبة المشرفة)
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-jewel text-white font-mono font-bold tabular-nums">
                    <bdi dir="ltr">{qiblaAngle}°</bdi>
                  </span>
                </div>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-300 tabular-nums">
                  انحراف <bdi dir="ltr">{qiblaAngle}°</bdi> في اتجاه عقارب الساعة عن الشمال الجغرافي
                </p>
              </div>
            </div>
            <div className="text-end text-xs font-bold text-emerald-jewel dark:text-emerald-mist shrink-0">
              🕋 مكة المكرمة
            </div>
          </div>

          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              placeholder="ابحث عن دولتك أو مدينتك (مثال: القاهرة، الرياض، دبي، لندن)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] ps-10 pe-4 py-2.5 bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/15 rounded-2xl text-xs text-zinc-900 dark:text-white focus:border-emerald-jewel"
            />
          </div>

          {/* Preset Cities Grid */}
          <div className="space-y-2">
            <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 block">
              عواصم ومدن كبرى شائعة:
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {filteredCities.map((city) => {
                const isSelected = activeCityId === city.id;
                return (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => handleSelectCity(city)}
                    className={`min-h-[44px] flex items-center justify-between p-2.5 rounded-xl border text-start transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-mist dark:bg-emerald-jewel/30 border-emerald-jewel text-emerald-jewel dark:text-emerald-mist font-bold ring-1 ring-emerald-jewel/40'
                        : 'opaline-glass text-zinc-700 dark:text-zinc-300 hover:border-plum-royal/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <Globe2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span className="text-xs truncate">{city.nameAr}</span>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-emerald-jewel dark:text-emerald-mist shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Calculation Method Selector */}
          <div className="space-y-2 pt-2 border-t border-plum-border/70 dark:border-white/10">
            <label className="block text-xs font-bold text-plum-deep dark:text-zinc-300">
              طريقة الحساب الفلكي المعتمدة:
            </label>
            <div className="space-y-1.5">
              {CALCULATION_METHODS.map((m) => {
                const isSelected = activeMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMethod(m.id)}
                    className={`min-h-[44px] w-full px-3 py-2 rounded-xl border text-start text-xs transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-solar-gold-soft dark:bg-solar-gold/18 border-solar-gold text-solar-gold-ink dark:text-solar-gold font-bold'
                        : 'opaline-glass text-zinc-700 dark:text-zinc-300 hover:border-plum-royal/35'
                    }`}
                  >
                    <span>{m.nameAr}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-plum-soft/45 dark:bg-plum-deep/40 border-t border-plum-border/70 dark:border-white/10 flex items-center justify-between gap-2">
          <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
            {currentLoc?.city
              ? `الموقع المعتمد: ${PRESET_CITIES.find((c) => c.id === currentLoc.city)?.nameAr || currentLoc.city}`
              : `الموقع الافتراضي (حسب المنطقة الزمنية): ${fallbackCity.nameAr}`}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-plum-royal hover:bg-plum-deep dark:bg-white/10 dark:hover:bg-white/20 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            إغلاق
          </button>
        </div>

        {/* Cognitive Notification Tones Customization Modal */}
        <NotificationSoundsModal
          isOpen={isSoundTonesModalOpen}
          onClose={() => setIsSoundTonesModalOpen(false)}
          userState={userState}
        />
      </div>
    </div>
  );
};
