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

const CapsuleProgressBar: React.FC = () => {
  const { currentTime, duration } = useAudioProgress();
  const isLive = useAudioState(selectIsLiveStream);
  if (isLive || !Number.isFinite(duration) || duration <= 0) return null;
  return (
    <div className="w-full bg-emerald-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden" dir="ltr">
      <div
        className="h-full bg-gradient-to-r from-emerald-500 to-teal-600 transition-all duration-300 rounded-full"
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
      <span className="shrink-0 inline-flex items-center gap-1 px-1.5 rounded-full bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" aria-hidden="true" />
        {label}
      </span>
    );
  }
  return (
    <span className="shrink-0 font-mono text-[11px] text-zinc-500 dark:text-zinc-400 hidden xs:inline tabular-nums">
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
      aria-label={isAr ? 'مشغل الصوت العائم' : 'Floating Audio Capsule'}
      data-no-swipe="true"
      className="fixed z-35 bottom-[92px] sm:bottom-[98px] lg:bottom-5 inset-x-3 sm:inset-x-auto sm:end-6 max-w-md md:max-w-lg mx-auto transition-all animate-in slide-in-from-bottom-4 duration-300 pointer-events-auto"
    >
      <div className="p-2.5 sm:p-3 rounded-[24px] bg-white/95 dark:bg-zinc-900/95 text-zinc-900 dark:text-white backdrop-blur-2xl border-2 border-emerald-500/60 dark:border-emerald-500/40 shadow-[0_18px_50px_rgba(6,78,59,0.25)] space-y-2">
        {/* Top Interactive Mini Scrubber Line (for on-demand tracks) */}
        <CapsuleProgressBar />

        {/* Error Notification with Direct 1-Tap Retry */}
        {audioState.hasError && audioState.errorMessage && (
          <div className="px-3 py-1 rounded-xl bg-rose-100 text-rose-950 border border-rose-300 text-[11px] font-bold flex items-center justify-between gap-2 animate-fade-in">
            <span className="truncate">{audioState.errorMessage}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                gymFaithAudio.togglePlay();
              }}
              className="px-2.5 py-0.5 rounded-full bg-rose-700 text-white font-bold shrink-0 cursor-pointer text-[11px]"
            >
              {isAr ? 'إعادة المحاولة' : 'Retry'}
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          {/* Track Info (Click to open full Sanctuary) */}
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
            className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer select-none group"
            title={isAr ? 'انقر لتوسيع استوديو الصوتيات الكامل 🎙️' : 'Click to open full audio studio'}
          >
            {/* Live Visual Artwork / Waveform Badge */}
            <div className="relative w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shrink-0 overflow-hidden shadow-xs border border-amber-300/60">
              {audioState.isPlaying ? (
                <div className="flex items-end justify-center gap-0.5 h-4 w-4">
                  <span className="w-1 bg-amber-300 rounded-full animate-bounce h-2" />
                  <span className="w-1 bg-white rounded-full animate-pulse h-3.5" />
                  <span className="w-1 bg-amber-300 rounded-full animate-bounce h-2.5" />
                </div>
              ) : (
                <Radio className="w-4 h-4 stroke-[2.2]" />
              )}
              {audioState.isPlaying && (
                <span className="absolute top-1 end-1 w-1.5 h-1.5 rounded-full bg-amber-300 ring-2 ring-emerald-700 animate-ping" />
              )}
            </div>

            <div className="min-w-0 space-y-0.5 flex-1">
              <span className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors block max-w-[135px] xs:max-w-[180px] sm:max-w-[240px]">
                {audioState.currentTitleAr}
              </span>
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                <span className="font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                  {audioState.currentSheikhAr}
                </span>
                <CapsuleProgressTime isAr={isAr} />
              </div>
            </div>
          </div>

          {/* Smart Playback Tactical Controls */}
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            {/* Media Transport Strip (Strictly LTR per BiDi media convention) */}
            <div dir="ltr" className="flex items-center gap-0.5 sm:gap-1">
              {/* Previous Episode (shown on sm+) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  gymFaithAudio.playPrevEpisode();
                }}
                disabled={!gymFaithAudio.hasPrevEpisode()}
                className="hidden sm:inline-flex min-w-[36px] min-h-[36px] items-center justify-center p-1.5 rounded-full text-zinc-700 dark:text-zinc-300 hover:bg-emerald-50 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                title={isAr ? 'الحلقة السابقة ⏮️' : 'Previous Episode'}
                aria-label={isAr ? 'الحلقة السابقة' : 'Previous Episode'}
              >
                <SkipBack className="w-3.5 h-3.5" />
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
                className="hidden sm:inline-flex min-w-[36px] min-h-[36px] items-center justify-center p-1.5 rounded-full text-zinc-700 dark:text-zinc-300 hover:bg-emerald-50 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                title={isAr ? 'تأخير 15 ثانية' : 'Rewind 15s'}
                aria-label={isAr ? 'تأخير 15 ثانية' : 'Rewind 15s'}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              {/* Tactile Play / Pause Core Button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  gymFaithAudio.togglePlay();
                }}
                className={`min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] flex items-center justify-center p-2 rounded-full shadow-sm transition-all active:scale-90 cursor-pointer ${
                  audioState.isPlaying
                    ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                }`}
                title={audioState.isPlaying ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'تشغيل' : 'Play')}
                aria-label={audioState.isPlaying ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'تشغيل' : 'Play')}
              >
                {audioState.isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : audioState.isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current pl-0.5" />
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
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center p-1.5 rounded-full text-zinc-700 dark:text-zinc-300 hover:bg-emerald-50 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer active:scale-90"
                title={isAr ? 'تقديم 15 ثانية' : 'Forward 15s'}
                aria-label={isAr ? 'تقديم 15 ثانية' : 'Forward 15s'}
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>

              {/* Next Episode (hidden on mobile, shown on sm+) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  gymFaithAudio.playNextEpisode();
                }}
                disabled={!gymFaithAudio.hasNextEpisode()}
                className="hidden sm:inline-flex min-w-[36px] min-h-[36px] items-center justify-center p-1.5 rounded-full text-zinc-700 dark:text-zinc-300 hover:bg-emerald-50 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                title={isAr ? 'الحلقة التالية ⏭️' : 'Next Episode'}
                aria-label={isAr ? 'الحلقة التالية' : 'Next Episode'}
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>

              {/* Speed Badge (hidden on mobile, shown on sm+) */}
              <button
                type="button"
                onClick={handleCycleSpeed}
                className="hidden sm:inline-flex px-2 py-1 rounded-full bg-amber-100 dark:bg-amber-900/50 text-[11px] font-mono font-bold text-amber-950 dark:text-amber-200 border border-amber-300/70 hover:bg-amber-200 transition-colors cursor-pointer tabular-nums"
                title={isAr ? 'سرعة التشغيل' : 'Speed'}
              >
                {audioState.playbackRate}x
              </button>
            </div>

            {/* Expand to Full Sanctuary */}
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                onOpenFaithHub();
              }}
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center p-1.5 rounded-full text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              title={isAr ? 'توسيع الاستوديو الكامل 🎙️' : 'Expand full studio'}
              aria-label={isAr ? 'توسيع الاستوديو الكامل' : 'Expand full studio'}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            {/* Dismiss Mini Player */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setDismissedKey(capsuleSessionKey);
              }}
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center p-1.5 rounded-full text-zinc-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              title={isAr ? 'إخفاء مؤقت' : 'Hide'}
              aria-label={isAr ? 'إخفاء مؤقت' : 'Hide'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
