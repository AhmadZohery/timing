import React, { useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Maximize2,
  X,
  Radio,
  Loader2,
} from 'lucide-react';
import {
  gymFaithAudio,
  shallowEqual,
  useAudioProgress,
  useAudioState,
} from '../../services/gymFaithAudioService';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';
import { formatAudioProgressLabel } from '../../utils/audioTime';

const selectIsLiveStream = (s: { isLiveStream: boolean }) => s.isLiveStream;

const WAVE_BARS: ReadonlyArray<{ heightClass: string; duration: string; delay: string }> = [
  { heightClass: 'h-3', duration: '680ms', delay: '-120ms' },
  { heightClass: 'h-4', duration: '540ms', delay: '-380ms' },
  { heightClass: 'h-3.5', duration: '760ms', delay: '-240ms' },
  { heightClass: 'h-2.5', duration: '620ms', delay: '-480ms' },
];

const CapsuleProgressBar: React.FC = () => {
  const { currentTime, duration } = useAudioProgress();
  const isLive = useAudioState(selectIsLiveStream);
  if (isLive || !Number.isFinite(duration) || duration <= 0) return null;
  return (
    <div className="w-full bg-white/15 h-1.5 rounded-full overflow-hidden" dir="ltr">
      <div
        className="h-full bg-solar-gold transition-all duration-300 rounded-full"
        style={{
          width: `${Math.min(100, (currentTime / duration) * 100)}%`,
        }}
      />
    </div>
  );
};

const CapsuleProgressTime: React.FC<{ isAr: boolean }> = ({ isAr }) => {
  const { currentTime, duration } = useAudioProgress();
  const isLive = useAudioState(selectIsLiveStream);
  const label = formatAudioProgressLabel(currentTime, duration, isLive, isAr);
  if (!label) return null;
  if (isLive) {
    return (
      <span className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/35 text-rose-200 text-[11px] font-semibold">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-400" aria-hidden="true" />
        {label}
      </span>
    );
  }
  return (
    <span className="shrink-0 font-mono text-[11px] text-white/70 hidden sm:inline tabular-nums">
      • <bdi dir="ltr">{label}</bdi>
    </span>
  );
};

interface GlobalAudioCapsuleProps {
  onOpenFaithHub: () => void;
}

