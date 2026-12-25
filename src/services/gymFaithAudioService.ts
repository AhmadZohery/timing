import { useCallback, useRef, useSyncExternalStore } from 'react';
import type {
  GymAudioChannel,
  FaithAudioSeries,
  GymAudioCategory,
} from '../data/gymFaithAudioData';
import { audioCoordinator } from './audioCoordinator';
import { offlineAudioService } from './offlineAudioService';
import { isLiveMediaDuration, normalizeMediaDuration } from '../utils/audioTime';

const DEFAULT_FAITH_CHANNEL: GymAudioChannel = {
  id: 'makkah_quran_radio',
  titleAr: 'إذاعة القرآن الكريم - تلاوات خاشعة متواصلة',
  titleEn: 'Holy Quran Radio - Continuous Recitations',
  category: 'live',
  sheikhAr: 'نخبة من كبار قراء العالم الإسلامي (ترتيل خاشع)',
  sheikhEn: 'Renowned Quran Reciters',
  streamUrl: 'https://qurango.net/radio/tarateel',
  descriptionAr: 'بث حي متواصل 24/7 لأعذب التلاوات القرآنية الخاشعة لسكينة الروح وتصفية الذهن.',
  descriptionEn: 'Continuous 24/7 live broadcast of serene Quranic recitations for mental peace.',
  badgeAr: 'بث مباشر 🔴',
  badgeEn: 'Live 🔴',
  icon: '🕋',
  isLiveStream: true,
};

export interface FaithAudioResumePoint {
  mode: 'channel' | 'series';
  seriesId?: string;
  seriesTitleAr?: string;
  episodeId?: string;
  episodeNumber?: number;
  episodeTitleAr?: string;
  channelId?: string;
  channelTitleAr?: string;
  sheikhAr: string;
  currentTime: number;
  duration: number;
  audioUrl: string;
  timestamp: number;
}

export interface YouTubePlayerBridge {
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => void;
  setPlaybackRate: (rate: number) => void;
  setVolume: (volume: number) => void;
}

export const isYouTubeUrl = (url?: string): boolean => {
  if (!url) return false;
  return /(?:youtube\.com\/(?:watch\?v=|embed\/|playlist\?list=)|youtu\.be\/)/i.test(url);
};

export const extractYouTubeId = (url: string): { videoId?: string; playlistId?: string } => {
  try {
    if (url.includes('playlist?list=')) {
      const match = url.match(/[?&]list=([a-zA-Z0-9_-]+)/);
      return { playlistId: match ? match[1] : undefined };
    }
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([a-zA-Z0-9_-]{11})/);
    return { videoId: match ? match[1] : undefined };
  } catch {
    return {};
  }
};

export const getYouTubeEmbedUrl = (url: string, autoPlay = true): string => {
  const { videoId, playlistId } = extractYouTubeId(url);
  if (playlistId) {
    return `https://www.youtube.com/embed/videoseries?list=${playlistId}&autoplay=${autoPlay ? 1 : 0}&playsinline=1&modestbranding=1&rel=0`;
  }
  if (videoId) {
    return `https://www.youtube.com/embed/${videoId}?autoplay=${autoPlay ? 1 : 0}&playsinline=1&modestbranding=1&rel=0`;
  }
  return url;
};

export interface GymFaithAudioState {
  isPlaying: boolean;
  isLoading: boolean;
  mode: 'channel' | 'series';
  mediaType: 'audio' | 'youtube';
  youtubeVideoId: string | null;
  youtubePlaylistId: string | null;
  youtubeUrl: string | null;
  isAudioOnlyMode: boolean;
  seriesPlayMode: 'all' | 'single';
  currentChannelId: string;
  currentCustomUrl: string | null;
  currentSeriesId: string | null;
  currentEpisodeId: string | null;
  currentTitleAr: string;
  currentSheikhAr: string;
  currentTime: number;
  /** Always a finite whole number of seconds (0 when unknown or live). */
  duration: number;
  /** True while an unbounded live stream (radio, `duration === Infinity`) is loaded. */
  isLiveStream: boolean;
  volume: number;
  isMuted: boolean;
  playbackRate: number;
  hasError: boolean;
  errorMessage: string | null;
  resumePoint: FaithAudioResumePoint | null;
}

export interface AudioProgressState {
  currentTime: number;
  duration: number;
}

type AudioStateListener = (state: GymFaithAudioState) => void;
type AudioProgressListener = (progress: AudioProgressState) => void;
type StoreSyncListener = () => void;

function hasCoarseChange(prev: GymFaithAudioState, next: GymFaithAudioState): boolean {
  const keys = Object.keys(next) as Array<keyof GymFaithAudioState>;
  for (const key of keys) {
    if (key === 'currentTime' || key === 'duration') continue;
    if (!Object.is(prev[key], next[key])) {
      return true;
    }
  }
  return false;
}

const STORAGE_CHANNEL_KEY = 'midmar_gym_audio_channel';
const STORAGE_CHANNEL_META_KEY = 'midmar_gym_audio_channel_meta';
const STORAGE_SPEED_KEY = 'midmar_gym_audio_speed';
const STORAGE_VOL_KEY = 'midmar_gym_audio_vol';
const STORAGE_RESUME_KEY = 'midmar_faith_audio_resume';
const STORAGE_CUSTOM_SERIES_KEY = 'midmar_custom_faith_series';
const STORAGE_FAVORITES_KEY = 'midmar_faith_favorites';
const STORAGE_SERIES_PLAY_MODE_KEY = 'midmar_faith_series_play_mode';

export class GymFaithAudioService {
  private audio: HTMLAudioElement | null = null;
  private ytBridge: YouTubePlayerBridge | null = null;
  private state: GymFaithAudioState;
  private coarseSnapshot: GymFaithAudioState;
  private progressSnapshot: AudioProgressState;
  private latestResumePoint: FaithAudioResumePoint | null;
  private listeners: Set<AudioStateListener> = new Set();
  private progressListeners: Set<AudioProgressListener> = new Set();
  private coarseSyncListeners: Set<StoreSyncListener> = new Set();
  private progressSyncListeners: Set<StoreSyncListener> = new Set();
  private isDucking = false;
  private preDuckVolume = 0.85;
  private lastSaveTime = 0;
  private currentSessionId = 0;
  private isUserPaused = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 6;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private watchdogTimer: ReturnType<typeof setInterval> | null = null;
  private fadeTimer: ReturnType<typeof setInterval> | null = null;
  private lastKnownPosition = 0;
  private lastPositionUpdateTime = Date.now();
  private channelsCache: GymAudioChannel[] | null = null;
  private seriesCache: FaithAudioSeries[] | null = null;
  private catalogLoadPromise: Promise<{ channels: GymAudioChannel[]; series: FaithAudioSeries[] }> | null = null;

  public registerCatalog(channels: GymAudioChannel[], series: FaithAudioSeries[]): void {
    this.channelsCache = channels;
    this.seriesCache = series;
  }

  public async ensureCatalogLoaded(): Promise<{ channels: GymAudioChannel[]; series: FaithAudioSeries[] }> {
    if (this.channelsCache && this.seriesCache) {
      return { channels: this.channelsCache, series: this.seriesCache };
    }
    if (!this.catalogLoadPromise) {
      this.catalogLoadPromise = import('../data/gymFaithAudioData')
        .then((mod) => {
          this.channelsCache = mod.GYM_FAITH_CHANNELS;
          this.seriesCache = mod.FAITH_AUDIO_SERIES;
          this.reconcileCatalogWithSavedState();
          return { channels: mod.GYM_FAITH_CHANNELS, series: mod.FAITH_AUDIO_SERIES };
        })
        .catch((err) => {
          this.catalogLoadPromise = null;
          throw err;
        });
    }
    return this.catalogLoadPromise;
  }

