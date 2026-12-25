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
  const [gpsError, setGpsError] = useState<string | null>(null);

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
      setGpsError('خاصية تحديد الموقع الجغرافي غير مدعومة في متصفحك.');
      return;
    }

    setIsLocatingGps(true);
    setGpsError(null);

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
        setGpsError(`تعذر الحصول على الموقع: ${errorDetail}`);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-2.5 sm:p-4 animate-fade-in">
      {/* Backdrop - Click outside to close */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm cursor-pointer"
        onClick={() => {
          soundSynth.playTactileClick();
          haptic.vibrateLight();
          onClose();
        }}
      />
      <div
        className="relative z-10 w-full sm:max-w-xl modal-surface rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden max-h-[90dvh] flex flex-col"
        dir="rtl"
      >
        {/* Mobile Pull Handle */}
        <div className="w-full flex justify-center pt-3 pb-1 sm:hidden celestial-obsidian-stage border-b-0">
          <div className="w-12 h-1.5 bg-white/30 rounded-full" />
        </div>

        {/* Modal Header */}
        <div className="px-6 py-4 celestial-obsidian-stage border-b border-white/10 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 shadow-inner">
              <MapPin className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">
                إعدادات القبلة، المواقيت وصوت الأذان
              </h3>
              <p className="text-[11px] text-slate-300">
                حساب فلكي دقيق وخيارات التنبيهات والأذان لمختلف المؤذنين
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="إغلاق"
            className="touch-target p-2 rounded-full bg-white/10 text-slate-300 hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-6 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 bg-slate-50/50 dark:bg-slate-800/40">
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              setActiveTab('location');
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'location'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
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
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'adhan'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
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
              <div className="p-4 rounded-2xl bento-3d-amber space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                      {adhanEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        تشغيل صوت الأذان عند دخول الفريضة
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        يمكنك إيقافه لمنع الإحراج في بيئات العمل والأماكن العامة
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleUpdateAdhanSettings({ adhanEnabled: !adhanEnabled })}
                    className={`w-12 h-6.5 rounded-full transition-colors p-1 cursor-pointer flex items-center ${
                      adhanEnabled ? 'bg-amber-500 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                    }`}
                  >
                    <div className="w-4.5 h-4.5 rounded-full bg-white shadow-md" />
                  </button>
                </div>
              </div>

              {/* 10-Minute Pre-Prayer Reminder */}
              <div className="p-4 rounded-2xl surface-card-3d space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                      <BellRing className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        تنبيه اقتراب الصلاة المسبق (للاستعداد والوضوء)
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        إشعار ورنين هادئ قبل الأذان لإدراك تكبيرة الإحرام
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleUpdateAdhanSettings({ prePrayerAlertEnabled: !prePrayerAlert })}
                    className={`w-12 h-6.5 rounded-full transition-colors p-1 cursor-pointer flex items-center ${
                      prePrayerAlert ? 'bg-emerald-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                    }`}
                  >
                    <div className="w-4.5 h-4.5 rounded-full bg-white shadow-md" />
                  </button>
                </div>

                {prePrayerAlert && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700 dark:text-slate-300">وقت التنبيه قبل الأذان:</span>
                    <div className="flex items-center gap-1.5">
                      {[5, 10, 15].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => handleUpdateAdhanSettings({ prePrayerAlertMinutes: mins })}
                          className={`px-3 py-1 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${
                            prePrayerMins === mins
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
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
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                      اختر صوت المؤذن المفضل:
                    </label>
                    <span className="text-[10px] text-amber-500 font-bold">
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
                          className={`p-3 rounded-2xl transition-all flex items-center justify-between gap-3 cursor-pointer ${
                            isSelected
                              ? 'bento-3d-amber ring-2 ring-amber-500/30'
                              : 'surface-card-3d hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <span className="text-xl">{m.icon}</span>
                            <div className="truncate">
                              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {m.nameAr}
                              </p>
                              <span className="text-[10px] text-amber-500 font-mono">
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
                            className={`p-2 rounded-xl border flex items-center gap-1 text-[11px] font-bold shrink-0 transition-colors cursor-pointer ${
                              isThisPlaying
                                ? 'bg-amber-500 text-black border-amber-400'
                                : 'bg-slate-100 dark:bg-slate-700/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-600'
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
                <div className="p-4 rounded-2xl bento-3d-mint space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <BellRing className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-emerald-950 dark:text-emerald-200">
                        الرنين الروحي النبوي البديل للصلاة (مفعّل تلقائياً)
                      </h4>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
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
                              ? 'bg-emerald-500/10 border-emerald-500 shadow-xs'
                              : 'bg-white dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <span className="text-xl">📿</span>
                            <div className="truncate">
                              <div className="flex items-center gap-1.5">
                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {chime.nameAr}
                                </p>
                                {chime.isDefault && (
                                  <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-emerald-500/20 text-emerald-400 font-bold">
                                    الموصى به
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">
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
                            className={`p-2 rounded-xl border flex items-center gap-1 text-[11px] font-bold shrink-0 transition-colors cursor-pointer ${
                              isPlaying
                                ? 'bg-emerald-500 text-black border-emerald-400 shadow-md animate-pulse'
                                : 'bg-slate-100 dark:bg-slate-700/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-600'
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
                  className="w-full p-3.5 rounded-2xl bento-3d-amber hover:border-amber-500/60 transition-all flex items-center justify-between gap-3 text-right cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-500 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/30 group-hover:scale-105 transition-transform">
                      <Headphones className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          تخصيص جميع نغمات التطبيق الإدراكية
                        </p>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0">
                          نظام كامل 🎧
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">
                        نغمات خاصة ومميزة لإتمام السبرنتات، انتهاء الاستراحة، الأوراد، الماء، والشعلة
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400 shrink-0">
                    فتح الإعدادات ←
                  </span>
                </button>
              </div>
            </div>
          ) : (
            /* LOCATION, GPS & QIBLA SETTINGS (ORIGINAL TAB) */
            <>
          {/* How dynamic calculation works banner */}
          <div className="p-3.5 rounded-2xl bento-3d-sky text-xs text-sky-900 dark:text-sky-200 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-sky-800 dark:text-sky-300">
              <Info className="w-4 h-4 text-sky-600" />
              <span>كيف تعمل مواقيت الصلاة والإشعارات في مضمار؟</span>
            </div>
            <p className="text-[11px] leading-relaxed text-sky-800/90 dark:text-sky-300/90">
              يتم حساب مواقيت الصلاة فلكياً يومياً بناءً على تاريخ اليوم وإحداثيات موقعك بدقة متناهية. ثم يقوم النظام بجدولة الإشعارات تلقائياً:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1 text-[10px] font-bold text-center">
              <span className="p-1.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-sky-200 dark:border-sky-800">
                🕌 وقت الأذان (0د)
              </span>
              <span className="p-1.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-sky-200 dark:border-sky-800">
                ⏳ بعد ربع ساعة (+15د)
              </span>
              <span className="p-1.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-sky-200 dark:border-sky-800">
                🤍 بعد نصف ساعة (+30د)
              </span>
              <span className="p-1.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-sky-200 dark:border-sky-800 text-emerald-600 dark:text-emerald-400">
                🕌 الجمعة (+120د)
              </span>
            </div>
          </div>

          {/* Interactive 3D Qibla Globe (lazy WebGL ~6KB, arc to Makkah) */}
          <div className="rounded-3xl bg-habit-obsidian border border-emerald-500/20 p-3 flex flex-col items-center gap-1.5">
            <Suspense
              fallback={
                <div className="w-[168px] h-[168px] rounded-full bg-emerald-950/50 border border-emerald-500/20 animate-pulse" />
              }
            >
              <QiblaGlobe latitude={currentLat} longitude={currentLng} size={168} dark />
            </Suspense>
            <span className="text-[11px] font-bold text-amber-300">
              اتجاه القبلة نحو مكة المكرمة
            </span>
          </div>

          {/* 1-Tap GPS Auto Detection */}
          <div>
            <button
              onClick={handleUseGps}
              disabled={isLocatingGps}
              className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition-all transform active:scale-98 disabled:opacity-50 cursor-pointer"
            >
              <Compass className={`w-4 h-4 ${isLocatingGps ? 'animate-spin' : ''}`} />
              <span>
                {isLocatingGps
                  ? 'جارٍ جلب إحداثيات موقعك عبر GPS...'
                  : '📍 تحديد موقعي الحالي عبر GPS (بنقرة واحدة)'}
              </span>
            </button>
            {gpsError && (
              <p className="text-[11px] text-rose-500 font-bold mt-1.5 text-center">
                {gpsError}
              </p>
            )}
          </div>

          {/* Qibla Direction Realtime Geodesic Card */}
          <div className="p-3.5 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center border border-emerald-300 dark:border-emerald-700 shadow-inner">
                <Compass
                  className="w-5 h-5 text-emerald-600 dark:text-emerald-400 transition-transform duration-700 ease-out"
                  style={{ transform: `rotate(${qiblaAngle}deg)` }}
                />
                <div className="absolute -top-1 text-[8px] font-black text-rose-500">N</div>
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    اتجاه القبلة الشريفة (الكعبة المشرفة)
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 font-mono font-bold">
                    {qiblaAngle}°
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  انحراف {qiblaAngle}° في اتجاه عقارب الساعة عن الشمال الجغرافي
                </p>
              </div>
            </div>
            <div className="text-right text-xs font-bold text-emerald-700 dark:text-emerald-300">
              🕋 مكة المكرمة
            </div>
          </div>

          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="ابحث عن دولتك أو مدينتك (مثال: القاهرة، الرياض، دبي، لندن)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pr-10 pl-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Preset Cities Grid */}
          <div className="space-y-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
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
                    className={`flex items-center justify-between p-2.5 rounded-xl border text-right transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-600 text-emerald-900 dark:text-emerald-200 font-bold ring-1 ring-emerald-500'
                        : 'bg-white dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <Globe2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="text-xs truncate">{city.nameAr}</span>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Calculation Method Selector */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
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
                    className={`w-full p-2 rounded-xl border text-right text-xs transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-900 dark:text-amber-200 font-bold'
                        : 'bg-slate-50 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <span>{m.nameAr}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {currentLoc?.city
              ? `الموقع المعتمد: ${PRESET_CITIES.find((c) => c.id === currentLoc.city)?.nameAr || currentLoc.city}`
              : `الموقع الافتراضي (حسب المنطقة الزمنية): ${fallbackCity.nameAr}`}
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-white text-xs font-bold transition-colors cursor-pointer"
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