export const GlobalAudioCapsule: React.FC<GlobalAudioCapsuleProps> = ({ onOpenFaithHub }) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const audioState = useAudioState(
    (s) => ({
      isPlaying: s.isPlaying,
      isLoading: s.isLoading,
      currentTime: s.currentTime,
      currentSeriesId: s.currentSeriesId,
      currentEpisodeId: s.currentEpisodeId,
      mediaType: s.mediaType,
      youtubeVideoId: s.youtubeVideoId,
      resumePoint: s.resumePoint,
      hasError: s.hasError,
      errorMessage: s.errorMessage,
      currentTitleAr: s.currentTitleAr,
      currentSheikhAr: s.currentSheikhAr,
      playbackRate: s.playbackRate,
      isLiveStream: s.isLiveStream,
    }),
    shallowEqual
  );
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const capsuleSessionKey = `${audioState.isPlaying ? '1' : '0'}:${audioState.currentSeriesId || ''}:${audioState.currentEpisodeId || ''}:${audioState.currentTitleAr}`;
  const isDismissed = dismissedKey === capsuleSessionKey;

  const hasTrack = Boolean(
    audioState.isPlaying ||
    audioState.isLoading ||
    audioState.currentTime > 0 ||
    audioState.currentSeriesId ||
    (audioState.mediaType === 'youtube' && audioState.youtubeVideoId) ||
    (audioState.resumePoint && audioState.resumePoint.currentTime > 0)
  );

  if (!hasTrack || isDismissed) {
    return null;
  }

  const handleCycleSpeed = (e: React.MouseEvent) => {
    e.stopPropagation();
    soundSynth.playTactileClick();
    const speeds = [1, 1.25, 1.5, 2];
    const nextIdx = (speeds.indexOf(audioState.playbackRate) + 1) % speeds.length;
    gymFaithAudio.setPlaybackRate(speeds[nextIdx]);
  };

  return (
    <aside
      aria-label={isAr ? 'مشغّل مَسمَع الصوتي العائم' : 'Masma‘ Floating Audio Player'}
      data-no-swipe="true"
      className="fixed z-35 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+5rem)] sm:bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+5.25rem)] lg:bottom-5 inset-x-3 sm:inset-x-auto sm:end-6 max-w-md sm:max-w-xl md:max-w-2xl mx-auto transition-all animate-slide-up pointer-events-auto"
    >
      <div className="plum-cockpit relative overflow-hidden p-2.5 sm:p-3 rounded-[24px] text-white border border-solar-gold/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_18px_40px_-10px_rgba(42,22,51,0.52)] space-y-2">
        {/* Subtle Edition 3 specular top-edge sheen & solar-gold corner highlight (GPU-cheap CSS gradient) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-solar-gold-soft/50 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_75%_at_100%_0%,rgba(212,155,53,0.18)_0%,transparent_72%)]"
        />

        {/* Top Interactive Mini Scrubber Line (for on-demand tracks) */}
        <div className="relative z-10">
          <CapsuleProgressBar />
        </div>

        {/* Error Notification with Direct 1-Tap Retry */}
        {audioState.hasError && audioState.errorMessage && (
          <div className="relative z-10 px-3 py-1.5 rounded-2xl bg-rose-950/75 text-rose-100 border border-rose-400/35 text-xs font-semibold flex items-center justify-between gap-2 animate-fade-in">
            <span className="truncate">{audioState.errorMessage}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                gymFaithAudio.togglePlay();
              }}
              className="min-h-[44px] px-3.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-bold shrink-0 cursor-pointer text-xs transition-colors"
            >
              {isAr ? 'إعادة المحاولة' : 'Retry'}
            </button>
          </div>
        )}

        <div className="relative z-10 flex items-center justify-between gap-2">
          {/* Track Info (Click to open full Masma‘ Studio) */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              soundSynth.playTactileClick();
              onOpenFaithHub();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                soundSynth.playTactileClick();
                onOpenFaithHub();
              }
            }}
            className="min-h-[44px] flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer select-none group rounded-2xl pe-1"
            title={isAr ? 'فتح استوديو مَسمَع الصوتي' : 'Open Masma‘ audio studio'}
            aria-label={isAr ? 'فتح استوديو مَسمَع الصوتي' : 'Open Masma‘ audio studio'}
          >
            {/* Live Visual Artwork / GPU-friendly CSS scaleY Audio-Wave Indicator */}
            <div className="relative w-11 h-11 rounded-2xl bg-white/10 text-solar-gold flex items-center justify-center shrink-0 overflow-hidden border border-solar-gold/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
              {audioState.isPlaying ? (
                <div
                  className="flex items-center justify-center gap-[3px] h-5"
                  aria-hidden="true"
                >
                  {WAVE_BARS.map((bar, idx) => (
                    <span
                      key={idx}
                      className={`w-[3px] ${bar.heightClass} rounded-full bg-solar-gold wave-bar wave-bar-play`}
                      style={
                        {
                          '--d': bar.duration,
                          '--dl': bar.delay,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </div>
              ) : (
                <Radio className="w-4 h-4 stroke-[2.2]" aria-hidden="true" />
              )}
            </div>

            <div className="min-w-0 space-y-0.5 flex-1">
              <span className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-solar-gold-soft transition-colors block">
                {audioState.currentTitleAr}
              </span>
              <div className="flex items-center gap-1.5 text-[11px] text-white/75 min-w-0">
                <span className="shrink-0 font-semibold text-solar-gold leading-normal">
                  {isAr ? 'مَسمَع' : 'Masma‘'}
                </span>
                <span className="text-white/35 shrink-0" aria-hidden="true">
                  ·
                </span>
                <span className="font-semibold text-white/85 truncate">
                  {audioState.currentSheikhAr}
                </span>
                <CapsuleProgressTime isAr={isAr} />
              </div>
            </div>
          </div>

          {/* Smart Playback Tactical Controls (All >=44px touch targets) */}
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            {/* Media Transport Strip (Strictly LTR per BiDi media convention) */}
            <div dir="ltr" className="flex items-center gap-0.5 sm:gap-1">
              {/* Previous Episode (shown on md+) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  gymFaithAudio.playPrevEpisode();
                }}
                disabled={!gymFaithAudio.hasPrevEpisode()}
                className="hidden md:inline-flex min-w-[44px] min-h-[44px] items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer active:scale-[0.97]"
                title={isAr ? 'الحلقة السابقة' : 'Previous Episode'}
                aria-label={isAr ? 'الحلقة السابقة' : 'Previous Episode'}
              >
                <SkipBack className="w-4 h-4" aria-hidden="true" />
              </button>

              {/* Skip 15s Back (shown on sm+) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  soundSynth.playTactileClick();
                  gymFaithAudio.seekBy(-15);
                }}
                disabled={audioState.isLiveStream}
                className="hidden sm:inline-flex min-w-[44px] min-h-[44px] items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer active:scale-[0.97]"
                title={isAr ? 'تأخير 15 ثانية' : 'Rewind 15s'}
                aria-label={isAr ? 'تأخير 15 ثانية' : 'Rewind 15s'}
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>

              {/* Tactile Solar-Gold Play / Pause Core Button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  gymFaithAudio.togglePlay();
                }}
                className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-solar-gold text-plum-deep hover:bg-solar-gold-soft shadow-[inset_0_1px_0_rgba(255,255,255,0.38)] transition-all active:scale-[0.97] cursor-pointer ${
                  audioState.isPlaying ? 'ring-2 ring-solar-gold/35' : ''
                }`}
                title={audioState.isPlaying ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'تشغيل' : 'Play')}
                aria-label={audioState.isPlaying ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'تشغيل' : 'Play')}
              >
                {audioState.isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : audioState.isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 fill-current translate-x-[1px]" aria-hidden="true" />
                )}
              </button>

              {/* Skip 15s Forward (Always visible on mobile & desktop) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  soundSynth.playTactileClick();
                  gymFaithAudio.seekBy(15);
                }}
                disabled={audioState.isLiveStream}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-white/85 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer active:scale-[0.97]"
                title={isAr ? 'تقديم 15 ثانية' : 'Forward 15s'}
                aria-label={isAr ? 'تقديم 15 ثانية' : 'Forward 15s'}
              >
                <RotateCw className="w-4 h-4" aria-hidden="true" />
              </button>

              {/* Next Episode (shown on md+) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  gymFaithAudio.playNextEpisode();
                }}
                disabled={!gymFaithAudio.hasNextEpisode()}
                className="hidden md:inline-flex min-w-[44px] min-h-[44px] items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer active:scale-[0.97]"
                title={isAr ? 'الحلقة التالية' : 'Next Episode'}
                aria-label={isAr ? 'الحلقة التالية' : 'Next Episode'}
              >
                <SkipForward className="w-4 h-4" aria-hidden="true" />
              </button>

              {/* Speed Badge (shown on sm+) */}
              <button
                type="button"
                onClick={handleCycleSpeed}
                className="hidden sm:inline-flex min-w-[44px] min-h-[44px] items-center justify-center px-2.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-mono font-bold text-solar-gold border border-solar-gold/30 transition-colors cursor-pointer tabular-nums active:scale-[0.97]"
                title={isAr ? 'سرعة التشغيل' : 'Playback speed'}
                aria-label={
                  isAr
                    ? `سرعة التشغيل الحالية ${audioState.playbackRate}x`
                    : `Current playback speed ${audioState.playbackRate}x`
                }
              >
                {audioState.playbackRate}x
              </button>
            </div>

            {/* Expand to Full Masma‘ Studio (on sm+; on mobile tap track info) */}
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                onOpenFaithHub();
              }}
              className="hidden sm:inline-flex min-w-[44px] min-h-[44px] items-center justify-center rounded-full text-solar-gold hover:bg-white/10 transition-colors cursor-pointer active:scale-[0.97]"
              title={isAr ? 'توسيع مَسمَع الكامل' : 'Expand Masma‘ studio'}
              aria-label={isAr ? 'توسيع مَسمَع الكامل' : 'Expand Masma‘ studio'}
            >
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
            </button>

            {/* Dismiss Mini Player */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setDismissedKey(capsuleSessionKey);
              }}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer active:scale-[0.97]"
              title={isAr ? 'إخفاء مؤقت' : 'Hide'}
              aria-label={isAr ? 'إخفاء مؤقت' : 'Hide'}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
