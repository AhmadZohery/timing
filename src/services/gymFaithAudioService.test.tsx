// @vitest-environment jsdom
import { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  GymFaithAudioService,
  gymFaithAudio,
  shallowEqual,
  useAudioProgress,
  useAudioState,
} from './gymFaithAudioService';

describe('GymFaithAudioService coarse vs progress channel split', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not notify coarse subscribers on progress-only updates (1Hz ticks / seek)', async () => {
    vi.useFakeTimers();
    const service = new GymFaithAudioService();

    const coarseListener = vi.fn();
    const progressListener = vi.fn();

    const unsubCoarse = service.subscribe(coarseListener);
    const unsubProgress = service.subscribeProgress(progressListener);

    // Initial synchronous emission on subscribe
    expect(coarseListener).toHaveBeenCalledTimes(1);
    expect(progressListener).toHaveBeenCalledTimes(1);

    coarseListener.mockClear();
    progressListener.mockClear();

    // Start a YouTube episode so updateYouTubeProgress accepts ticks
    await service.playCustomUrl(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'درس إيماني',
      'الشيخ'
    );

    // Track switch emits coarse state once
    expect(coarseListener.mock.calls.length).toBeGreaterThanOrEqual(1);
    coarseListener.mockClear();
    progressListener.mockClear();

    const coarseBefore = service.getCoarseState();

    // Simulate 1Hz progress ticks over 5 seconds (crosses the 3s saveResumePoint throttle too)
    for (let sec = 1; sec <= 5; sec++) {
      vi.advanceTimersByTime(1000);
      service.updateYouTubeProgress(sec, 600, true);
    }

    // Progress channel fired on every tick
    expect(progressListener).toHaveBeenCalledTimes(5);
    expect(progressListener).toHaveBeenLastCalledWith({ currentTime: 5, duration: 600 });

    // Coarse channel remained completely silent during progress ticks & throttled resume saves
    expect(coarseListener).not.toHaveBeenCalled();
    expect(service.getCoarseState()).toBe(coarseBefore);

    // Seek while paused/playing only triggers progress channel
    service.seekTo(120);
    expect(progressListener).toHaveBeenCalledTimes(6);
    expect(progressListener).toHaveBeenLastCalledWith({ currentTime: 120, duration: 600 });
    expect(coarseListener).not.toHaveBeenCalled();

    // Non-progress coarse updates (volume, playbackRate, pause) DO fire coarse listeners
    service.setVolume(0.5);
    expect(coarseListener).toHaveBeenCalledTimes(1);
    expect(service.getCoarseState().volume).toBe(0.5);
    expect(progressListener).toHaveBeenCalledTimes(6);

    service.setPlaybackRate(1.5);
    expect(coarseListener).toHaveBeenCalledTimes(2);
    expect(service.getCoarseState().playbackRate).toBe(1.5);
    expect(progressListener).toHaveBeenCalledTimes(6);

    service.pause();
    expect(coarseListener.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(service.getCoarseState().isPlaying).toBe(false);

    unsubCoarse();
    unsubProgress();
    service.stopAndUnload();
  });

  it('keeps useAudioState immune to 1Hz progress ticks while useAudioProgress updates', async () => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;

    let coarseRenders = 0;
    let progressRenders = 0;
    let latestSlice = { isPlaying: false, title: '' };
    let latestProgress = { currentTime: 0, duration: 0 };

    const CoarseProbe = () => {
      const slice = useAudioState(
        (s) => ({ isPlaying: s.isPlaying, title: s.currentTitleAr }),
        shallowEqual
      );
      useEffect(() => {
        coarseRenders++;
        latestSlice = slice;
      });
      return null;
    };

    const ProgressProbe = () => {
      const progress = useAudioProgress();
      useEffect(() => {
        progressRenders++;
        latestProgress = progress;
      });
      return null;
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <>
          <CoarseProbe />
          <ProgressProbe />
        </>
      );
    });

    const initialCoarseRenders = coarseRenders;
    const initialProgressRenders = progressRenders;

    // Start a YouTube item on the singleton
    await act(async () => {
      await gymFaithAudio.playCustomUrl(
        'https://www.youtube.com/watch?v=abcdefghijk',
        'مجلس الوعي',
        'د. أحمد'
      );
    });

    expect(coarseRenders).toBeGreaterThan(initialCoarseRenders);
    expect(progressRenders).toBeGreaterThanOrEqual(initialProgressRenders);
    expect(latestSlice).toEqual({ isPlaying: true, title: 'مجلس الوعي' });

    const rendersAfterStart = coarseRenders;
    const progressRendersAfterStart = progressRenders;

    // Emit multiple 1Hz progress updates
    await act(async () => {
      gymFaithAudio.updateYouTubeProgress(1, 300, true);
    });
    await act(async () => {
      gymFaithAudio.updateYouTubeProgress(2, 300, true);
    });
    await act(async () => {
      gymFaithAudio.updateYouTubeProgress(3, 300, true);
    });

    // Coarse slice component NEVER re-rendered during 1Hz ticks
    expect(coarseRenders).toBe(rendersAfterStart);
    // Progress component updated for each progress tick
    expect(progressRenders).toBe(progressRendersAfterStart + 3);
    expect(latestProgress).toEqual({ currentTime: 3, duration: 300 });

    // Changing an unselected coarse field (volume) also skips re-render via shallowEqual
    await act(async () => {
      gymFaithAudio.setVolume(0.4);
    });
    expect(coarseRenders).toBe(rendersAfterStart);
    expect(progressRenders).toBe(progressRendersAfterStart + 3);

    // Changing a selected coarse field (pause -> isPlaying=false) triggers CoarseProbe
    await act(async () => {
      gymFaithAudio.pause();
    });
    expect(coarseRenders).toBeGreaterThan(rendersAfterStart);
    expect(latestSlice.isPlaying).toBe(false);

    await act(async () => {
      root.unmount();
    });
    container.remove();
    gymFaithAudio.stopAndUnload();
  });

  it('does not notify coarse subscribers on HTML5 Audio timeupdate or loadedmetadata events', async () => {
    const audioListeners = new Map<string, Array<() => void>>();
    const mockAudio = {
      preload: '',
      volume: 0.85,
      playbackRate: 1,
      src: '',
      currentTime: 0,
      duration: 0,
      paused: true,
      readyState: 4,
      addEventListener: vi.fn((event: string, cb: () => void) => {
        const list = audioListeners.get(event) || [];
        list.push(cb);
        audioListeners.set(event, list);
      }),
      load: vi.fn(),
      play: vi.fn(async () => {
        mockAudio.paused = false;
        audioListeners.get('playing')?.forEach((cb) => cb());
      }),
      pause: vi.fn(() => {
        mockAudio.paused = true;
        audioListeners.get('pause')?.forEach((cb) => cb());
      }),
    };

    vi.stubGlobal(
      'Audio',
      vi.fn(function () {
        return mockAudio;
      })
    );

    const service = new GymFaithAudioService();
    const coarseListener = vi.fn();
    const progressListener = vi.fn();

    const unsubCoarse = service.subscribe(coarseListener);
    const unsubProgress = service.subscribeProgress(progressListener);

    await service.play('makkah_quran_radio');

    coarseListener.mockClear();
    progressListener.mockClear();

    // Metadata loads -> duration updates (progress only)
    mockAudio.duration = 420;
    audioListeners.get('loadedmetadata')?.forEach((cb) => cb());
    expect(progressListener).toHaveBeenCalledWith({ currentTime: 0, duration: 420 });
    expect(coarseListener).not.toHaveBeenCalled();

    // Multiple 1Hz timeupdate ticks -> progress updates only, ZERO coarse notifications
    for (let t = 1; t <= 4; t++) {
      mockAudio.currentTime = t;
      audioListeners.get('timeupdate')?.forEach((cb) => cb());
    }

    expect(progressListener).toHaveBeenCalledTimes(5);
    expect(progressListener).toHaveBeenLastCalledWith({ currentTime: 4, duration: 420 });
    expect(coarseListener).not.toHaveBeenCalled();

    unsubCoarse();
    unsubProgress();
    service.stopAndUnload();
    vi.unstubAllGlobals();
  });
});