  public async getChannelsAsync(): Promise<GymAudioChannel[]> {
    const { channels } = await this.ensureCatalogLoaded();
    return channels;
  }

  public async getAllSeriesAsync(): Promise<FaithAudioSeries[]> {
    const { series } = await this.ensureCatalogLoaded();
    return [...series, ...this.getCustomSeries()];
  }

  private getChannelsList(): GymAudioChannel[] {
    return this.channelsCache || [DEFAULT_FAITH_CHANNEL];
  }

  private persistChannelMeta(channel: GymAudioChannel) {
    try {
      localStorage.setItem(
        STORAGE_CHANNEL_META_KEY,
        JSON.stringify({
          id: channel.id,
          titleAr: channel.titleAr,
          sheikhAr: channel.sheikhAr,
          streamUrl: channel.streamUrl,
        })
      );
    } catch {}
  }

  private reconcileCatalogWithSavedState() {
    if (!this.channelsCache) return;
    const rawSavedChannel = localStorage.getItem(STORAGE_CHANNEL_KEY);
    if (rawSavedChannel && !this.channelsCache.some((c) => c.id === rawSavedChannel)) {
      localStorage.setItem(STORAGE_CHANNEL_KEY, this.channelsCache[0].id);
    }
    if (!this.state.isPlaying && this.state.mode === 'channel' && !this.state.currentCustomUrl && rawSavedChannel) {
      const matched = this.channelsCache.find((c) => c.id === rawSavedChannel);
      if (matched && (matched.titleAr !== this.state.currentTitleAr || matched.sheikhAr !== this.state.currentSheikhAr)) {
        this.persistChannelMeta(matched);
        this.updateState({
          currentChannelId: matched.id,
          currentTitleAr: matched.titleAr,
          currentSheikhAr: matched.sheikhAr,
        });
      }
    }
  }

  private clearFadeTimer() {
    if (this.fadeTimer) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    if (this.audio && !this.isDucking) {
      this.audio.volume = this.state.volume;
    }
  }

  private clearReconnectTimeout() {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
  }

