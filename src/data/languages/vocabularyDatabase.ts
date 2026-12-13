import { ENGLISH_WORDS } from './english';
import { SPANISH_WORDS } from './spanish';
import { FRENCH_WORDS } from './french';
import { ITALIAN_WORDS } from './italian';
import { GERMAN_WORDS } from './german';
import type { VocabularyWord } from './languageMeta';

export {
  CATEGORY_INFO,
  CEFR_LEVELS_INFO,
  TARGET_LANGUAGES,
  type TargetLanguageCode,
  type WordCategory,
  type CategoryInfo,
  type TargetLanguage,
  type CefrLevel,
  type CefrLevelInfo,
  type VocabularyWord,
} from './languageMeta';

export const VOCABULARY_DATABASE: VocabularyWord[] = [
  ...ENGLISH_WORDS,
  ...SPANISH_WORDS,
  ...FRENCH_WORDS,
  ...ITALIAN_WORDS,
  ...GERMAN_WORDS,
];
