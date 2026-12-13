import React from 'react';

interface StationViewSkeletonProps {
  isAr?: boolean;
}

/**
 * Lightweight DESIGN.md-aligned skeleton shown while a lazy station chunk loads.
 * Matches standard station geometry (hero stage + twin bento cards + action footer)
 * to prevent layout jumps and preserve horizontal swipe gestures.
 */
export const StationViewSkeleton: React.FC<StationViewSkeletonProps> = ({ isAr = true }) => {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={isAr ? 'جاري تحميل المحطة...' : 'Loading station...'}
      className="space-y-5 min-h-[560px]"
    >
      {/* Obsidian Station Hero Stage Skeleton */}
      <div className="celestial-obsidian-stage rounded-[28px] p-4 sm:p-5 border border-white/10 min-h-[88px] flex items-center justify-between gap-3.5">
        <div className="flex items-center gap-3.5 min-w-0 flex-1 motion-safe:animate-pulse">
          <div className="w-12 h-12 rounded-2xl bg-white/10 shrink-0" />
          <div className="space-y-2 flex-1 max-w-sm">
            <div className="flex items-center gap-2">
              <div className="h-4 w-20 rounded-full bg-white/15" />
              <div className="h-4 w-28 rounded-full bg-white/10" />
            </div>
            <div className="h-5 w-48 max-w-full rounded-lg bg-white/15" />
          </div>
        </div>
        <div className="h-9 w-24 rounded-full bg-white/10 shrink-0 motion-safe:animate-pulse hidden sm:block" />
      </div>

      {/* Primary Station Content Bento Grid Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[0, 1].map((idx) => (
          <div
            key={idx}
            className="surface-card-3d rounded-[24px] border border-zinc-200/80 dark:border-white/10 p-5 sm:p-6 min-h-[260px] flex flex-col justify-between gap-4"
          >
            <div className="space-y-3 motion-safe:animate-pulse">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-zinc-200/80 dark:bg-zinc-800 shrink-0" />
                  <div className="space-y-1.5">
                    <div className="h-4 w-36 rounded-md bg-zinc-200/80 dark:bg-zinc-800" />
                    <div className="h-3 w-24 rounded-md bg-zinc-200/60 dark:bg-zinc-800/70" />
                  </div>
                </div>
                <div className="h-6 w-14 rounded-full bg-zinc-200/70 dark:bg-zinc-800" />
              </div>

              <div className="h-2.5 w-full rounded-full bg-zinc-200/70 dark:bg-zinc-800 mt-4" />
              <div className="space-y-2 pt-2">
                <div className="h-10 w-full rounded-2xl bg-zinc-100 dark:bg-zinc-800/60" />
                <div className="h-10 w-5/6 rounded-2xl bg-zinc-100 dark:bg-zinc-800/60" />
              </div>
            </div>

            <div className="h-11 w-full rounded-full bg-zinc-200/70 dark:bg-zinc-800 motion-safe:animate-pulse" />
          </div>
        ))}
      </div>

      {/* Station Footer Action Skeleton */}
      <div className="surface-card-3d rounded-[24px] border border-zinc-200/80 dark:border-white/10 p-4 min-h-[76px] flex items-center justify-between gap-3">
        <div className="h-4 w-40 rounded-md bg-zinc-200/70 dark:bg-zinc-800 motion-safe:animate-pulse" />
        <div className="h-11 w-36 rounded-full bg-zinc-200/80 dark:bg-zinc-800 motion-safe:animate-pulse" />
      </div>
    </div>
  );
};
