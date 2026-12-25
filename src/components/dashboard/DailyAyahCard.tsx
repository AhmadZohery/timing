import React, { useMemo } from 'react';
import { BookOpen, ChevronRight } from 'lucide-react';
import type { DailyTadabburItem } from '../../data/dailyTadabburData';
import { ArabicText } from '../../ui/ArabicText';
import { InkHighlight } from '../../ui/InkHighlight';

export interface DailyAyahCardProps {
  isAr: boolean;
  item: DailyTadabburItem;
  onOpen: () => void;
}

function extractWholeAyahExcerpt(arabicText: string, maxChars = 150): string {
  const rawMatches = arabicText.match(/[^\u06DD]+(?:\u06DD[\u0660-\u0669\d]*)?/g);
  const parts = rawMatches ? rawMatches.map((s) => s.trim()).filter(Boolean) : [arabicText];
  let out = '';
  for (const part of parts) {
    if (out && `${out} ${part}`.length > maxChars) break;
    out = out ? `${out} ${part}` : part;
  }
  return out || arabicText;
}

function findAyahKeyPhraseAtWordBoundary(
  ayahText: string,
  wordMeanings: ReadonlyArray<{ word: string }>
): { before: string; match: string; after: string } | null {
  const isBoundaryBefore = (str: string, idx: number) =>
    idx === 0 || /[\s\u06DD﴿«]/.test(str[idx - 1]);
  const isBoundaryAfter = (str: string, endIdx: number) =>
    endIdx >= str.length || /[\s\u06DD﴾»،؛.]/.test(str[endIdx]);

  const multiWord = wordMeanings.filter((wm) => wm.word.trim().includes(' ')).reverse();
  const singleWord = wordMeanings.filter((wm) => !wm.word.trim().includes(' ')).reverse();

  for (const candidate of [...multiWord, ...singleWord]) {
    const phrase = candidate.word.trim();
    if (!phrase) continue;
    const idx = ayahText.indexOf(phrase);
    if (
      idx !== -1 &&
      isBoundaryBefore(ayahText, idx) &&
      isBoundaryAfter(ayahText, idx + phrase.length)
    ) {
      return {
        before: ayahText.slice(0, idx),
        match: phrase,
        after: ayahText.slice(idx + phrase.length),
      };
    }
  }
  return null;
}

export const DailyAyahCard: React.FC<DailyAyahCardProps> = ({ isAr, item, onOpen }) => {
  const ayahDisplay = useMemo(
    () => extractWholeAyahExcerpt(item.quran.arabicText),
    [item.quran.arabicText]
  );

  const highlightParts = useMemo(
    () => findAyahKeyPhraseAtWordBoundary(ayahDisplay, item.quran.wordMeanings || []),
    [ayahDisplay, item.quran.wordMeanings]
  );

  const sourceLabel = `${item.quran.surahName} · ${item.quran.ayahRange}`;

  return (
    <button
      type="button"
      data-testid="daily-ayah-card"
      onClick={onOpen}
      aria-label={
        isAr
          ? 'آية وتدبر اليوم: اضغط لقراءة التفسير'
          : "Today's ayah: tap to read the tafsir"
      }
      className="bento-press relative w-full h-full rounded-[24px] p-5 opaline-glass bg-white/92 dark:bg-plum-deep/90 border border-plum-border/80 dark:border-solar-gold/25 text-plum-deep dark:text-zinc-100 text-start flex flex-col justify-between gap-3.5 cursor-pointer"
    >
      {/* Delicate inner sanctuary hairline frame */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 rounded-2xl border border-solar-gold/30 dark:border-solar-gold/25"
      />

      <span className="relative z-10 w-full flex items-center justify-between gap-2 text-xs font-semibold text-solar-gold-ink dark:text-solar-gold">
        <span className="inline-flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{isAr ? 'آية وتدبر اليوم' : 'Daily Ayah & Tadabbur'}</span>
        </span>
        <span className="text-plum-royal/80 dark:text-zinc-300 font-medium">
          {highlightParts ? (
            sourceLabel
          ) : (
            <InkHighlight type="underline" color="var(--color-solar-gold)" multiline={false}>
              {sourceLabel}
            </InkHighlight>
          )}
        </span>
      </span>

      <ArabicText
        variant="ayah"
        as="span"
        className="relative z-10 block text-center text-lg sm:text-xl text-plum-deep dark:text-zinc-100 px-1 py-1"
      >
        ﴿
        {highlightParts ? (
          <>
            {highlightParts.before}
            <InkHighlight type="underline" color="var(--color-solar-gold)" multiline={false}>
              {highlightParts.match}
            </InkHighlight>
            {highlightParts.after}
          </>
        ) : (
          ayahDisplay
        )}
        ﴾
      </ArabicText>

      <span className="relative z-10 w-full flex items-center justify-between gap-2 text-xs text-plum-royal/75 dark:text-zinc-300/85 pt-2.5 border-t border-plum-royal/10 dark:border-white/10">
        <span>
          {isAr
            ? 'اضغط لفتح بطاقة التدبر والفائدة العملية'
            : 'Tap to open Tadabbur & practical takeaways'}
        </span>
        <ChevronRight
          className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold shrink-0 rtl:-scale-x-100"
          aria-hidden="true"
        />
      </span>
    </button>
  );
};

export default DailyAyahCard;