  constructor() {
    audioCoordinator.register('gym_faith', () => this.pause());
    const rawSavedChannel = localStorage.getItem(STORAGE_CHANNEL_KEY);
    const savedSpeed = Number(localStorage.getItem(STORAGE_SPEED_KEY) || '1');
    const savedVol = Number(localStorage.getItem(STORAGE_VOL_KEY) || '0.85');
    const savedSeriesMode =
      localStorage.getItem(STORAGE_SERIES_PLAY_MODE_KEY) === 'single' ? 'single' : 'all';

    let savedChannelMeta: Partial<GymAudioChannel> | null = null;
    try {
      const rawMeta = localStorage.getItem(STORAGE_CHANNEL_META_KEY);
      if (rawMeta) savedChannelMeta = JSON.parse(rawMeta);
    } catch {}

    const initialChannel: GymAudioChannel =
      savedChannelMeta && rawSavedChannel && savedChannelMeta.id === rawSavedChannel
        ? {
            ...DEFAULT_FAITH_CHANNEL,
            id: savedChannelMeta.id,
            titleAr: savedChannelMeta.titleAr || DEFAULT_FAITH_CHANNEL.titleAr,
            sheikhAr: savedChannelMeta.sheikhAr || DEFAULT_FAITH_CHANNEL.sheikhAr,
            streamUrl: savedChannelMeta.streamUrl || DEFAULT_FAITH_CHANNEL.streamUrl,
          }
        : DEFAULT_FAITH_CHANNEL;

    let resumePoint: FaithAudioResumePoint | null = null;
    try {
      const savedResume = localStorage.getItem(STORAGE_RESUME_KEY);
      if (savedResume) {
        const parsed = JSON.parse(savedResume);
        if (parsed && (parsed.mode === 'series' || parsed.mode === 'channel')) {
          resumePoint = parsed;
        }
      }
    } catch {}

    const currentTitle =
      (resumePoint
        ? (resumePoint.mode === 'series' ? resumePoint.episodeTitleAr : resumePoint.channelTitleAr)
        : null) || initialChannel.titleAr;
    const currentSheikh = resumePoint?.sheikhAr || initialChannel.sheikhAr;
    const currentChannelId = resumePoint?.channelId || initialChannel.id;
    const currentCustomUrl =
      resumePoint?.mode === 'channel' && resumePoint?.channelId?.startsWith('custom_')
        ? resumePoint.audioUrl || null
        : null;
    const currentSeriesId = resumePoint?.seriesId || null;
    const currentEpisodeId = resumePoint?.episodeId || null;
    const currentPos = resumePoint?.currentTime || 0;
    const currentDur = resumePoint?.duration || 0;
    const isYtResume = Boolean(resumePoint?.audioUrl && isYouTubeUrl(resumePoint.audioUrl));

    this.state = {
      isPlaying: false,
      isLoading: false,
      mode: resumePoint?.mode || 'channel',
      mediaType: isYtResume ? 'youtube' : 'audio',
      youtubeVideoId: isYtResume ? (extractYouTubeId(resumePoint!.audioUrl).videoId || null) : null,
      youtubePlaylistId: isYtResume ? (extractYouTubeId(resumePoint!.audioUrl).playlistId || null) : null,
      youtubeUrl: isYtResume ? resumePoint!.audioUrl : null,
      isAudioOnlyMode: true,
      seriesPlayMode: savedSeriesMode,
      currentChannelId,
      currentCustomUrl,
      currentSeriesId,
      currentEpisodeId,
      currentTitleAr: currentTitle,
      currentSheikhAr: currentSheikh,
      currentTime: currentPos,
      duration: currentDur,
      isLiveStream: false,
      volume: Math.min(1, Math.max(0.1, savedVol)),
      isMuted: false,
      playbackRate: [1, 1.25, 1.5, 2].includes(savedSpeed) ? savedSpeed : 1,
      hasError: false,
      errorMessage: null,
      resumePoint,
    };
    this.coarseSnapshot = this.state;
    this.progressSnapshot = {
      currentTime: currentPos,
      duration: currentDur,
    };
    this.latestResumePoint = resumePoint;

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.state.isPlaying && !this.isUserPaused) {
          this.syncWakeLock(true);
          if (this.state.mediaType === 'audio' && this.audio && this.audio.paused) {
            this.audio.play().catch(() => {});
          }
        }
      });
    }
  }

  public registerYouTubeBridge(bridge: YouTubePlayerBridge | null) {
    this.ytBridge = bridge;
  }

  public updateYouTubeProgress(currentTime: number, duration?: number, isPlaying?: boolean) {
    if (this.state.mediaType === 'youtube') {
      const cur = Math.floor(currentTime);
      const dur = typeof duration === 'number' && duration > 0 ? Math.floor(duration) : this.state.duration;
      const nextPlaying = typeof isPlaying === 'boolean' ? isPlaying : this.state.isPlaying;
      const clearErr = Boolean(nextPlaying && this.state.hasError);

      const now = Date.now();
      if (now - this.lastSaveTime > 3000 || (typeof isPlaying === 'boolean' && !isPlaying)) {
        this.lastSaveTime = now;
        this.saveResumePoint(false);
      }

      if (
        cur !== this.state.currentTime ||
        dur !== this.state.duration ||
        nextPlaying !== this.state.isPlaying ||
        clearErr
      ) {
        const updates: Partial<GymFaithAudioState> = {
          currentTime: cur,
          duration: dur,
          isPlaying: nextPlaying,
        };
        if (clearErr) {
          updates.hasError = false;
          updates.errorMessage = null;
        }
        this.updateState(updates);
      }
    }
  }

  /** Surface a YouTube playback failure (removed / embedding disabled) in the shared error banner. */
  public reportYouTubeError(message: string) {
    if (this.state.mediaType === 'youtube') {
      this.updateState({ isPlaying: false, isLoading: false, hasError: true, errorMessage: message });
    }
  }

  public toggleAudioOnlyMode() {
    this.updateState({ isAudioOnlyMode: !this.state.isAudioOnlyMode });
  }

  public setAudioOnlyMode(val: boolean) {
    this.updateState({ isAudioOnlyMode: val });
  }

  public setSeriesPlayMode(mode: 'all' | 'single') {
    try {
      localStorage.setItem(STORAGE_SERIES_PLAY_MODE_KEY, mode);
    } catch {}
    this.updateState({ seriesPlayMode: mode });
  }

  public toggleSeriesPlayMode(): 'all' | 'single' {
    const next = this.state.seriesPlayMode === 'all' ? 'single' : 'all';
    this.setSeriesPlayMode(next);
    return next;
  }

  private initAudio() {
    if (this.audio) return;

    this.audio = new Audio();
    this.audio.preload = 'auto';
    try {
      (this.audio as any).playsInline = true;
    } catch {}
    this.audio.volume = this.state.volume;
    this.audio.playbackRate = this.state.playbackRate;

    this.audio.addEventListener('playing', () => {
      this.isUserPaused = false;
      this.reconnectAttempts = 0;
      this.clearReconnectTimeout();
      this.lastPositionUpdateTime = Date.now();
      if (this.audio) {
        this.lastKnownPosition = this.audio.currentTime;
      }
      this.updateState({ isPlaying: true, isLoading: false, hasError: false, errorMessage: null });
      this.updateMediaSession();
    });

    this.audio.addEventListener('canplay', () => {
      if (!this.isUserPaused && this.state.isLoading) {
        this.updateState({ isLoading: false });
      }
    });

    this.audio.addEventListener('waiting', () => {
      if (!this.isUserPaused) {
        this.updateState({ isLoading: true });
      }
    });

    this.audio.addEventListener('stalled', () => {
      // Do NOT call audio.load() on normal browser buffer lookahead pauses;
      // only reflect loading state if readyState is genuinely below HAVE_FUTURE_DATA (3).
      if (!this.isUserPaused && this.state.isPlaying && this.audio && this.audio.readyState < 3) {
        this.updateState({ isLoading: true });
      }
    });

    this.audio.addEventListener('pause', () => {
      if (this.isUserPaused) {
        this.updateState({ isPlaying: false, isLoading: false });
        this.saveResumePoint();
        this.updateMediaSession();
      }
    });

    this.audio.addEventListener('timeupdate', () => {
      if (!this.audio) return;
      const cur = Math.floor(this.audio.currentTime);
      // Live radio streams report duration === Infinity; keep state finite and flag live instead.
      const dur = normalizeMediaDuration(this.audio.duration);
      const isLive = isLiveMediaDuration(this.audio.duration);

      if (cur !== this.lastKnownPosition) {
        this.lastKnownPosition = cur;
        this.lastPositionUpdateTime = Date.now();
      }

      // Throttle persistent localStorage save to once every 3 seconds
      const now = Date.now();
      if (now - this.lastSaveTime > 3000) {
        this.lastSaveTime = now;
        this.saveResumePoint(false);
      }

      // Smooth real-time state update
      if (
        cur !== this.state.currentTime ||
        dur !== this.state.duration ||
        isLive !== this.state.isLiveStream
      ) {
        this.updateState({ currentTime: cur, duration: dur, isLiveStream: isLive, isLoading: false });
      }
    });

    this.audio.addEventListener('loadedmetadata', () => {
      if (!this.audio) return;
      this.updateState({
        duration: normalizeMediaDuration(this.audio.duration),
        isLiveStream: isLiveMediaDuration(this.audio.duration),
      });
    });

    this.audio.addEventListener('ended', () => {
      this.handleTrackEnded();
    });

    this.audio.addEventListener('error', () => {
      if (this.isUserPaused) return;
      this.scheduleAutoReconnect('error');
    });

    this.setupMediaSessionHandlers();
  }

  private startWatchdog() {
    if (this.watchdogTimer) return;
    this.watchdogTimer = setInterval(() => {
      // Do not monitor HTML5 audio when in YouTube mode
      if (this.state.mediaType === 'youtube') return;
      if (!this.audio || this.isUserPaused || !this.state.isPlaying) return;
      if (this.reconnectTimeout) return;

      const now = Date.now();
      const currentPos = this.audio.currentTime;

      // Only trigger soft reconnect if playback position is frozen for > 25s AND buffer is starved (readyState < 3)
      if (
        this.state.mode !== 'channel' &&
        Math.abs(currentPos - this.lastKnownPosition) < 0.1 &&
        this.audio.readyState < 3
      ) {
        if (now - this.lastPositionUpdateTime > 25000) {
          console.warn('[GymFaithAudio] Audio stall detected by watchdog. Triggering soft reconnect.');
          this.scheduleAutoReconnect('watchdog_stall');
        }
      } else {
        this.lastKnownPosition = currentPos;
        this.lastPositionUpdateTime = now;
      }
    }, 5000);
  }

  private stopWatchdog() {
    if (this.watchdogTimer) {
      clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  private scheduleAutoReconnect(reason: string) {
    if (this.isUserPaused || (!this.state.isPlaying && !this.state.isLoading)) return;
    if (this.reconnectTimeout) return;

    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.warn(`[GymFaithAudio] Reconnect limit reached (${reason}).`);
      this.updateState({
        isPlaying: false,
        isLoading: false,
        hasError: true,
        errorMessage: 'انقطع الاتصال بالصوت. انقر على زر التشغيل لإعادة الاتصال.',
      });
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(1200 * Math.pow(1.4, this.reconnectAttempts - 1), 6000);
    this.updateState({
      isLoading: true,
      hasError: false,
      errorMessage: `جاري استئناف البث تلقائياً (محاولة ${this.reconnectAttempts})...`,
    });

    this.reconnectTimeout = setTimeout(async () => {
      this.reconnectTimeout = null;
      if (this.isUserPaused || !this.audio) return;

      try {
        const rawSrc = this.audio.src;
        if (!rawSrc) return;

        if (this.state.mode === 'channel') {
          // Fresh URL query param to bypass stuck TCP socket
          const cleanSrc = rawSrc.replace(/([?&])_t=\d+/, '');
          this.audio.src = `${cleanSrc}${cleanSrc.includes('?') ? '&' : '?'}_t=${Date.now()}`;
          this.audio.load();
          await this.audio.play();
        } else {
          const resumeTime = this.lastKnownPosition || this.state.currentTime;
          this.audio.load();
          if (resumeTime > 0) {
            this.audio.currentTime = resumeTime;
          }
          await this.audio.play();
        }
      } catch (e) {
        console.warn('[GymFaithAudio] Auto-reconnect failed, rescheduling:', e);
        this.scheduleAutoReconnect('retry_failed');
      }
    }, delay);
  }

  private handleTrackEnded() {
    if (
      this.state.mode === 'series' &&
      this.state.seriesPlayMode === 'all' &&
      this.state.currentSeriesId &&
      this.state.currentEpisodeId
    ) {
      const series = this.getAllSeries().find((s) => s.id === this.state.currentSeriesId);
      if (series) {
        const curIdx = series.episodes.findIndex((e) => e.id === this.state.currentEpisodeId);
        if (curIdx >= 0 && curIdx < series.episodes.length - 1) {
          // Auto advance to next episode when seriesPlayMode === 'all'!
          const nextEp = series.episodes[curIdx + 1];
          this.playEpisode(series.id, nextEp.id, 0);
          return;
        }
      }
    }
    this.updateState({ isPlaying: false, isLoading: false });
  }

  private wakeLockSentinel: any = null;

  private async syncWakeLock(shouldHold: boolean) {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    try {
      if (shouldHold) {
        if (!this.wakeLockSentinel) {
          this.wakeLockSentinel = await (navigator as any).wakeLock.request('screen');
          this.wakeLockSentinel?.addEventListener?.('release', () => {
            this.wakeLockSentinel = null;
          });
        }
      } else if (this.wakeLockSentinel) {
        await this.wakeLockSentinel.release();
        this.wakeLockSentinel = null;
      }
    } catch {
      // Ignore if battery saver or background tab denies wakeLock
    }
  }

  private updateMediaSession() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: this.state.currentTitleAr,
        artist: this.state.currentSheikhAr,
        album: this.state.mode === 'series' ? 'سلاسل السيرة والهمم' : 'مَسمَع مضمار',
        artwork: [
          {
            src: './icons/midmar-royal-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: './icons/midmar-royal-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      });
      navigator.mediaSession.playbackState = this.state.isPlaying ? 'playing' : 'paused';
      if (
        this.state.duration > 0 &&
        Number.isFinite(this.state.duration) &&
        typeof navigator.mediaSession.setPositionState === 'function'
      ) {
        navigator.mediaSession.setPositionState({
          duration: Math.max(1, this.state.duration),
          playbackRate: this.state.playbackRate || 1,
          position: Math.min(Math.max(0, this.state.currentTime || 0), this.state.duration),
        });
      }
    } catch {}
  }

  private setupMediaSessionHandlers() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    try {
      navigator.mediaSession.setActionHandler('play', () => {
        if (this.state.mode === 'series' && this.state.currentSeriesId && this.state.currentEpisodeId) {
          this.playEpisode(this.state.currentSeriesId, this.state.currentEpisodeId, this.state.currentTime);
        } else {
          this.play();
        }
      });
      navigator.mediaSession.setActionHandler('pause', () => this.pause());
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        this.seekBy(-(details.seekOffset || 15));
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        this.seekBy(details.seekOffset || 15);
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        if (this.hasNextEpisode()) {
          this.playNextEpisode();
        } else {
          this.seekBy(15);
        }
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        if (this.hasPrevEpisode()) {
          this.playPrevEpisode();
        } else {
          this.seekBy(-15);
        }
      });
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (details.seekTime !== undefined) {
          this.seekTo(details.seekTime);
        }
      });
    } catch {}
  }

  private saveResumePoint(notify = true) {
    const isYt = this.state.mediaType === 'youtube';
    if (!this.audio && !isYt) return;

    const curTime = isYt
      ? Math.floor(this.state.currentTime) || 0
      : Math.floor(this.audio?.currentTime || this.state.currentTime) || 0;
    const dur = isYt
      ? Math.floor(this.state.duration) || 0
      : normalizeMediaDuration(this.audio?.duration) || this.state.duration || 0;

    let resume: FaithAudioResumePoint;

    if (this.state.mode === 'series' && this.state.currentSeriesId && this.state.currentEpisodeId) {
      const series = this.getAllSeries().find((s) => s.id === this.state.currentSeriesId);
      const ep = series?.episodes.find((e) => e.id === this.state.currentEpisodeId);

      resume = {
        mode: 'series',
        seriesId: this.state.currentSeriesId,
        seriesTitleAr: series?.titleAr || '',
        episodeId: this.state.currentEpisodeId,
        episodeNumber: ep?.episodeNumber || 1,
        episodeTitleAr: ep?.titleAr || this.state.currentTitleAr,
        sheikhAr: series?.sheikhAr || this.state.currentSheikhAr,
        currentTime: curTime,
        duration: dur,
        audioUrl: ep?.audioUrl || (isYt ? this.state.youtubeUrl || '' : this.audio?.src || ''),
        timestamp: Date.now(),
      };
    } else {
      const channels = this.getChannelsList();
      const ch = channels.find((c) => c.id === this.state.currentChannelId);
      resume = {
        mode: 'channel',
        channelId: this.state.currentChannelId,
        channelTitleAr: ch?.titleAr || this.state.currentTitleAr,
        sheikhAr: ch?.sheikhAr || this.state.currentSheikhAr,
        currentTime: curTime,
        duration: dur,
        audioUrl: isYt
          ? this.state.youtubeUrl || ''
          : this.state.currentCustomUrl || this.audio?.src || ch?.streamUrl || '',
        timestamp: Date.now(),
      };
    }

    try {
      localStorage.setItem(STORAGE_RESUME_KEY, JSON.stringify(resume));
      this.latestResumePoint = resume;
      if (notify) {
        this.updateState({ resumePoint: resume });
      }
    } catch {}
  }

  public getState(): GymFaithAudioState {
    return this.state;
  }

  public getCoarseState(): GymFaithAudioState {
    return this.coarseSnapshot;
  }

  public getProgress(): AudioProgressState {
    return this.progressSnapshot;
  }

  public getCustomSeries(): FaithAudioSeries[] {
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOM_SERIES_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return [];
  }

  public getAllSeries(): FaithAudioSeries[] {
    return [...(this.seriesCache || []), ...this.getCustomSeries()];
  }

  public addCustomSeries(seriesData: {
    titleAr: string;
    sheikhAr: string;
    category?: GymAudioCategory;
    descriptionAr?: string;
    audioUrl: string;
  }): FaithAudioSeries {
    const id = `custom_series_${Date.now()}`;
    const epId = `custom_ep_${Date.now()}`;
    const newSeries: FaithAudioSeries = {
      id,
      titleAr: seriesData.titleAr,
      titleEn: seriesData.titleAr,
      sheikhAr: seriesData.sheikhAr,
      sheikhEn: seriesData.sheikhAr,
      category: seriesData.category || 'custom',
      badgeAr: 'درس خاص 🌟',
      badgeEn: 'Custom Lecture',
      icon: '🎙️',
      descriptionAr: seriesData.descriptionAr || 'محاضرة مضافة من اختيارك الخاص.',
      totalEpisodes: 1,
      isCustom: true,
      episodes: [
        {
          id: epId,
          episodeNumber: 1,
          titleAr: seriesData.titleAr,
          titleEn: seriesData.titleAr,
          durationFormatted: 'بث صوتي',
          audioUrl: seriesData.audioUrl,
          summaryAr: seriesData.descriptionAr || seriesData.titleAr,
        },
      ],
    };

    try {
      const current = this.getCustomSeries();
      const updated = [newSeries, ...current];
      localStorage.setItem(STORAGE_CUSTOM_SERIES_KEY, JSON.stringify(updated));
    } catch {}

    return newSeries;
  }

  public deleteCustomSeries(seriesId: string): void {
    try {
      const current = this.getCustomSeries();
      const updated = current.filter((s) => s.id !== seriesId);
      localStorage.setItem(STORAGE_CUSTOM_SERIES_KEY, JSON.stringify(updated));
    } catch {}
  }

  public getFavorites(): string[] {
    try {
      const rawPrimary = localStorage.getItem(STORAGE_FAVORITES_KEY);
      const rawSecondary = localStorage.getItem('midmar_audio_favs');
      const set = new Set<string>();
      if (rawPrimary) {
        const arr = JSON.parse(rawPrimary);
        if (Array.isArray(arr)) arr.forEach((x) => set.add(x));
      }
      if (rawSecondary) {
        const arr2 = JSON.parse(rawSecondary);
        if (Array.isArray(arr2)) arr2.forEach((x) => set.add(x));
      }
      return Array.from(set);
    } catch {}
    return [];
  }

  public toggleFavorite(itemId: string): boolean {
    const favs = new Set(this.getFavorites());
    let isNowFav = false;
    if (favs.has(itemId)) {
      favs.delete(itemId);
      isNowFav = false;
    } else {
      favs.add(itemId);
      isNowFav = true;
    }
    try {
      const serialized = JSON.stringify(Array.from(favs));
      localStorage.setItem(STORAGE_FAVORITES_KEY, serialized);
      localStorage.setItem('midmar_audio_favs', serialized);
    } catch {}
    this.updateState({});
    return isNowFav;
  }

  public isFavorite(itemId: string): boolean {
    return this.getFavorites().includes(itemId);
  }

  public getCurrentChannel(): GymAudioChannel {
    const channels = this.getChannelsList();
    const found = channels.find((c) => c.id === this.state.currentChannelId);
    if (found) return found;

    const currentSrc = this.audio?.src;
    if (currentSrc) {
      const byUrl = channels.find(
        (c) => currentSrc.includes(c.streamUrl) || c.streamUrl.includes(currentSrc)
      );
      if (byUrl) return byUrl;
    }

    return {
      id: this.state.currentChannelId || 'custom_live_audio',
      titleAr: this.state.currentTitleAr || channels[0].titleAr,
      titleEn: 'Faith Sanctuary Stream',
      category: 'live',
      sheikhAr: this.state.currentSheikhAr || channels[0].sheikhAr,
      sheikhEn: 'Faith Sanctuary',
      streamUrl:
        this.audio?.src ||
        this.latestResumePoint?.audioUrl ||
        this.state.resumePoint?.audioUrl ||
        channels[0].streamUrl,
      descriptionAr: this.state.currentTitleAr,
      descriptionEn: 'Live continuous stream',
      badgeAr: 'مقطع صوتي مختار 🎧',
      badgeEn: 'Selected Audio 🎧',
      icon: '🎙️',
      isLiveStream: false,
    };
  }

  public getSavedResumePoint(): FaithAudioResumePoint | null {
    return this.latestResumePoint;
  }

  /**
   * Coarse state subscription: emits initially with full state and subsequently
   * ONLY when non-progress fields change (excludes `currentTime` and `duration`).
   */
  public subscribe(listener: AudioStateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Progress subscription: emits initially and on `currentTime` / `duration` updates only.
   */
  public subscribeProgress(listener: AudioProgressListener): () => void {
    this.progressListeners.add(listener);
    listener(this.progressSnapshot);
    return () => {
      this.progressListeners.delete(listener);
    };
  }

  /** @internal Used by `useAudioState` (no redundant initial synchronous invoke). */
  public subscribeCoarseSync(listener: StoreSyncListener): () => void {
    this.coarseSyncListeners.add(listener);
    return () => {
      this.coarseSyncListeners.delete(listener);
    };
  }

  /** @internal Used by `useAudioProgress` (no redundant initial synchronous invoke). */
  public subscribeProgressSync(listener: StoreSyncListener): () => void {
    this.progressSyncListeners.add(listener);
    return () => {
      this.progressSyncListeners.delete(listener);
    };
  }

  private updateState(partial: Partial<GymFaithAudioState>) {
    const prevState = this.state;
    const prevPlaying = prevState.isPlaying;
    const nextState: GymFaithAudioState = { ...prevState, ...partial };
    this.state = nextState;

    if (partial.isPlaying !== undefined && partial.isPlaying !== prevPlaying) {
      this.syncWakeLock(nextState.isPlaying);
      this.updateMediaSession();
    }

    const progressChanged =
      !Object.is(prevState.currentTime, nextState.currentTime) ||
      !Object.is(prevState.duration, nextState.duration);

    if (progressChanged) {
      this.progressSnapshot = {
        currentTime: nextState.currentTime,
        duration: nextState.duration,
      };
      this.progressListeners.forEach((l) => l(this.progressSnapshot));
      this.progressSyncListeners.forEach((l) => l());
    }

    if (hasCoarseChange(this.coarseSnapshot, nextState)) {
      this.coarseSnapshot = nextState;
      this.listeners.forEach((l) => l(nextState));
      this.coarseSyncListeners.forEach((l) => l());
    }
  }

  // Play Live Radio Channel
  public async play(channelId?: string) {
    this.clearFadeTimer();
    this.clearReconnectTimeout();
    this.reconnectAttempts = 0;

    if (!channelId && this.state.mode === 'series' && this.state.currentSeriesId && this.state.currentEpisodeId) {
      return this.playEpisode(this.state.currentSeriesId, this.state.currentEpisodeId, this.state.currentTime);
    }

    if (this.state.mediaType === 'youtube' && channelId) {
      try {
        this.ytBridge?.pause();
      } catch {}
    }

    this.initAudio();
    if (!this.audio) return;
    this.isUserPaused = false;
    this.startWatchdog();

    const sessionId = ++this.currentSessionId;
    const { channels } = await this.ensureCatalogLoaded();
    if (sessionId !== this.currentSessionId) return;

    if (channelId) {
      const channel = channels.find((c) => c.id === channelId);
      if (channel) {
        const isDifferent =
          this.state.mediaType !== 'audio' ||
          this.state.mode !== 'channel' ||
          this.state.currentChannelId !== channel.id ||
          !this.audio.src ||
          !this.audio.src.includes(channel.streamUrl.replace(/^https?:\/\//, ''));

        this.updateState({
          mode: 'channel',
          mediaType: 'audio',
          youtubeVideoId: null,
          youtubePlaylistId: null,
          youtubeUrl: null,
          currentChannelId: channel.id,
          currentCustomUrl: null,
          currentSeriesId: null,
          currentEpisodeId: null,
          currentTitleAr: channel.titleAr,
          currentSheikhAr: channel.sheikhAr,
          isLoading: true,
          hasError: false,
          errorMessage: null,
          ...(isDifferent ? { currentTime: 0, duration: 0, isLiveStream: false } : {}),
        });
        localStorage.setItem(STORAGE_CHANNEL_KEY, channel.id);
        this.persistChannelMeta(channel);

        if (isDifferent) {
          this.audio.src = channel.streamUrl;
          this.audio.load();
        }
      }
    } else {
      // Resuming existing playback
      if (this.state.mediaType === 'youtube') {
        try {
          this.ytBridge?.play();
        } catch {}
        this.updateState({ isPlaying: true, isLoading: false, hasError: false, errorMessage: null });
        return;
      }

      const targetId = this.state.currentChannelId;
      const isCustomChannel = Boolean(targetId && targetId.startsWith('custom_'));
      const customResumeUrl = isCustomChannel
        ? this.state.currentCustomUrl ||
          this.latestResumePoint?.audioUrl ||
          this.state.resumePoint?.audioUrl ||
          this.audio?.src ||
          null
        : null;

      if (isCustomChannel && customResumeUrl) {
        if (!this.audio.src || !this.audio.src.includes(customResumeUrl.replace(/^https?:\/\//, ''))) {
          this.audio.src = customResumeUrl;
          this.audio.load();
          if (this.state.currentTime > 0) {
            try {
              this.audio.currentTime = this.state.currentTime;
            } catch {}
          }
        }
        this.updateState({
          mediaType: 'audio',
          youtubeVideoId: null,
          youtubePlaylistId: null,
          currentCustomUrl: customResumeUrl,
          isLoading: true,
          hasError: false,
          errorMessage: null,
        });
      } else {
        const channel = channels.find((c) => c.id === targetId) || channels[0];
        this.persistChannelMeta(channel);
        const needsChannelSrcLoad =
          !this.audio.src ||
          (!isCustomChannel && !this.audio.src.includes(channel.streamUrl.replace(/^https?:\/\//, '')));

        if (needsChannelSrcLoad) {
          this.audio.src = channel.streamUrl;
          this.audio.load();
          this.updateState({
            mode: 'channel',
            mediaType: 'audio',
            youtubeVideoId: null,
            youtubePlaylistId: null,
            currentChannelId: channel.id,
            currentCustomUrl: null,
            currentSeriesId: null,
            currentEpisodeId: null,
            currentTitleAr: channel.titleAr,
            currentSheikhAr: channel.sheikhAr,
            isLoading: true,
            hasError: false,
            errorMessage: null,
          });
        } else {
          this.updateState({
            mediaType: 'audio',
            youtubeVideoId: null,
            youtubePlaylistId: null,
            isLoading: true,
            hasError: false,
            errorMessage: null,
          });
        }
      }
    }

    try {
      audioCoordinator.requestExclusive('gym_faith');
      this.audio.playbackRate = this.state.playbackRate;
      this.audio.volume = this.state.volume;
      await this.audio.play();
      if (sessionId !== this.currentSessionId) return;
      this.updateState({ isPlaying: true, isLoading: false, hasError: false, errorMessage: null });
      this.updateMediaSession();
      this.saveResumePoint();
    } catch (e: any) {
      if (sessionId !== this.currentSessionId) return;
      console.warn('Gym faith audio play error:', e);
      let userMsg = 'انقر للتشغيل أو تأكد من إعدادات الصوت.';
      if (e?.name === 'NotSupportedError') {
        userMsg = 'المتصفح لم يعثر على مصدر مدعوم لهذا الرابط حالياً.';
      } else if (e?.name === 'NotAllowedError') {
        userMsg = 'المتصفح حظر التشغيل التلقائي. انقر على زر التشغيل لبدء الصوت.';
      } else {
        this.scheduleAutoReconnect('play_catch');
        return;
      }
      this.updateState({
        isPlaying: false,
        isLoading: false,
        hasError: true,
        errorMessage: userMsg,
      });
    }
  }

  // Play On-Demand Series Episode with Seamless Continuity & Race Condition Protection
  public async playEpisode(seriesId: string, episodeId: string, startSecond = 0) {
    this.clearFadeTimer();
    this.clearReconnectTimeout();
    this.reconnectAttempts = 0;

    this.initAudio();
    if (!this.audio) return;
    this.isUserPaused = false;
    this.startWatchdog();

    const sessionId = ++this.currentSessionId;
    await this.ensureCatalogLoaded();
    if (sessionId !== this.currentSessionId) return;

    const series = this.getAllSeries().find((s) => s.id === seriesId);
    if (!series) return;

    const episode = series.episodes.find((e) => e.id === episodeId) || series.episodes[0];
    if (!episode) return;

    const isDifferent =
      this.state.mediaType !== 'audio' ||
      this.state.mode !== 'series' ||
      this.state.currentSeriesId !== series.id ||
      this.state.currentEpisodeId !== episode.id ||
      !this.audio.src;

    if (isYouTubeUrl(episode.audioUrl)) {
      if (this.audio && !this.audio.paused) {
        try {
          this.audio.pause();
        } catch {}
      }
      audioCoordinator.requestExclusive('gym_faith');
      const { videoId, playlistId } = extractYouTubeId(episode.audioUrl);
      const isDifferentYt =
        this.state.mediaType !== 'youtube' ||
        this.state.currentSeriesId !== series.id ||
        this.state.currentEpisodeId !== episode.id ||
        this.state.youtubeVideoId !== (videoId || null);

      this.updateState({
        mode: 'series',
        mediaType: 'youtube',
        youtubeVideoId: videoId || null,
        youtubePlaylistId: playlistId || null,
        youtubeUrl: episode.audioUrl,
        currentCustomUrl: null,
        currentSeriesId: series.id,
        currentEpisodeId: episode.id,
        currentTitleAr: `${series.titleAr} • ${episode.titleAr}`,
        currentSheikhAr: series.sheikhAr,
        currentTime: startSecond,
        ...(isDifferentYt ? { duration: 0, isLiveStream: false } : {}),
        isPlaying: true,
        isLoading: false,
        hasError: false,
        errorMessage: null,
      });
      if (!isDifferentYt) {
        try {
          if (startSecond > 0) {
            this.ytBridge?.seekTo(startSecond);
          }
          this.ytBridge?.play();
        } catch {}
      }
      this.saveResumePoint();
      this.updateMediaSession();
      return;
    }

    if (this.state.mediaType === 'youtube') {
      try {
        this.ytBridge?.pause();
      } catch {}
    }

    // Update UI state synchronously BEFORE awaiting IndexedDB/offline lookup so titles never lag or mismatch
    this.updateState({
      mode: 'series',
      mediaType: 'audio',
      youtubeVideoId: null,
      youtubePlaylistId: null,
      youtubeUrl: null,
      currentCustomUrl: null,
      currentSeriesId: series.id,
      currentEpisodeId: episode.id,
      currentTitleAr: `${series.titleAr} • ${episode.titleAr}`,
      currentSheikhAr: series.sheikhAr,
      isLoading: true,
      hasError: false,
      errorMessage: null,
      ...(isDifferent ? { currentTime: startSecond, duration: 0, isLiveStream: false } : {}),
    });

    if (isDifferent) {
      const playableUrl = await offlineAudioService.getPlayableUrl(episode.id, episode.audioUrl);
      // Cancel stale requests if a newer track was requested while loading
      if (sessionId !== this.currentSessionId) return;

      this.audio.src = playableUrl;
      this.audio.load();
      if (startSecond > 0) {
        try {
          this.audio.currentTime = startSecond;
        } catch {}
      }
    }

    try {
      audioCoordinator.requestExclusive('gym_faith');
      this.audio.playbackRate = this.state.playbackRate;
      this.audio.volume = this.state.volume;
      if (startSecond > 0 && !isDifferent) {
        try {
          this.audio.currentTime = startSecond;
        } catch {}
      }
      await this.audio.play();
      if (sessionId !== this.currentSessionId) return;
      this.updateState({ isPlaying: true, isLoading: false, hasError: false, errorMessage: null });
      this.updateMediaSession();
      this.saveResumePoint();
    } catch (e: any) {
      if (sessionId !== this.currentSessionId) return;
      console.warn('Episode play failed:', e);
      let userMsg = 'انقر للتشغيل أو تأكد من إعدادات الصوت.';
      if (e?.name === 'NotSupportedError') {
        userMsg = 'المتصفح لم يعثر على مصدر مدعوم لهذا المقطع حالياً.';
      } else if (e?.name === 'NotAllowedError') {
        userMsg = 'المتصفح حظر التشغيل التلقائي. انقر على زر التشغيل لبدء الصوت.';
      } else {
        this.scheduleAutoReconnect('episode_play_catch');
        return;
      }
      this.updateState({
        isPlaying: false,
        isLoading: false,
        hasError: true,
        errorMessage: userMsg,
      });
    }
  }

  // Resume last session from exact saved second (Gym or Commute!)
  public async resumeLastPlayback() {
    const resume = this.getSavedResumePoint();
    if (!resume) {
      this.play();
      return;
    }

    if (resume.mode === 'series' && resume.seriesId && resume.episodeId) {
      await this.playEpisode(resume.seriesId, resume.episodeId, resume.currentTime || 0);
    } else if (resume.channelId?.startsWith('custom_') && resume.audioUrl) {
      await this.playCustomUrl(
        resume.audioUrl,
        resume.channelTitleAr || this.state.currentTitleAr,
        resume.sheikhAr || this.state.currentSheikhAr
      );
      if (resume.currentTime > 0) {
        if (isYouTubeUrl(resume.audioUrl)) {
          this.updateState({ currentTime: resume.currentTime });
          setTimeout(() => {
            try {
              this.ytBridge?.seekTo(resume.currentTime);
            } catch {}
          }, 900);
        } else if (this.audio) {
          try {
            this.audio.currentTime = resume.currentTime;
          } catch {}
        }
      }
    } else if (resume.channelId) {
      await this.play(resume.channelId);
      if (resume.currentTime > 0 && this.audio) {
        try {
          this.audio.currentTime = resume.currentTime;
        } catch {}
      }
    } else {
      this.play();
    }
  }

  /**
   * Smooth Zero-Crossing Anti-Click Audio Pause
   * Fades out volume over 50ms before calling pause() to eliminate digital clicks/pops.
   */
  public pause(fadeMs = 50) {
    this.isUserPaused = true;
    this.stopWatchdog();
    this.clearReconnectTimeout();
    this.clearFadeTimer();

    if (this.state.mediaType === 'youtube') {
      try {
        this.ytBridge?.pause();
      } catch {}
      this.saveResumePoint();
      this.updateState({ isPlaying: false, isLoading: false });
      return;
    }

    if (!this.audio) return;
    const targetAudio = this.audio;
    const originalVol = this.state.volume;

    if (fadeMs > 0 && targetAudio.volume > 0.05 && !targetAudio.paused) {
      const steps = 5;
      const stepDuration = Math.round(fadeMs / steps);
      let currentStep = 0;
      this.fadeTimer = setInterval(() => {
        currentStep++;
        if (targetAudio) {
          targetAudio.volume = Math.max(0, originalVol * (1 - currentStep / steps));
        }
        if (currentStep >= steps) {
          this.clearFadeTimer();
          try {
            targetAudio.pause();
            targetAudio.volume = originalVol;
          } catch {}
          this.saveResumePoint();
          this.updateState({ isPlaying: false, isLoading: false });
        }
      }, stepDuration);
    } else {
      try {
        targetAudio.pause();
      } catch {}
      this.saveResumePoint();
      this.updateState({ isPlaying: false, isLoading: false });
    }
  }

  public togglePlay(channelId?: string) {
    if (channelId && channelId !== this.state.currentChannelId) {
      this.play(channelId);
      return;
    }

    if (this.state.mediaType === 'youtube') {
      if (this.state.isPlaying) {
        this.pause();
      } else {
        try {
          this.ytBridge?.play();
        } catch {}
        this.updateState({ isPlaying: true, isLoading: false });
      }
      return;
    }

    if (this.state.isPlaying) {
      this.pause();
    } else {
      if (this.state.mode === 'series' && this.state.currentSeriesId && this.state.currentEpisodeId) {
        this.playEpisode(this.state.currentSeriesId, this.state.currentEpisodeId, this.state.currentTime);
      } else {
        this.play();
      }
    }
  }

  public setChannel(channelId: string, autoPlay = true) {
    if (!this.channelsCache) {
      if (autoPlay) this.initAudio();
      void this.ensureCatalogLoaded().then(() => {
        this.setChannel(channelId, autoPlay);
      });
      return;
    }

    const channel = this.channelsCache.find((c) => c.id === channelId);
    if (!channel) return;

    localStorage.setItem(STORAGE_CHANNEL_KEY, channel.id);
    this.persistChannelMeta(channel);
    if (autoPlay) {
      this.play(channel.id);
    } else {
      if (this.audio) {
        this.audio.src = channel.streamUrl;
      }
      this.updateState({
        mode: 'channel',
        mediaType: 'audio',
        currentChannelId: channel.id,
        currentCustomUrl: null,
        currentSeriesId: null,
        currentEpisodeId: null,
        currentTitleAr: channel.titleAr,
        currentSheikhAr: channel.sheikhAr,
      });
    }
  }

  public setPlaybackRate(rate: number) {
    if (![1, 1.25, 1.5, 2].includes(rate)) return;
    if (this.state.mediaType === 'youtube') {
      try {
        this.ytBridge?.setPlaybackRate(rate);
      } catch {}
    }
    if (this.audio) {
      this.audio.playbackRate = rate;
    }
    localStorage.setItem(STORAGE_SPEED_KEY, rate.toString());
    this.updateState({ playbackRate: rate });
  }

  public setVolume(vol: number) {
    const clamped = Math.max(0, Math.min(1, vol));
    if (this.state.mediaType === 'youtube') {
      try {
        this.ytBridge?.setVolume(clamped);
      } catch {}
    }
    if (this.audio && !this.isDucking) {
      this.audio.volume = clamped;
    }
    localStorage.setItem(STORAGE_VOL_KEY, clamped.toString());
    this.updateState({ volume: clamped, isMuted: clamped === 0 });
  }

  public seekBy(seconds: number) {
    if (this.state.mediaType === 'youtube') {
      const newTime = Math.max(0, this.state.currentTime + seconds);
      try {
        this.ytBridge?.seekTo(newTime);
      } catch {}
      this.updateState({ currentTime: Math.floor(newTime) });
      return;
    }
    if (!this.audio) return;
    try {
      this.audio.currentTime = Math.max(0, this.audio.currentTime + seconds);
      this.updateState({ currentTime: Math.floor(this.audio.currentTime) });
    } catch {}
  }

  public seekTo(seconds: number) {
    if (this.state.mediaType === 'youtube') {
      try {
        this.ytBridge?.seekTo(seconds);
      } catch {}
      this.updateState({ currentTime: Math.floor(seconds) });
      return;
    }
    if (!this.audio) return;
    try {
      this.audio.currentTime = Math.max(0, seconds);
      this.updateState({ currentTime: Math.floor(this.audio.currentTime) });
    } catch {}
  }

  public duckVolume(durationMs = 2500, duckFactor = 0.25) {
    if (!this.audio || !this.state.isPlaying || this.isDucking) return;

    this.isDucking = true;
    this.preDuckVolume = this.audio.volume;
    const targetDuckVol = Math.max(0.05, this.preDuckVolume * duckFactor);

    this.audio.volume = targetDuckVol;

    setTimeout(() => {
      if (this.audio && this.isDucking) {
        this.audio.volume = this.preDuckVolume;
        this.isDucking = false;
      }
    }, durationMs);
  }

  public playNextEpisode(): boolean {
    if (this.state.mode === 'series' && this.state.currentSeriesId && this.state.currentEpisodeId) {
      const series = this.getAllSeries().find((s) => s.id === this.state.currentSeriesId);
      if (series) {
        const curIdx = series.episodes.findIndex((e) => e.id === this.state.currentEpisodeId);
        if (curIdx >= 0 && curIdx < series.episodes.length - 1) {
          const nextEp = series.episodes[curIdx + 1];
          this.playEpisode(series.id, nextEp.id, 0);
          return true;
        }
      }
    }
    return false;
  }

  public playPrevEpisode(): boolean {
    if (this.state.mode === 'series' && this.state.currentSeriesId && this.state.currentEpisodeId) {
      const series = this.getAllSeries().find((s) => s.id === this.state.currentSeriesId);
      if (series) {
        const curIdx = series.episodes.findIndex((e) => e.id === this.state.currentEpisodeId);
        if (curIdx > 0) {
          const prevEp = series.episodes[curIdx - 1];
          this.playEpisode(series.id, prevEp.id, 0);
          return true;
        }
      }
    }
    return false;
  }

  public hasNextEpisode(): boolean {
    if (this.state.mode === 'series' && this.state.currentSeriesId && this.state.currentEpisodeId) {
      const series = this.getAllSeries().find((s) => s.id === this.state.currentSeriesId);
      if (series) {
        const curIdx = series.episodes.findIndex((e) => e.id === this.state.currentEpisodeId);
        return curIdx >= 0 && curIdx < series.episodes.length - 1;
      }
    }
    return false;
  }

  public hasPrevEpisode(): boolean {
    if (this.state.mode === 'series' && this.state.currentSeriesId && this.state.currentEpisodeId) {
      const series = this.getAllSeries().find((s) => s.id === this.state.currentSeriesId);
      if (series) {
        const curIdx = series.episodes.findIndex((e) => e.id === this.state.currentEpisodeId);
        return curIdx > 0;
      }
    }
    return false;
  }

  public async playCustomUrl(url: string, titleAr: string, sheikhAr: string, isLive = false) {
    this.clearFadeTimer();
    this.clearReconnectTimeout();
    this.reconnectAttempts = 0;

    if (isYouTubeUrl(url)) {
      if (this.audio && !this.audio.paused) {
        try {
          this.audio.pause();
        } catch {}
      }
      audioCoordinator.requestExclusive('gym_faith');
      const { videoId, playlistId } = extractYouTubeId(url);
      const isDifferentYt =
        this.state.mediaType !== 'youtube' ||
        this.state.youtubeUrl !== url ||
        this.state.youtubeVideoId !== (videoId || null);

      this.updateState({
        mode: 'channel',
        mediaType: 'youtube',
        youtubeVideoId: videoId || null,
        youtubePlaylistId: playlistId || null,
        youtubeUrl: url,
        currentChannelId: 'custom_' + Date.now(),
        currentCustomUrl: url,
        currentSeriesId: null,
        currentEpisodeId: null,
        currentTitleAr: titleAr,
        currentSheikhAr: sheikhAr,
        ...(isDifferentYt ? { currentTime: 0, duration: 0, isLiveStream: false } : {}),
        isPlaying: true,
        isLoading: false,
        hasError: false,
        errorMessage: null,
      });
      if (!isDifferentYt) {
        try {
          this.ytBridge?.play();
        } catch {}
      }
      this.saveResumePoint();
      this.updateMediaSession();
      return;
    }

    if (this.state.mediaType === 'youtube') {
      try {
        this.ytBridge?.pause();
      } catch {}
    }

    const { channels } = await this.ensureCatalogLoaded();
    // Check if this URL matches an existing GymAudioChannel strictly
    const matchedChannel = channels.find(
      (c) => c.streamUrl === url || c.id === url
    );

    if (matchedChannel) {
      this.setChannel(matchedChannel.id, true);
      return;
    }

    this.initAudio();
    if (!this.audio) return;
    this.isUserPaused = false;
    this.startWatchdog();

    const sessionId = ++this.currentSessionId;

    const isDifferent =
      this.state.mediaType !== 'audio' ||
      !this.audio.src ||
      !this.audio.src.includes(url.replace(/^https?:\/\//, ''));
    if (isDifferent) {
      this.audio.src = url;
      this.audio.load();
    }

    const customId = 'custom_' + Date.now();

    this.updateState({
      mode: 'channel',
      mediaType: 'audio',
      youtubeVideoId: null,
      youtubePlaylistId: null,
      youtubeUrl: null,
      currentChannelId: customId,
      currentCustomUrl: url,
      currentSeriesId: null,
      currentEpisodeId: null,
      currentTitleAr: titleAr,
      currentSheikhAr: sheikhAr,
      isLoading: true,
      hasError: false,
      errorMessage: null,
      ...(isDifferent ? { currentTime: 0, duration: 0, isLiveStream: Boolean(isLive) } : { isLiveStream: Boolean(isLive) || this.state.isLiveStream }),
    });
    this.saveResumePoint();

    try {
      audioCoordinator.requestExclusive('gym_faith');
      this.audio.playbackRate = this.state.playbackRate;
      this.audio.volume = this.state.volume;
      await this.audio.play();
      if (sessionId !== this.currentSessionId) return;
      this.updateState({ isPlaying: true, isLoading: false, hasError: false, errorMessage: null });
      this.updateMediaSession();
      this.saveResumePoint();
    } catch (e: any) {
      if (sessionId !== this.currentSessionId) return;
      console.warn('Custom audio play failed:', e);
      let userMsg = 'تعذر تشغيل هذا المقطع الصوتي حالياً.';
      if (e?.name === 'NotAllowedError') {
        userMsg = 'المتصفح منع التشغيل التلقائي. انقر على زر التشغيل لبدء الصوت.';
      } else {
        this.scheduleAutoReconnect('custom_play_catch');
        return;
      }
      this.updateState({
        isPlaying: false,
        isLoading: false,
        hasError: true,
        errorMessage: userMsg,
      });
    }
  }

  public stop() {
    this.isUserPaused = true;
    this.stopWatchdog();
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    this.pause(0);
    if (this.audio) {
      this.audio.currentTime = 0;
    }
    this.updateState({ isPlaying: false, isLoading: false, currentTime: 0 });
  }

  public stopAndUnload() {
    this.isUserPaused = true;
    this.stopWatchdog();
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    if (this.audio) {
      this.saveResumePoint();
      this.audio.pause();
      this.audio.src = '';
      this.audio = null;
    }
    this.updateState({ isPlaying: false, isLoading: false });
  }
}

export const isSoundCloudUrl = (url?: string): boolean => {
  if (!url) return false;
  return url.toLowerCase().includes('soundcloud.com');
};

export const getSoundCloudEmbedUrl = (url: string): string => {
  return `https://w.soundcloud.com/player/?url=${encodeURIComponent(
    url
  )}&color=%23d97706&auto_play=true&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false`;
};



export const gymFaithAudio = new GymFaithAudioService();

const subscribeAudioCoarseSync = (listener: () => void) =>
  gymFaithAudio.subscribeCoarseSync(listener);

const subscribeAudioProgressSync = (listener: () => void) =>
  gymFaithAudio.subscribeProgressSync(listener);

export function shallowEqual<T>(a: T, b: T): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) {
    return false;
  }
  const recA = a as Record<string, unknown>;
  const recB = b as Record<string, unknown>;
  const keysA = Object.keys(recA);
  const keysB = Object.keys(recB);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(recB, key) || !Object.is(recA[key], recB[key])) {
      return false;
    }
  }
  return true;
}

/**
 * Subscribe to a slice of coarse audio state (never re-renders on `currentTime` / `duration` ticks).
 */
export function useAudioState<T = GymFaithAudioState>(
  selector: (state: GymFaithAudioState) => T = ((s: GymFaithAudioState) => s as unknown as T),
  isEqual: (a: T, b: T) => boolean = Object.is
): T {
  const cacheRef = useRef<{
    initialized: boolean;
    slice: T | undefined;
  }>({
    initialized: false,
    slice: undefined,
  });

  const getSnapshot = useCallback((): T => {
    const nextState = gymFaithAudio.getCoarseState();
    const nextSlice = selector(nextState);
    const cache = cacheRef.current;
    if (cache.initialized && isEqual(cache.slice as T, nextSlice)) {
      return cache.slice as T;
    }
    cache.initialized = true;
    cache.slice = nextSlice;
    return nextSlice;
  }, [selector, isEqual]);

  return useSyncExternalStore(subscribeAudioCoarseSync, getSnapshot, getSnapshot);
}

/**
 * Subscribe only to playback progress (`currentTime`, `duration`) or a derived slice of it.
 */
export function useAudioProgress(): AudioProgressState;
export function useAudioProgress<T>(
  selector: (progress: AudioProgressState) => T,
  isEqual?: (a: T, b: T) => boolean
): T;
export function useAudioProgress<T = AudioProgressState>(
  selector: (progress: AudioProgressState) => T = ((p: AudioProgressState) => p as unknown as T),
  isEqual: (a: T, b: T) => boolean = Object.is
): T {
  const cacheRef = useRef<{
    initialized: boolean;
    slice: T | undefined;
  }>({
    initialized: false,
    slice: undefined,
  });

  const getSnapshot = useCallback((): T => {
    const nextProgress = gymFaithAudio.getProgress();
    const nextSlice = selector(nextProgress);
    const cache = cacheRef.current;
    if (cache.initialized && isEqual(cache.slice as T, nextSlice)) {
      return cache.slice as T;
    }
    cache.initialized = true;
    cache.slice = nextSlice;
    return nextSlice;
  }, [selector, isEqual]);

  return useSyncExternalStore(subscribeAudioProgressSync, getSnapshot, getSnapshot);
}
