import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Play,
  Pause,
  RotateCcw,
  Search,
  Volume2,
  X,
  Disc3,
  Heart,
  Moon,
  ChevronDown,
  ChevronUp,
  Loader2,
  Tv,
  Headphones,
  Radio,
  Globe,
  GraduationCap,
  Landmark,
  Cloud,
  Compass,
  Sparkles,
  Plus,
  PenLine,
  Bookmark,
  GitBranch,
  ListPlus,
  Check,
  Clock,
  ShieldCheck,
  ExternalLink,
  Repeat,
  Target,
  ScrollText,
  Brain,
  Eye,
  RotateCw,
  Award,
  Share2,
  Trash2,
  Mic,
  Wind,
  CloudRain,
  Flame,
  Zap,
  Car,
  FastForward,
  Rewind,
  SkipForward,
  Image as ImageIcon,
  HeartPulse,
  CirclePlay,
} from 'lucide-react';
import { MidmarMasmaIcon } from '../../ui/MidmarIcons';
import {
  gymFaithAudio,
  getSoundCloudEmbedUrl,
  isSoundCloudUrl,
  shallowEqual,
  useAudioProgress,
  useAudioState,
} from '../../services/gymFaithAudioService';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';
import { VirtualizedList } from '../../ui/VirtualizedList';
import { formatAudioClock, LIVE_LABEL_AR } from '../../utils/audioTime';
import {
  SCHOLARS_DIRECTORY,
  FAITH_AUDIO_SERIES,
  GYM_FAITH_CHANNELS,
  type FaithAudioSeries,
  type FaithAudioEpisode,
} from '../../data/gymFaithAudioData';

gymFaithAudio.registerCatalog(GYM_FAITH_CHANNELS, FAITH_AUDIO_SERIES);

export interface MobileAudioTrack {
  id: string;
  titleAr: string;
  titleEn: string;
  sheikhAr: string;
  sheikhEn: string;
  category:
    | 'khutbah'
    | 'quran'
    | 'adhkar'
    | 'tazkiyah'
    | 'radio'
    | 'world_radio'
    | 'mindset'
    | 'zawaj'
    | 'siyra'
    | 'men_fiqh'
    | 'women_fiqh';
  audioUrl: string;
  durationFormatted: string;
  badgeAr: string;
  badgeEn?: string;
  icon: string;
  isLive?: boolean;
  sourceType?: 'mp3' | 'youtube' | 'soundcloud';
  rating?: string;
  viewsLabel?: string;
  takeawayAr?: string;
}

export interface SoundCloudScholarDeck {
  id: string;
  scholarAr: string;
  titleAr: string;
  descriptionAr: string;
  soundcloudUrl: string;
  rating: string;
  listenersAr: string;
  badgeAr: string;
  emoji: string;
}

export const VERIFIED_SOUNDCLOUD_DECKS: SoundCloudScholarDeck[] = [
  {
    id: 'sc_ayman_abdelrahim',
    scholarAr: 'م. أيمن عبد الرحيم (فك الله أسره)',
    titleAr: 'الأرشيف الصوتي الكامل لدورات الوعي والتاريخ والبيت المسلم',
    descriptionAr: 'تأسيس وعي المسلم المعاصر، دورة البيت المسلم، مدخل التاريخ الإسلامي، وسيكولوجية الجماهير.',
    soundcloudUrl: 'https://soundcloud.com/aymanabdelrahim',
    rating: '5.0 ⭐',
    listenersAr: '+2.4M استماع',
    badgeAr: '🔥 الأعلى تقييماً في الوعي',
    emoji: '🧠',
  },
  {
    id: 'sc_ahmed_abdelmonem',
    scholarAr: 'د. أحمد عبد المنعم',
    titleAr: 'مجالس القرآن، برنامج هدى للناس، وأمسيات ترميم النفس',
    descriptionAr: 'تدبر سور القرآن العظيم، تزكية النفس وإصلاح الأسرة على منهج أهل السنة والجماعة الصافي.',
    soundcloudUrl: 'https://soundcloud.com/ahmed-abdelmonem',
    rating: '4.9 ⭐',
    listenersAr: '+1.8M استماع',
    badgeAr: '🌱 تدبر وترميم النفس',
    emoji: '📖',
  },
  {
    id: 'sc_eyad_qunaibi',
    scholarAr: 'د. إياد قنيبي',
    titleAr: 'سلسلة رحلة اليقين، فن حسن الظن بالله، والمناعة العقدية',
    descriptionAr: 'براهين الإيمان القاطعة، نقض الشبهات المادية والإلحادية، وتثبيت اليقين في القلوب.',
    soundcloudUrl: 'https://soundcloud.com/eyadqunaibi',
    rating: '5.0 ⭐',
    listenersAr: '+3.1M استماع',
    badgeAr: '🛡️ براهين اليقين',
    emoji: '🌟',
  },
  {
    id: 'sc_altarefe',
    scholarAr: 'الشيخ عبد العزيز الطريفي (فك الله أسره)',
    titleAr: 'ديوان الطريفي: العقيدة الأثرية، التفسير والبيان، وفقه السنن',
    descriptionAr: 'صفاء عقيدة السلف الصالح، شرح عقيدة الرازيين، وتفسير آيات الأحكام باستقلالية ورسوخ.',
    soundcloudUrl: 'https://soundcloud.com/altarefe',
    rating: '5.0 ⭐',
    listenersAr: '+2.9M استماع',
    badgeAr: '🕋 صفاء العقيدة الأثرية',
    emoji: '🏛️',
  },
  {
    id: 'sc_alsakran',
    scholarAr: 'الشيخ إبراهيم السكران (فك الله أسره)',
    titleAr: 'رقائق القرآن، مسلكيات، الماجريات، والطريق إلى القرآن',
    descriptionAr: 'عمق تدبري يوقظ القلب من الغفلة والشتات المعاصر ويعيد بوصلة الروح إلى الوحي.',
    soundcloudUrl: 'https://soundcloud.com/alsakran',
    rating: '4.9 ⭐',
    listenersAr: '+1.5M استماع',
    badgeAr: '💎 رقائق ومسلكيات',
    emoji: '✨',
  },
  {
    id: 'sc_alheweny',
    scholarAr: 'الشيخ أبو إسحاق الحويني (حفظه الله)',
    titleAr: 'مدرسة الحياة، زهر الفردوس، والذب عن السنة النبوية',
    descriptionAr: 'مجالس علمية وتربوية في نصرة السنة النبوية، فضائل الصحابة، ونقد شطحات المتصوفة وأهل البدع.',
    soundcloudUrl: 'https://soundcloud.com/alheweny',
    rating: '4.9 ⭐',
    listenersAr: '+2.2M استماع',
    badgeAr: '🦁 مدرسة الحياة والسنة',
    emoji: '🦁',
  },
];

// 60+ Verified High-Quality Audio & YouTube Tracks and Live Radios (100% Pure Sunni Athari Creed)
export const VERIFIED_FAITH_TRACKS: MobileAudioTrack[] = [
  // --- 0. روائع ومحاضرات يوتيوب الأعلى تقييماً (تعمل صوتياً ومرئياً بالخلفية) ---
  {
    id: 'yt_ayman_waay_01',
    titleAr: 'دورة تأسيس وعي المسلم المعاصر (المحاضرة التأسيسية الكبرى)',
    titleEn: 'Foundations of Contemporary Muslim Awareness - Ep 1',
    sheikhAr: 'م. أيمن عبد الرحيم (فك الله أسره)',
    sheikhEn: 'Eng. Ayman Abdelrahim',
    category: 'mindset',
    audioUrl: 'https://www.youtube.com/watch?v=ei9FVKHZxxM',
    durationFormatted: '2:02:21',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🧠',
    sourceType: 'youtube',
    rating: '5.0 ⭐ (الأعلى تقييماً)',
    viewsLabel: '+1.4M مشاهدة',
    takeawayAr: 'كيف يتشكل وعي الإنسان المسلم؟ وكيف نتحرر من التبعية الفكرية والغفلة الحضارية؟',
  },
  {
    id: 'yt_ayman_bayt_01',
    titleAr: 'دورة البيت المسلم المعاصر: كيف نبني أسرة مسلمة راسخة؟',
    titleEn: 'The Contemporary Muslim Home - Lecture 1',
    sheikhAr: 'م. أيمن عبد الرحيم (فك الله أسره)',
    sheikhEn: 'Eng. Ayman Abdelrahim',
    category: 'zawaj',
    audioUrl: 'https://www.youtube.com/watch?v=QGCpSj3CvcM',
    durationFormatted: '49:10',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🏡',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+980K مشاهدة',
    takeawayAr: 'خريطة طريق عملية لاختيار شريك الحياة وتأسيس بيت يقوم على السكن والمودة والرحمة.',
  },
  {
    id: 'yt_sayed_kamel_01',
    titleAr: 'كامل الصورة: التحدي القرآني الذي أعجز البشرية وبراهين الوحي',
    titleEn: 'Full Picture: The Miraculous Quranic Challenge',
    sheikhAr: 'الشيخ أحمد بن يوسف السيد',
    sheikhEn: 'Sheikh Ahmad Al-Sayed',
    category: 'mindset',
    audioUrl: 'https://www.youtube.com/watch?v=WRn9vB8A8xI',
    durationFormatted: '11:19',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '💡',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+620K مشاهدة',
    takeawayAr: 'بناء اليقين العقلي والبرهاني بإعجاز القرآن الكريم وحفظ السنة النبوية المطهرة.',
  },
  {
    id: 'yt_sayed_aqwal_02',
    titleAr: 'كامل الصورة: كيف نتعامل مع الأقوال والشبهات المعاصرة؟',
    titleEn: 'Full Picture: Dealing with Modern Doubts',
    sheikhAr: 'الشيخ أحمد بن يوسف السيد',
    sheikhEn: 'Sheikh Ahmad Al-Sayed',
    category: 'mindset',
    audioUrl: 'https://www.youtube.com/watch?v=WI10HLTY9r8',
    durationFormatted: '07:25',
    badgeAr: '▶️ يوتيوب • 4.9 ⭐',
    icon: '🛡️',
    sourceType: 'youtube',
    rating: '4.9 ⭐',
    viewsLabel: '+540K مشاهدة',
    takeawayAr: 'ميزان أهل السنة والجماعة في فحص الأفكار الوافدة والرد على الشبهات بأصول علمية راسخة.',
  },
  {
    id: 'yt_qunaibi_yaqeen_01',
    titleAr: 'سلسلة رحلة اليقين (1): بناء الدعائم العقلية والفطرية للإيمان',
    titleEn: 'Journey of Certainty (1): Building Foundations of Faith',
    sheikhAr: 'د. إياد قنيبي',
    sheikhEn: 'Dr. Eyad Qunaibi',
    category: 'mindset',
    audioUrl: 'https://www.youtube.com/watch?v=tePvGHNP5Gw',
    durationFormatted: '05:22',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🌟',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+2.1M مشاهدة',
    takeawayAr: 'أقوى سلسلة مرئية وصوتية في هدم الإلحاد والمادية وتثبيت أصول الإيمان بالله والرسالة.',
  },
  {
    id: 'yt_abdelmonem_majales_01',
    titleAr: 'أهمية مجالس القرآن في تزكية النفس وترميم القلب والمجتمع',
    titleEn: 'Importance of Quran Gatherings in Soul Purification',
    sheikhAr: 'د. أحمد عبد المنعم',
    sheikhEn: 'Dr. Ahmed Abdelmonem',
    category: 'tazkiyah',
    audioUrl: 'https://www.youtube.com/watch?v=b7rzFL1Q4iM',
    durationFormatted: '41:14',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🌱',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+490K مشاهدة',
    takeawayAr: 'كيف نصنع بيئة إيمانية حية بالقرآن تحمي القلب والأسرة من قسوة الحياة والغفلة؟',
  },
  {
    id: 'yt_abdelmonem_fatiha_02',
    titleAr: 'أسرار سورة الفاتحة ومفاتح العبودية والهداية اليومية',
    titleEn: 'Secrets of Surah Al-Fatiha & Daily Guidance',
    sheikhAr: 'د. أحمد عبد المنعم',
    sheikhEn: 'Dr. Ahmed Abdelmonem',
    category: 'tazkiyah',
    audioUrl: 'https://www.youtube.com/watch?v=lIHL1w6x1iM',
    durationFormatted: '39:50',
    badgeAr: '▶️ يوتيوب • 4.9 ⭐',
    icon: '📖',
    sourceType: 'youtube',
    rating: '4.9 ⭐',
    viewsLabel: '+410K مشاهدة',
    takeawayAr: 'تدبر عميق يغير صلاتك ويجعل قراءة الفاتحة سبعة عشر مرة يومياً شفاءً ونوراً لقلبك.',
  },
  {
    id: 'yt_tarefe_aqeedah_01',
    titleAr: 'شرح عقيدة أهل السنة للرازيين: صفاء الاعتقاد الأثري ونبذ البدع',
    titleEn: 'Explanation of Ahlus-Sunnah Creed (Al-Raziyayn)',
    sheikhAr: 'الشيخ عبد العزيز الطريفي (فك الله أسره)',
    sheikhEn: 'Sheikh Abdul Aziz Al-Tarefe',
    category: 'mindset',
    audioUrl: 'https://www.youtube.com/watch?v=9ZmGjCNgk_g',
    durationFormatted: '32:53',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🕋',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+870K مشاهدة',
    takeawayAr: 'تأصيل نقي لعقيدة السلف الصالح في الأسماء والصفات والإيمان بعيداً عن كلام الأشاعرة والمتكلمين.',
  },
  {
    id: 'yt_sakran_amjad_01',
    titleAr: 'شرح كتاب «رقائق القرآن» للشيخ إبراهيم السكران',
    titleEn: 'Commentary on Raqaiq Al-Quran by Ibrahim Al-Sakran',
    sheikhAr: 'الشيخ إبراهيم السكران • قراءة وشرح الشيخ أمجد سمير',
    sheikhEn: 'Ibrahim Al-Sakran & Sheikh Amjad Samir',
    category: 'tazkiyah',
    audioUrl: 'https://www.youtube.com/watch?v=H6I73xiyGbo',
    durationFormatted: '32:26',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '💎',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+530K مشاهدة',
    takeawayAr: 'جمع بديع بين عمق كتابات الشيخ إبراهيم السكران والأسلوب التربوي الهادئ للشيخ أمجد سمير.',
  },
  {
    id: 'yt_samir_seerah_01',
    titleAr: 'السيرة النبوية العطرة (1): لماذا ندرس سيرة رسول الله ﷺ؟',
    titleEn: 'Prophetic Seerah (1): Why Study the Seerah?',
    sheikhAr: 'الشيخ سمير مصطفى (فك الله أسره)',
    sheikhEn: 'Sheikh Samir Mostafa',
    category: 'siyra',
    audioUrl: 'https://www.youtube.com/watch?v=C5x-iy8BcR0',
    durationFormatted: '1:23:38',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🕌',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+1.1M مشاهدة',
    takeawayAr: 'مدخل إيماني وتاريخي فريد يربط سيرة النبي ﷺ بواقع المسلم وبناء الهمة والقدوة.',
  },
  {
    id: 'yt_huwayni_hayah_01',
    titleAr: 'مدرسة الحياة: يا نفس جِدّي — اليقظة الإيمانية ونقد شطحات الصوفية',
    titleEn: 'School of Life: O Soul Strive Hard & Sunnah Purity',
    sheikhAr: 'الشيخ أبو إسحاق الحويني (حفظه الله)',
    sheikhEn: 'Sheikh Abu Ishaq Al-Huwayni',
    category: 'khutbah',
    audioUrl: 'https://www.youtube.com/watch?v=_F_mBa4NufU',
    durationFormatted: '59:19',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🦁',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+950K مشاهدة',
    takeawayAr: 'تجارب الحياة على ميزان السنة النبوية الصحيحة وتنقية التدين من الخرافات والبدع.',
  },
  {
    id: 'yt_ayman_tarikh_01',
    titleAr: 'مدخل لدراسة التاريخ الإسلامي (1): كيف نقرأ تاريخنا بوعي؟',
    titleEn: 'Introduction to Islamic History (1) - Eng. Ayman Abdelrahim',
    sheikhAr: 'م. أيمن عبد الرحيم (فك الله أسره)',
    sheikhEn: 'Eng. Ayman Abdelrahim',
    category: 'mindset',
    audioUrl: 'https://www.youtube.com/watch?v=sZG0jXU1vhA',
    durationFormatted: '1:47:09',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🧭',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+1.6M مشاهدة',
    takeawayAr: 'تفكيك التزوير التاريخي وبناء حاسة نقدية لفهم حركة الحضارة الإسلامية وسنن الله في الأمم.',
  },
  {
    id: 'yt_ayman_tarikh_02',
    titleAr: 'مدخل لدراسة التاريخ الإسلامي (2): خريطة العالم الإسلامي والجغرافيا الحضارية',
    titleEn: 'Introduction to Islamic History (2) - Eng. Ayman Abdelrahim',
    sheikhAr: 'م. أيمن عبد الرحيم (فك الله أسره)',
    sheikhEn: 'Eng. Ayman Abdelrahim',
    category: 'mindset',
    audioUrl: 'https://www.youtube.com/watch?v=7yGDLIU9hLM',
    durationFormatted: '2:07:41',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🗺️',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+1.1M مشاهدة',
    takeawayAr: 'ربط الجغرافيا بالتاريخ لفهم مواطن القوة والضعف في الأمة الإسلامية عبر القرون.',
  },
  {
    id: 'yt_sakran_jisr_taab',
    titleAr: 'جسر التعب: لذة المجاهدة وعبور العقبات نحو معالي الأمور',
    titleEn: 'The Bridge of Fatigue: Sweetness of Striving - Ibrahim Al-Sakran',
    sheikhAr: 'الشيخ د. إبراهيم السكران (فك الله أسره)',
    sheikhEn: 'Dr. Ibrahim Al-Sakran',
    category: 'tazkiyah',
    audioUrl: 'https://www.youtube.com/watch?v=QsqWCuaXFCU',
    durationFormatted: '30:06',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🔥',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+780K مشاهدة',
    takeawayAr: 'لا تُنال المعالي والرسوخ العلمي والإيماني إلا بعبور جسر التعب والصبر على المكاره.',
  },
  {
    id: 'yt_sakran_maaziq_mutaraqqib',
    titleAr: 'مأزق المترقب: علاج التسويف وانتظار الظروف المثالية للعمل',
    titleEn: 'The Dilemma of the Waiting Procrastinator - Ibrahim Al-Sakran',
    sheikhAr: 'الشيخ د. إبراهيم السكران (فك الله أسره)',
    sheikhEn: 'Dr. Ibrahim Al-Sakran',
    category: 'mindset',
    audioUrl: 'https://www.youtube.com/watch?v=ObW7bk0M2XA',
    durationFormatted: '15:54',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '⚡',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+640K مشاهدة',
    takeawayAr: 'تشخيص عبقري لداء التسويف وانتظار اللحظة المثالية التي تسرق العمر دون إنتاج أو عبادة.',
  },
  {
    id: 'yt_tarefe_aqeedah_02',
    titleAr: 'شرح عقيدة أهل السنة للرازيين (2): أصول الإيمان والاتباع',
    titleEn: 'Explanation of Ahlus-Sunnah Creed (2) - Al-Tarefe',
    sheikhAr: 'الشيخ عبد العزيز الطريفي (فك الله أسره)',
    sheikhEn: 'Sheikh Abdul Aziz Al-Tarefe',
    category: 'mindset',
    audioUrl: 'https://www.youtube.com/watch?v=wj0v4WI_JVc',
    durationFormatted: '27:24',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🕋',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+690K مشاهدة',
    takeawayAr: 'بيان منهج القرون المفضلة في التلقي والاستدلال ورد تأويلات المتكلمين والأشاعرة.',
  },
  {
    id: 'yt_qunaibi_husn_zann_01',
    titleAr: 'سلسلة فن حسن الظن بالله (1): طمأنينة القلب في أوقات الأزمات',
    titleEn: 'The Art of Good Expectation of Allah (1) - Dr. Eyad Qunaibi',
    sheikhAr: 'د. إياد قنيبي',
    sheikhEn: 'Dr. Eyad Qunaibi',
    category: 'tazkiyah',
    audioUrl: 'https://www.youtube.com/watch?v=b-xWoGhwGPc',
    durationFormatted: '02:46',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🌿',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+1.9M مشاهدة',
    takeawayAr: 'كيف تحول الابتلاءات والمخاوف إلى يقين عميق بحكمة الله ولطفه الخفي؟',
  },
  {
    id: 'yt_qunaibi_husn_zann_02',
    titleAr: 'فن حسن الظن بالله (2): كيف تتخلص من الخوف من المجهول والمستقبل؟',
    titleEn: 'Good Expectation of Allah (2): Overcoming Fear of the Unknown',
    sheikhAr: 'د. إياد قنيبي',
    sheikhEn: 'Dr. Eyad Qunaibi',
    category: 'tazkiyah',
    audioUrl: 'https://www.youtube.com/watch?v=i_8o3I5O7bw',
    durationFormatted: '06:14',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🛡️',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+1.5M مشاهدة',
    takeawayAr: 'علاج إيماني ونفسي عملي للقلق من المستقبل عبر استحضار معية الله وتدبيره.',
  },
  {
    id: 'yt_abdelmonem_yusuf_01',
    titleAr: 'مجالس تفسير وتدبر سورة يوسف (1): أحسن القصص وسنن التمكين بعد الابتلاء',
    titleEn: 'Tafseer Surah Yusuf (1): The Best of Stories - Dr. Ahmed Abdelmonem',
    sheikhAr: 'د. أحمد عبد المنعم',
    sheikhEn: 'Dr. Ahmed Abdelmonem',
    category: 'tazkiyah',
    audioUrl: 'https://www.youtube.com/watch?v=NdLT_P_Ykug',
    durationFormatted: '45:20',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '📖',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+610K مشاهدة',
    takeawayAr: 'بصائر قرآنية مذهلة في الصبر على البلاء، العفة، وحسن العاقبة لأهل التقوى والإحسان.',
  },
  {
    id: 'yt_sayed_fath_makkah',
    titleAr: 'السيرة النبوية للمصلحين: فتح مكة المكرمة وفقه التمكين والعفو',
    titleEn: 'Seerah for Reformers: Conquest of Makkah - Sheikh Ahmad Al-Sayed',
    sheikhAr: 'الشيخ أحمد بن يوسف السيد',
    sheikhEn: 'Sheikh Ahmad Al-Sayed',
    category: 'siyra',
    audioUrl: 'https://www.youtube.com/watch?v=IxfEd1Fa9Xw',
    durationFormatted: '58:06',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🕌',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+480K مشاهدة',
    takeawayAr: 'كيف تعامل النبي ﷺ في لحظة النصر الأكبر؟ دروس عملية للمصلحين في التواضع لله وبناء الأمة.',
  },
  {
    id: 'yt_shanqeeti_thabat_01',
    titleAr: 'أعظم أسباب الثبات على الطاعة حتى الممات في زمن الفتن',
    titleEn: 'Greatest Causes of Steadfastness Until Death - Al-Shanqeeti',
    sheikhAr: 'الشيخ محمد مختار الشنقيطي',
    sheikhEn: 'Sheikh Muhammad Mukhtar Al-Shanqeeti',
    category: 'khutbah',
    audioUrl: 'https://www.youtube.com/watch?v=H3gS9Kk0mXM',
    durationFormatted: '1:08:23',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🏔️',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+1.3M مشاهدة',
    takeawayAr: 'موعظة إيمانية عميقة تملأ القلب خشية وثباتاً وتكشف أسرار دوام الاستقامة.',
  },
  {
    id: 'yt_muqaddam_salah_01',
    titleAr: 'لماذا نصلي؟ أسرار إقامة الصلاة ومنزلتها في حياة المؤمن',
    titleEn: 'Why Do We Pray? Secrets of Establishing Salah - Al-Muqaddam',
    sheikhAr: 'الشيخ د. محمد إسماعيل المقدم',
    sheikhEn: 'Dr. Muhammad Ismail Al-Muqaddam',
    category: 'men_fiqh',
    audioUrl: 'https://www.youtube.com/watch?v=gLLeNkCGL54',
    durationFormatted: '1:05:39',
    badgeAr: '▶️ يوتيوب • 5.0 ⭐',
    icon: '🕌',
    sourceType: 'youtube',
    rating: '5.0 ⭐',
    viewsLabel: '+720K مشاهدة',
    takeawayAr: 'إحياء روح الصلاة في القلب والانتقال من مجرد أداء الحركات إلى ذوق حلاوة المناجاة.',
  },
  {
    id: 'yt_muqaddam_hijab_02',
    titleAr: 'عودة الحجاب وتاج العفة والسكينة للمرأة المسلمة',
    titleEn: 'Return of the Hijab & Crown of Modesty - Al-Muqaddam',
    sheikhAr: 'الشيخ د. محمد إسماعيل المقدم',
    sheikhEn: 'Dr. Muhammad Ismail Al-Muqaddam',
    category: 'women_fiqh',
    audioUrl: 'https://www.youtube.com/watch?v=PTqDvz6qH5Y',
    durationFormatted: '07:30',
    badgeAr: '▶️ يوتيوب • 4.9 ⭐',
    icon: '🧕',
    sourceType: 'youtube',
    rating: '4.9 ⭐',
    viewsLabel: '+510K مشاهدة',
    takeawayAr: 'تأصيل شرعي وتربوي رفيع لمكانة المرأة في الإسلام وحكمتها في صون المجتمع والأسرة.',
  },

  // --- 1. خُطب ومواعظ مدوية (MP3 مباشر فائق السرعة) ---
  {
    id: 'track_kishk_01',
    titleAr: 'الحبيب المحبوب ﷺ: خصائص المصطفى وشمائله ومكانته عند ربه',
    titleEn: 'The Beloved Prophet ﷺ & His Noble Qualities',
    sheikhAr: 'الشيخ عبد الحميد كشك (رحمه الله)',
    sheikhEn: 'Sheikh Abdul Hamid Kishk',
    category: 'khutbah',
    audioUrl: 'https://archive.org/download/Keshik_uP_bY_mUSLEm/109_uP_bY_mUSLEm.Ettounssi.mp3',
    durationFormatted: '1:25:34',
    badgeAr: '🔥 محبة المصطفى ﷺ',
    icon: '🎙️',
  },
  {
    id: 'track_kishk_02',
    titleAr: 'ذو القرنين وأصحاب الكهف والرقيم ودروس الثبات على العقيدة',
    titleEn: 'People of the Cave & Steadfastness in Faith',
    sheikhAr: 'الشيخ عبد الحميد كشك (رحمه الله)',
    sheikhEn: 'Sheikh Abdul Hamid Kishk',
    category: 'khutbah',
    audioUrl: 'https://archive.org/download/Keshik_uP_bY_mUSLEm/120_uP_bY_mUSLEm.Ettounssi.mp3',
    durationFormatted: '42:20',
    badgeAr: '⚔️ فتية آمنوا بربهم',
    icon: '🎙️',
  },
  {
    id: 'track_kishk_03',
    titleAr: 'زواج الرسول ﷺ بالسيدة خديجة رضي الله عنها ووفاء بيت النبوة',
    titleEn: 'Marriage of the Prophet ﷺ to Khadijah & Prophetic Home',
    sheikhAr: 'الشيخ عبد الحميد كشك (رحمه الله)',
    sheikhEn: 'Sheikh Abdul Hamid Kishk',
    category: 'khutbah',
    audioUrl: 'https://archive.org/download/Keshik_uP_bY_mUSLEm/257_uP_bY_mUSLEm.Ettounssi.mp3',
    durationFormatted: '1:29:41',
    badgeAr: '🛡️ بيت النبوة',
    icon: '🎙️',
  },
  {
    id: 'track_kishk_04',
    titleAr: 'السورة التي شيبت الرسول ﷺ (فاستقم كما أمرت)',
    titleEn: 'The Surah That Grayed the Prophet ﷺ',
    sheikhAr: 'الشيخ عبد الحميد كشك (رحمه الله)',
    sheikhEn: 'Sheikh Abdul Hamid Kishk',
    category: 'khutbah',
    audioUrl: 'https://archive.org/download/Keshik_uP_bY_mUSLEm/006_uP_bY_mUSLEm.Ettounssi.mp3',
    durationFormatted: '1:27:27',
    badgeAr: '✨ فاستقم كما أمرت',
    icon: '🎙️',
  },
  {
    id: 'track_rashed_01',
    titleAr: 'قبل الندم: المبادرة بالتوبة النصوح والعودة إلى الله',
    titleEn: 'Before Regret: Hastening to Sincere Repentance',
    sheikhAr: 'الشيخ خالد الراشد (فك الله أسره)',
    sheikhEn: 'Sheikh Khaled Al-Rashed',
    category: 'khutbah',
    audioUrl: 'https://archive.org/download/way2sona_20160319_1746/1-qableanadam.mp3',
    durationFormatted: '54:02',
    badgeAr: '💔 موعظة مبكية',
    icon: '🔥',
  },
  {
    id: 'track_rashed_02',
    titleAr: 'الثبات حتى الممات في زمن الفتن والشهوات',
    titleEn: 'Steadfastness Until Death in Times of Trials',
    sheikhAr: 'الشيخ خالد الراشد (فك الله أسره)',
    sheikhEn: 'Sheikh Khaled Al-Rashed',
    category: 'khutbah',
    audioUrl: 'https://archive.org/download/way2sona_20160319_1746/1-al-thabat.mp3',
    durationFormatted: '1:00:00',
    badgeAr: '🌱 ثبات ويقين',
    icon: '🔥',
  },
  {
    id: 'track_meshari_01',
    titleAr: 'محمد رسول الله ﷺ: سيد الأولين والآخرين وقدوة الأبطال',
    titleEn: 'Muhammad Messenger of Allah ﷺ: Master of Creation',
    sheikhAr: 'الشيخ بدر المشاري',
    sheikhEn: 'Sheikh Badr Al-Meshari',
    category: 'siyra',
    audioUrl: 'https://archive.org/download/alwaldin_gmail_201504/%D8%A7%D9%84%D8%B4%D9%8A%D8%AE%20%D8%A8%D8%AF%D8%B1%20%D8%A7%D9%84%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20-%20%D9%85%D8%AD%D9%85%D8%AF%20%D8%B1%D8%B3%D9%88%D9%84%20%D8%A7%D9%84%D9%84%D9%87.MP3',
    durationFormatted: '1:26:07',
    badgeAr: '🕌 سيرة المصطفى',
    icon: '🕌',
  },
  {
    id: 'track_meshari_02',
    titleAr: 'قصة الصحابي أبي معلق الأنصاري ومعجزة استجابة الدعاء',
    titleEn: 'Story of Abu Muallaq Al-Ansari & Answered Dua',
    sheikhAr: 'الشيخ بدر المشاري',
    sheikhEn: 'Sheikh Badr Al-Meshari',
    category: 'siyra',
    audioUrl: 'https://archive.org/download/BDRALMSHARY01/BDRALMSHARY01.mp3',
    durationFormatted: '04:24',
    badgeAr: '🛡️ كرامات الصحابة',
    icon: '🕌',
  },
  {
    id: 'track_samir_01',
    titleAr: 'شرح حديث من همّ بحسنة: أسرار علو الهمة ومبادرة العمل',
    titleEn: 'Hadith of Intending Good: Secrets of High Zeal',
    sheikhAr: 'الشيخ سمير مصطفى (فك الله أسره)',
    sheikhEn: 'Sheikh Samir Mostafa',
    category: 'khutbah',
    audioUrl: 'https://archive.org/download/mn-hm-samir/mn-hm-samir.mp3',
    durationFormatted: '1:14:46',
    badgeAr: '🚀 شحذ الهمة',
    icon: '⚡',
  },
  {
    id: 'track_hawali_aqeedah_01',
    titleAr: 'شرح العقيدة الطحاوية: صفاء منهج السلف ونقد التأويل الكلامي',
    titleEn: 'Al-Aqeedah Al-Tahawiyyah: Pure Salaf Creed',
    sheikhAr: 'الشيخ سفر الحوالي (فك الله أسره)',
    sheikhEn: 'Sheikh Safar Al-Hawali',
    category: 'tazkiyah',
    audioUrl: 'https://archive.org/download/006_20240819/001.mp3',
    durationFormatted: '1:08:29',
    badgeAr: '🕋 صفاء العقيدة',
    icon: '🏛️',
  },

  // --- 2. روائع التلاوات الخاشعة (Cloudflare CDN مباشر وسريع) ---
  {
    id: 'track_quran_kahf_afasy',
    titleAr: 'سورة الكهف كاملة بتلاوة خاشعة مباركة',
    titleEn: 'Surah Al-Kahf - Mishary Alafasy',
    sheikhAr: 'الشيخ مشاري راشد العفاسي',
    sheikhEn: 'Mishary Rashid Alafasy',
    category: 'quran',
    audioUrl: 'https://server8.mp3quran.net/afs/018.mp3',
    durationFormatted: '32:45',
    badgeAr: '👑 نور الجمعة',
    icon: '📖',
  },
  {
    id: 'track_quran_maryam_basit',
    titleAr: 'سورة مريم برواية حفص وتلاوة مجودة تاريخية',
    titleEn: 'Surah Maryam - Abdulbasit Abdulsamad',
    sheikhAr: 'الشيخ عبد الباسط عبد الصمد',
    sheikhEn: 'Abdulbasit Abdulsamad',
    category: 'quran',
    audioUrl: 'https://server7.mp3quran.net/basit/019.mp3',
    durationFormatted: '28:10',
    badgeAr: '💎 إعجاز التلاوة',
    icon: '📖',
  },
  {
    id: 'track_quran_yusuf_minshawi',
    titleAr: 'سورة يوسف كاملة بنفحات شجية تأسر الفؤاد',
    titleEn: 'Surah Yusuf - Minshawi',
    sheikhAr: 'الشيخ محمد صديق المنشاوي',
    sheikhEn: 'Mohamed Siddiq Al-Minshawi',
    category: 'quran',
    audioUrl: 'https://server10.mp3quran.net/minsh/012.mp3',
    durationFormatted: '41:15',
    badgeAr: '🌟 خشوع وسكينة',
    icon: '📖',
  },
  {
    id: 'track_quran_rahman_basit',
    titleAr: 'سورة الرحمن عروس القرآن بنبرة مهيبة',
    titleEn: 'Surah Ar-Rahman - Abdulbasit',
    sheikhAr: 'الشيخ عبد الباسط عبد الصمد',
    sheikhEn: 'Abdulbasit Abdulsamad',
    category: 'quran',
    audioUrl: 'https://server7.mp3quran.net/basit/055.mp3',
    durationFormatted: '16:20',
    badgeAr: '🌿 آيات النعيم',
    icon: '📖',
  },
  {
    id: 'track_quran_waqiah_ghamdi',
    titleAr: 'سورة الواقعة لجلب البركة وسعة الرزق',
    titleEn: 'Surah Al-Waqiah - Saad Al-Ghamdi',
    sheikhAr: 'الشيخ سعد الغامدي',
    sheikhEn: 'Saad Al-Ghamdi',
    category: 'quran',
    audioUrl: 'https://server7.mp3quran.net/s_gmd/056.mp3',
    durationFormatted: '14:50',
    badgeAr: '💰 بركة وكفاية',
    icon: '📖',
  },
  {
    id: 'track_quran_mulk_dosari',
    titleAr: 'سورة الملك المنجية من عذاب القبر قبل النوم',
    titleEn: 'Surah Al-Mulk - Yasser Al-Dosari',
    sheikhAr: 'الشيخ ياسر الدوسري',
    sheikhEn: 'Yasser Al-Dosari',
    category: 'quran',
    audioUrl: 'https://server11.mp3quran.net/yasser/067.mp3',
    durationFormatted: '10:30',
    badgeAr: '🛡️ حصن الليل',
    icon: '📖',
  },
  {
    id: 'track_quran_baqarah_afasy',
    titleAr: 'سورة البقرة كاملة لطرد الشياطين وتحصين البيت',
    titleEn: 'Surah Al-Baqarah Complete - Alafasy',
    sheikhAr: 'الشيخ مشاري راشد العفاسي',
    sheikhEn: 'Mishary Rashid Alafasy',
    category: 'quran',
    audioUrl: 'https://server8.mp3quran.net/afs/002.mp3',
    durationFormatted: '118:00',
    badgeAr: '🏰 حصن منيع',
    icon: '📖',
  },
  {
    id: 'track_quran_imran_maher',
    titleAr: 'سورة آل عمران كاملة بتلاوة ندية خاشعة من الحرم المكي',
    titleEn: 'Surah Aal-Imran - Maher Al-Muaiqly',
    sheikhAr: 'الشيخ د. ماهر المعيقلي',
    sheikhEn: 'Maher Al-Muaiqly',
    category: 'quran',
    audioUrl: 'https://server12.mp3quran.net/maher/003.mp3',
    durationFormatted: '64:20',
    badgeAr: '🕋 الزهراوان',
    icon: '📖',
  },
  {
    id: 'track_quran_taha_husary',
    titleAr: 'سورة طه كاملة بالمصحف المرتل المتقن لسكينة الفؤاد',
    titleEn: 'Surah Taha - Mahmoud Khalil Al-Husary',
    sheikhAr: 'الشيخ محمود خليل الحصري',
    sheikhEn: 'Mahmoud Khalil Al-Husary',
    category: 'quran',
    audioUrl: 'https://server13.mp3quran.net/husr/020.mp3',
    durationFormatted: '29:40',
    badgeAr: '👑 ترتيل متقن',
    icon: '📖',
  },
  {
    id: 'track_quran_yaseen_minshawi',
    titleAr: 'سورة يس كاملة بنبرة خاشعة تهز القلوب',
    titleEn: 'Surah Yaseen - Mohamed Siddiq Al-Minshawi',
    sheikhAr: 'الشيخ محمد صديق المنشاوي',
    sheikhEn: 'Mohamed Siddiq Al-Minshawi',
    category: 'quran',
    audioUrl: 'https://server10.mp3quran.net/minsh/036.mp3',
    durationFormatted: '17:45',
    badgeAr: '💖 قلب القرآن',
    icon: '📖',
  },
  {
    id: 'track_quran_furqan_qatami',
    titleAr: 'سورة الفرقان (وعباد الرحمن الذين يمشون على الأرض هوناً)',
    titleEn: 'Surah Al-Furqan - Nasser Al-Qatami',
    sheikhAr: 'الشيخ ناصر القطامي',
    sheikhEn: 'Nasser Al-Qatami',
    category: 'quran',
    audioUrl: 'https://server6.mp3quran.net/qtm/025.mp3',
    durationFormatted: '16:50',
    badgeAr: '🌟 صفات عباد الرحمن',
    icon: '📖',
  },
  {
    id: 'track_quran_luqman_dosari',
    titleAr: 'سورة لقمان ووصايا الحكمة التربوية الخالدة',
    titleEn: 'Surah Luqman - Yasser Al-Dosari',
    sheikhAr: 'الشيخ د. ياسر الدوسري',
    sheikhEn: 'Yasser Al-Dosari',
    category: 'quran',
    audioUrl: 'https://server11.mp3quran.net/yasser/031.mp3',
    durationFormatted: '10:40',
    badgeAr: '🧭 وصايا لقمان',
    icon: '📖',
  },
  {
    id: 'track_quran_qaf_hudhaify',
    titleAr: 'سورة ق كاملة بترتيل مهيب من رحاب المسجد النبوي',
    titleEn: 'Surah Qaf - Ali Al-Hudhaify',
    sheikhAr: 'الشيخ علي بن عبد الرحمن الحذيفي',
    sheikhEn: 'Ali Al-Hudhaify',
    category: 'quran',
    audioUrl: 'https://server9.mp3quran.net/hthfi/050.mp3',
    durationFormatted: '08:50',
    badgeAr: '🕌 ترتيل نبوي',
    icon: '📖',
  },
  {
    id: 'track_quran_hashr_shuraim',
    titleAr: 'سورة الحشر وخواتيمها المباركة (لو أنزلنا هذا القرآن على جبل)',
    titleEn: 'Surah Al-Hashr - Saud Al-Shuraim',
    sheikhAr: 'الشيخ د. سعود الشريم',
    sheikhEn: 'Saud Al-Shuraim',
    category: 'quran',
    audioUrl: 'https://server7.mp3quran.net/shur/059.mp3',
    durationFormatted: '09:15',
    badgeAr: '✨ أسماء الله الحسنى',
    icon: '📖',
  },
  {
    id: 'track_quran_muzammil_afasy',
    titleAr: 'سورة المزمل وزاد قيام الليل والتركيز الروحي',
    titleEn: 'Surah Al-Muzzammil - Mishary Alafasy',
    sheikhAr: 'الشيخ مشاري راشد العفاسي',
    sheikhEn: 'Mishary Rashid Alafasy',
    category: 'quran',
    audioUrl: 'https://server8.mp3quran.net/afs/073.mp3',
    durationFormatted: '04:35',
    badgeAr: '🌙 قيام الليل',
    icon: '📖',
  },

  // --- 3. أذكار الصباح والمساء والرقية الشرعية ---
  {
    id: 'track_adhkar_morning_afasy',
    titleAr: 'أذكار الصباح كاملة بصوت عذب نقي يبعث الحيوية',
    titleEn: 'Morning Adhkar Complete',
    sheikhAr: 'نخبة من القراء المعتمدين',
    sheikhEn: 'Authentic Adhkar',
    category: 'adhkar',
    audioUrl: 'https://archive.org/download/TvQuran.com__Athkar/TvQuran.com_athkar_01.mp3',
    durationFormatted: '02:13',
    badgeAr: '☀️ شمس التوكل',
    icon: '🌸',
  },
  {
    id: 'track_adhkar_evening_afasy',
    titleAr: 'أذكار المساء وحفظ النفس من كل سوء',
    titleEn: 'Evening Adhkar Complete',
    sheikhAr: 'نخبة من القراء المعتمدين',
    sheikhEn: 'Authentic Adhkar',
    category: 'adhkar',
    audioUrl: 'https://archive.org/download/TvQuran.com__Athkar/TvQuran.com_athkar_02.mp3',
    durationFormatted: '05:55',
    badgeAr: '🌙 طمأنينة المساء',
    icon: '🌸',
  },
  {
    id: 'track_ruqyah_shariah',
    titleAr: 'الرقية الشرعية الشاملة للشفاء ودفع العين والحسد',
    titleEn: 'Comprehensive Ruqyah Shariah',
    sheikhAr: 'الرقية الشرعية المطولة',
    sheikhEn: 'Comprehensive Ruqyah',
    category: 'adhkar',
    audioUrl: 'https://archive.org/download/rqa_iiih/Rqa_iiih1.mp3',
    durationFormatted: '1:11:03',
    badgeAr: '💎 شفاء وسكينة',
    icon: '📿',
  },

  // --- 4. تزكية وبناء النفس والهمة ---
  {
    id: 'track_tazkiyah_ikhlas',
    titleAr: 'شرح رياض الصالحين (1): باب الإخلاص وإحضار النية في جميع الأعمال',
    titleEn: 'Riyad as-Salihin (1): Sincerity & Daily Intentions',
    sheikhAr: 'الشيخ محمد بن صالح العثيمين (رحمه الله)',
    sheikhEn: 'Sheikh Ibn Uthaymeen',
    category: 'tazkiyah',
    audioUrl: 'https://archive.org/download/011_20210928_202109/001.mp3',
    durationFormatted: '41:08',
    badgeAr: '⚖️ تصحيح النوايا',
    icon: '💖',
  },
  {
    id: 'track_tazkiyah_tawbah_uthaymeen',
    titleAr: 'شرح رياض الصالحين (2): باب التوبة وشروط الأوبة الصادقة إلى الله',
    titleEn: 'Riyad as-Salihin (2): Sincere Repentance',
    sheikhAr: 'الشيخ محمد بن صالح العثيمين (رحمه الله)',
    sheikhEn: 'Sheikh Ibn Uthaymeen',
    category: 'tazkiyah',
    audioUrl: 'https://archive.org/download/011_20210928_202109/002.mp3',
    durationFormatted: '44:13',
    badgeAr: '🌿 باب التوبة',
    icon: '💖',
  },
  {
    id: 'track_tazkiyah_sabr',
    titleAr: 'شرح رياض الصالحين (3): باب الصبر وفقه الابتلاء والاحتساب',
    titleEn: 'Riyad as-Salihin (3): Patience & Trials in Life',
    sheikhAr: 'الشيخ محمد بن صالح العثيمين (رحمه الله)',
    sheikhEn: 'Sheikh Ibn Uthaymeen',
    category: 'tazkiyah',
    audioUrl: 'https://archive.org/download/011_20210928_202109/003.mp3',
    durationFormatted: '46:18',
    badgeAr: '💎 قوة التحمل',
    icon: '💖',
  },
  {
    id: 'track_tazkiyah_sukran_01',
    titleAr: 'القرآن والتربية: بناء الوعي النفسي ومحاربة شتات العصر',
    titleEn: 'Quran & Mental Resilience in Modern Times',
    sheikhAr: 'د. إبراهيم السكران',
    sheikhEn: 'Dr. Ibrahim Al-Sakran',
    category: 'tazkiyah',
    audioUrl: 'https://archive.org/download/Mo1440abo3mr/%D8%A7%D9%84%D9%82%D8%B1%D8%A2%D9%86%20%D9%88%D8%A7%D9%84%D8%AA%D8%B1%D8%A8%D9%8A%D8%A9%20-%20%D8%AF.%D8%A5%D8%A8%D8%B1%D8%A7%D9%87%D9%8A%D9%85%20%D8%A7%D9%84%D8%B3%D9%83%D8%B1%D8%A7%D9%86.mp3',
    durationFormatted: '37:35',
    badgeAr: '🧠 وعي فكري',
    icon: '🌱',
  },
  {
    id: 'track_tazkiyah_kahf_dr_ahmed',
    titleAr: 'مجالس القرآن: تدبر سورة الكهف والنجاة من الفتن الأربع',
    titleEn: 'Kahf Tafseer & Surviving the Four Trials',
    sheikhAr: 'د. أحمد عبد المنعم',
    sheikhEn: 'Dr. Ahmed Abdelmonem',
    category: 'tazkiyah',
    audioUrl: 'https://archive.org/download/Majales-elQuran-surat-elkahf_Ahmed-Abdelmoneem-mp3/001-%D8%AA%D9%81%D8%B3%D9%8A%D8%B1%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%83%D9%87%D9%81%20%281%29%20%D9%85%D9%82%D8%AF%D9%85%D8%A9%20%D9%87%D8%A7%D9%85%D8%A9%20_%20%D8%A7%D9%84%D8%AF%D9%83%D8%AA%D9%88%D8%B1%20%D8%A3%D8%AD%D9%85%D8%AF%20%D8%B9%D8%A8%D8%AF%20%D8%A7%D9%84%D9%85%D9%86%D8%B9%D9%85.mp3',
    durationFormatted: '1:05:09',
    badgeAr: '📖 تدبر عميق',
    icon: '🌱',
  },
  {
    id: 'track_tazkiyah_haj_istiqamah',
    titleAr: 'أريد أن أستقيم ولكن: علاج عقبات الطريق إلى الله',
    titleEn: 'I Want to Be Steadfast: Overcoming Obstacles',
    sheikhAr: 'الشيخ محمد سيد حاج (رحمه الله)',
    sheikhEn: 'Sheikh Mohamed Sayed Haj',
    category: 'tazkiyah',
    audioUrl: 'https://archive.org/download/Mohamed-Sayed-Hajj/%D8%A3%D8%B1%D9%8A%D8%AF%20%D8%A7%D9%86%20%D8%A7%D8%B3%D8%AA%D9%82%D9%8A%D9%85%20%D9%88%D9%84%D9%83%D9%86.mp3',
    durationFormatted: '19:00',
    badgeAr: '🕊️ فقه الاستقامة',
    icon: '🕊️',
  },
  {
    id: 'track_tazkiyah_amjad_hudaybiyyah',
    titleAr: 'فقه النفوس والتسليم لحكمة الله من أحداث صلح الحديبية',
    titleEn: 'Soul Submission & Wisdom in Hudaybiyyah',
    sheikhAr: 'الشيخ أمجد سمير',
    sheikhEn: 'Sheikh Amjad Samir',
    category: 'tazkiyah',
    audioUrl: 'https://archive.org/download/media-way2allah-_3780/bnwd_alslh_alhdebea_alshekh_ahmd_smer_h17_-_knaa_alnde_alfdaeaea.mp3',
    durationFormatted: '16:28',
    badgeAr: '🌿 فقه النفس',
    icon: '🌿',
  },

  // --- 5. دورة تأسيس البيت المسلم والزواج (م. أيمن عبد الرحيم) ---
  {
    id: 'track_ayman_zw_01',
    titleAr: 'البيت المسلم (1): فلسفة الزواج ومفهوم السكن والمودة والرحمة',
    titleEn: 'Muslim Home (1): Philosophy of Marriage',
    sheikhAr: 'م. أيمن عبد الرحيم (فك الله أسره)',
    sheikhEn: 'Eng. Ayman Abdelrahim',
    category: 'zawaj',
    audioUrl: 'https://archive.org/download/03_20191120_20191120/01.mp3',
    durationFormatted: '50:57',
    badgeAr: '🏡 البيت المسلم 1',
    icon: '💍',
  },
  {
    id: 'track_ayman_zw_02',
    titleAr: 'البيت المسلم (2): معايير اختيار شريك الحياة: تنكح المرأة لأربع',
    titleEn: 'Muslim Home (2): Criteria for Choosing a Spouse',
    sheikhAr: 'م. أيمن عبد الرحيم (فك الله أسره)',
    sheikhEn: 'Eng. Ayman Abdelrahim',
    category: 'zawaj',
    audioUrl: 'https://archive.org/download/03_20191120_20191120/02.mp3',
    durationFormatted: '1:43:04',
    badgeAr: '🏡 البيت المسلم 2',
    icon: '💍',
  },
  {
    id: 'track_ayman_zw_03',
    titleAr: 'البيت المسلم (3): فقه الخطبة والرؤية الشرعية وضوابط التعارف',
    titleEn: 'Muslim Home (3): Engagement Fiqh & Boundaries',
    sheikhAr: 'م. أيمن عبد الرحيم (فك الله أسره)',
    sheikhEn: 'Eng. Ayman Abdelrahim',
    category: 'zawaj',
    audioUrl: 'https://archive.org/download/03_20191120_20191120/03.mp3',
    durationFormatted: '2:22:16',
    badgeAr: '🏡 البيت المسلم 3',
    icon: '💍',
  },
  {
    id: 'track_ayman_zw_04',
    titleAr: 'البيت المسلم (4): بناء البيت وتوزيع الأدوار والقوامة العادلة',
    titleEn: 'Muslim Home (4): Roles & Responsibilities',
    sheikhAr: 'م. أيمن عبد الرحيم (فك الله أسره)',
    sheikhEn: 'Eng. Ayman Abdelrahim',
    category: 'zawaj',
    audioUrl: 'https://archive.org/download/03_20191120_20191120/04.mp3',
    durationFormatted: '2:15:48',
    badgeAr: '🏡 البيت المسلم 4',
    icon: '💍',
  },
  {
    id: 'track_ayman_zw_05',
    titleAr: 'البيت المسلم (5): إدارة الخلافات الزوجية وفن حل المشكلات',
    titleEn: 'Muslim Home (5): Marital Conflict Management',
    sheikhAr: 'م. أيمن عبد الرحيم (فك الله أسره)',
    sheikhEn: 'Eng. Ayman Abdelrahim',
    category: 'zawaj',
    audioUrl: 'https://archive.org/download/03_20191120_20191120/05.mp3',
    durationFormatted: '1:49:42',
    badgeAr: '🏡 البيت المسلم 5',
    icon: '💍',
  },
  {
    id: 'track_ayman_waay_01',
    titleAr: 'تأسيس وعي المسلم المعاصر وفك الارتهان الحضاري',
    titleEn: 'Foundations of Modern Muslim Awareness',
    sheikhAr: 'م. أيمن عبد الرحيم (فك الله أسره)',
    sheikhEn: 'Eng. Ayman Abdelrahim',
    category: 'mindset',
    audioUrl: 'https://archive.org/download/Establishing_contemporary_Muslim_awareness/01.mp3',
    durationFormatted: '1:39:25',
    badgeAr: '🧭 تأسيس الوعي',
    icon: '🧠',
  },
  {
    id: 'track_ayman_waay_02',
    titleAr: 'تأسيس وعي المسلم (2): قراءة التاريخ وسنن النهوض الحضاري',
    titleEn: 'Foundations of Muslim Awareness (2): History & Revival',
    sheikhAr: 'م. أيمن عبد الرحيم (فك الله أسره)',
    sheikhEn: 'Eng. Ayman Abdelrahim',
    category: 'mindset',
    audioUrl: 'https://archive.org/download/Establishing_contemporary_Muslim_awareness/02.mp3',
    durationFormatted: '1:55:50',
    badgeAr: '🧭 سنن النهوض',
    icon: '🧠',
  },
  {
    id: 'track_ayman_history_01',
    titleAr: 'مدخل إلى علم النفس وسيكولوجية الجماهير وبناء العقل المستقل',
    titleEn: 'Psychology of Masses & Independent Thinking',
    sheikhAr: 'م. أيمن عبد الرحيم (فك الله أسره)',
    sheikhEn: 'Eng. Ayman Abdelrahim',
    category: 'mindset',
    audioUrl: 'https://archive.org/download/NAFS-2017/01-NAFS.mp3',
    durationFormatted: '1:46:55',
    badgeAr: '🏛️ مدخل علم النفس',
    icon: '⚔️',
  },

  // --- 6. نفائس الشيوخ (أحمد السيد، الطريفي، حازم شومان، سمير مصطفى) ---
  {
    id: 'track_ahmed_sayed_kamel_01',
    titleAr: 'دورة البناء الحديثي (1): تثبيت أصول اليقين وحجية السنة',
    titleEn: 'Hadith Sciences & Epistemic Certainty',
    sheikhAr: 'الشيخ أحمد بن يوسف السيد',
    sheikhEn: 'Sheikh Ahmad Al-Sayed',
    category: 'mindset',
    audioUrl: 'https://archive.org/download/hadith_/1.mp3',
    durationFormatted: '1:09:41',
    badgeAr: '💡 بناء اليقين',
    icon: '🌱',
  },
  {
    id: 'track_ahmed_sayed_seerah_01',
    titleAr: 'السيرة النبوية للمصلحين: فتح مكة المكرمة وعفو القادرين',
    titleEn: 'Seerah for Reformers: Conquest of Makkah',
    sheikhAr: 'الشيخ أحمد بن يوسف السيد',
    sheikhEn: 'Sheikh Ahmad Al-Sayed',
    category: 'siyra',
    audioUrl: 'https://archive.org/download/mp-3-160-k_20240824_1424/%D8%A7%D9%84%D8%B3%D9%8A%D8%B1%D8%A9%20%D8%A7%D9%84%D9%86%D8%A8%D9%88%D9%8A%D8%A9%20%D9%84%D9%84%D9%85%D8%B5%D9%84%D8%AD%D9%8A%D9%86%20%D9%A3%D9%A1%20_%20%D9%81%D8%AA%D8%AD%20%D9%85%D9%83%D8%A9%20_%20%D8%A3%D8%AD%D9%85%D8%AF%20%D8%A7%D9%84%D8%B3%D9%8A%D8%AF%28MP3_160K%29.mp3',
    durationFormatted: '58:06',
    badgeAr: '🕌 سيرة المصلحين',
    icon: '✨',
  },
  {
    id: 'track_tarefe_ahkam_01',
    titleAr: 'تفسير آيات الأحكام (1): قوله تعالى {إني جاعل في الأرض خليفة}',
    titleEn: 'Tafseer Ayat Al-Ahkam (1)',
    sheikhAr: 'الشيخ عبد العزيز الطريفي (فك الله أسره)',
    sheikhEn: 'Sheikh Abdul Aziz Al-Tarefe',
    category: 'mindset',
    audioUrl: 'https://archive.org/download/S_Tafssir-5_uP_bY_mUSLEm/001.mp3',
    durationFormatted: '87:23',
    badgeAr: '🛡️ آيات الأحكام',
    icon: '📖',
  },
  {
    id: 'track_tarefe_qadar_02',
    titleAr: 'تفسير آيات الأحكام (2): الوفاء بالعهد والسنن الربانية في الأمم',
    titleEn: 'Tafseer Ayat Al-Ahkam (2): Divine Covenants & Laws',
    sheikhAr: 'الشيخ عبد العزيز الطريفي (فك الله أسره)',
    sheikhEn: 'Sheikh Abdul Aziz Al-Tarefe',
    category: 'mindset',
    audioUrl: 'https://archive.org/download/S_Tafssir-5_uP_bY_mUSLEm/002.mp3',
    durationFormatted: '1:12:01',
    badgeAr: '🛡️ سنن الله',
    icon: '🌟',
  },
  {
    id: 'track_tarefe_3azama_01',
    titleAr: 'عظمة الله جل جلاله والافتقار إليه في الشدائد والفتن',
    titleEn: 'The Greatness of Allah',
    sheikhAr: 'الشيخ عبد العزيز الطريفي (فك الله أسره)',
    sheikhEn: 'Sheikh Abdul Aziz Al-Tarefe',
    category: 'tazkiyah',
    audioUrl: 'https://archive.org/download/3azamitAllah/3azamit-allah.mp3',
    durationFormatted: '36:34',
    badgeAr: '👑 عظمة الله',
    icon: '💎',
  },
  {
    id: 'track_shouman_salah_01',
    titleAr: 'محتاج أصلي (1): معجزة الركعتين وأسرار الخشوع في الصلاة',
    titleEn: 'I Need to Pray: Miracle of Two Rakat & Khushu',
    sheikhAr: 'د. حازم شومان',
    sheikhEn: 'Dr. Hazem Shouman',
    category: 'khutbah',
    audioUrl: 'https://archive.org/download/way2sona_20160330_2010/1--.mp3',
    durationFormatted: '1:12:55',
    badgeAr: '🤲 محتاج أصلي',
    icon: '🔥',
  },
  {
    id: 'track_samir_esbero_01',
    titleAr: 'اصبروا وصابروا: معالم علو الهمة ومجاهدة النفس والشيطان',
    titleEn: 'Be Patient & Endure: High Zeal',
    sheikhAr: 'الشيخ سمير مصطفى (فك الله أسره)',
    sheikhEn: 'Sheikh Samir Mostafa',
    category: 'khutbah',
    audioUrl: 'https://archive.org/download/khotab_minbriah-sh_samir-mostafa/01_Smir_Mostafa_khotab_esbero(%D8%A7%D8%B5%D8%A8%D8%B1%D9%88%D8%A7%20%D9%88%D8%B5%D8%A7%D8%A8%D9%80%D8%B1%D9%88%D8%A7).mp3',
    durationFormatted: '42:11',
    badgeAr: '🔥 علو الهمة',
    icon: '⚡',
  },

  // --- 6.5 دروس وفقه الرجل المسلم (الفتوة، القوامة، الكسب الحلال، وغض البصر) ---
  {
    id: 'track_men_fiqh_01',
    titleAr: 'رجولة المؤمن والاستقامة والصدق مع الله في زمن الفتن',
    titleEn: 'Believer Manhood & Steadfastness with Allah',
    sheikhAr: 'الشيخ محمد مختار الشنقيطي',
    sheikhEn: 'Sheikh Muhammad Mukhtar Al-Shanqeeti',
    category: 'men_fiqh',
    audioUrl: 'https://archive.org/download/Shnghiti_by_hassan/016estqama.mp3',
    durationFormatted: '1:12:32',
    badgeAr: '🧔 فقه وبناء الرجل',
    icon: '🧔',
  },
  {
    id: 'track_men_fiqh_02',
    titleAr: 'مسؤولية الرجل في القوامة، اقتصاد الأسرة، والكسب الطيب',
    titleEn: 'Merciful Qiwamah, Halal Earning & Family Economy',
    sheikhAr: 'م. أيمن عبد الرحيم (فك الله أسره)',
    sheikhEn: 'Eng. Ayman Abdelrahim',
    category: 'men_fiqh',
    audioUrl: 'https://archive.org/download/03_20191120_20191120/07.mp3',
    durationFormatted: '1:43:36',
    badgeAr: '🛡️ القوامة والمسؤولية',
    icon: '⚔️',
  },
  {
    id: 'track_men_fiqh_03',
    titleAr: 'علو همة الفتى المسلم واغتنام الشباب ومجاهدة الشهوات',
    titleEn: 'High Zeal for Young Muslim Men & Guarding Youth',
    sheikhAr: 'الشيخ د. محمد إسماعيل المقدم',
    sheikhEn: 'Dr. Muhammad Ismail Al-Muqaddam',
    category: 'men_fiqh',
    audioUrl: 'https://archive.org/download/3olow-hemmuh/07.mp3',
    durationFormatted: '1:25:58',
    badgeAr: '🦁 همة الفتى المسلم',
    icon: '🧔',
  },

  // --- 6.6 دروس وفقه المرأة المسلمة (الطهارة، العذر الشرعي، قدوات الصحابيات، والسكينة) ---
  {
    id: 'track_women_fiqh_01',
    titleAr: 'فقه المرأة المسلمة: أحكام الحيض والطهارة والصلاة',
    titleEn: 'Muslim Woman Fiqh: Purification, Menses & Prayer',
    sheikhAr: 'الشيخ د. محمد إسماعيل المقدم',
    sheikhEn: 'Dr. Muhammad Ismail Al-Muqaddam',
    category: 'women_fiqh',
    audioUrl: 'https://archive.org/download/ana-sal-mokadim-jahloh/003.mp3',
    durationFormatted: '1:52:40',
    badgeAr: '🌸 فقه وطهارة المرأة',
    icon: '🧕',
  },
  {
    id: 'track_women_fiqh_02',
    titleAr: 'في بيت الحبيب ﷺ مع أزواجه وسير أمهات المؤمنين رضي الله عنهن',
    titleEn: 'In the Prophet Home with the Mothers of the Believers',
    sheikhAr: 'الشيخ عبد الحميد كشك (رحمه الله)',
    sheikhEn: 'Sheikh Abdul Hamid Kishk',
    category: 'women_fiqh',
    audioUrl: 'https://archive.org/download/Keshik_uP_bY_mUSLEm/137_uP_bY_mUSLEm.Ettounssi.mp3',
    durationFormatted: '1:27:50',
    badgeAr: '👑 قدوات نساء الإسلام',
    icon: '🌸',
  },
  {
    id: 'track_women_fiqh_03',
    titleAr: 'الفتاوى النسائية الجامعة: أحكام الحجاب، العفاف، والأسرة المسلمة',
    titleEn: 'Comprehensive Women Fatawa: Modesty, Hijab & Muslim Family',
    sheikhAr: 'الشيخ عبد العزيز بن باز (رحمه الله)',
    sheikhEn: 'Sheikh Ibn Baz',
    category: 'women_fiqh',
    audioUrl: 'https://archive.org/download/Ibn_Baz_uP_bY_mUSLEm/014-_up_by_muslem.mp3',
    durationFormatted: '1:34:34',
    badgeAr: '💎 الفتاوى النسائية',
    icon: '🧕',
  },

  // --- 7. إذاعات القرآن الكريم الحية (24/7 Live Stream) متطابقة مع قنوات مضمار ---
  ...GYM_FAITH_CHANNELS.map((ch) => ({
    id: `track_radio_${ch.id}`,
    titleAr: ch.titleAr,
    titleEn: ch.titleEn,
    sheikhAr: ch.sheikhAr,
    sheikhEn: ch.sheikhEn,
    category: 'radio' as const,
    audioUrl: ch.streamUrl,
    durationFormatted: 'بث مباشر 24/7',
    badgeAr: ch.badgeAr,
    badgeEn: ch.badgeEn,
    icon: ch.icon || '📻',
    isLive: true,
  })),

  // --- 8. إذاعات العالم والتركيز الحية (غير ديني — 8 Verified 24/7 HTTPS Streams) ---
  {
    id: 'soma_groove_salad',
    titleAr: 'راديو التركيز الهادئ — Groove Salad',
    titleEn: 'Groove Salad — Calm Focus Beats',
    sheikhAr: 'SomaFM • إيقاعات هادئة ومحيطية للعمل العميق',
    sheikhEn: 'SomaFM • Ambient & Chill Beats for deep work',
    category: 'world_radio',
    audioUrl: 'https://ice1.somafm.com/groovesalad-128-mp3',
    durationFormatted: 'مباشر 24/7',
    badgeAr: 'مباشر • غير ديني',
    badgeEn: 'Live • Focus',
    icon: '🎧',
    isLive: true,
    sourceType: 'mp3',
    takeawayAr: 'موسيقى محيطية وإيقاعات هادئة للعمل العميق والتركيز المستمر بلا تشتيت.',
  },
  {
    id: 'soma_drone_zone',
    titleAr: 'أمواج السكون — Drone Zone',
    titleEn: 'Drone Zone — Deep Atmospheric Soundscapes',
    sheikhAr: 'SomaFM • أصوات محيطية عميقة للدراسة والقراءة',
    sheikhEn: 'SomaFM • Deep atmospheric soundscapes for studying & reading',
    category: 'world_radio',
    audioUrl: 'https://ice1.somafm.com/dronezone-128-mp3',
    durationFormatted: 'مباشر 24/7',
    badgeAr: 'مباشر • غير ديني',
    badgeEn: 'Live • Study',
    icon: '🌌',
    isLive: true,
    sourceType: 'mp3',
    takeawayAr: 'طبقات صوتية عميقة وهادئة تعزل الضوضاء أثناء القراءة والمذاكرة.',
  },
  {
    id: 'soma_deep_space',
    titleAr: 'فضاء الهدوء — Deep Space One',
    titleEn: 'Deep Space One — Calm Cosmic Ambient',
    sheikhAr: 'SomaFM • محيط كوني هادئ بلا كلمات',
    sheikhEn: 'SomaFM • Calm cosmic ambient, zero vocals',
    category: 'world_radio',
    audioUrl: 'https://ice1.somafm.com/deepspaceone-128-mp3',
    durationFormatted: 'مباشر 24/7',
    badgeAr: 'مباشر • غير ديني',
    badgeEn: 'Live • Zero Vocals',
    icon: '🪐',
    isLive: true,
    sourceType: 'mp3',
    takeawayAr: 'أجواء كونية صافية تماماً بدون كلمات لتصفية الذهن والكتابة.',
  },
  {
    id: 'soma_lush',
    titleAr: 'استراحة هادئة — Lush',
    titleEn: 'Lush — Soft Mellow Chillout',
    sheikhAr: 'SomaFM • استرخاء ناعم ودافئ',
    sheikhEn: 'SomaFM • Soft mellow chillout',
    category: 'world_radio',
    audioUrl: 'https://ice1.somafm.com/lush-128-mp3',
    durationFormatted: 'مباشر 24/7',
    badgeAr: 'مباشر • غير ديني',
    badgeEn: 'Live • Chillout',
    icon: '🍃',
    isLive: true,
    sourceType: 'mp3',
    takeawayAr: 'موسيقى استرخاء ناعمة ودافئة لفترات الراحة وتجديد النشاط.',
  },
  {
    id: 'soma_beat_blender',
    titleAr: 'إيقاع العمل الليلي — Beat Blender',
    titleEn: 'Beat Blender — Late-Night Coding & Workflow',
    sheikhAr: 'SomaFM • إيقاع برمجة وسهر هادئ',
    sheikhEn: 'SomaFM • Late-night coding & workflow',
    category: 'world_radio',
    audioUrl: 'https://ice1.somafm.com/beatblender-128-mp3',
    durationFormatted: 'مباشر 24/7',
    badgeAr: 'مباشر • غير ديني',
    badgeEn: 'Live • Workflow',
    icon: '💻',
    isLive: true,
    sourceType: 'mp3',
    takeawayAr: 'إيقاعات متوازنة تدعم جلسات البرمجة والتصميم والعمل الليلي.',
  },
  {
    id: 'rp_main_mix',
    titleAr: 'راديو بارادايس — العالم',
    titleEn: 'Radio Paradise — Global Main Mix',
    sheikhAr: 'Radio Paradise • موسيقى وثقافة عالمية بلا إعلانات',
    sheikhEn: 'Radio Paradise • Ad-free eclectic global music & culture',
    category: 'world_radio',
    audioUrl: 'https://stream.radioparadise.com/mp3-128',
    durationFormatted: 'مباشر 24/7',
    badgeAr: 'مباشر • غير ديني',
    badgeEn: 'Live • Culture',
    icon: '🌍',
    isLive: true,
    sourceType: 'mp3',
    takeawayAr: 'بث عالمي منتقى بعناية دون إعلانات يجمع الموسيقى والثقافة المتنوعة.',
  },
  {
    id: 'rp_mellow_mix',
    titleAr: 'راديو بارادايس — الهادئ',
    titleEn: 'Radio Paradise — Mellow Mix',
    sheikhAr: 'Radio Paradise • أكوستيك ومحيطي دافئ',
    sheikhEn: 'Radio Paradise • Warm mellow acoustic & ambient',
    category: 'world_radio',
    audioUrl: 'https://stream.radioparadise.com/mellow-128',
    durationFormatted: 'مباشر 24/7',
    badgeAr: 'مباشر • غير ديني',
    badgeEn: 'Live • Acoustic',
    icon: '☕',
    isLive: true,
    sourceType: 'mp3',
    takeawayAr: 'أنغام أكوستيك دافئة وهادئة مريحة للأعصاب بلا مقاطعات إعلانية.',
  },
  {
    id: 'bbc_world_service',
    titleAr: 'بي بي سي العالمية — أخبار وثقافة',
    titleEn: 'BBC World Service — Global News & Culture',
    sheikhAr: 'BBC World Service • بث إخباري وثقافي بالإنجليزية',
    sheikhEn: 'BBC World Service • Live global news & culture in English',
    category: 'world_radio',
    audioUrl: 'https://stream.live.vc.bbcmedia.co.uk/bbc_world_service',
    durationFormatted: 'مباشر 24/7',
    badgeAr: 'أخبار وثقافة • غير ديني',
    badgeEn: 'Live • News & Culture',
    icon: '🌐',
    isLive: true,
    sourceType: 'mp3',
    takeawayAr: 'متابعة حية للأخبار الدولية والثقافة والعلوم وتقوية الاستماع بالإنجليزية.',
  },
];

const QUICK_WORLD_RADIO_TRACKS = VERIFIED_FAITH_TRACKS.filter(
  (t) => t.category === 'world_radio'
).slice(0, 4);

const QUICK_QURAN_RADIO_TRACKS = VERIFIED_FAITH_TRACKS.filter(
  (t) => t.category === 'radio'
).slice(0, 4);

export interface GuidedAcademyPath {
  id: string;
  titleAr: string;
  subtitleAr: string;
  badgeAr: string;
  emoji: string;
  gradientClass: string;
  scholarsSummaryAr: string;
  trackIds: string[];
}

export const GUIDED_ACADEMY_PATHS: GuidedAcademyPath[] = [
  {
    id: 'path_waay_muslim',
    titleAr: 'دبلوم تأسيس وعي المسلم المعاصر',
    subtitleAr: 'فك الارتهان الفكري، فهم التاريخ والجغرافيا، وعلاج التسويف والشتات.',
    badgeAr: '5 محاضرات تأسيسية',
    emoji: '🧭',
    gradientClass: 'from-plum-royal to-plum-deep',
    scholarsSummaryAr: 'م. أيمن عبد الرحيم • د. إبراهيم السكران • الشيخ أحمد السيد',
    trackIds: [
      'yt_ayman_waay_01',
      'yt_ayman_tarikh_01',
      'yt_ayman_tarikh_02',
      'yt_sakran_maaziq_mutaraqqib',
      'yt_sayed_kamel_01',
    ],
  },
  {
    id: 'path_yaqeen_aqeedah',
    titleAr: 'حصن اليقين والعقيدة الأثرية الصافية',
    subtitleAr: 'تأصيل عقيدة السلف الصالح ونقض الشبهات المعاصرة والمادية.',
    badgeAr: '5 مجالس عقدية',
    emoji: '🕋',
    gradientClass: 'from-emerald-jewel to-plum-deep',
    scholarsSummaryAr: 'الشيخ عبد العزيز الطريفي • د. إياد قنيبي • الشيخ أحمد السيد',
    trackIds: [
      'yt_tarefe_aqeedah_01',
      'yt_tarefe_aqeedah_02',
      'yt_qunaibi_yaqeen_01',
      'yt_sayed_aqwal_02',
      'track_hawali_aqeedah_01',
    ],
  },
  {
    id: 'path_tazkiyah_quloob',
    titleAr: 'مدرسة تزكية القلوب وترميم النفس بالقرآن',
    subtitleAr: 'علاج قسوة القلب، الخوف من المستقبل، وبناء السكينة والخشوع.',
    badgeAr: '6 مجالس تزكية',
    emoji: '💎',
    gradientClass: 'from-plum-deep via-plum-royal to-emerald-jewel',
    scholarsSummaryAr: 'د. أحمد عبد المنعم • الشيخ إبراهيم السكران • د. إياد قنيبي • الشيخ الحويني',
    trackIds: [
      'yt_abdelmonem_majales_01',
      'yt_abdelmonem_fatiha_02',
      'yt_abdelmonem_yusuf_01',
      'yt_sakran_amjad_01',
      'yt_qunaibi_husn_zann_01',
      'yt_huwayni_hayah_01',
    ],
  },
  {
    id: 'path_bayt_muslim',
    titleAr: 'تأهيل البيت المسلم والفتوة والعفة',
    subtitleAr: 'اختيار شريك الحياة، فقه القوامة والمودة، وبناء الشخصية المسلمة.',
    badgeAr: '5 مجالس أسرية',
    emoji: '🏡',
    gradientClass: 'from-emerald-jewel to-plum-royal',
    scholarsSummaryAr: 'م. أيمن عبد الرحيم • د. محمد إسماعيل المقدم • الشيخ الشنقيطي',
    trackIds: [
      'yt_ayman_bayt_01',
      'track_ayman_zw_02',
      'yt_muqaddam_salah_01',
      'yt_muqaddam_hijab_02',
      'yt_shanqeeti_thabat_01',
    ],
  },
];

export interface SavedAudioGem {
  id: string;
  trackId: string;
  trackTitleAr: string;
  sheikhAr: string;
  timestampSec: number;
  noteText: string;
  createdAt: string;
  masteryLevel?: 0 | 1 | 2 | 3;
  lastReviewedAt?: string;
}

const COMPLETED_TRACKS_STORAGE_KEY = 'midmar_completed_audio_ids_v1';
const SAVED_GEMS_STORAGE_KEY = 'midmar_audio_gems_v1';
const UP_NEXT_QUEUE_STORAGE_KEY = 'midmar_atheer_queue_v1';

const formatSanctuarySeconds = formatAudioClock;

// Stable, module-level virtualizer callbacks. Estimates mirror measured card heights at 360–430px
// (compact live-radio cards ≈ 81px, lecture/recitation cards ≈ 150–161px) so the virtual
// list's total height does not drift (and jump) while rows are being measured.
const getTrackItemKey = (track: MobileAudioTrack) => track.id;
const estimateTrackCardHeight = (_index: number, track: MobileAudioTrack) =>
  track.category === 'radio' ? 96 : track.category === 'world_radio' ? 132 : 178;
const selectIsLiveStream = (s: { isLiveStream: boolean }) => s.isLiveStream;

const SanctuaryLiveBadge: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-solar-gold/20 text-solar-gold border border-solar-gold/40 text-[11px] font-bold shrink-0 ${className}`}
  >
    <span className="w-1.5 h-1.5 rounded-full bg-solar-gold animate-pulse" aria-hidden="true" />
    {LIVE_LABEL_AR}
  </span>
);

const getTrackVisualMindMap = (track: MobileAudioTrack) => {
  if (track.category === 'men_fiqh') {
    return [
      {
        icon: '🔍',
        stage: '١. التشخيص',
        text: 'فتور الهمة وضياع بوصلة القوامة والمسؤولية في زحام المشتتات.',
        step: '١. التشخيص',
        label: 'فتور الهمة وضياع بوصلة القوامة والمسؤولية في زحام المشتتات.',
      },
      {
        icon: '⚖️',
        stage: '٢. التأصيل',
        text: track.takeawayAr || 'بناء الفتوة الإيمانية والانضباط النفسي على هدي الصحابة.',
        step: '٢. التأصيل',
        label: track.takeawayAr || 'بناء الفتوة الإيمانية والانضباط النفسي على هدي الصحابة.',
      },
      {
        icon: '🎯',
        stage: '٣. العمل',
        text: 'تخصيص ورد يومي ثابت للعلم والعمل لا يُفرّط فيه مهما كانت الظروف.',
        step: '٣. العمل',
        label: 'تخصيص ورد يومي ثابت للعلم والعمل لا يُفرّط فيه مهما كانت الظروف.',
      },
    ];
  }
  if (track.category === 'women_fiqh' || track.category === 'zawaj') {
    return [
      {
        icon: '🔍',
        stage: '١. التشخيص',
        text: 'تأثر البيوت بالمقارنات الوهمية واضطراب مفاهيم السكينة والمودة.',
        step: '١. التشخيص',
        label: 'تأثر البيوت بالمقارنات الوهمية واضطراب مفاهيم السكينة والمودة.',
      },
      {
        icon: '⚖️',
        stage: '٢. التأصيل',
        text: track.takeawayAr || 'البيت المسلم محراب يُبنى بالتغافل الكريم والرحمة وفقه الأدوار.',
        step: '٢. التأصيل',
        label: track.takeawayAr || 'البيت المسلم محراب يُبنى بالتغافل الكريم والرحمة وفقه الأدوار.',
      },
      {
        icon: '🎯',
        stage: '٣. العمل',
        text: 'إرساء مجلس أسري يومي هادئ للذكر والحوار بعيداً عن الشاشات.',
        step: '٣. العمل',
        label: 'إرساء مجلس أسري يومي هادئ للذكر والحوار بعيداً عن الشاشات.',
      },
    ];
  }
  if (track.category === 'mindset' || track.category === 'siyra') {
    return [
      {
        icon: '🔍',
        stage: '١. التشخيص',
        text: 'التشظي المعرفي واستهلاك الشذرات السريعة دون خريطة كلية.',
        step: '١. التشخيص',
        label: 'التشظي المعرفي واستهلاك الشذرات السريعة دون خريطة كلية.',
      },
      {
        icon: '⚖️',
        stage: '٢. التأصيل',
        text: track.takeawayAr || 'ردّ الجزئيات إلى الأصول الكلية المحكمة في الوحي وسنن التاريخ.',
        step: '٢. التأصيل',
        label: track.takeawayAr || 'ردّ الجزئيات إلى الأصول الكلية المحكمة في الوحي وسنن التاريخ.',
      },
      {
        icon: '🎯',
        stage: '٣. العمل',
        text: 'تدوين ٣ أصول منهجية من المجلس ومراجعتها قبل البدء بمجلس جديد.',
        step: '٣. العمل',
        label: 'تدوين ٣ أصول منهجية من المجلس ومراجعتها قبل البدء بمجلس جديد.',
      },
    ];
  }
  return [
    {
      icon: '🔍',
      stage: '١. الباعث',
      text: 'حاجة القلب المتجددة إلى جلاء الغفلة واستعادة الأنس بالله.',
      step: '١. الباعث',
      label: 'حاجة القلب المتجددة إلى جلاء الغفلة واستعادة الأنس بالله.',
    },
    {
      icon: '⚖️',
      stage: '٢. البصيرة',
      text: track.takeawayAr || 'اليقين بأن الصبر على المجاهدة يفتح أبواب اللذة والسكينة.',
      step: '٢. البصيرة',
      label: track.takeawayAr || 'اليقين بأن الصبر على المجاهدة يفتح أبواب اللذة والسكينة.',
    },
    {
      icon: '🎯',
      stage: '٣. الثمرة',
      text: 'محاسبة النفس برفق وتحويل أثر الموعظة إلى ورد عمل يومي دائم.',
      step: '٣. الثمرة',
      label: 'محاسبة النفس برفق وتحويل أثر الموعظة إلى ورد عمل يومي دائم.',
    },
  ];
};

const SanctuaryGemDraftTimeBadge: React.FC = () => {
  const currentTime = useAudioProgress((p) => p.currentTime);
  if (currentTime <= 0) return null;
  return (
    <span className="inline-flex items-center gap-1 ms-1.5 px-2 py-0.5 rounded-full bg-solar-gold-soft text-solar-gold-ink border border-solar-gold/35 font-mono text-[11px] tabular-nums">
      <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
      <bdi dir="ltr">{formatSanctuarySeconds(currentTime)}</bdi>
    </span>
  );
};

const SanctuaryTrackDurationText: React.FC<{ isActive: boolean; fallback: string }> = ({
  isActive,
  fallback,
}) => {
  const duration = useAudioProgress((p) => p.duration);
  return <>{isActive && duration > 0 ? formatSanctuarySeconds(duration) : fallback}</>;
};

const SanctuaryCollapsedProgressRibbon: React.FC = () => {
  const { currentTime, duration } = useAudioProgress();
  if (!Number.isFinite(duration) || duration <= 0) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-white/15">
      <div
        className="h-full bg-gradient-to-r from-solar-gold via-amber-300 to-emerald-400 transition-all duration-300"
        style={{
          width: `${Math.min(100, Math.round((currentTime / Math.max(1, duration)) * 100))}%`,
        }}
      />
    </div>
  );
};

const SanctuaryExpandedScrubber: React.FC<{
  allCombinedTracks: MobileAudioTrack[];
  playingTrackId: string | null;
  currentTitleAr: string;
  isAr: boolean;
  onRewardToast?: (msg: string) => void;
}> = ({ allCombinedTracks, playingTrackId, currentTitleAr, isAr, onRewardToast }) => {
  const { currentTime, duration } = useAudioProgress();
  const isLive = useAudioState(selectIsLiveStream);
  if (isLive) {
    return (
      <div className="flex items-center justify-center px-1">
        <SanctuaryLiveBadge />
      </div>
    );
  }
  if (!Number.isFinite(duration) || duration <= 0) return null;

  const activeTrackObj =
    allCombinedTracks.find(
      (t) => t.id === playingTrackId || t.titleAr === currentTitleAr
    ) || allCombinedTracks[0];
  const chapters = activeTrackObj ? getTrackVisualMindMap(activeTrackObj) : [];
  const progressRatio = currentTime / Math.max(1, duration);
  const chapterTargets = [
    0,
    Math.floor(duration * 0.35),
    Math.floor(duration * 0.7),
  ];

  return (
    <>
      <div className="flex items-center gap-2 px-1" dir="ltr">
        <span className="text-[11px] font-mono font-bold text-white/80 tabular-nums shrink-0">
          {formatSanctuarySeconds(currentTime)}
        </span>
        <input
          type="range"
          min={0}
          max={Math.max(1, duration)}
          value={Math.min(currentTime, duration)}
          onChange={(e) => gymFaithAudio.seekTo(Number(e.target.value))}
          aria-label={isAr ? 'شريط التقدم الصوتي' : 'Audio progress scrubber'}
          className="flex-1 h-1.5 bg-white/20 rounded-full appearance-none cursor-pointer accent-solar-gold"
        />
        <span className="text-[11px] font-mono font-bold text-white/80 tabular-nums shrink-0">
          {formatSanctuarySeconds(duration)}
        </span>
      </div>

      {/* 📑 Track-Aware Semantic Chapter Milestones (فصول ومحطات المحاضرة الذكية) */}
      {duration > 120 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-fade-end px-1" dir="rtl">
          <span className="text-[11px] font-bold text-solar-gold shrink-0">
            📑 فصول المجلس:
          </span>
          {chapters.map((ch, idx) => {
            const targetSec = chapterTargets[idx] ?? 0;
            const isCurrentChapter =
              (idx === 0 && progressRatio < 0.35) ||
              (idx === 1 && progressRatio >= 0.35 && progressRatio < 0.7) ||
              (idx === 2 && progressRatio >= 0.7);

            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  gymFaithAudio.seekTo(targetSec);
                  onRewardToast?.(`📑 ${ch.stage}: ${ch.text}`);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 cursor-pointer transition-all ${
                  isCurrentChapter
                    ? 'bg-solar-gold text-plum-deep border-solar-gold shadow-2xs'
                    : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                }`}
              >
                {ch.icon} {ch.stage} ({formatSanctuarySeconds(targetSec)})
              </button>
            );
          })}
        </div>
      )}
    </>
  );
};

const SanctuaryDeckTimeLabel: React.FC = () => {
  const { currentTime, duration } = useAudioProgress();
  const isLive = useAudioState(selectIsLiveStream);
  if (isLive) return <SanctuaryLiveBadge />;
  if (!Number.isFinite(duration) || duration <= 0) return null;
  return (
    <span className="font-mono text-[11px] text-solar-gold tabular-nums shrink-0">
      • <bdi dir="ltr">{formatSanctuarySeconds(currentTime)} / {formatSanctuarySeconds(duration)}</bdi>
    </span>
  );
};

const SanctuaryDrivingTimeLabel: React.FC = () => {
  const { currentTime, duration } = useAudioProgress();
  const isLive = useAudioState(selectIsLiveStream);
  if (isLive) {
    return (
      <p className="text-sm font-bold text-rose-300 pt-1">
        ● {LIVE_LABEL_AR}
      </p>
    );
  }
  if (!Number.isFinite(duration) || duration <= 0) return null;
  return (
    <p className="text-sm font-mono font-bold text-emerald-300 pt-1" dir="ltr">
      {formatSanctuarySeconds(currentTime)} / {formatSanctuarySeconds(duration)}
    </p>
  );
};

const SanctuaryZenScrubber: React.FC = () => {
  const { currentTime, duration } = useAudioProgress();
  const isLive = useAudioState(selectIsLiveStream);
  if (isLive || !Number.isFinite(duration) || duration <= 0) return null;
  return (
    <div className="w-full space-y-2 pt-2">
      <div className="flex items-center gap-2.5" dir="ltr">
        <span className="text-xs font-mono text-solar-gold tabular-nums">
          {formatSanctuarySeconds(currentTime)}
        </span>
        <input
          type="range"
          min={0}
          max={Math.max(1, duration)}
          value={Math.min(currentTime, duration)}
          onChange={(e) => gymFaithAudio.seekTo(Number(e.target.value))}
          aria-label="Audio progress"
          className="flex-1 h-2 bg-white/20 rounded-full appearance-none cursor-pointer accent-solar-gold"
        />
        <span className="text-xs font-mono text-solar-gold tabular-nums">
          {formatSanctuarySeconds(duration)}
        </span>
      </div>
    </div>
  );
};

interface MobileAudioSanctuaryViewProps {
  onClose: () => void;
  onRewardToast?: (msg: string) => void;
  embeddedInPage?: boolean;
}

export const MobileAudioSanctuaryView: React.FC<MobileAudioSanctuaryViewProps> = ({
  onClose,
  onRewardToast,
  embeddedInPage = false,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  // Load persisted Atheer Studio preferences
  const savedStudioPrefs = useMemo(() => {
    try {
      const raw = localStorage.getItem('midmar_atheer_studio_prefs_v1');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const audioState = useAudioState(
    (s) => ({
      isPlaying: s.isPlaying,
      isLoading: s.isLoading,
      mode: s.mode,
      mediaType: s.mediaType,
      youtubeVideoId: s.youtubeVideoId,
      isAudioOnlyMode: s.isAudioOnlyMode,
      seriesPlayMode: s.seriesPlayMode,
      currentChannelId: s.currentChannelId,
      currentCustomUrl: s.currentCustomUrl,
      currentSeriesId: s.currentSeriesId,
      currentEpisodeId: s.currentEpisodeId,
      currentTitleAr: s.currentTitleAr,
      currentSheikhAr: s.currentSheikhAr,
      playbackRate: s.playbackRate,
      hasError: s.hasError,
      errorMessage: s.errorMessage,
      resumePoint: s.resumePoint,
      currentTime: s.currentTime,
    }),
    shallowEqual
  );
  const [isDeckStopped, setIsDeckStopped] = useState(false);
  const [viewMode, setViewMode] = useState<'tracks' | 'paths' | 'youtube' | 'soundcloud' | 'scholars'>(
    savedStudioPrefs?.viewMode || 'tracks'
  );
  const [selectedSoundCloudDeck, setSelectedSoundCloudDeck] = useState<SoundCloudScholarDeck>(
    VERIFIED_SOUNDCLOUD_DECKS[0]
  );
  const [customLinkInput, setCustomLinkInput] = useState('');
  const [customTitleInput, setCustomTitleInput] = useState('');
  const [isCustomDrawerOpen, setIsCustomDrawerOpen] = useState(false);

  // Smart Concierge ("ماذا أسمع الآن؟") State
  const [isSmartConciergeOpen, setIsSmartConciergeOpen] = useState(false);
  const [conciergeMood, setConciergeMood] = useState<'futoor' | 'shubuhat' | 'waay' | 'bayt' | 'sakeenah'>('futoor');
  const [conciergeDuration, setConciergeDuration] = useState<'short' | 'medium' | 'deep'>('medium');

  // WebAudio Ambient Nature Mixer State (Rain / Dawn Breeze / Warm Sanctuary)
  const [ambientMode, setAmbientMode] = useState<'off' | 'rain' | 'breeze' | 'warmth'>(
    savedStudioPrefs?.ambientMode || 'off'
  );
  const [ambientVolume, setAmbientVolume] = useState<number>(savedStudioPrefs?.ambientVolume ?? 0.18);
  const [isAmbiencePopoverOpen, setIsAmbiencePopoverOpen] = useState(false);
  const [isSpinningWheel, setIsSpinningWheel] = useState(false);
  const [wheelSurpriseTrackId, setWheelSurpriseTrackId] = useState<string | null>(null);
  const [isBottomDeckExpanded, setIsBottomDeckExpanded] = useState(false);
  const [showMoodCompassFilter, setShowMoodCompassFilter] = useState(false);
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [topOrbStripMode, setTopOrbStripMode] = useState<'stories' | 'sos'>('stories');
  const [activeSosId, setActiveSosId] = useState<string | null>(null);
  const [isZenModeOpen, setIsZenModeOpen] = useState(false);
  const [isDrivingHudMode, setIsDrivingHudMode] = useState(false);
  const [ijazahPreviewPath, setIjazahPreviewPath] = useState<GuidedAcademyPath | null>(null);
  const [trackProgressMap, setTrackProgressMap] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem('midmar_atheer_track_progress_v1');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedQuizOption, setSelectedQuizOption] = useState<number | null>(null);
  const [isDictatingGem, setIsDictatingGem] = useState(false);
  const [expandedMindMapTrackId, setExpandedMindMapTrackId] = useState<string | null>(null);
  const [manuscriptPreviewTrack, setManuscriptPreviewTrack] = useState<MobileAudioTrack | null>(null);
  const [manuscriptTheme, setManuscriptTheme] = useState<'parchment' | 'emerald' | 'sapphire'>('parchment');
  const [isMudarasahMode, setIsMudarasahMode] = useState(false);
  const [mudarasahIndex, setMudarasahIndex] = useState(0);
  const [isMudarasahRevealed, setIsMudarasahRevealed] = useState(false);
  const [upNextQueueIds, setUpNextQueueIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(UP_NEXT_QUEUE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [pledgedActionIds, setPledgedActionIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('midmar_atheer_daily_pledges_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const ambientCtxRef = React.useRef<AudioContext | null>(null);
  const ambientGainRef = React.useRef<GainNode | null>(null);
  const autoAdvanceTriggeredRef = React.useRef<string | null>(null);
  const tracksScrollRef = useRef<HTMLDivElement | null>(null);

  // Completed Lectures & Timestamped Gems Notebook State
  const [completedTrackIds, setCompletedTrackIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(COMPLETED_TRACKS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [savedGems, setSavedGems] = useState<SavedAudioGem[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_GEMS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [gemDraftTrack, setGemDraftTrack] = useState<MobileAudioTrack | null>(null);
  const [gemDraftText, setGemDraftText] = useState('');

  const [selectedScholarId, setSelectedScholarId] = useState<string>(
    savedStudioPrefs?.selectedScholarId || 'ayman_abdelrahim'
  );
  const [expandedSeriesId, setExpandedSeriesId] = useState<string | null>('series_ayman_zawaj_bayt_muslim');
  const [activeCategory, setActiveCategory] = useState<
    | 'all'
    | 'world_radio'
    | 'radio'
    | 'favorites'
    | 'men_fiqh'
    | 'women_fiqh'
    | 'zawaj'
    | 'mindset'
    | 'siyra'
    | 'khutbah'
    | 'quran'
    | 'adhkar'
    | 'tazkiyah'
  >(savedStudioPrefs?.activeCategory || 'all');
  const [fmTunerMode, setFmTunerMode] = useState<'world' | 'quran'>('world');
  const [searchQuery, setSearchQuery] = useState('');
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => gymFaithAudio.getFavorites());
  const [customSeriesList, setCustomSeriesList] = useState<FaithAudioSeries[]>(() =>
    gymFaithAudio.getCustomSeries()
  );

  // Auto-persist studio preferences
  useEffect(() => {
    try {
      localStorage.setItem(
        'midmar_atheer_studio_prefs_v1',
        JSON.stringify({
          viewMode,
          selectedScholarId,
          activeCategory,
          ambientMode,
          ambientVolume,
        })
      );
    } catch {}
  }, [viewMode, selectedScholarId, activeCategory, ambientMode, ambientVolume]);

  // Persist per-track listening timestamp without triggering full list re-renders during active playback
  const trackProgressRef = useRef<Record<string, number>>(trackProgressMap);
  useEffect(() => {
    trackProgressRef.current = trackProgressMap;
  }, [trackProgressMap]);

  const playingTrackIdRef = useRef(playingTrackId);
  const isAudioPlayingRef = useRef(audioState.isPlaying);
  useEffect(() => {
    playingTrackIdRef.current = playingTrackId;
    isAudioPlayingRef.current = audioState.isPlaying;
  }, [playingTrackId, audioState.isPlaying]);

  useEffect(() => {
    if (!playingTrackId) return;
    if (!audioState.isPlaying) {
      // Sync ref to state when paused so resume badges update cleanly
      setTrackProgressMap({ ...trackProgressRef.current });
    }
  }, [playingTrackId, audioState.isPlaying]);

  useEffect(() => {
    return gymFaithAudio.subscribeProgress(({ currentTime }) => {
      const activeTrackId = playingTrackIdRef.current;
      if (!activeTrackId || !isAudioPlayingRef.current) return;
      if (currentTime < 10) return;
      const sec = Math.floor(currentTime);
      if (sec % 5 !== 0) return;
      if (trackProgressRef.current[activeTrackId] !== sec) {
        const next = { ...trackProgressRef.current, [activeTrackId]: sec };
        trackProgressRef.current = next;
        try {
          localStorage.setItem('midmar_atheer_track_progress_v1', JSON.stringify(next));
        } catch {}
      }
    });
  }, []);

  // Sleep Timer State (interval created once per timer start, not every second)
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number | null>(null);
  const [sleepTimerRunId, setSleepTimerRunId] = useState(0);
  const [isSleepModalOpen, setIsSleepModalOpen] = useState(false);
  const sleepRemainingRef = useRef<number | null>(null);
  const sleepRewardToastRef = useRef(onRewardToast);
  const isArRef = useRef(isAr);
  useEffect(() => {
    sleepRewardToastRef.current = onRewardToast;
    isArRef.current = isAr;
  }, [onRewardToast, isAr]);

  const startSleepTimer = (seconds: number) => {
    sleepRemainingRef.current = seconds;
    setSleepSecondsLeft(seconds);
    setSleepTimerRunId((n) => n + 1);
  };

  const cancelSleepTimer = () => {
    sleepRemainingRef.current = null;
    setSleepSecondsLeft(null);
  };

  // WebAudio Ambient Sanctuary Synthesizer (Gentle Rain / Dawn Breeze / Warm Hum)
  useEffect(() => {
    if (ambientMode === 'off') {
      if (ambientCtxRef.current) {
        ambientCtxRef.current.close().catch(() => {});
        ambientCtxRef.current = null;
        ambientGainRef.current = null;
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (ambientCtxRef.current) {
        ambientCtxRef.current.close().catch(() => {});
      }

      const ctx = new AudioCtx();
      const bufferSize = 2 * ctx.sampleRate;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);

      // Generate soothing pink/brown noise texture
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 2.4;
      }

      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      const filter = ctx.createBiquadFilter();
      if (ambientMode === 'rain') {
        filter.type = 'bandpass';
        filter.frequency.value = 950;
        filter.Q.value = 0.65;
      } else if (ambientMode === 'breeze') {
        filter.type = 'lowpass';
        filter.frequency.value = 480;
        filter.Q.value = 0.9;
      } else {
        filter.type = 'lowpass';
        filter.frequency.value = 240;
        filter.Q.value = 1.2;
      }

      const gainNode = ctx.createGain();
      gainNode.gain.value = ambientVolume;

      whiteNoise.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(ctx.destination);
      whiteNoise.start(0);

      ambientCtxRef.current = ctx;
      ambientGainRef.current = gainNode;
    } catch {
      // Ignore if autoplay policy blocks before interaction
    }

    return () => {
      if (ambientCtxRef.current) {
        ambientCtxRef.current.close().catch(() => {});
        ambientCtxRef.current = null;
        ambientGainRef.current = null;
      }
    };
  }, [ambientMode]);

  useEffect(() => {
    if (ambientGainRef.current) {
      ambientGainRef.current.gain.value = ambientVolume;
    }
  }, [ambientVolume]);

  // Sleep timer countdown effect (created once per timer start, deps fixed)
  const isSleepTimerActive = sleepSecondsLeft !== null && sleepSecondsLeft > 0;
  useEffect(() => {
    if (!isSleepTimerActive) return;

    const timer = setInterval(() => {
      const next = (sleepRemainingRef.current ?? 0) - 1;
      if (next <= 0) {
        sleepRemainingRef.current = null;
        setSleepSecondsLeft(null);
        gymFaithAudio.pause();
        setAmbientMode('off');
        sleepRewardToastRef.current?.(
          isArRef.current
            ? '🌙 تم إيقاف الصوت تلقائياً عبر مؤقت النوم'
            : 'Audio stopped by Sleep Timer'
        );
      } else {
        sleepRemainingRef.current = next;
        setSleepSecondsLeft(next);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [isSleepTimerActive, sleepTimerRunId]);

  const toggleCompletedTrack = (trackId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    soundSynth.playTactileClick();
    haptic.vibrateMedium();
    setCompletedTrackIds((prev) => {
      const exists = prev.includes(trackId);
      const next = exists ? prev.filter((id) => id !== trackId) : [...prev, trackId];
      try {
        localStorage.setItem(COMPLETED_TRACKS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      if (!exists) {
        onRewardToast?.(isAr ? '🎓 ما شاء الله! تم تسجيل إتمام هذا المجلس في سجل البناء المعرفي (+25 XP)' : 'Lecture marked completed! (+25 XP)');
      }
      return next;
    });
  };

  const handleSaveGem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gemDraftTrack || !gemDraftText.trim()) return;
    soundSynth.playTactileClick();
    haptic.vibrateMedium();

    const newGem: SavedAudioGem = {
      id: 'gem_' + Date.now(),
      trackId: gemDraftTrack.id,
      trackTitleAr: gemDraftTrack.titleAr,
      sheikhAr: gemDraftTrack.sheikhAr,
      timestampSec: Math.floor(gymFaithAudio.getProgress().currentTime || 0),
      noteText: gemDraftText.trim(),
      createdAt: new Date().toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' }),
    };

    setSavedGems((prev) => {
      const next = [newGem, ...prev];
      try {
        localStorage.setItem(SAVED_GEMS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    setGemDraftText('');
    setGemDraftTrack(null);
    onRewardToast?.(isAr ? '💎 تم حفظ الفائدة بختم الوقت في كشكول البصائر!' : 'Insight saved with timestamp!');
  };

  const handleDeleteGem = (gemId: string) => {
    soundSynth.playTactileClick();
    setSavedGems((prev) => {
      const next = prev.filter((g) => g.id !== gemId);
      try {
        localStorage.setItem(SAVED_GEMS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleShareDawahCard = (track: MobileAudioTrack, e: React.MouseEvent) => {
    e.stopPropagation();
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const shareText = [
      `۞ مِحراب الوعي — مِضمار ۞`,
      `🎙️ المجلس: ${track.titleAr}`,
      `🏛️ العالم/المفكر: ${track.sheikhAr}`,
      track.takeawayAr ? `💡 خلاصة البصيرة: ${track.takeawayAr}` : '',
      `🔗 رابط الاستماع: ${track.audioUrl}`,
    ]
      .filter(Boolean)
      .join('\n');

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareText).then(() => {
        onRewardToast?.(isAr ? '📋 تم نسخ البطاقة الدعوية مع الخلاصة والرابط لمشاركتها!' : 'Dawah card copied to clipboard!');
      });
    }
  };

  // 🎙️ Voice-to-Gem Arabic Speech Dictation (إملاء الفائدة صوتياً بالذكاء الصوتي)
  const handleVoiceDictateGem = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRec) {
      onRewardToast?.('🎙️ متصفحك الحالي لا يدعم الإملاء الصوتي المباشر — يمكنك الكتابة مباشرة');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'ar-SA';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      setIsDictatingGem(true);
      onRewardToast?.('🎙️ تحدّث الآن... جاري تحويل صوتك إلى فائدة مكتوبة');

      recognition.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setGemDraftText((prev) => (prev ? `${prev} ${transcript}` : transcript));
          onRewardToast?.('✨ تم التقاط الفائدة الصوتية بنجاح!');
        }
        setIsDictatingGem(false);
      };
      recognition.onerror = () => {
        setIsDictatingGem(false);
      };
      recognition.onend = () => {
        setIsDictatingGem(false);
      };
      recognition.start();
    } catch {
      setIsDictatingGem(false);
    }
  };

  // 🔖 1-Tap Instant Golden Timestamp Bookmark (ختم اللحظة الذهبية بضغطة واحدة أثناء الاستماع)
  const handleOneTapGoldenBookmark = () => {
    soundSynth.playTactileClick();
    haptic.vibrateMedium();
    const sec = Math.floor(gymFaithAudio.getProgress().currentTime || 0);
    const title = audioState.currentTitleAr || 'مجلس صوتي';
    const sheikh = audioState.currentSheikhAr || 'محراب الوعي';
    const matchedTrack = allCombinedTracks.find(
      (t) => t.id === playingTrackId || t.titleAr === title
    );

    const newGem: SavedAudioGem = {
      id: 'gem_mark_' + Date.now(),
      trackId: matchedTrack?.id || playingTrackId || 'active_stream',
      trackTitleAr: title,
      sheikhAr: sheikh,
      timestampSec: sec,
      noteText:
        matchedTrack?.takeawayAr ||
        `🔖 علامة ذهبية مختومة عند الدقيقة ${formatSeconds(sec)} للرجوع والتدبر`,
      createdAt: new Date().toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' }),
    };

    setSavedGems((prev) => {
      const next = [newGem, ...prev];
      try {
        localStorage.setItem(SAVED_GEMS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });

    onRewardToast?.(`🔖 تم ختم اللحظة الذهبية (${formatSeconds(sec)}) في كشكول البصائر بضغطة واحدة!`);
  };

  // 🗺️ Interactive 3-Node Visual Mind-Map Generator per Track (hoisted to module scope)

  const getTrackDailyActionPledge = (track: MobileAudioTrack) => {
    const nodes = getTrackVisualMindMap(track);
    return nodes[2]?.text || 'تحويل بصيرة هذا المجلس إلى خطوة عملية ثابتة اليوم.';
  };

  // Combine VERIFIED_FAITH_TRACKS with any custom tracks added by the user
  const allCombinedTracks = useMemo<MobileAudioTrack[]>(() => {
    const customTracks: MobileAudioTrack[] = customSeriesList.flatMap((s) =>
      s.episodes.map((ep) => ({
        id: ep.id,
        titleAr: ep.titleAr,
        titleEn: ep.titleEn,
        sheikhAr: s.sheikhAr,
        sheikhEn: s.sheikhEn,
        category: 'mindset' as const,
        audioUrl: ep.audioUrl,
        durationFormatted: ep.durationFormatted || 'درس خاص',
        badgeAr: '🌟 مضاف خاص',
        icon: s.icon || '🎙️',
      }))
    );
    return [...customTracks, ...VERIFIED_FAITH_TRACKS];
  }, [customSeriesList]);

  // Smart Heart & Time Prescription Engine
  const smartRecommendedTrack = useMemo(() => {
    let targetId = 'yt_sakran_jisr_taab';
    let reasonAr = 'جرعة مركزة توقظ القلب وتكسر فتور النفس عبر فقه المجاهدة.';

    if (conciergeMood === 'futoor') {
      if (conciergeDuration === 'short') {
        targetId = 'yt_sakran_jisr_taab';
        reasonAr = '٣٠ دقيقة مركزة مع الشيخ إبراهيم السكران تشحن همتك لعبور جسر التعب وكسر الكسل.';
      } else if (conciergeDuration === 'medium') {
        targetId = 'yt_shanqeeti_thabat_01';
        reasonAr = 'موعظة تهز القلب للشيخ محمد مختار الشنقيطي حول أعظم أسباب الثبات على الطاعة.';
      } else {
        targetId = 'yt_huwayni_hayah_01';
        reasonAr = 'مجلس عميق للشيخ أبي إسحاق الحويني (يا نفس جِدّي) يعيد ترتيب أولويات الآخرة في قلبك.';
      }
    } else if (conciergeMood === 'shubuhat') {
      if (conciergeDuration === 'short') {
        targetId = 'yt_qunaibi_yaqeen_01';
        reasonAr = '٥ دقائق برهانية مكثفة مع د. إياد قنيبي لبناء الدعائم العقلية والفطرية لليقين.';
      } else if (conciergeDuration === 'medium') {
        targetId = 'yt_sayed_aqwal_02';
        reasonAr = 'تأصيل منهجي رائع للشيخ أحمد السيد في كيفية التعامل مع الشبهات والأقوال المعاصرة.';
      } else {
        targetId = 'yt_tarefe_aqeedah_01';
        reasonAr = 'تأصيل عقدي أثري راسخ مع الشيخ عبد العزيز الطريفي في شرح عقيدة أهل السنة للرازيين.';
      }
    } else if (conciergeMood === 'waay') {
      if (conciergeDuration === 'short') {
        targetId = 'yt_sakran_maaziq_mutaraqqib';
        reasonAr = '١٦ دقيقة كاشفة مع د. إبراهيم السكران لعلاج مأزق الانتظار والتسويف الفكري.';
      } else if (conciergeDuration === 'medium') {
        targetId = 'yt_sayed_kamel_01';
        reasonAr = 'بناء كامل الصورة الفكرية والمنهجية مع الشيخ أحمد بن يوسف السيد.';
      } else {
        targetId = 'yt_ayman_waay_01';
        reasonAr = 'المحاضرة التأسيسية الأشهر للمهندس أيمن عبد الرحيم في بناء وعي المسلم المعاصر.';
      }
    } else if (conciergeMood === 'bayt') {
      if (conciergeDuration === 'short') {
        targetId = 'track_quran_luqman_dosari';
        reasonAr = 'تلاوة خاشعة لسورة لقمان ووصاياه التربوية الخالدة لبناء الأسرة.';
      } else if (conciergeDuration === 'medium') {
        targetId = 'yt_muqaddam_hijab_02';
        reasonAr = 'تأصيل تربوي وأسري رفيع للشيخ د. محمد إسماعيل المقدم.';
      } else {
        targetId = 'yt_ayman_bayt_01';
        reasonAr = 'دورة البيت المسلم المعاصر للمهندس أيمن عبد الرحيم — خريطة طريق لبناء أسرة راسخة.';
      }
    } else {
      // sakeenah
      if (conciergeDuration === 'short') {
        targetId = 'yt_qunaibi_husn_zann_01';
        reasonAr = '٣ دقائق مركزة تملأ فؤادك بحسن الظن بالله والسكينة وسط تقلبات الحياة.';
      } else if (conciergeDuration === 'medium') {
        targetId = 'yt_abdelmonem_fatiha_02';
        reasonAr = 'مجلس تدبري روحاني مع د. أحمد عبد المنعم في أسرار سورة الفاتحة.';
      } else {
        targetId = 'yt_abdelmonem_yusuf_01';
        reasonAr = 'تفسير وتدبر سورة يوسف مع د. أحمد عبد المنعم — بلسم القلوب المحزونة.';
      }
    }

    const found =
      allCombinedTracks.find((t) => t.id === targetId) ||
      allCombinedTracks[0];
    return { track: found, reasonAr };
  }, [conciergeMood, conciergeDuration, allCombinedTracks]);

  const youtubeOnlyTracks = useMemo(
    () => allCombinedTracks.filter((t) => t.sourceType === 'youtube' || t.audioUrl.includes('youtube.com')),
    [allCombinedTracks]
  );

  const categories = useMemo(() => [
    { id: 'all', label: isAr ? 'الكل' : 'All', count: allCombinedTracks.length },
    { id: 'world_radio', label: isAr ? 'إذاعات العالم والتركيز' : 'Focus & World Radio', count: allCombinedTracks.filter(t => t.category === 'world_radio').length },
    { id: 'radio', label: isAr ? 'إذاعات القرآن 24/7' : 'Quran Live Radios', count: allCombinedTracks.filter(t => t.category === 'radio').length },
    { id: 'favorites', label: isAr ? 'المفضلة' : 'Favorites', count: favoriteIds.length },
    { id: 'quran', label: isAr ? 'تلاوات خاشعة' : 'Recitations', count: allCombinedTracks.filter(t => t.category === 'quran').length },
    { id: 'mindset', label: isAr ? 'فكر ووعي' : 'Mindset', count: allCombinedTracks.filter(t => t.category === 'mindset').length },
    { id: 'tazkiyah', label: isAr ? 'تزكية ورقائق' : 'Tazkiyah', count: allCombinedTracks.filter(t => t.category === 'tazkiyah').length },
    { id: 'men_fiqh', label: isAr ? 'دروس وفقه الرجل' : 'Men Fiqh & Character', count: allCombinedTracks.filter(t => t.category === 'men_fiqh').length },
    { id: 'women_fiqh', label: isAr ? 'دروس وفقه المرأة' : 'Women Fiqh & Sanctuary', count: allCombinedTracks.filter(t => t.category === 'women_fiqh').length },
    { id: 'siyra', label: isAr ? 'السيرة النبوية' : 'Seerah', count: allCombinedTracks.filter(t => t.category === 'siyra').length },
    { id: 'khutbah', label: isAr ? 'خطب ومواعظ' : 'Khutbahs', count: allCombinedTracks.filter(t => t.category === 'khutbah').length },
    { id: 'zawaj', label: isAr ? 'البيت المسلم' : 'Marriage & Home', count: allCombinedTracks.filter(t => t.category === 'zawaj').length },
    { id: 'adhkar', label: isAr ? 'أذكار ورقية' : 'Adhkar', count: allCombinedTracks.filter(t => t.category === 'adhkar').length },
  ], [isAr, favoriteIds, allCombinedTracks]);

  const filteredTracks = useMemo(() => {
    const basePool = viewMode === 'youtube' ? youtubeOnlyTracks : allCombinedTracks;
    return basePool.filter((track) => {
      const matchCat =
        viewMode === 'youtube' || activeCategory === 'all'
          ? true
          : activeCategory === 'favorites'
          ? favoriteIds.includes(track.id)
          : track.category === activeCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        track.titleAr.toLowerCase().includes(q) ||
        track.titleEn.toLowerCase().includes(q) ||
        track.sheikhAr.toLowerCase().includes(q) ||
        track.sheikhEn.toLowerCase().includes(q) ||
        track.badgeAr.toLowerCase().includes(q) ||
        (track.badgeEn && track.badgeEn.toLowerCase().includes(q)) ||
        (track.takeawayAr && track.takeawayAr.toLowerCase().includes(q));
      return matchCat && matchSearch;
    });
  }, [viewMode, youtubeOnlyTracks, activeCategory, searchQuery, favoriteIds, allCombinedTracks]);

  const expandedMindMapTrack = expandedMindMapTrackId
    ? allCombinedTracks.find((t) => t.id === expandedMindMapTrackId) || null
    : null;

  const currentScholar = useMemo(() => {
    return (
      SCHOLARS_DIRECTORY.find((s) => s.id === selectedScholarId) ||
      SCHOLARS_DIRECTORY.find((s) => s.id === 'ayman_abdelrahim') ||
      SCHOLARS_DIRECTORY[0]
    );
  }, [selectedScholarId]);

  const scholarSeriesList = useMemo(() => {
    return gymFaithAudio.getAllSeries().filter((s) => s.scholarId === currentScholar.id);
  }, [currentScholar, customSeriesList]);

  const handlePlayScholarEpisode = (series: FaithAudioSeries, episode: FaithAudioEpisode) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const isAlreadyThisEp =
      audioState.mode === 'series' &&
      audioState.currentSeriesId === series.id &&
      audioState.currentEpisodeId === episode.id;

    if (isAlreadyThisEp && audioState.isPlaying) {
      gymFaithAudio.pause();
      return;
    }

    setIsDeckStopped(false);
    setPlayingTrackId(`ep_${episode.id}`);
    gymFaithAudio.playEpisode(
      series.id,
      episode.id,
      isAlreadyThisEp ? gymFaithAudio.getProgress().currentTime : 0
    );
    onRewardToast?.(isAr ? `▶️ جاري تشغيل: ${episode.titleAr}` : `Playing: ${episode.titleEn}`);
  };

  const handleTogglePlayTrack = (track: MobileAudioTrack) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    const channelIdFromTrack = track.id.startsWith('track_radio_') ? track.id.replace('track_radio_', '') : null;
    const matchedChannel =
      track.category === 'radio'
        ? GYM_FAITH_CHANNELS.find(
            (c) => c.id === channelIdFromTrack || c.streamUrl === track.audioUrl
          )
        : undefined;

    const isThisTrackPlaying =
      audioState.isPlaying &&
      ((matchedChannel && audioState.mode === 'channel' && audioState.currentChannelId === matchedChannel.id) ||
        audioState.currentCustomUrl === track.audioUrl ||
        audioState.currentTitleAr === track.titleAr);

    if (isThisTrackPlaying) {
      gymFaithAudio.pause();
    } else {
      setIsDeckStopped(false);
      setPlayingTrackId(track.id);
      if (matchedChannel) {
        gymFaithAudio.setChannel(matchedChannel.id, true);
      } else {
        gymFaithAudio.playCustomUrl(
          track.audioUrl,
          track.titleAr,
          track.sheikhAr,
          Boolean(track.isLive || track.category === 'world_radio' || track.category === 'radio')
        );
      }
      onRewardToast?.(
        isAr ? `▶️ جاري تشغيل: ${track.titleAr}` : `Playing: ${track.titleEn}`
      );
    }
  };

  const handleLaunchCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customLinkInput.trim();
    if (!trimmed) return;
    soundSynth.playTactileClick();
    haptic.vibrateMedium();

    if (isSoundCloudUrl(trimmed)) {
      gymFaithAudio.pause();
      setSelectedSoundCloudDeck({
        id: 'sc_custom_' + Date.now(),
        scholarAr: 'مقطع ساوند كلاود مخصص',
        titleAr: customTitleInput.trim() || 'مقطع صوتي من ساوند كلاود',
        descriptionAr: trimmed,
        soundcloudUrl: trimmed,
        rating: '5.0 ⭐',
        listenersAr: 'محفوظ',
        badgeAr: '☁️ ساوند كلاود خاص',
        emoji: '☁️',
      });
      setViewMode('soundcloud');
      setCustomLinkInput('');
      setCustomTitleInput('');
      setIsCustomDrawerOpen(false);
      onRewardToast?.('☁️ جاري فتح وحفظ المقطع في مشغل ساوند كلاود المدمج');
      return;
    }

    const title = customTitleInput.trim() || 'درس مضاف (يوتيوب / صوتي)';
    gymFaithAudio.addCustomSeries({
      titleAr: title,
      sheikhAr: 'مكتبتي الخاصة • محراب الوعي',
      audioUrl: trimmed,
      descriptionAr: 'محاضرة محفوظة في مكتبتك الخاصة.',
    });
    setCustomSeriesList(gymFaithAudio.getCustomSeries());
    setIsDeckStopped(false);
    gymFaithAudio.playCustomUrl(trimmed, title, 'مكتبتي الخاصة');
    setCustomLinkInput('');
    setCustomTitleInput('');
    setIsCustomDrawerOpen(false);
    onRewardToast?.(`💾▶️ تم الحفظ في مكتبتك وجاري تشغيل: ${title}`);
  };

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    gymFaithAudio.toggleFavorite(id);
    setFavoriteIds(gymFaithAudio.getFavorites());
  };

  const handleSpeedCycle = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const speeds = [1, 1.25, 1.5, 2];
    const curIdx = speeds.indexOf(audioState.playbackRate);
    const nextSpeed = speeds[(curIdx + 1) % speeds.length];
    gymFaithAudio.setPlaybackRate(nextSpeed);
  };

  const formatSeconds = formatSanctuarySeconds;

  const hasActiveStudioDeck = Boolean(
    audioState.isPlaying ||
      audioState.isLoading ||
      (!isDeckStopped &&
        (playingTrackId ||
          audioState.currentTime > 0 ||
          audioState.currentSeriesId ||
          (audioState.mediaType === 'youtube' && audioState.youtubeVideoId)))
  );

  // The docked studio player is absolutely positioned over the bottom of every tab's scroll
  // canvas and its height changes (collapsed / expanded / error banner). Measure it so each
  // scroll container reserves exactly enough room to make the last card fully reachable.
  const [studioDockHeight, setStudioDockHeight] = useState(0);
  const studioDockObserverRef = useRef<ResizeObserver | null>(null);
  const studioDockRef = useCallback((el: HTMLDivElement | null) => {
    studioDockObserverRef.current?.disconnect();
    studioDockObserverRef.current = null;
    if (!el) {
      setStudioDockHeight(0);
      return;
    }
    const update = () => {
      const next = Math.ceil(el.getBoundingClientRect().height);
      setStudioDockHeight((prev) => (prev === next ? prev : next));
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      studioDockObserverRef.current = ro;
    }
  }, []);
  const scrollBottomPadStyle = useMemo<React.CSSProperties>(() => {
    // Dock sits at bottom-2.5 (10px); before first measurement fall back to its collapsed size.
    const reserved = hasActiveStudioDeck ? Math.max(studioDockHeight, 96) + 10 + 16 : 32;
    return { paddingBottom: `calc(${reserved}px + env(safe-area-inset-bottom, 0px))` };
  }, [hasActiveStudioDeck, studioDockHeight]);

  // Quick Live Radio Stations for 1-Tap FM Tuning (Separated: Focus & World vs Quran)
  const quickRadioTracks = QUICK_QURAN_RADIO_TRACKS;
  const quickWorldRadioTracks = QUICK_WORLD_RADIO_TRACKS;

  // Circadian Time-of-Day Smart Prescription & Wheel of Wisdom (شمسة البصيرة الدوّارة ووصفة الساعة)
  const circadianPrescription = useMemo(() => {
    const hour = new Date().getHours();
    let labelAr = 'نفحة البكور والصباح';
    let descAr = 'أفضل وقت لتأسيس الوعي وشحذ الهمة في بداية اليوم';
    let defaultTrackId = 'yt_sakran_jisr_taab';
    let badgeGradient = 'from-solar-gold to-plum-royal';

    if (hour >= 4 && hour < 11) {
      labelAr = 'نفحة البكور والصباح';
      descAr = 'طاقة الفجر والضحى: شحذ الهمة وعبور جسر التعب';
      defaultTrackId = 'yt_sakran_jisr_taab';
      badgeGradient = 'from-solar-gold to-plum-royal';
    } else if (hour >= 11 && hour < 16) {
      labelAr = 'زاد السعي والظهيرة';
      descAr = 'بناء الفكر والمنهج في قلب ساعات العمل والسعي';
      defaultTrackId = 'yt_ayman_waay_01';
      badgeGradient = 'from-emerald-jewel to-plum-royal';
    } else if (hour >= 16 && hour < 21) {
      labelAr = 'سكينة الأصيل والمساء';
      descAr = 'مراجعة القلب وتجديد الإيمان وحسن الظن بالله';
      defaultTrackId = 'yt_qunaibi_husn_zann_01';
      badgeGradient = 'from-plum-royal to-emerald-jewel';
    } else {
      labelAr = 'خلوة الليل والسكينة';
      descAr = 'هدوء الليل: تدبر القرآن ورقائق القلوب الخاشعة';
      defaultTrackId = 'yt_abdelmonem_yusuf_01';
      badgeGradient = 'from-plum-deep to-plum-royal';
    }

    const activeId = wheelSurpriseTrackId || defaultTrackId;
    const track =
      allCombinedTracks.find((t) => t.id === activeId) ||
      allCombinedTracks.find((t) => t.category !== 'radio' && t.category !== 'world_radio') ||
      allCombinedTracks[0];

    return { labelAr, descAr, badgeGradient, track, isSurprise: Boolean(wheelSurpriseTrackId) };
  }, [wheelSurpriseTrackId, allCombinedTracks]);

  const handleSpinWheelOfWisdom = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    soundSynth.playTactileClick();
    haptic.vibrateMedium();
    setIsSpinningWheel(true);
    const pool = allCombinedTracks.filter(
      (t) =>
        t.category !== 'radio' &&
        t.category !== 'world_radio' &&
        t.id !== circadianPrescription.track?.id
    );
    setTimeout(() => {
      if (pool.length > 0) {
        const picked = pool[Math.floor(Math.random() * pool.length)];
        setWheelSurpriseTrackId(picked.id);
        onRewardToast?.(`🎡 شمسة البصيرة اختارت لك: ${picked.titleAr} (${picked.sheikhAr})`);
      }
      setIsSpinningWheel(false);
    }, 520);
  };

  // ⚡ Interactive Micro-Dose Wisdom Stories (ومضات البصيرة والدرر التطبيقية)
  const wisdomStories = useMemo(
    () => [
      {
        id: 'story_sakran_taab',
        scholarShortAr: 'السكران',
        titleAr: 'سِرّ جسر التعب',
        emoji: '🔥',
        ringGrad: 'from-solar-gold via-plum-royal to-emerald-jewel',
        quoteAr:
          '«التعب في بداية الطاعة أو طلب العلم ليس علامة عدم توفيق، بل هو "الجسر" الذي جعله الله ليفرز الصادقين؛ فإذا عبرته بالصبر انقلب التعب إلى لذة وأنس لا يقاوم.»',
        actionPledgeAr: 'ألتزم اليوم بـ 20 دقيقة تركيز كامل في وردي أو عملي دون الالتفات للمشتتات',
        trackId: 'yt_sakran_jisr_taab',
      },
      {
        id: 'story_tarefe_thabat',
        scholarShortAr: 'الطريفي',
        titleAr: 'قاعدة الثبات',
        emoji: '🛡️',
        ringGrad: 'from-emerald-jewel via-solar-gold to-plum-royal',
        quoteAr:
          '«بقدر ما تُعظّم أمر الله في خلواتك وعند الفتن، يثبّت الله قلبك حين تضطرب القلوب؛ فالثبات في العلن ثمرة لصدق التسليم لله في السر.»',
        actionPledgeAr: 'ألتزم اليوم بركعتين في جوف الليل أو الضحى بنية سؤال الله الثبات واليقين',
        trackId: 'yt_tarefe_aqeedah_01',
      },
      {
        id: 'story_ayman_waay',
        scholarShortAr: 'أيمن عبد الرحيم',
        titleAr: 'فخ التشتت',
        emoji: '🧠',
        ringGrad: 'from-plum-royal via-plum-deep to-solar-gold',
        quoteAr:
          '«أكبر أزمة تواجه المسلم المعاصر ليست قلة المعلومات، بل غياب "الخريطة الكلية" والغرق في آلاف الشذرات المبعثرة التي تستهلك العمر بلا بناء حقيقي.»',
        actionPledgeAr: 'ألتزم اليوم بكتابة 3 فوائد أساسية من مجلس علمي واحد وإتمامه للنهاية',
        trackId: 'yt_ayman_waay_01',
      },
      {
        id: 'story_qunaibi_yaqeen',
        scholarShortAr: 'د. إياد قنيبي',
        titleAr: 'برهان الفطرة',
        emoji: '🧬',
        ringGrad: 'from-emerald-jewel via-plum-royal to-solar-gold',
        quoteAr:
          '«حسن الظن بالله ليس مجرد شعور عاطفي، بل هو يقين عقلي وإيماني راسخ بأن كل تقدير يقدّره الحكيم العليم للمؤمن هو محض خير ورحمة وإن خفيت حكمته.»',
        actionPledgeAr: 'ألتزم اليوم بترديد ذكر الاسترجاع والحمد بقلب مطمئن عند أي ضيق أو عارض',
        trackId: 'yt_qunaibi_husn_zann_01',
      },
      {
        id: 'story_sayed_kamel',
        scholarShortAr: 'أحمد السيد',
        titleAr: 'كامل الصورة',
        emoji: '📜',
        ringGrad: 'from-solar-gold via-emerald-jewel to-plum-royal',
        quoteAr:
          '«الجزئيات إذا فُصلت عن أصولها الكلية أورثت الحيرة؛ فطالب البصيرة يجمع بين نصوص الوحي وفهم السنن الإلهية ليرى المشهد كاملاً بعين السكينة.»',
        actionPledgeAr: 'ألتزم اليوم بقراءة أو سماع 20 دقيقة تأسيسية متسلسلة بدل التصفح العشوائي',
        trackId: 'yt_sayed_kamel_01',
      },
      {
        id: 'story_abdelmonem_tadabbur',
        scholarShortAr: 'د. عبد المنعم',
        titleAr: 'مفتاح التدبر',
        emoji: '📖',
        ringGrad: 'from-emerald-jewel via-solar-gold to-plum-deep',
        quoteAr:
          '«القرآن لا يمنح أسراره لمن يقرؤه بعين العجلة، بل لمن يقف على الآية وكأنها أُنزلت الساعة لتداوي جرح قلبه وتهديه في موقفه اليومي.»',
        actionPledgeAr: 'ألتزم اليوم بتدبر صفحة واحدة من القرآن بتأنٍّ واستخراج رسالة عملية منها',
        trackId: 'yt_abdelmonem_yusuf_01',
      },
    ],
    []
  );

  // 🏆 Interactive 30-Second Insight Quiz (تحدي البصيرة التفاعلي)
  const insightQuizzes = useMemo(
    () => [
      {
        id: 'quiz_1',
        questionAr: 'بحسب الشيخ إبراهيم السكران في «جسر التعب»، متى يتحول ثقل الطاعة والعلم إلى لذة وأنس؟',
        optionsAr: [
          'حين تترك المجاهدة وتنتظر تغير المزاج تلقائياً',
          'حين تصبر وتثبت على المجاهدة الأولى حتى تعبر «جسر التعب»',
          'حين تقلل الأوراد إلى الحد الأدنى دائماً',
        ],
        correctIdx: 1,
        explanationAr: 'أحسنت! المجاهدة في البداية كالجسر؛ من عبره بالصبر أفضى إلى رياض الأنس واللذة.',
        trackId: 'yt_sakran_jisr_taab',
      },
      {
        id: 'quiz_2',
        questionAr: 'ما العلاج المنهجي لـ «مأزق المترقب» وتأجيل العمل لحين صفاء الظروف؟',
        optionsAr: [
          'البدء الفوري بالممكن المتاح وعدم تعليق البناء على غيب المستقبل',
          'انتظار الإجازة السنوية أو التفرغ التام',
          'الاكتفاء بمتابعة الأخبار والتحليلات اليومية',
        ],
        correctIdx: 0,
        explanationAr: 'إصابة دقيقة! البركة تُستجلب باقتحام العمل المتاح الآن وكسر وهم الانتظار.',
        trackId: 'yt_sakran_maaziq_mutaraqqib',
      },
      {
        id: 'quiz_3',
        questionAr: 'ما الركيزة الأولى في منهج «كامل الصورة» عند الشيخ أحمد بن يوسف السيد؟',
        optionsAr: [
          'الاشتغال بالجدليات الفرعية قبل الأصول',
          'ردّ المتشابهات والجزئيات إلى المحكمات والأصول الكلية في الوحي',
          'القراءة السريعة في كل فن دون تدرج',
        ],
        correctIdx: 1,
        explanationAr: 'فتح الله عليك! ردّ الجزئيات إلى الأصول الكلية المحكمة هو عاصم العقل والقلب من التشتت.',
        trackId: 'yt_sayed_kamel_01',
      },
    ],
    []
  );

  const handleTogglePledge = (pledgeId: string, pledgeTextAr: string) => {
    soundSynth.playTactileClick();
    haptic.vibrateMedium();
    setPledgedActionIds((prev) => {
      const exists = prev.includes(pledgeId);
      const next = exists ? prev.filter((id) => id !== pledgeId) : [...prev, pledgeId];
      try {
        localStorage.setItem('midmar_atheer_daily_pledges_v1', JSON.stringify(next));
      } catch {}
      if (!exists) {
        onRewardToast?.(`🎯 عهد مبارك! تم تسجيل التزامك العملي اليوم (+30 XP): ${pledgeTextAr}`);
      }
      return next;
    });
  };

  const handleInstantSaveStoryGem = (story: (typeof wisdomStories)[number]) => {
    soundSynth.playTactileClick();
    haptic.vibrateMedium();
    const newGem: SavedAudioGem = {
      id: 'gem_' + Date.now(),
      trackId: story.trackId,
      trackTitleAr: story.titleAr,
      sheikhAr: story.scholarShortAr,
      timestampSec: 0,
      noteText: story.quoteAr,
      createdAt: new Date().toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' }),
      masteryLevel: 1,
    };
    setSavedGems((prev) => {
      const next = [newGem, ...prev];
      try {
        localStorage.setItem(SAVED_GEMS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    onRewardToast?.('💎 تم حفظ القاعدة الذهبية في كشكول البصائر الخاص بك!');
  };

  // 🚑 Instant 1-Tap SOS Spiritual First-Aid Capsules (كبسولات إسعاف القلب الفوري حسب الحال الطارئ)
  const sosHeartCapsules = useMemo(
    () => [
      {
        id: 'sos_futoor',
        emoji: '🥀',
        titleAr: 'عند الفتور وثقل الطاعة',
        subtitleAr: 'روشتة عبور جسر التعب',
        ayahOrHadithAr: '﴿وَالَّذِينَ جَاهَدُوا فِينَا لَنَهْدِيَنَّهُمْ سُبُلَنَا﴾',
        diagnosisAr:
          'الفتور العارض طبيعة بشرية، وعلاجه ألا تقطع الوِرد بالكلية بل تعبر «جسر التعب» بالقليل الدائم حتى يفتح الله عليك باب الأنس.',
        breathingCueAr: 'شهيق بالاستعانة بالله (٤ث) • سكون (٤ث) • زفير لكسل النفس (٤ث)',
        ambientPreset: 'breeze' as const,
        trackId: 'yt_sakran_jisr_taab',
        autoSleepMinutes: null as number | null,
      },
      {
        id: 'sos_dayq',
        emoji: '❤️‍🩹',
        titleAr: 'عند ضيق الصدر والهمّ',
        subtitleAr: 'بلسم اليقين وحسن الظن',
        ayahOrHadithAr: '﴿فَإِنَّ مَعَ الْعُسْرِ يُسْرًا • إِنَّ مَعَ الْعُسْرِ يُسْرًا﴾',
        diagnosisAr:
          'ضيق الصدر ينقشع حين يستحضر القلب أن تدبير الله لعبده المؤمن خيرٌ من تدبير العبد لنفسه، وأن مع كل عسر يسرين.',
        breathingCueAr: 'شهيق بالرضا والتسليم • سكون بالطمأنينة • زفير للهموم',
        ambientPreset: 'rain' as const,
        trackId: 'yt_qunaibi_husn_zann_01',
        autoSleepMinutes: null as number | null,
      },
      {
        id: 'sos_tashattut',
        emoji: '🌪️',
        titleAr: 'عند تشتت الذهن والقلق',
        subtitleAr: 'جمع الشتات وبناء البوصلة',
        ayahOrHadithAr: '«اللَّهُمَّ رحمتَك أرجو فلا تَكِلْني إلى نفسي طرفةَ عينٍ»',
        diagnosisAr:
          'التشتت ينشأ من ازدحام الشذرات والمقارنات؛ وعلاجه إغلاق منافذ الضجيج والرجوع إلى أصل واحد محكم تتقنه اليوم.',
        breathingCueAr: 'شهيق بجمع القلب على الله • سكون • زفير لمشتتات الشاشات',
        ambientPreset: 'warmth' as const,
        trackId: 'yt_ayman_waay_01',
        autoSleepMinutes: null as number | null,
      },
      {
        id: 'sos_qarar',
        emoji: '⚖️',
        titleAr: 'قبل قرار مصيري أو حيرة',
        subtitleAr: 'تأصيل الثبات والتوكل',
        ayahOrHadithAr: '﴿فَإِذَا عَزَمْتَ فَتَوَكَّلْ عَلَى اللَّهِ إِنَّ اللَّهَ يُحِبُّ الْمُتَوَكِّلِينَ﴾',
        diagnosisAr:
          'الحيرة تزول بالجمع بين الاستخارة الصادقة، واستشارة أهل البصيرة، وبذل السبب المتاح دون شلل الترقب.',
        breathingCueAr: 'شهيق بالتوكل • سكون باليقين • زفير للتردد والقلق',
        ambientPreset: 'breeze' as const,
        trackId: 'yt_sakran_maaziq_mutaraqqib',
        autoSleepMinutes: null as number | null,
      },
      {
        id: 'sos_araq',
        emoji: '🌙',
        titleAr: 'عند الأرق قبل النوم',
        subtitleAr: 'خلوة السكينة ومؤقت النوم',
        ayahOrHadithAr: '﴿أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ﴾',
        diagnosisAr:
          'سكينة الليل تنزل بتفريغ القلب من خصومات النهار، والتدبر الهادئ في آيات الله مع صوت المطر ومؤقت النوم التلقائي.',
        breathingCueAr: 'شهيق هادئ عميق • سكون بالذكر • زفير طويل مسترخٍ',
        ambientPreset: 'rain' as const,
        trackId: 'yt_abdelmonem_yusuf_01',
        autoSleepMinutes: 30 as number | null,
      },
    ],
    []
  );

  const handleLaunchSosCapsule = (capsule: (typeof sosHeartCapsules)[number]) => {
    soundSynth.playTactileClick();
    haptic.vibrateMedium();
    const targetTrack =
      allCombinedTracks.find((t) => t.id === capsule.trackId) || allCombinedTracks[0];
    setAmbientMode(capsule.ambientPreset);
    if (capsule.autoSleepMinutes) {
      startSleepTimer(capsule.autoSleepMinutes * 60);
    }
    if (targetTrack) {
      handleTogglePlayTrack(targetTrack);
    }
    onRewardToast?.(
      `🚑 تم تفعيل روشتة «${capsule.titleAr}» مع أجواء السكينة المصاحبة!`
    );
  };

  // 🚗 Smart Majlis Queue & Continuous Hands-Free Flow (قائمة المجلس الذكية المتتابعة)
  const handleToggleQueueTrack = (trackId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setUpNextQueueIds((prev) => {
      const exists = prev.includes(trackId);
      const next = exists ? prev.filter((id) => id !== trackId) : [...prev, trackId];
      try {
        localStorage.setItem(UP_NEXT_QUEUE_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      onRewardToast?.(
        exists
          ? '📋 تم إزالة المجلس من طابور الاستماع التلقائي'
          : '🚗 تمت إضافة المجلس لطابور الاستماع المتتابع (يعمل تلقائياً بعد المجلس الحالي)'
      );
      return next;
    });
  };

  const handleQueueEntirePath = (pathTracks: MobileAudioTrack[], pathTitleAr: string) => {
    if (pathTracks.length === 0) return;
    soundSynth.playTactileClick();
    haptic.vibrateMedium();
    const firstUncompleted = pathTracks.find((t) => !completedTrackIds.includes(t.id)) || pathTracks[0];
    const startIdx = pathTracks.findIndex((t) => t.id === firstUncompleted.id);
    const remainingIds = pathTracks.slice(startIdx + 1).map((t) => t.id);

    setUpNextQueueIds(remainingIds);
    try {
      localStorage.setItem(UP_NEXT_QUEUE_STORAGE_KEY, JSON.stringify(remainingIds));
    } catch {}
    handleTogglePlayTrack(firstUncompleted);
    onRewardToast?.(
      `🚗▶️ بدأ تشغيل مسار «${pathTitleAr}» متصلاً (${remainingIds.length} مجالس في الطابور التلقائي)`
    );
  };

  const handlePlayNextInQueue = () => {
    soundSynth.playTactileClick();
    haptic.vibrateMedium();
    if (upNextQueueIds.length > 0) {
      const [nextId, ...rest] = upNextQueueIds;
      setUpNextQueueIds(rest);
      try {
        localStorage.setItem(UP_NEXT_QUEUE_STORAGE_KEY, JSON.stringify(rest));
      } catch {}
      const nextTrack = allCombinedTracks.find((t) => t.id === nextId);
      if (nextTrack) {
        handleTogglePlayTrack(nextTrack);
        onRewardToast?.(`⏭️ انتقل الطابور الذكي تلقائياً إلى: ${nextTrack.titleAr}`);
        return;
      }
    }
    // Smart Auto-Pilot fallback: pick next uncompleted non-radio track
    const nonRadio = allCombinedTracks.filter((t) => t.category !== 'radio' && t.category !== 'world_radio');
    const curIdx = nonRadio.findIndex((t) => t.id === playingTrackId);
    const fallbackTrack = nonRadio[(curIdx + 1) % Math.max(1, nonRadio.length)];
    if (fallbackTrack) {
      handleTogglePlayTrack(fallbackTrack);
      onRewardToast?.(`⏭️ اقتراح مَسمَع المتصل: ${fallbackTrack.titleAr}`);
    }
  };

  // Auto-advance when current track finishes (subscribed directly to progress channel without re-rendering)
  const autoAdvanceContextRef = useRef({
    playingTrackId,
    completedTrackIds,
    upNextQueueIds,
    seriesPlayMode: audioState.seriesPlayMode,
    toggleCompletedTrack,
    handlePlayNextInQueue,
  });
  useEffect(() => {
    autoAdvanceContextRef.current = {
      playingTrackId,
      completedTrackIds,
      upNextQueueIds,
      seriesPlayMode: audioState.seriesPlayMode,
      toggleCompletedTrack,
      handlePlayNextInQueue,
    };
  });

  useEffect(() => {
    return gymFaithAudio.subscribeProgress(({ currentTime, duration }) => {
      const ctx = autoAdvanceContextRef.current;
      if (
        duration > 45 &&
        currentTime >= duration - 1.5 &&
        ctx.playingTrackId &&
        autoAdvanceTriggeredRef.current !== ctx.playingTrackId
      ) {
        autoAdvanceTriggeredRef.current = ctx.playingTrackId;
        if (!ctx.completedTrackIds.includes(ctx.playingTrackId)) {
          ctx.toggleCompletedTrack(ctx.playingTrackId);
        }
        if (ctx.upNextQueueIds.length > 0 && ctx.seriesPlayMode === 'all') {
          ctx.handlePlayNextInQueue();
        }
      }
    });
  }, []);

  // 🧠 Interactive Spaced-Repetition "Mudarasah" Flashcard Deck & 1-Tap Timestamp Audio Seek
  const handleJumpToGemTimestamp = (gem: SavedAudioGem) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const targetTrack = allCombinedTracks.find(
      (t) => t.id === gem.trackId || t.titleAr === gem.trackTitleAr
    );
    if (targetTrack && playingTrackId !== targetTrack.id) {
      handleTogglePlayTrack(targetTrack);
      setTimeout(() => {
        if (gem.timestampSec > 0) gymFaithAudio.seekTo(gem.timestampSec);
      }, 450);
    } else if (gem.timestampSec > 0) {
      gymFaithAudio.seekTo(gem.timestampSec);
    }
    onRewardToast?.(
      `⏱️▶️ تم القفز الصوتي المباشر للحظة الدرة (${formatSeconds(gem.timestampSec)})`
    );
  };

  const mudarasahDeck = useMemo<SavedAudioGem[]>(() => {
    const builtInCards: SavedAudioGem[] = wisdomStories.map((st) => ({
      id: `builtin_${st.id}`,
      trackId: st.trackId,
      trackTitleAr: st.titleAr,
      sheikhAr: st.scholarShortAr,
      timestampSec: 0,
      noteText: st.quoteAr,
      createdAt: 'قاعدة تأصيلية',
      masteryLevel: 1,
    }));
    return [...savedGems, ...builtInCards];
  }, [savedGems, wisdomStories]);

  const handleRateGemMastery = (gem: SavedAudioGem, level: 1 | 2 | 3) => {
    soundSynth.playTactileClick();
    haptic.vibrateMedium();
    if (!gem.id.startsWith('builtin_')) {
      setSavedGems((prev) => {
        const next = prev.map((g) =>
          g.id === gem.id
            ? {
                ...g,
                masteryLevel: level,
                lastReviewedAt: new Date().toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' }),
              }
            : g
        );
        try {
          localStorage.setItem(SAVED_GEMS_STORAGE_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    }
    setIsMudarasahRevealed(false);
    setMudarasahIndex((prev) => (prev + 1) % Math.max(1, mudarasahDeck.length));
    if (level === 3) {
      onRewardToast?.('👑 ما شاء الله! ثبتت الدرة في القلب والعمل (+30 XP)');
    } else if (level === 2) {
      onRewardToast?.('🌿 أحسنت! تم تثبيت البصيرة في جدول المدارسة (+15 XP)');
    } else {
      onRewardToast?.('🔄 تمت جدولة الدرة للمراجعة مجدداً غداً بإذن الله');
    }
  };

  // Spiritual Mood / Intent Prescriptions for 1-Tap Filtering
  const moodPrescriptions = useMemo(
    () => [
      {
        id: 'quran',
        emoji: '🌿',
        titleAr: 'سكينة القلب',
        subAr: 'تلاوات خاشعة',
        activeClass: 'bg-emerald-jewel text-white border-emerald-jewel shadow-sm',
        idleClass: 'bg-emerald-mist/90 dark:bg-emerald-950/50 hover:bg-emerald-mist text-emerald-jewel dark:text-emerald-200 border-emerald-jewel/30 dark:border-emerald-500/30',
      },
      {
        id: 'men_fiqh',
        emoji: '🧔',
        titleAr: 'فقه وفتوة الرجل',
        subAr: 'القوامة والعمل',
        activeClass: 'bg-plum-royal text-white border-solar-gold shadow-sm',
        idleClass: 'bg-solar-gold-soft/90 dark:bg-amber-950/45 hover:bg-solar-gold-soft text-solar-gold-ink dark:text-amber-200 border-solar-gold/35 dark:border-solar-gold/25',
      },
      {
        id: 'women_fiqh',
        emoji: '🧕',
        titleAr: 'فقه وسكينة المرأة',
        subAr: 'الأنوثة والبيت',
        activeClass: 'bg-plum-royal text-white border-plum-royal dark:bg-solar-gold dark:text-plum-deep shadow-sm',
        idleClass: 'bg-plum-soft/90 dark:bg-plum-royal/35 hover:bg-plum-soft text-plum-royal dark:text-purple-200 border-plum-border dark:border-plum-royal/40',
      },
      {
        id: 'mindset',
        emoji: '🧠',
        titleAr: 'بناء الوعي والفكر',
        subAr: 'تأسيس معرفي',
        activeClass: 'bg-plum-deep text-white border-solar-gold shadow-sm',
        idleClass: 'bg-plum-soft/90 dark:bg-plum-royal/35 hover:bg-plum-soft text-plum-royal dark:text-purple-200 border-plum-border dark:border-plum-royal/40',
      },
      {
        id: 'tazkiyah',
        emoji: '🔥',
        titleAr: 'شحذ الهمة',
        subAr: 'تزكية ورقائق',
        activeClass: 'bg-plum-royal text-white border-solar-gold shadow-sm',
        idleClass: 'bg-solar-gold-soft/90 dark:bg-amber-950/45 hover:bg-solar-gold-soft text-solar-gold-ink dark:text-amber-200 border-solar-gold/35 dark:border-solar-gold/25',
      },
      {
        id: 'zawaj',
        emoji: '🏡',
        titleAr: 'البيت المسلم',
        subAr: 'مودة وتأهيل',
        activeClass: 'bg-emerald-jewel text-white border-emerald-jewel shadow-sm',
        idleClass: 'bg-emerald-mist/90 dark:bg-emerald-950/50 hover:bg-emerald-mist text-emerald-jewel dark:text-emerald-200 border-emerald-jewel/30 dark:border-emerald-500/30',
      },
    ],
    []
  );

  // Edition 3 Opaline Plum, Jewel Emerald & Solar Gold card accents per category
  const getCategoryCardTheme = (cat: MobileAudioTrack['category']) => {
    switch (cat) {
      case 'world_radio':
        return {
          card: 'opaline-glass border-emerald-jewel/30 dark:border-emerald-500/30 hover:border-emerald-jewel/65',
          iconBox: 'bg-emerald-mist dark:bg-emerald-950/70 text-emerald-jewel dark:text-emerald-300 border-emerald-jewel/25 dark:border-emerald-500/30',
          sheikhText: 'text-emerald-jewel dark:text-emerald-300',
          badge: 'bg-emerald-mist dark:bg-emerald-950/60 text-emerald-jewel dark:text-emerald-200 border-emerald-jewel/30 dark:border-emerald-500/35',
          playBtn: 'bg-emerald-jewel hover:bg-emerald-800 text-white shadow-sm',
        };
      case 'quran':
      case 'adhkar':
        return {
          card: 'opaline-glass border-emerald-jewel/20 dark:border-emerald-500/25 hover:border-emerald-jewel/55',
          iconBox: 'bg-emerald-mist dark:bg-emerald-950/65 text-emerald-jewel dark:text-emerald-300 border-emerald-jewel/20 dark:border-emerald-500/30',
          sheikhText: 'text-emerald-jewel dark:text-emerald-300',
          badge: 'bg-emerald-mist/90 dark:bg-emerald-950/55 text-emerald-jewel dark:text-emerald-200 border-emerald-jewel/25 dark:border-emerald-500/30',
          playBtn: 'bg-emerald-jewel hover:bg-emerald-800 text-white shadow-sm',
        };
      case 'men_fiqh':
        return {
          card: 'opaline-glass border-solar-gold/35 dark:border-solar-gold/25 hover:border-solar-gold/70',
          iconBox: 'bg-solar-gold-soft dark:bg-amber-950/60 text-solar-gold-ink dark:text-amber-200 border-solar-gold/35',
          sheikhText: 'text-solar-gold-ink dark:text-amber-300',
          badge: 'bg-solar-gold-soft dark:bg-amber-950/50 text-solar-gold-ink dark:text-amber-200 border-solar-gold/35',
          playBtn: 'bg-plum-royal hover:bg-plum-deep text-white shadow-sm',
        };
      case 'women_fiqh':
        return {
          card: 'opaline-glass border-plum-border dark:border-plum-royal/40 hover:border-plum-royal/65',
          iconBox: 'bg-plum-soft dark:bg-plum-royal/45 text-plum-royal dark:text-purple-200 border-plum-border dark:border-plum-royal/50',
          sheikhText: 'text-plum-royal dark:text-purple-300',
          badge: 'bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-purple-200 border-plum-border dark:border-plum-royal/50',
          playBtn: 'bg-plum-royal hover:bg-plum-deep text-white shadow-sm',
        };
      case 'mindset':
      case 'siyra':
        return {
          card: 'opaline-glass border-plum-border dark:border-plum-royal/40 hover:border-plum-royal/65',
          iconBox: 'bg-plum-soft dark:bg-plum-royal/45 text-plum-royal dark:text-purple-200 border-plum-border dark:border-plum-royal/50',
          sheikhText: 'text-plum-royal dark:text-purple-300',
          badge: 'bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-purple-200 border-plum-border dark:border-plum-royal/50',
          playBtn: 'bg-plum-royal hover:bg-plum-deep text-white shadow-sm',
        };
      case 'radio':
        return {
          card: 'opaline-glass border-plum-border dark:border-plum-royal/40 hover:border-plum-royal/65',
          iconBox: 'bg-plum-soft dark:bg-plum-royal/45 text-plum-royal dark:text-purple-200 border-plum-border dark:border-plum-royal/50',
          sheikhText: 'text-plum-royal dark:text-purple-300',
          badge: 'bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-purple-200 border-plum-border dark:border-plum-royal/50',
          playBtn: 'bg-plum-royal hover:bg-plum-deep text-white shadow-sm',
        };
      default:
        return {
          card: 'opaline-glass border-solar-gold/30 dark:border-solar-gold/25 hover:border-solar-gold/60',
          iconBox: 'bg-solar-gold-soft dark:bg-amber-950/60 text-solar-gold-ink dark:text-amber-200 border-solar-gold/30',
          sheikhText: 'text-solar-gold-ink dark:text-amber-300',
          badge: 'bg-solar-gold-soft dark:bg-amber-950/50 text-solar-gold-ink dark:text-amber-200 border-solar-gold/30',
          playBtn: 'bg-emerald-jewel hover:bg-emerald-800 text-white shadow-sm',
        };
    }
  };

  return (
    <div
      className={
        embeddedInPage
          ? 'flex flex-col h-full md:h-[calc(90vh-64px)] md:max-h-[820px] w-full min-h-0 min-w-0 bg-opaline-canvas dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 overflow-hidden isolate relative'
          : 'flex flex-col h-[93dvh] sm:h-[88dvh] max-h-[880px] w-full min-w-0 bg-opaline-canvas dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-[28px] overflow-hidden isolate shadow-[0_24px_80px_rgba(42,22,51,0.3)] border border-plum-border dark:border-plum-royal/45 relative'
      }
    >
      {/* Subtle Mamluk Geometric Watermark */}
      <div className="pointer-events-none absolute inset-0 bg-islamic-pattern opacity-[0.035] dark:opacity-[0.03]" />

      {/* 1. Sleek Compact 2-Row Edition 3 Opaline Plum Crown Header (Liberates 82%+ Mobile Scroll Canvas) */}
      <div className="bg-gradient-to-br from-plum-soft/90 via-opaline-canvas to-emerald-mist/60 dark:from-plum-deep/95 dark:via-zinc-950 dark:to-zinc-900 px-3 pt-2.5 pb-2.5 border-b border-plum-border dark:border-white/10 shrink-0 relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-plum-royal via-solar-gold to-emerald-jewel" />

        {/* Live Atmospheric Sanctuary Weather Visual Overlays */}
        {ambientMode === 'rain' && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-60">
            <span className="absolute top-1 start-[12%] w-[1.5px] h-7 bg-gradient-to-b from-transparent via-emerald-jewel to-solar-gold rotate-12 animate-pulse" />
            <span className="absolute top-2 start-[38%] w-[1.5px] h-8 bg-gradient-to-b from-transparent via-emerald-jewel to-plum-royal rotate-12 animate-bounce" />
            <span className="absolute top-1 start-[68%] w-[1.5px] h-8 bg-gradient-to-b from-transparent via-emerald-jewel to-solar-gold rotate-12 animate-bounce" />
            <span className="absolute top-1 start-[88%] w-[1.5px] h-7 bg-gradient-to-b from-transparent via-plum-royal to-emerald-jewel rotate-12 animate-pulse" />
          </div>
        )}
        {ambientMode === 'breeze' && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-70">
            <span className="absolute top-2 start-[18%] w-2 h-2 rounded-full bg-emerald-jewel/50 blur-[1px] animate-ping" />
            <span className="absolute bottom-2 start-[48%] w-2.5 h-2.5 rounded-full bg-solar-gold/60 blur-[1px] animate-bounce" />
            <span className="absolute top-3 start-[76%] w-2 h-2 rounded-full bg-plum-royal/45 blur-[1px] animate-pulse" />
          </div>
        )}
        {ambientMode === 'warmth' && (
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(212,155,53,0.22),transparent_70%)] animate-pulse" />
        )}

        {/* Row 1: Rotating Mamluk Shamsa Vinyl + Title + 4 Compact Action Orbs */}
        <div className="flex items-center justify-between gap-2 relative z-10">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                if (audioState.isPlaying || audioState.currentTitleAr) {
                  gymFaithAudio.togglePlay();
                } else if (filteredTracks.length > 0) {
                  handleTogglePlayTrack(filteredTracks[0]);
                }
              }}
              title={isAr ? 'اضغط للتشغيل أو الإيقاف المؤقت' : 'Tap to Play / Pause'}
              aria-label={audioState.isPlaying ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'تشغيل' : 'Play')}
              className="relative w-11 h-11 rounded-full flex items-center justify-center shrink-0 cursor-pointer group shadow-[0_6px_16px_rgba(42,22,51,0.3)] active:scale-[0.97] transition-transform"
            >
              {audioState.isPlaying && (
                <span className="pointer-events-none absolute -inset-0.5 rounded-full border-2 border-solar-gold/75 animate-ping opacity-40" />
              )}
              <svg
                viewBox="0 0 100 100"
                className={`w-full h-full ${
                  audioState.isPlaying ? 'animate-[spin_9s_linear_infinite]' : ''
                }`}
              >
                <defs>
                  <radialGradient id="shamsaDiscGrad" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#fbf3e2" />
                    <stop offset="48%" stopColor="#3f234b" />
                    <stop offset="84%" stopColor="#2a1633" />
                    <stop offset="100%" stopColor="#d49b35" />
                  </radialGradient>
                </defs>
                <circle cx="50" cy="50" r="48" fill="url(#shamsaDiscGrad)" stroke="#d49b35" strokeWidth="2.5" />
                <circle cx="50" cy="50" r="38" fill="none" stroke="#fbf3e2" strokeWidth="0.8" strokeDasharray="4 3" opacity="0.65" />
                <rect x="26" y="26" width="48" height="48" rx="4" fill="none" stroke="#d49b35" strokeWidth="1.4" opacity="0.85" />
                <rect x="26" y="26" width="48" height="48" rx="4" fill="none" stroke="#d49b35" strokeWidth="1.4" opacity="0.85" transform="rotate(45 50 50)" />
                <circle cx="50" cy="50" r="16" fill="#fbf3e2" stroke="#d49b35" strokeWidth="2" />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center text-plum-deep">
                {audioState.isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current ms-0.5" />
                )}
              </div>
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-plum-royal text-white dark:bg-solar-gold/20 dark:text-solar-gold border border-solar-gold/40">
                  <MidmarMasmaIcon size={13} />
                  <span>{isAr ? 'مَسمَع' : 'Masma‘'}</span>
                </span>
                {completedTrackIds.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-mist dark:bg-emerald-950/60 text-emerald-jewel dark:text-emerald-300 border border-emerald-jewel/25 dark:border-emerald-500/30 tabular-nums">
                    <GraduationCap className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{completedTrackIds.length}</span>
                  </span>
                )}
                {audioState.isPlaying && (
                  <div className="flex items-end gap-[2px] h-3 px-1.5 py-0.5 rounded-full bg-plum-royal/10 dark:bg-solar-gold/15">
                    {[5, 10, 7, 11].map((h, idx) => (
                      <span
                        key={idx}
                        className="w-[2px] rounded-full bg-gradient-to-t from-plum-royal to-solar-gold dark:from-emerald-400 dark:to-solar-gold wave-bar wave-bar-play"
                        style={{ height: `${h}px`, '--d': `${0.5 + idx * 0.08}s` } as React.CSSProperties}
                      />
                    ))}
                  </div>
                )}
              </div>
              <h2 className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white truncate mt-0.5 leading-[1.6]">
                {audioState.isPlaying && audioState.currentTitleAr
                  ? audioState.currentTitleAr
                  : isAr
                  ? 'مَسمَع — إذاعات العالم والصوتيات'
                  : 'Masma‘ — World Radio & Audio Studio'}
              </h2>
            </div>
          </div>

          {/* Compact Action Orbs: رشّح لي • أجواء • رابط • نوم • إغلاق */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                setIsSmartConciergeOpen((prev) => !prev);
                setIsAmbiencePopoverOpen(false);
                setIsCustomDrawerOpen(false);
              }}
              aria-label={isAr ? 'مستشار القلب والوقت الذكي' : 'Smart Concierge'}
              className={`touch-target min-w-10 min-h-10 sm:min-h-11 px-2 sm:px-3 rounded-full border text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                isSmartConciergeOpen
                  ? 'bg-plum-royal text-white border-solar-gold ring-2 ring-solar-gold/40'
                  : 'opaline-glass text-plum-royal dark:text-solar-gold border-plum-border dark:border-white/15 hover:bg-plum-soft/70 dark:hover:bg-white/10'
              }`}
              title={isAr ? 'مستشار القلب والوقت الذكي' : 'Smart Concierge'}
            >
              <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{isAr ? 'رشّح لي' : 'Advise'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                setIsAmbiencePopoverOpen((prev) => !prev);
                setIsSmartConciergeOpen(false);
                setIsCustomDrawerOpen(false);
              }}
              aria-label={isAr ? 'مازج أجواء الخشوع والطبيعة' : 'Nature Ambience Mixer'}
              className={`touch-target min-w-10 min-h-10 sm:min-h-11 px-2 sm:px-3 rounded-full border text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                ambientMode !== 'off' || isAmbiencePopoverOpen
                  ? 'bg-emerald-jewel text-white border-emerald-jewel shadow-2xs'
                  : 'opaline-glass text-zinc-800 dark:text-zinc-200 border-plum-border dark:border-white/15 hover:bg-plum-soft/70 dark:hover:bg-white/10'
              }`}
              title={isAr ? 'مازج أجواء الخشوع والطبيعة (مطر • نسيم • دفء)' : 'Nature Ambience Mixer'}
            >
              {ambientMode === 'breeze' ? (
                <Wind className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : ambientMode === 'warmth' ? (
                <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <CloudRain className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden md:inline">{isAr ? 'أجواء' : 'Ambience'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                setIsCustomDrawerOpen((prev) => !prev);
                setIsSmartConciergeOpen(false);
                setIsAmbiencePopoverOpen(false);
              }}
              aria-label={isAr ? 'إضافة رابط خاص' : 'Add Custom Link'}
              className={`touch-target min-w-10 min-h-10 sm:min-w-11 sm:min-h-11 rounded-full border text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center ${
                isCustomDrawerOpen
                  ? 'bg-emerald-jewel text-white border-emerald-jewel'
                  : 'opaline-glass text-emerald-jewel dark:text-emerald-300 border-plum-border dark:border-white/15 hover:bg-emerald-mist dark:hover:bg-emerald-950/50'
              }`}
              title={isAr ? 'إضافة وحفظ رابط يوتيوب أو ساوند كلاود خاص' : 'Add Custom Link'}
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                setIsSleepModalOpen(true);
              }}
              aria-label={isAr ? 'مؤقت النوم' : 'Sleep Timer'}
              className={`touch-target min-w-10 min-h-10 sm:min-w-11 sm:min-h-11 flex items-center justify-center gap-1 px-2 rounded-full border text-[11px] font-bold transition-all cursor-pointer ${
                sleepSecondsLeft !== null
                  ? 'bg-plum-royal text-white border-solar-gold font-mono animate-pulse'
                  : 'opaline-glass text-plum-royal dark:text-zinc-200 border-plum-border dark:border-white/15 hover:bg-plum-soft/70 dark:hover:bg-white/10'
              }`}
              title={isAr ? 'مؤقت النوم' : 'Sleep Timer'}
            >
              <Moon className="w-4 h-4 text-plum-royal dark:text-solar-gold shrink-0" aria-hidden="true" />
              {sleepSecondsLeft !== null && (
                <span className="tabular-nums text-[11px]">
                  <bdi dir="ltr">{Math.floor(sleepSecondsLeft / 60)}:{String(sleepSecondsLeft % 60).padStart(2, '0')}</bdi>
                </span>
              )}
            </button>

            {!embeddedInPage && (
              <button
                type="button"
                onClick={onClose}
                aria-label={isAr ? 'إغلاق مَسمَع' : 'Close Masma‘'}
                className="touch-target min-w-10 min-h-10 sm:min-w-11 sm:min-h-11 rounded-full opaline-glass hover:bg-rose-50 dark:hover:bg-rose-950/50 text-zinc-700 dark:text-zinc-200 hover:text-rose-700 border border-plum-border dark:border-white/15 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Centered Popup 1: Nature & Sanctuary Ambience Mixer (أجواء الخشوع) */}
        {isAmbiencePopoverOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-zinc-950/75 backdrop-blur-xs animate-fade-in"
              onClick={() => setIsAmbiencePopoverOpen(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                dir={isAr ? 'rtl' : 'ltr'}
                className="w-full max-w-sm p-4 rounded-[28px] bg-opaline-canvas dark:bg-plum-night border border-plum-border dark:border-white/15 shadow-2xl space-y-3.5 animate-scale-in"
              >
                <div className="flex items-center justify-between gap-2 border-b border-plum-border dark:border-white/10 pb-2.5">
                  <span className="flex-1 min-w-0 text-xs font-bold text-plum-royal dark:text-solar-gold flex items-center gap-1.5 leading-[1.6]">
                    <CloudRain className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{isAr ? 'أجواء الخلوة والسكينة الصوتية' : 'Sanctuary Ambience Mixer'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsAmbiencePopoverOpen(false)}
                    aria-label={isAr ? 'إغلاق' : 'Close'}
                    className="min-w-11 min-h-11 rounded-full bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-zinc-200 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    { id: 'rain', label: isAr ? 'مطر السكينة الخاشع' : 'Gentle Rain', Icon: CloudRain },
                    { id: 'breeze', label: isAr ? 'نسيم الفجر الهادئ' : 'Dawn Breeze', Icon: Wind },
                    { id: 'warmth', label: isAr ? 'دفء الخلوة والتأمل' : 'Sanctuary Warmth', Icon: Flame },
                  ].map((amb) => {
                    const isActive = ambientMode === amb.id;
                    const AmbIcon = amb.Icon;
                    return (
                      <button
                        key={amb.id}
                        type="button"
                        onClick={() => {
                          soundSynth.playTactileClick();
                          haptic.vibrateLight();
                          const next = isActive ? 'off' : (amb.id as any);
                          setAmbientMode(next);
                          if (next !== 'off') {
                            onRewardToast?.(isAr ? `${amb.label} يعمل بهدوء في خلفية المجلس` : `${amb.label} enabled`);
                          }
                        }}
                        className={`w-full min-h-11 px-3.5 py-2.5 rounded-2xl text-xs font-bold cursor-pointer border transition-all flex items-center justify-between gap-2 ${
                          isActive
                            ? 'bg-emerald-jewel text-white border-emerald-jewel shadow-sm'
                            : 'opaline-glass text-zinc-900 dark:text-zinc-100 border-plum-border dark:border-white/12 hover:bg-plum-soft/60 dark:hover:bg-white/10'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <AmbIcon className={`w-4 h-4 shrink-0 ${isActive ? 'text-solar-gold' : 'text-plum-royal dark:text-solar-gold'}`} aria-hidden="true" />
                          <span className="truncate">{amb.label}</span>
                        </span>
                        <span className={`text-[11px] shrink-0 flex items-center gap-1 ${isActive ? 'text-white' : 'text-emerald-jewel dark:text-emerald-300'}`}>
                          {isActive ? <><Check className="w-3.5 h-3.5" aria-hidden="true" />{isAr ? 'يعمل' : 'On'}</> : (isAr ? 'تشغيل' : 'Play')}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {ambientMode !== 'off' && (
                  <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-plum-soft/80 dark:bg-white/10 border border-plum-border dark:border-white/12">
                    <span className="text-[11px] font-bold text-plum-royal dark:text-zinc-200 tabular-nums shrink-0">
                      {isAr ? 'مستوى الصوت:' : 'Volume:'} {Math.round(ambientVolume * 100)}%
                    </span>
                    <input
                      type="range"
                      min={0.05}
                      max={0.45}
                      step={0.02}
                      value={ambientVolume}
                      onChange={(e) => setAmbientVolume(Number(e.target.value))}
                      aria-label="Ambient Sound Volume"
                      className="flex-1 max-w-36 h-1.5 bg-plum-border dark:bg-white/20 rounded-full appearance-none cursor-pointer accent-emerald-jewel"
                    />
                  </div>
                )}
              </div>
            </div>,
            document.body
          )}

        {/* Centered Popup 2: Smart Heart-State & Time-Window Concierge Drawer ("رشّح لي") */}
        {isSmartConciergeOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-zinc-950/75 backdrop-blur-xs animate-fade-in"
              onClick={() => setIsSmartConciergeOpen(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                dir={isAr ? 'rtl' : 'ltr'}
                className="w-full max-w-md p-4 rounded-[28px] bg-opaline-canvas dark:bg-plum-night border border-plum-border dark:border-white/15 shadow-2xl space-y-3.5 animate-scale-in"
              >
                <div className="flex items-center justify-between gap-2 border-b border-plum-border dark:border-white/10 pb-2.5">
                  <span className="flex-1 min-w-0 text-xs font-bold text-plum-royal dark:text-solar-gold flex items-center gap-1.5 leading-[1.6]">
                    <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{isAr ? 'مستشار البصيرة الذكي: اختر حال قلبك ووقتك' : 'Smart Heart & Time Concierge'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsSmartConciergeOpen(false)}
                    aria-label={isAr ? 'إغلاق' : 'Close'}
                    className="min-w-11 min-h-11 rounded-full bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-zinc-200 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'futoor', label: isAr ? 'فتور وتشتت' : 'Low energy' },
                    { id: 'shubuhat', label: isAr ? 'شبهات وحيرة' : 'Doubts' },
                    { id: 'waay', label: isAr ? 'شغف بالوعي' : 'Awareness' },
                    { id: 'bayt', label: isAr ? 'بناء الأسرة' : 'Family' },
                    { id: 'sakeenah', label: isAr ? 'سكينة وخشوع' : 'Serenity' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        setConciergeMood(m.id as any);
                      }}
                      className={`min-h-11 px-3.5 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer border transition-all ${
                        conciergeMood === m.id
                          ? 'bg-emerald-jewel text-white border-emerald-jewel shadow-xs'
                          : 'opaline-glass text-zinc-800 dark:text-zinc-200 border-plum-border dark:border-white/12 hover:bg-plum-soft/60 dark:hover:bg-white/10'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 shrink-0 me-1">
                    {isAr ? 'الوقت المتاح:' : 'Time:'}
                  </span>
                  {[
                    { id: 'short', label: isAr ? '15–25 د' : '15–25m' },
                    { id: 'medium', label: isAr ? '30–45 د' : '30–45m' },
                    { id: 'deep', label: isAr ? '+45 د' : '45m+' },
                  ].map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        setConciergeDuration(d.id as any);
                      }}
                      className={`min-h-11 px-3 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer border transition-all tabular-nums ${
                        conciergeDuration === d.id
                          ? 'bg-plum-royal text-white border-solar-gold shadow-2xs dark:bg-solar-gold dark:text-plum-deep'
                          : 'opaline-glass text-zinc-700 dark:text-zinc-300 border-plum-border dark:border-white/12 hover:bg-plum-soft/60 dark:hover:bg-white/10'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>

                {smartRecommendedTrack.track && (
                  <div className="p-3.5 rounded-[22px] plum-cockpit text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="text-xs font-bold text-white leading-[1.6] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-solar-gold shrink-0" aria-hidden="true" />
                        <span className="line-clamp-2">{smartRecommendedTrack.track.titleAr} — {smartRecommendedTrack.track.sheikhAr}</span>
                      </p>
                      <p className="text-[11px] text-white/80 leading-relaxed line-clamp-2">
                        {smartRecommendedTrack.reasonAr}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        handleTogglePlayTrack(smartRecommendedTrack.track);
                        setIsSmartConciergeOpen(false);
                      }}
                      className="min-h-11 px-4 rounded-xl bg-solar-gold hover:bg-amber-400 text-plum-deep text-xs font-bold shrink-0 cursor-pointer shadow-md flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>{isAr ? 'تشغيل' : 'Play'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>,
            document.body
          )}

        {/* Centered Popup 3: Custom YouTube / SoundCloud Link Launcher */}
        {isCustomDrawerOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-zinc-950/75 backdrop-blur-xs animate-fade-in"
              onClick={() => setIsCustomDrawerOpen(false)}
            >
              <form
                onClick={(e) => e.stopPropagation()}
                onSubmit={handleLaunchCustomUrl}
                dir={isAr ? 'rtl' : 'ltr'}
                className="w-full max-w-md p-4 rounded-[28px] bg-opaline-canvas dark:bg-plum-night border border-plum-border dark:border-white/15 shadow-2xl space-y-3 animate-scale-in"
              >
                <div className="flex items-center justify-between gap-2 border-b border-plum-border dark:border-white/10 pb-2.5">
                  <span className="flex-1 min-w-0 text-xs font-bold text-plum-royal dark:text-solar-gold flex items-center gap-1.5 leading-[1.6]">
                    <Plus className="w-4 h-4 text-emerald-jewel dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    <span className="truncate">{isAr ? 'إضافة وتشغيل رابط يوتيوب أو ساوند كلاود' : 'Add Custom Audio/Video Link'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsCustomDrawerOpen(false)}
                    aria-label={isAr ? 'إغلاق' : 'Close'}
                    className="min-w-11 min-h-11 rounded-full bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-zinc-200 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <input
                  type="url"
                  required
                  value={customLinkInput}
                  onChange={(e) => setCustomLinkInput(e.target.value)}
                  placeholder={isAr ? 'الصق رابط يوتيوب أو ساوند كلاود أو MP3 لحفظه وتشغيله...' : 'Paste YouTube, SoundCloud, or MP3 URL...'}
                  className="w-full min-h-11 px-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/15 focus:border-plum-royal dark:focus:border-solar-gold text-xs font-semibold text-zinc-900 dark:text-white placeholder-zinc-500 dark:placeholder-zinc-400"
                />
                <input
                  type="text"
                  value={customTitleInput}
                  onChange={(e) => setCustomTitleInput(e.target.value)}
                  placeholder={isAr ? 'عنوان الدرس (اختياري)' : 'Title (optional)'}
                  className="w-full min-h-11 px-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/15 focus:border-plum-royal dark:focus:border-solar-gold text-xs font-semibold text-zinc-900 dark:text-white placeholder-zinc-500 dark:placeholder-zinc-400"
                />
                <button
                  type="submit"
                  className="w-full min-h-11 rounded-2xl bg-emerald-jewel hover:bg-emerald-800 text-white text-xs font-bold shadow-md cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>{isAr ? 'حفظ وتشغيل فوراً' : 'Save & Play'}</span>
                </button>
              </form>
            </div>,
            document.body
          )}

        {/* Row 2: 5-Mode Interactive Studio Switcher integrated cleanly into Crown */}
        <div
          role="tablist"
          aria-label={isAr ? 'أقسام مَسمَع' : 'Masma‘ sections'}
          className="mt-2.5 grid grid-cols-5 opaline-glass p-1 rounded-2xl gap-1 relative z-10"
        >
          {[
            { id: 'tracks', label: isAr ? 'المختارات' : 'Curated', Icon: Headphones },
            { id: 'paths', label: isAr ? 'مسارات' : 'Paths', Icon: GraduationCap },
            { id: 'youtube', label: isAr ? 'يوتيوب' : 'YouTube', Icon: CirclePlay },
            { id: 'soundcloud', label: isAr ? 'ساوند' : 'Sound', Icon: Cloud },
            { id: 'scholars', label: isAr ? 'العلماء' : 'Scholars', Icon: Landmark },
          ].map((tab) => {
            const TabIcon = tab.Icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={viewMode === tab.id}
                title={tab.id === 'soundcloud' && isAr ? 'ساوند كلاود' : undefined}
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setViewMode(tab.id as any);
                }}
                className={`min-w-0 min-h-11 px-1 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer active:scale-[0.97] ${
                  viewMode === tab.id
                    ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep shadow-xs'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-plum-soft/70 dark:hover:bg-white/10'
                }`}
              >
                <TabIcon className="hidden min-[420px]:block w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Centered Popup Timestamped Gem Modal when user taps دوّن فائدة */}
      {gemDraftTrack &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-zinc-950/75 backdrop-blur-xs animate-fade-in"
            onClick={() => setGemDraftTrack(null)}
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveGem}
              dir={isAr ? 'rtl' : 'ltr'}
              className="w-full max-w-md p-4 rounded-[28px] bg-opaline-canvas dark:bg-plum-night border border-plum-border dark:border-white/15 shadow-2xl space-y-3 animate-scale-in"
            >
              <div className="flex items-center justify-between gap-2 border-b border-plum-border dark:border-white/10 pb-2.5">
                <span className="flex-1 min-w-0 text-xs font-bold text-plum-royal dark:text-solar-gold flex items-center gap-1.5 flex-wrap leading-[1.6]">
                  <PenLine className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{isAr ? 'تدوين فائدة:' : 'Insight:'}</span>
                  <span className="text-emerald-jewel dark:text-emerald-300 truncate">{gemDraftTrack.titleAr}</span>
                  <SanctuaryGemDraftTimeBadge />
                </span>
                <button
                  type="button"
                  onClick={() => setGemDraftTrack(null)}
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                  className="min-w-11 min-h-11 rounded-full bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-zinc-200 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                required
                autoFocus
                value={gemDraftText}
                onChange={(e) => setGemDraftText(e.target.value)}
                placeholder={isAr ? 'اكتب الدرة أو اضغط للإملاء الصوتي بالعربية...' : 'Write or dictate your insight...'}
                className="w-full min-h-11 px-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/15 focus:border-plum-royal dark:focus:border-solar-gold text-xs font-semibold text-zinc-900 dark:text-white placeholder-zinc-500 dark:placeholder-zinc-400"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleVoiceDictateGem}
                  className={`flex-1 min-h-11 px-3 rounded-2xl text-xs font-bold cursor-pointer border transition-all flex items-center justify-center gap-1.5 ${
                    isDictatingGem
                      ? 'bg-rose-700 text-white border-rose-500 animate-pulse shadow-md'
                      : 'bg-solar-gold-soft dark:bg-amber-950/50 hover:bg-solar-gold/25 text-solar-gold-ink dark:text-amber-200 border-solar-gold/40'
                  }`}
                >
                  <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isDictatingGem ? (isAr ? 'يستمع الآن...' : 'Listening...') : (isAr ? 'إملاء بالصوت' : 'Dictate')}</span>
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-11 px-3.5 rounded-2xl bg-emerald-jewel hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer shadow-md flex items-center justify-center gap-1.5"
                >
                  <Bookmark className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isAr ? 'حفظ الدرة' : 'Save Gem'}</span>
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {viewMode === 'paths' ? (
        /* Guided Mastery Academy Paths + Saved Timestamped Gems Notebook */
        <div
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3.5 space-y-3.5 overscroll-contain relative z-10"
          style={scrollBottomPadStyle}
        >
          {/* Academy Header Banner */}
          <div className="p-4 rounded-[24px] plum-cockpit text-white flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-solar-gold text-plum-deep text-[11px] font-bold">
                  <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isAr ? 'أكاديمية البناء المنهجي' : 'Structured Academy'}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-solar-gold">
                  <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {completedTrackIds.length < 3
                      ? isAr
                        ? 'الرتبة: طالب وعي مجتهد'
                        : 'Rank: Seeker'
                      : completedTrackIds.length < 8
                      ? isAr
                        ? 'الرتبة: بصيرة راسخة'
                        : 'Rank: Grounded Insight'
                      : isAr
                      ? 'الرتبة: فقيه النفس والوعي'
                      : 'Rank: Master'}
                  </span>
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white leading-[1.6]">
                {isAr
                  ? 'مسارات منهجية متدرجة لبناء العقيدة والوعي وتزكية النفس'
                  : 'Structured Mastery Curriculums'}
              </h3>
              <p className="text-[11px] text-white/80 leading-relaxed">
                {isAr
                  ? 'اختر مساراً واستمع لمحاضراته بالترتيب وعلّم على كل محاضرة بـ (أتممت) لمتابعة تقدمك.'
                  : 'Follow curated step-by-step curriculums and track your completion.'}
              </p>
            </div>
            <div className="min-w-16 h-16 px-2 rounded-2xl bg-white/10 border border-solar-gold/40 flex flex-col items-center justify-center shrink-0">
              <span className="text-base font-bold text-solar-gold tabular-nums">
                {completedTrackIds.length}
              </span>
              <span className="text-[11px] text-white/85 font-bold whitespace-nowrap">
                {isAr ? 'مجلس مكتمل' : 'Done'}
              </span>
            </div>
          </div>

          {/* 4 Structured Academy Paths */}
          {GUIDED_ACADEMY_PATHS.map((path) => {
            const pathTracks = path.trackIds
              .map((tid) => allCombinedTracks.find((t) => t.id === tid))
              .filter((t): t is MobileAudioTrack => Boolean(t));
            const doneCount = pathTracks.filter((t) => completedTrackIds.includes(t.id)).length;
            const pct = pathTracks.length > 0 ? Math.round((doneCount / pathTracks.length) * 100) : 0;

            return (
              <div
                key={path.id}
                className="rounded-[24px] opaline-glass border border-plum-border dark:border-white/12 overflow-hidden"
              >
                <div className={`p-4 bg-gradient-to-br ${path.gradientClass} text-white space-y-3`}>
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-xl shrink-0">
                        <span aria-hidden="true">{path.emoji}</span>
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-black/25 text-solar-gold border border-solar-gold/30">
                            {path.badgeAr}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-solar-gold text-plum-deep font-mono text-[11px] font-bold tabular-nums shrink-0">
                            <bdi dir="ltr">{pct}%</bdi>
                          </span>
                        </div>
                        <h4 className="text-sm sm:text-base font-bold text-white leading-[1.6]">
                          {path.titleAr}
                        </h4>
                        <p className="text-[11px] text-white/85 font-semibold leading-relaxed">
                          {path.scholarsSummaryAr}
                        </p>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-white/90 leading-relaxed">{path.subtitleAr}</p>

                  <div className="w-full h-2 rounded-full bg-black/25 overflow-hidden">
                    <div
                      className="h-full bg-solar-gold transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleQueueEntirePath(pathTracks, path.titleAr)}
                      className="min-h-11 flex-1 sm:flex-initial px-4 rounded-xl bg-solar-gold hover:bg-amber-400 text-plum-deep text-xs font-bold shadow-xs cursor-pointer flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform"
                      title={isAr ? 'تشغيل محاضرات المسار متتابعة تلقائياً' : 'Play full path sequentially'}
                    >
                      <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                      <span>{isAr ? 'تشغيل متصلاً' : 'Play All'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        haptic.vibrateLight();
                        setIjazahPreviewPath(path);
                      }}
                      className="min-h-11 flex-1 sm:flex-initial px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold shadow-xs cursor-pointer flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform"
                      title={isAr ? 'عرض وثيقة وإجازة المسار المنهجي' : 'View path certificate'}
                    >
                      <ScrollText className="w-3.5 h-3.5 text-solar-gold shrink-0" aria-hidden="true" />
                      <span>{isAr ? 'وثيقة المسار' : 'Certificate'}</span>
                    </button>
                  </div>
                </div>

                {/* Path Steps List */}
                <div className="p-3 space-y-2 bg-opaline-canvas/70 dark:bg-zinc-950/60">
                  {pathTracks.map((track, idx) => {
                    const isDone = completedTrackIds.includes(track.id);
                    const isPlayingThis =
                      audioState.isPlaying &&
                      (playingTrackId === track.id || audioState.currentTitleAr === track.titleAr);

                    return (
                      <div
                        key={track.id}
                        onClick={() => handleTogglePlayTrack(track)}
                        className={`p-3 rounded-[22px] border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer transition-all ${
                          isPlayingThis
                            ? 'plum-cockpit text-white border-solar-gold/80 ring-2 ring-solar-gold/25'
                            : isDone
                            ? 'bg-emerald-mist/85 dark:bg-emerald-950/35 border-emerald-jewel/35 dark:border-emerald-500/35 text-zinc-900 dark:text-zinc-100'
                            : 'opaline-glass border-plum-border dark:border-white/12 hover:border-plum-royal/50 text-zinc-900 dark:text-zinc-100'
                        }`}
                      >
                        <div className="flex items-start sm:items-center gap-2.5 flex-1 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 tabular-nums ${
                              isPlayingThis
                                ? 'bg-solar-gold text-plum-deep'
                                : isDone
                                ? 'bg-emerald-jewel text-white'
                                : 'bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-solar-gold border border-plum-border dark:border-white/15'
                            }`}
                          >
                            {isDone && !isPlayingThis ? (
                              <Check className="w-4 h-4" aria-hidden="true" />
                            ) : isPlayingThis ? (
                              <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                            ) : (
                              idx + 1
                            )}
                          </span>
                          <div className="flex-1 min-w-0 space-y-0.5">
                            <p
                              className={`text-xs sm:text-sm font-bold leading-[1.6] ${
                                isPlayingThis ? 'text-white' : 'text-zinc-950 dark:text-white'
                              }`}
                            >
                              {isAr ? track.titleAr : track.titleEn}
                            </p>
                            <div
                              className={`flex items-center gap-1.5 flex-wrap text-[11px] font-semibold ${
                                isPlayingThis
                                  ? 'text-solar-gold'
                                  : 'text-emerald-jewel dark:text-emerald-300'
                              }`}
                            >
                              <span>{isAr ? track.sheikhAr : track.sheikhEn}</span>
                              <span aria-hidden="true" className="opacity-45">•</span>
                              <bdi dir="ltr" className="font-mono tabular-nums">
                                {track.durationFormatted}
                              </bdi>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => toggleCompletedTrack(track.id, e)}
                            className={`min-h-11 px-3.5 rounded-full text-[11px] font-bold border cursor-pointer flex items-center gap-1.5 transition-colors ${
                              isDone
                                ? 'bg-emerald-jewel text-white border-emerald-jewel'
                                : isPlayingThis
                                ? 'bg-white/15 hover:bg-white/25 text-white border-white/25'
                                : 'bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-zinc-100 border-plum-border dark:border-white/15 hover:bg-plum-royal hover:text-white'
                            }`}
                          >
                            {isDone && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                            <span>{isDone ? (isAr ? 'مكتمل' : 'Done') : (isAr ? 'أتممت؟' : 'Mark Done')}</span>
                          </button>
                          <button
                            type="button"
                            aria-label={isPlayingThis ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'تشغيل' : 'Play')}
                            className={`min-w-11 min-h-11 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-[0.97] cursor-pointer ${
                              isPlayingThis
                                ? 'bg-solar-gold text-plum-deep shadow-sm'
                                : 'bg-plum-royal hover:bg-plum-deep text-white dark:bg-solar-gold dark:text-plum-deep'
                            }`}
                          >
                            {isPlayingThis ? (
                              <Pause className="w-4 h-4 fill-current" />
                            ) : (
                              <Play className="w-4 h-4 fill-current ms-0.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Saved Timestamped Insights Notebook + Spaced-Repetition Mudarasah Deck */}
          <div className="p-4 rounded-[24px] opaline-glass border border-plum-border dark:border-white/12 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h4 className="flex-1 min-w-0 text-xs sm:text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-1.5 leading-[1.6]">
                <Bookmark className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold shrink-0" aria-hidden="true" />
                <span>{isAr ? 'كشكول الفوائد ومدارسة الدرر' : 'Timestamped Insights & Flashcards'}</span>
              </h4>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    setIsMudarasahMode((prev) => !prev);
                    setIsMudarasahRevealed(false);
                  }}
                  className={`min-h-11 px-3.5 rounded-full text-[11px] font-bold border cursor-pointer transition-all flex items-center gap-1.5 ${
                    isMudarasahMode
                      ? 'bg-plum-royal text-white border-solar-gold shadow-xs dark:bg-solar-gold dark:text-plum-deep'
                      : 'bg-solar-gold-soft dark:bg-amber-950/50 hover:bg-solar-gold/25 text-solar-gold-ink dark:text-amber-200 border-solar-gold/40'
                  }`}
                >
                  {isMudarasahMode ? (
                    <><ScrollText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /><span>{isAr ? 'عرض الكشكول' : 'Notebook'}</span></>
                  ) : (
                    <><Brain className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /><span>{isAr ? 'بطاقات المدارسة' : 'Flashcards'}</span></>
                  )}
                </button>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-solar-gold tabular-nums">
                  {savedGems.length} {isAr ? 'فائدة' : 'gems'}
                </span>
              </div>
            </div>

            {isMudarasahMode ? (
              (() => {
                const activeGem = mudarasahDeck[mudarasahIndex % Math.max(1, mudarasahDeck.length)];
                if (!activeGem) return null;
                return (
                  <div className="p-4 rounded-[22px] plum-cockpit text-white space-y-3 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-solar-gold/20 border border-solar-gold/40 text-solar-gold text-[11px] font-bold tabular-nums">
                        <Brain className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {isAr
                            ? `مدارسة وتثبيت (${(mudarasahIndex % mudarasahDeck.length) + 1}/${mudarasahDeck.length})`
                            : `Review (${(mudarasahIndex % mudarasahDeck.length) + 1}/${mudarasahDeck.length})`}
                        </span>
                      </span>
                      <span className="text-[11px] font-bold text-emerald-300 truncate">
                        {activeGem.sheikhAr}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <span className="text-[11px] text-solar-gold font-bold block leading-[1.6]">
                        {isAr ? 'المجلس:' : 'Session:'} {activeGem.trackTitleAr}
                      </span>
                      {!isMudarasahRevealed ? (
                        <div className="p-4 rounded-2xl bg-white/10 border border-dashed border-solar-gold/50 text-center space-y-3">
                          <p className="text-xs font-bold text-white/90 leading-[1.9]">
                            «استحضر في ذهنك القاعدة التأصيلية أو الفائدة التي قيّدتها من هذا المجلس قبل كشف البطاقة...»
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              soundSynth.playTactileClick();
                              haptic.vibrateLight();
                              setIsMudarasahRevealed(true);
                            }}
                            className="min-h-11 px-4 rounded-xl bg-solar-gold hover:bg-amber-400 text-plum-deep text-xs font-bold cursor-pointer shadow-md inline-flex items-center gap-1.5"
                          >
                            <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{isAr ? 'اكشف الدرة والقاعدة' : 'Reveal Insight'}</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2.5 animate-in fade-in duration-150">
                          <div className="p-3.5 rounded-2xl bg-white/12 border border-solar-gold/50 text-xs sm:text-sm font-bold text-white leading-[2.2]">
                            «{activeGem.noteText}»
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <button
                              type="button"
                              onClick={() => handleRateGemMastery(activeGem, 1)}
                              className="min-h-11 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1.5"
                            >
                              <RotateCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{isAr ? 'أعد غداً' : 'Tomorrow'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRateGemMastery(activeGem, 2)}
                              className="min-h-11 px-3 rounded-xl bg-emerald-jewel hover:bg-emerald-800 text-white border border-emerald-400/40 text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1.5"
                            >
                              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{isAr ? 'ترسّخت (+15 XP)' : 'Solid (+15)'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRateGemMastery(activeGem, 3)}
                              className="min-h-11 px-3 rounded-xl bg-solar-gold hover:bg-amber-400 text-plum-deep border border-solar-gold text-[11px] font-bold cursor-pointer shadow-sm flex items-center justify-center gap-1.5"
                            >
                              <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{isAr ? 'أتقنتها (+30 XP)' : 'Mastered (+30)'}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : savedGems.length === 0 ? (
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {isAr
                  ? 'اضغط على زر (فائدة) أو (ختم) في أي محاضرة لحفظ الفوائد بختم الدقيقة والثانية، أو اضغط (بطاقات المدارسة) لمراجعة القواعد التأصيلية.'
                  : 'Tap (Note) or (Mark) on any lecture card to save timestamped insights.'}
              </p>
            ) : (
              <div className="space-y-2">
                {savedGems.map((gem) => (
                  <div
                    key={gem.id}
                    className="p-3 rounded-[22px] bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/12 space-y-2"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">
                        <span className="text-[11px] font-bold text-emerald-jewel dark:text-emerald-300 leading-[1.6]">
                          {gem.trackTitleAr} — {gem.sheikhAr}
                        </span>
                        {gem.masteryLevel === 3 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-solar-gold-soft text-solar-gold-ink border border-solar-gold/35 text-[11px] font-bold shrink-0">
                            <Award className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{isAr ? 'متقنة' : 'Mastered'}</span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleJumpToGemTimestamp(gem)}
                          className="min-h-11 px-3 rounded-full bg-solar-gold-soft dark:bg-amber-950/50 hover:bg-solar-gold/25 text-solar-gold-ink dark:text-amber-200 border border-solar-gold/35 font-mono text-[11px] font-bold cursor-pointer flex items-center gap-1.5 tabular-nums"
                          title={isAr ? 'تشغيل المحاضرة والقفز مباشرة لهذه الدقيقة' : 'Jump to timestamp'}
                        >
                          <Play className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
                          <bdi dir="ltr">{formatSeconds(gem.timestampSec)}</bdi>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteGem(gem.id)}
                          aria-label={isAr ? 'حذف الفائدة' : 'Delete insight'}
                          className="min-w-11 min-h-11 rounded-full text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 leading-[1.9]">
                      «{gem.noteText}»
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : viewMode === 'soundcloud' ? (
        /* SoundCloud Interactive Embedded Sanctuary View */
        <div
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3.5 space-y-3 overscroll-contain relative z-10"
          style={scrollBottomPadStyle}
        >
          {/* Scholar SoundCloud Selector Pills */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap px-0.5">
              <span className="flex-1 min-w-0 text-[11px] sm:text-xs font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5 leading-[1.6]">
                <Cloud className="w-4 h-4 text-plum-royal dark:text-solar-gold shrink-0" aria-hidden="true" />
                <span>
                  {isAr
                    ? 'اختر أرشيف العالم على ساوند كلاود للاستماع الفوري:'
                    : 'Select Verified Scholar SoundCloud Archive:'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-mist dark:bg-emerald-950/60 text-emerald-jewel dark:text-emerald-200 border border-emerald-jewel/30 shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'مُراجع وموثق' : 'Verified'}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {VERIFIED_SOUNDCLOUD_DECKS.map((deck) => {
                const isSelected = selectedSoundCloudDeck.id === deck.id;
                return (
                  <button
                    key={deck.id}
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      // Pause background HTML5/YT audio so SoundCloud plays cleanly
                      if (audioState.isPlaying) {
                        gymFaithAudio.pause();
                      }
                      setSelectedSoundCloudDeck(deck);
                    }}
                    className={`min-h-11 p-3.5 rounded-[22px] border text-start transition-all cursor-pointer flex items-start gap-3 active:scale-[0.985] ${
                      isSelected
                        ? 'plum-cockpit text-white border-solar-gold/80 ring-2 ring-solar-gold/30'
                        : 'opaline-glass hover:border-plum-royal/50 text-zinc-900 dark:text-zinc-100 border-plum-border dark:border-white/12'
                    }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center text-lg shrink-0 border ${
                        isSelected
                          ? 'bg-solar-gold text-plum-deep border-solar-gold'
                          : 'bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-solar-gold border-plum-border dark:border-white/15'
                      }`}
                    >
                      <span aria-hidden="true">{deck.emoji}</span>
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`flex-1 min-w-0 text-xs sm:text-sm font-bold leading-[1.6] ${
                            isSelected ? 'text-white' : 'text-zinc-950 dark:text-white'
                          }`}
                        >
                          {deck.scholarAr}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 tabular-nums ${
                            isSelected
                              ? 'bg-solar-gold/25 text-solar-gold border border-solar-gold/35'
                              : 'bg-solar-gold-soft dark:bg-amber-950/50 text-solar-gold-ink dark:text-amber-200 border border-solar-gold/30'
                          }`}
                        >
                          {deck.rating}
                        </span>
                      </div>
                      <p
                        className={`text-[11px] font-semibold line-clamp-2 leading-relaxed ${
                          isSelected ? 'text-white/85' : 'text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {deck.titleAr}
                      </p>
                      <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-bold pt-0.5">
                        <span className={isSelected ? 'text-solar-gold' : 'text-plum-royal dark:text-purple-300'}>
                          {deck.badgeAr}
                        </span>
                        <span aria-hidden="true" className="opacity-45">•</span>
                        <span className={isSelected ? 'text-emerald-300' : 'text-emerald-jewel dark:text-emerald-300'}>
                          {deck.listenersAr}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Embedded Official SoundCloud Interactive Widget Deck */}
          <div className="p-3.5 sm:p-4 rounded-[24px] min-w-0 max-w-full overflow-hidden opaline-glass border border-plum-border dark:border-white/12 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex-1 min-w-0 space-y-0.5">
                <span className="text-[11px] font-bold text-plum-royal dark:text-solar-gold flex items-center gap-1.5">
                  <Cloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isAr ? `مشغل ساوند كلاود المباشر • ${selectedSoundCloudDeck.rating}` : `SoundCloud Live Player • ${selectedSoundCloudDeck.rating}`}</span>
                </span>
                <h3 className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white leading-[1.6]">
                  {selectedSoundCloudDeck.scholarAr} — {selectedSoundCloudDeck.titleAr}
                </h3>
              </div>
              <a
                href={selectedSoundCloudDeck.soundcloudUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-11 px-4 rounded-full bg-plum-royal hover:bg-plum-deep text-white dark:bg-solar-gold dark:text-plum-deep text-[11px] font-bold shrink-0 shadow-xs inline-flex items-center justify-center gap-1.5"
              >
                <span>{isAr ? 'فتح في SoundCloud' : 'Open SoundCloud'}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
            <p className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300 leading-relaxed">
              {selectedSoundCloudDeck.descriptionAr}
            </p>
            {/* Explicit-height, paint-contained frame: the SoundCloud widget (and its fixed-position
                consent banner) can never bleed outside the studio panel or over the mini-player. */}
            <div className="relative isolate w-full max-w-full h-[300px] rounded-2xl overflow-hidden [contain:paint] border border-plum-border dark:border-white/15 bg-white shadow-inner">
              <iframe
                key={selectedSoundCloudDeck.soundcloudUrl}
                title={selectedSoundCloudDeck.scholarAr}
                width="100%"
                height="300"
                scrolling="no"
                frameBorder="no"
                loading="lazy"
                allow="autoplay; encrypted-media"
                src={getSoundCloudEmbedUrl(selectedSoundCloudDeck.soundcloudUrl)}
                className="absolute inset-0 block w-full h-full border-0"
              />
            </div>
          </div>
        </div>
      ) : viewMode === 'tracks' || viewMode === 'youtube' ? (
        /* Unified Full-Height Mobile Scrollable Canvas (82%+ Fluid Viewport) */
        <div
          ref={tracksScrollRef}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain relative z-10"
          style={scrollBottomPadStyle}
        >
          {/* A. ⚡ Interactive Wisdom Story Orbs + 4-Card Swipeable Hero Deck */}
          {!searchQuery.trim() && (
            <div className="px-3.5 pt-2.5 pb-1 space-y-2.5">
              {/* 1. Glowing Scholar Wisdom Story Orbs + SOS Spiritual First-Aid Switcher */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-0.5 flex-wrap">
                  <div className="inline-flex items-center p-1 rounded-full opaline-glass border border-plum-border dark:border-white/12 gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        setTopOrbStripMode('stories');
                        setActiveSosId(null);
                      }}
                      className={`min-h-9 touch-target-y px-3 rounded-full text-[11px] font-bold cursor-pointer transition-all inline-flex items-center gap-1 ${
                        topOrbStripMode === 'stories'
                          ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep shadow-2xs'
                          : 'text-zinc-700 dark:text-zinc-300 hover:bg-plum-soft/70 dark:hover:bg-white/10'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{isAr ? 'ومضات العلماء' : 'Insights'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        haptic.vibrateLight();
                        setTopOrbStripMode('sos');
                        setActiveStoryId(null);
                      }}
                      className={`min-h-9 touch-target-y px-3 rounded-full text-[11px] font-bold cursor-pointer transition-all inline-flex items-center gap-1 ${
                        topOrbStripMode === 'sos'
                          ? 'bg-rose-700 text-white shadow-2xs'
                          : 'text-rose-800 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                      }`}
                    >
                      <HeartPulse className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{isAr ? 'إسعاف القلب (SOS)' : 'Heart SOS'}</span>
                    </button>
                  </div>

                  {pledgedActionIds.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-mist dark:bg-emerald-950/60 text-emerald-jewel dark:text-emerald-300 border border-emerald-jewel/30">
                      <Target className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{pledgedActionIds.length} {isAr ? 'عهد عملي اليوم' : 'pledges'}</span>
                    </span>
                  )}
                </div>

                {topOrbStripMode === 'stories' ? (
                  <>
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-fade-end pb-0.5 -mx-3.5 px-3.5">
                      {wisdomStories.map((story) => {
                        const isSelected = activeStoryId === story.id;
                        const isPledged = pledgedActionIds.includes(story.id);
                        return (
                          <button
                            key={story.id}
                            type="button"
                            onClick={() => {
                              soundSynth.playTactileClick();
                              haptic.vibrateLight();
                              setActiveStoryId(isSelected ? null : story.id);
                            }}
                            className={`shrink-0 min-h-11 flex items-center gap-2 px-3 py-1.5 rounded-2xl border transition-all cursor-pointer active:scale-[0.97] ${
                              isSelected
                                ? 'plum-cockpit text-white border-solar-gold ring-2 ring-solar-gold/35'
                                : 'opaline-glass hover:border-plum-royal/50 text-zinc-900 dark:text-zinc-100 border-plum-border dark:border-white/12'
                            }`}
                          >
                            <span
                              className={`w-8 h-8 rounded-full p-[2px] bg-gradient-to-tr ${story.ringGrad} flex items-center justify-center shrink-0`}
                            >
                              <span className="w-full h-full rounded-full bg-white dark:bg-zinc-950 flex items-center justify-center text-sm">
                                {story.emoji}
                              </span>
                            </span>
                            <div className="text-start leading-tight">
                              <div className="text-[11px] font-bold flex items-center gap-1 whitespace-nowrap">
                                <span>{story.scholarShortAr}</span>
                                {isPledged && <Check className="w-3 h-3 text-emerald-jewel dark:text-emerald-400 shrink-0" aria-hidden="true" />}
                              </div>
                              <div
                                className={`text-[11px] font-semibold whitespace-nowrap ${
                                  isSelected ? 'text-solar-gold' : 'text-zinc-500 dark:text-zinc-400'
                                }`}
                              >
                                {story.titleAr}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Centered Popup Story Flash Card when an Orb is tapped */}
                    {activeStoryId &&
                      typeof document !== 'undefined' &&
                      (() => {
                        const activeStoryIdx = wisdomStories.findIndex((s) => s.id === activeStoryId);
                        const story = wisdomStories[activeStoryIdx];
                        if (!story) return null;
                        const linkedTrack = allCombinedTracks.find((t) => t.id === story.trackId);
                        const isPledged = pledgedActionIds.includes(story.id);

                        return createPortal(
                          <div
                            role="dialog"
                            aria-modal="true"
                            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-zinc-950/75 backdrop-blur-xs animate-fade-in"
                            onClick={() => setActiveStoryId(null)}
                          >
                            <div
                              onClick={(e) => e.stopPropagation()}
                              dir={isAr ? 'rtl' : 'ltr'}
                              className="w-full max-w-md p-4 rounded-[28px] bg-opaline-canvas dark:bg-plum-night border border-plum-border dark:border-white/15 shadow-2xl space-y-3 animate-scale-in"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                                  <span className="w-10 h-10 rounded-2xl bg-plum-soft dark:bg-plum-royal/40 border border-plum-border dark:border-white/15 flex items-center justify-center text-lg shrink-0">
                                    {story.emoji}
                                  </span>
                                  <div className="flex-1 min-w-0 space-y-0.5">
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-solar-gold-soft text-solar-gold-ink border border-solar-gold/35">
                                      <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                                      <span>{isAr ? `ومضة بصيرة • ${story.scholarShortAr}` : story.scholarShortAr}</span>
                                    </span>
                                    <h4 className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white leading-[1.6]">
                                      {story.titleAr}
                                    </h4>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundSynth.playTactileClick();
                                      const nextStory =
                                        wisdomStories[(activeStoryIdx + 1) % wisdomStories.length];
                                      setActiveStoryId(nextStory.id);
                                    }}
                                    className="min-h-11 px-3 rounded-full bg-plum-soft dark:bg-white/10 hover:bg-plum-border/60 text-plum-royal dark:text-solar-gold text-[11px] font-bold border border-plum-border dark:border-white/15 cursor-pointer inline-flex items-center gap-1"
                                  >
                                    <span>{isAr ? 'التالية' : 'Next'}</span>
                                    <SkipForward className="w-3.5 h-3.5 rtl:-scale-x-100 shrink-0" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setActiveStoryId(null)}
                                    aria-label={isAr ? 'إغلاق' : 'Close'}
                                    className="min-w-11 min-h-11 rounded-full bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-zinc-200 flex items-center justify-center cursor-pointer"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>

                              <p className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 leading-[2.0] bg-white dark:bg-zinc-900 p-3.5 rounded-2xl border border-plum-border dark:border-white/12">
                                {story.quoteAr}
                              </p>

                              {/* Actionable Daily Micro-Pledge Box */}
                              <div className="p-3.5 rounded-2xl plum-cockpit text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                <div className="flex-1 min-w-0">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-solar-gold">
                                    <Target className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    <span>{isAr ? 'تحويل البصيرة إلى عمل اليوم (+30 XP):' : 'Daily Pledge (+30 XP):'}</span>
                                  </span>
                                  <p className="text-xs font-bold text-white leading-relaxed mt-0.5">
                                    {story.actionPledgeAr}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleTogglePledge(story.id, story.actionPledgeAr)}
                                  className={`min-h-11 px-3.5 rounded-xl text-[11px] font-bold shrink-0 cursor-pointer transition-all inline-flex items-center justify-center gap-1.5 ${
                                    isPledged
                                      ? 'bg-solar-gold text-plum-deep shadow-sm'
                                      : 'bg-white/15 hover:bg-white/25 text-white border border-white/25'
                                  }`}
                                >
                                  {isPledged && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                                  <span>{isPledged ? (isAr ? 'عاهدت اليوم' : 'Pledged') : (isAr ? 'ألتزم بها' : 'Commit')}</span>
                                </button>
                              </div>

                              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleInstantSaveStoryGem(story)}
                                  className="min-h-11 px-3.5 rounded-xl bg-solar-gold-soft dark:bg-amber-950/50 hover:bg-solar-gold/25 text-solar-gold-ink dark:text-amber-200 border border-solar-gold/40 text-[11px] font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
                                >
                                  <Bookmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>{isAr ? 'احفظ القاعدة في كشكولي' : 'Save to Notebook'}</span>
                                </button>
                                {linkedTrack && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleTogglePlayTrack(linkedTrack);
                                      setActiveStoryId(null);
                                    }}
                                    className="min-h-11 px-4 rounded-xl bg-emerald-jewel hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                                  >
                                    <span>{isAr ? 'استمع للمجلس الكامل' : 'Play Full Lecture'}</span>
                                    <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>,
                          document.body
                        );
                      })()}
                  </>
                ) : (
                  <>
                    {/* SOS Spiritual First-Aid Capsules Strip */}
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-fade-end pb-0.5 -mx-3.5 px-3.5">
                      {sosHeartCapsules.map((cap) => {
                        const isSelected = activeSosId === cap.id;
                        return (
                          <button
                            key={cap.id}
                            type="button"
                            onClick={() => {
                              soundSynth.playTactileClick();
                              haptic.vibrateLight();
                              setActiveSosId(isSelected ? null : cap.id);
                            }}
                            className={`shrink-0 min-h-11 flex items-center gap-2 px-3 py-1.5 rounded-2xl border transition-all cursor-pointer active:scale-[0.97] ${
                              isSelected
                                ? 'bg-rose-700 text-white border-rose-500 shadow-md'
                                : 'opaline-glass text-zinc-900 dark:text-zinc-100 border-rose-300/60 dark:border-rose-500/35 hover:border-rose-400'
                            }`}
                          >
                            <span className="text-base" aria-hidden="true">{cap.emoji}</span>
                            <div className="text-start leading-tight">
                              <div className="text-[11px] font-bold whitespace-nowrap">{cap.titleAr}</div>
                              <div
                                className={`text-[11px] font-semibold whitespace-nowrap ${
                                  isSelected ? 'text-rose-100' : 'text-rose-800 dark:text-rose-300'
                                }`}
                              >
                                {cap.subtitleAr}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Centered Popup SOS First-Aid Prescription Card */}
                    {activeSosId &&
                      typeof document !== 'undefined' &&
                      (() => {
                        const capsule = sosHeartCapsules.find((c) => c.id === activeSosId);
                        if (!capsule) return null;
                        return createPortal(
                          <div
                            role="dialog"
                            aria-modal="true"
                            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-zinc-950/75 backdrop-blur-xs animate-fade-in"
                            onClick={() => setActiveSosId(null)}
                          >
                            <div
                              onClick={(e) => e.stopPropagation()}
                              dir={isAr ? 'rtl' : 'ltr'}
                              className="w-full max-w-md p-4 rounded-[28px] bg-opaline-canvas dark:bg-plum-night border border-rose-300/70 dark:border-rose-500/40 shadow-2xl space-y-3 animate-scale-in"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-700 text-white text-[11px] font-bold flex-1 min-w-0">
                                  <HeartPulse className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span className="truncate">{capsule.titleAr}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setActiveSosId(null)}
                                  aria-label={isAr ? 'إغلاق' : 'Close'}
                                  className="min-w-11 min-h-11 rounded-full bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-zinc-200 flex items-center justify-center cursor-pointer shrink-0"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>

                              <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/12 text-center">
                                <p className="font-quran text-sm sm:text-base font-bold text-plum-royal dark:text-solar-gold leading-[2.2]">
                                  {capsule.ayahOrHadithAr}
                                </p>
                              </div>

                              <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 leading-relaxed">
                                <span className="font-bold text-plum-royal dark:text-solar-gold">التشخيص والعلاج: </span>
                                {capsule.diagnosisAr}
                              </p>

                              <div className="p-3 rounded-xl plum-cockpit text-white text-[11px] font-bold flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 flex-1 min-w-0">
                                  <Wind className="w-3.5 h-3.5 text-solar-gold shrink-0" aria-hidden="true" />
                                  <span className="leading-relaxed">{capsule.breathingCueAr}</span>
                                </span>
                                <span className="w-2.5 h-2.5 rounded-full bg-solar-gold animate-ping shrink-0" aria-hidden="true" />
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  handleLaunchSosCapsule(capsule);
                                  setActiveSosId(null);
                                }}
                                className="w-full min-h-11 rounded-2xl bg-emerald-jewel hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer shadow-md flex items-center justify-center gap-1.5"
                              >
                                <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                                <span>{isAr ? 'شغّل جرعة الإسعاف الصوتي + السكينة' : 'Start SOS Audio & Ambience'}</span>
                              </button>
                            </div>
                          </div>,
                          document.body
                        );
                      })()}
                  </>
                )}
              </div>

              {/* 2. 4-Card Swipeable Hero Deck Header */}
              <div className="flex items-center justify-between gap-2 px-0.5 min-w-0">
                <span className="text-[11px] font-bold text-plum-royal dark:text-solar-gold flex items-center gap-1.5 flex-1 min-w-0">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {isAr
                      ? 'منصة البصيرة الذكية — اسحب للاستكشاف'
                      : 'Interactive Insight Deck — Swipe'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleSpinWheelOfWisdom}
                  className="shrink-0 min-h-9 touch-target-y px-3 rounded-full bg-solar-gold hover:bg-amber-400 text-plum-deep text-[11px] font-bold shadow-2xs flex items-center gap-1.5 cursor-pointer active:scale-[0.97] transition-transform"
                >
                  <Disc3 className={`w-3.5 h-3.5 shrink-0 ${isSpinningWheel ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>{isAr ? 'أدر شمسة البصيرة' : 'Spin Gem'}</span>
                </button>
              </div>

              <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar scroll-fade-end snap-x snap-mandatory pb-1 -mx-3.5 px-3.5 scroll-px-3.5">
                {/* Hero Card 1: 🕰️ Edition 3 Plum Cockpit Now-Playing / Circadian Spotlight */}
                {circadianPrescription.track && (
                  <div className="snap-start shrink-0 w-[85%] max-w-[360px] min-w-0 sm:w-[360px] rounded-[24px] p-4 plum-cockpit text-white flex flex-col justify-between gap-2.5 relative overflow-hidden">
                    <div className="pointer-events-none absolute -top-10 -end-10 w-28 h-28 rounded-full bg-solar-gold/20 blur-xl" />

                    <div className="space-y-1.5 relative z-10">
                      <div className="flex items-center justify-between gap-2">
                        {audioState.isPlaying ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-solar-gold/20 text-solar-gold border border-solar-gold/40 text-[11px] font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-solar-gold animate-pulse" aria-hidden="true" />
                            <span>{isAr ? 'يصدح الآن في مَسمَع' : 'Now Playing on Masma‘'}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-solar-gold text-plum-deep text-[11px] font-bold shadow-2xs">
                            <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>
                              {circadianPrescription.isSurprise
                                ? (isAr ? 'درّة مختارة من شمسة البصيرة' : 'Gem Wheel Pick')
                                : circadianPrescription.labelAr}
                            </span>
                          </span>
                        )}
                        <span className="text-[11px] font-mono font-bold text-solar-gold/90 tabular-nums">
                          {audioState.isPlaying ? (isAr ? 'مباشر' : 'LIVE') : circadianPrescription.track.durationFormatted}
                        </span>
                      </div>

                      <h3 className="text-xs sm:text-sm font-bold text-white line-clamp-1">
                        {audioState.isPlaying && audioState.currentTitleAr
                          ? audioState.currentTitleAr
                          : circadianPrescription.track.titleAr}
                      </h3>
                      <p className="text-[11px] font-bold text-solar-gold truncate">
                        {audioState.isPlaying && audioState.currentSheikhAr
                          ? audioState.currentSheikhAr
                          : `${circadianPrescription.track.sheikhAr} • ${circadianPrescription.track.badgeAr}`}
                      </p>
                      <p className="text-[11px] text-white/80 line-clamp-2 leading-relaxed">
                        💡{' '}
                        {circadianPrescription.track.takeawayAr ||
                          circadianPrescription.descAr}
                      </p>
                    </div>

                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/15 relative z-10">
                          <button
                            type="button"
                            onClick={handleSpinWheelOfWisdom}
                            className="min-h-11 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-solar-gold border border-solar-gold/30 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer active:scale-[0.97] transition-transform"
                          >
                            <Disc3 className={`w-3.5 h-3.5 shrink-0 ${isSpinningWheel ? 'animate-spin' : ''}`} aria-hidden="true" />
                            <span>{isAr ? 'فاجئني بدرّة' : 'Surprise Me'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              audioState.isPlaying
                                ? gymFaithAudio.togglePlay()
                                : handleTogglePlayTrack(circadianPrescription.track)
                            }
                            className="min-h-11 px-4 py-1.5 rounded-xl bg-solar-gold hover:bg-amber-400 text-plum-deep text-[11px] font-bold flex items-center gap-1.5 shadow-md cursor-pointer active:scale-[0.97] transition-transform"
                          >
                            <span>
                              {audioState.isPlaying
                                ? isAr
                                  ? 'إيقاف مؤقت'
                                  : 'Pause'
                                : isAr
                                ? 'تشغيل الآن'
                                : 'Play Now'}
                            </span>
                            {audioState.isPlaying ? (
                              <Pause className="w-3.5 h-3.5 fill-current" />
                            ) : (
                              <Play className="w-3.5 h-3.5 fill-current" />
                            )}
                          </button>
                        </div>
                  </div>
                )}

                {/* Hero Card 2: 📻 Interactive 24/7 FM Tuner (Separated: Focus & World Radio vs Quran Radio) */}
                <div className="snap-start shrink-0 w-[85%] max-w-[360px] min-w-0 sm:w-[350px] rounded-[24px] p-3.5 opaline-glass text-zinc-900 dark:text-white border border-plum-border dark:border-white/12 flex flex-col justify-between gap-2 relative overflow-hidden">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Radio className="w-4 h-4 text-emerald-jewel dark:text-emerald-400 shrink-0" aria-hidden="true" />
                      <span className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                        {isAr ? 'مِذياع مَسمَع الحيّ (24/7)' : 'Masma‘ Live 24/7 Radio'}
                      </span>
                    </div>
                    <div className="inline-flex items-center p-0.5 rounded-full bg-plum-soft dark:bg-white/10 border border-plum-border dark:border-white/15 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          soundSynth.playTactileClick();
                          setFmTunerMode('world');
                        }}
                        className={`min-h-9 touch-target-y px-2.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                          fmTunerMode === 'world'
                            ? 'bg-emerald-jewel text-white'
                            : 'text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {isAr ? 'العالم' : 'World'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundSynth.playTactileClick();
                          setFmTunerMode('quran');
                        }}
                        className={`min-h-9 touch-target-y px-2.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                          fmTunerMode === 'quran'
                            ? 'bg-plum-royal text-white'
                            : 'text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {isAr ? 'القرآن' : 'Quran'}
                      </button>
                    </div>
                  </div>

                  {/* Interactive Plum & Gold Frequency Scale Visual */}
                  <div className="px-2.5 py-1.5 rounded-xl bg-plum-deep text-solar-gold border border-solar-gold/35 flex items-center justify-between gap-1 min-w-0 font-mono text-[11px] whitespace-nowrap relative overflow-hidden" dir="ltr">
                    {fmTunerMode === 'world' ? (
                      <>
                        <span className="text-emerald-300 font-bold">LIVE • FOCUS</span>
                        <span>SomaFM</span>
                        <span className="text-solar-gold font-bold">BBC • RP</span>
                      </>
                    ) : (
                      <>
                        <span className="hidden min-[400px]:inline">88.0</span>
                        <span className="text-emerald-300 font-bold">98.2 FM</span>
                        <span className="hidden min-[400px]:inline">101.5</span>
                        <span className="text-solar-gold font-bold">104.8 FM</span>
                        <span className="hidden min-[400px]:inline">108.0</span>
                      </>
                    )}
                  </div>

                  {/* 2x2 Tactile Radio Station Grid */}
                  <div className="grid grid-cols-2 gap-1.5 min-w-0">
                    {(fmTunerMode === 'world' ? quickWorldRadioTracks : quickRadioTracks).map((radioTrack, rIdx) => {
                      const freqs =
                        fmTunerMode === 'world'
                          ? ['FOCUS', 'STUDY', 'SPACE', 'CHILL']
                          : ['98.2 FM', '101.5 FM', '104.8 FM', '107.3 FM'];
                      const isRadioPlaying =
                        audioState.isPlaying &&
                        (playingTrackId === radioTrack.id ||
                          audioState.currentCustomUrl === radioTrack.audioUrl ||
                          audioState.currentTitleAr === radioTrack.titleAr ||
                          (audioState.mode === 'channel' &&
                            audioState.currentChannelId === radioTrack.id.replace('track_radio_', '')));
                      return (
                        <button
                          key={radioTrack.id}
                          type="button"
                          onClick={() => handleTogglePlayTrack(radioTrack)}
                          className={`min-w-0 min-h-11 p-2 rounded-xl border text-start transition-all flex items-center justify-between gap-1.5 cursor-pointer active:scale-[0.97] ${
                            isRadioPlaying
                              ? 'bg-plum-royal text-white border-solar-gold shadow-xs ring-2 ring-solar-gold/40'
                              : 'bg-white dark:bg-zinc-900 hover:bg-plum-soft/60 dark:hover:bg-white/10 text-zinc-900 dark:text-zinc-100 border-plum-border dark:border-white/12'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-[11px] font-mono font-bold truncate ${
                                isRadioPlaying
                                  ? 'text-solar-gold'
                                  : fmTunerMode === 'world'
                                  ? 'text-emerald-jewel dark:text-emerald-400'
                                  : 'text-plum-royal dark:text-solar-gold'
                              }`}
                            >
                              {freqs[rIdx % freqs.length]}
                            </div>
                            <div className="text-[11px] font-bold truncate">
                              {(isAr ? radioTrack.titleAr : radioTrack.titleEn)
                                .replace('إذاعة ', '')
                                .replace('بث ', '')}
                            </div>
                          </div>
                          {isRadioPlaying ? (
                            <Pause className="w-3.5 h-3.5 fill-current text-solar-gold shrink-0" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current text-emerald-jewel dark:text-emerald-400 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hero Card 3: 🏆 Interactive 30-Second Insight Quiz (تحدي البصيرة السريع +50 XP) */}
                {(() => {
                  const quiz = insightQuizzes[quizIndex % insightQuizzes.length];
                  const isAnswered = selectedQuizOption !== null;
                  const isCorrect = selectedQuizOption === quiz.correctIdx;
                  return (
                    <div className="snap-start shrink-0 w-[85%] max-w-[360px] min-w-0 sm:w-[360px] rounded-[24px] p-3.5 opaline-glass text-zinc-950 dark:text-white border border-plum-border dark:border-white/12 flex flex-col justify-between gap-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-jewel text-white text-[11px] font-bold">
                          <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{isAr ? 'تحدي البصيرة (+50 XP)' : 'Insight Quiz (+50 XP)'}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            soundSynth.playTactileClick();
                            setSelectedQuizOption(null);
                            setQuizIndex((prev) => (prev + 1) % insightQuizzes.length);
                          }}
                          className="min-h-9 touch-target-y px-2 text-[11px] font-bold text-plum-royal dark:text-solar-gold hover:underline cursor-pointer inline-flex items-center gap-1"
                        >
                          <span>{isAr ? 'سؤال آخر' : 'Next'}</span>
                          <RotateCw className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </button>
                      </div>

                      <p className="text-[11px] font-bold text-zinc-900 dark:text-zinc-100 leading-snug">
                        {quiz.questionAr}
                      </p>

                      <div className="space-y-1">
                        {quiz.optionsAr.map((opt, oIdx) => {
                          const isThisSelected = selectedQuizOption === oIdx;
                          const isThisCorrect = oIdx === quiz.correctIdx;
                          let btnClass =
                            'bg-white dark:bg-zinc-900 hover:bg-plum-soft/60 dark:hover:bg-white/10 text-zinc-800 dark:text-zinc-200 border-plum-border dark:border-white/12';
                          if (isAnswered) {
                            if (isThisCorrect) {
                              btnClass = 'bg-emerald-jewel text-white border-emerald-jewel font-bold';
                            } else if (isThisSelected) {
                              btnClass = 'bg-rose-100 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 border-rose-400';
                            }
                          }
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() => {
                                soundSynth.playTactileClick();
                                setSelectedQuizOption(oIdx);
                                if (oIdx === quiz.correctIdx) {
                                  haptic.vibrateMedium();
                                  onRewardToast?.('🏆 إجابة سديدة! (+50 XP في رصيد البصيرة المعرفية)');
                                } else {
                                  haptic.vibrateLight();
                                }
                              }}
                              className={`w-full min-h-11 px-3 py-1.5 rounded-xl border text-start text-[11px] font-bold transition-all cursor-pointer flex items-center justify-between gap-1.5 leading-[1.6] ${btnClass}`}
                            >
                              <span className="flex-1 min-w-0 line-clamp-2">{opt}</span>
                              {isAnswered && isThisCorrect && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                            </button>
                          );
                        })}
                      </div>

                      {isAnswered && (
                        <div className="text-[11px] font-bold text-emerald-jewel dark:text-emerald-300 flex items-center justify-between gap-2 pt-0.5">
                          <span className="flex-1 min-w-0 leading-relaxed inline-flex items-start gap-1">
                            {isCorrect && <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />}
                            <span>{quiz.explanationAr}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedQuizOption(null);
                              setQuizIndex((prev) => (prev + 1) % insightQuizzes.length);
                            }}
                            className="min-h-9 touch-target-y px-3 rounded-full bg-solar-gold text-plum-deep shrink-0 cursor-pointer inline-flex items-center gap-1"
                          >
                            <span>{isAr ? 'التالي' : 'Next'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Hero Card 4: 🏛️ Live Mastery Rank & 1-Tap Instant Resume Card */}
                <div className="snap-start shrink-0 w-[85%] max-w-[360px] min-w-0 sm:w-[340px] rounded-[24px] p-3.5 plum-cockpit text-white flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/12 border border-solar-gold/35 text-solar-gold text-[11px] font-bold">
                      <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {completedTrackIds.length < 3
                          ? (isAr ? 'طالب وعي مجتهد' : 'Seeker')
                          : completedTrackIds.length < 8
                          ? (isAr ? 'بصيرة راسخة' : 'Grounded')
                          : (isAr ? 'فقيه النفس والوعي' : 'Master')}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 tabular-nums">
                      <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{completedTrackIds.length} {isAr ? 'مجالس مكتملة' : 'done'}</span>
                    </span>
                  </div>

                  {audioState.resumePoint ? (
                    <div className="p-2.5 rounded-xl bg-white/10 border border-solar-gold/35 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-solar-gold font-bold">
                        <span>{isAr ? 'آخر مجلس توقفت عنده:' : 'Last session:'}</span>
                        {audioState.resumePoint.currentTime > 5 && (
                          <span className="font-mono px-1.5 py-0.5 rounded bg-black/30 tabular-nums">
                            <bdi dir="ltr">{formatSeconds(audioState.resumePoint.currentTime)}</bdi>
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold text-white truncate">
                        {audioState.resumePoint.episodeTitleAr || audioState.resumePoint.channelTitleAr}
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-white/80 leading-relaxed">
                      {isAr
                        ? 'كل محاضرة تستمع إليها يُحفظ موضع توقفك فيها تلقائياً بالثانية، مع إمكانية تدوين الفوائد بالوقت.'
                        : 'Every lecture automatically saves your exact resume timestamp.'}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setViewMode('paths')}
                      className="min-h-11 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{isAr ? 'مسارات الأكاديمية' : 'Academy Paths'}</span>
                    </button>
                    {audioState.resumePoint && (
                      <button
                        type="button"
                        onClick={() => {
                          soundSynth.playTactileClick();
                          haptic.vibrateMedium();
                          gymFaithAudio.resumeLastPlayback();
                        }}
                        className="min-h-11 px-4 rounded-xl bg-solar-gold hover:bg-amber-400 text-plum-deep text-[11px] font-bold cursor-pointer shadow-sm inline-flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                        <span>{isAr ? 'متابعة الاستماع' : 'Resume'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* B. Sticky Search & Compact Category Filter Strip (Opaque Edition 3 surface prevents GPU backdrop-filter flashing over video) */}
          <div className="sticky top-0 z-20 px-3.5 py-2.5 bg-opaline-canvas/98 dark:bg-zinc-950/98 border-b border-plum-border dark:border-white/10 space-y-2 shadow-2xs">
            {/* Compact Search Row + Mood Compass Toggle */}
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-plum-royal dark:text-solar-gold absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isAr
                      ? 'ابحث عن إذاعة (Groove Salad، BBC) أو شيخ أو درس...'
                      : 'Search Focus Radio (SomaFM, BBC), scholar, or lecture...'
                  }
                  className="w-full min-h-11 ps-9 pe-11 rounded-2xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/15 focus:border-plum-royal dark:focus:border-solar-gold text-xs font-semibold text-zinc-900 dark:text-white placeholder-zinc-500 dark:placeholder-zinc-400 transition-colors shadow-2xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                    onClick={() => setSearchQuery('')}
                    className="touch-target absolute end-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-900 dark:hover:text-white p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {viewMode === 'tracks' && (
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    setShowMoodCompassFilter((prev) => !prev);
                  }}
                  className={`min-h-11 px-3 rounded-2xl border text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${
                    showMoodCompassFilter
                      ? 'bg-plum-royal text-white border-plum-royal dark:bg-solar-gold dark:text-plum-deep dark:border-solar-gold shadow-2xs'
                      : 'bg-white dark:bg-zinc-900 text-plum-royal dark:text-zinc-200 border-plum-border dark:border-white/15'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isAr ? 'بوصلة القلب' : 'Moods'}</span>
                </button>
              )}
            </div>

            {/* Optional Expandable Spiritual Mood Compass Pills */}
            {viewMode === 'tracks' && showMoodCompassFilter && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-fade-end pb-0.5 -mx-3.5 px-3.5 animate-in fade-in duration-150">
                {moodPrescriptions.map((mood) => {
                  const isSelected = activeCategory === mood.id;
                  return (
                    <button
                      key={mood.id}
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        haptic.vibrateLight();
                        setActiveCategory(isSelected ? 'all' : (mood.id as any));
                      }}
                    className={`min-h-11 px-3.5 rounded-xl border text-start transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      isSelected ? mood.activeClass : mood.idleClass
                    }`}
                    >
                      <span className="text-sm leading-none" aria-hidden="true">{mood.emoji}</span>
                      <span className="text-[11px] font-bold whitespace-nowrap">{mood.titleAr}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Horizontal Category Pills (shown in 'tracks' mode) */}
            {viewMode === 'tracks' ? (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-fade-end -mx-3.5 px-3.5 py-1.5 -my-1.5 scroll-px-3.5 snap-x">
                {categories.map((cat) => {
                  const isActive = activeCategory === cat.id;
                  const isWorldRadio = cat.id === 'world_radio';
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        haptic.vibrateLight();
                        setActiveCategory(cat.id as any);
                      }}
                      className={`snap-start min-h-11 px-3.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 cursor-pointer border active:scale-[0.97] ${
                        isActive
                          ? isWorldRadio
                            ? 'bg-emerald-jewel dark:bg-emerald-400 text-white dark:text-zinc-950 border-emerald-jewel dark:border-emerald-400 shadow-xs'
                            : 'bg-plum-royal dark:bg-solar-gold text-white dark:text-plum-deep border-plum-royal dark:border-solar-gold shadow-xs'
                          : isWorldRadio
                          ? 'bg-emerald-mist dark:bg-emerald-950/55 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/50 text-emerald-jewel dark:text-emerald-300 border-emerald-jewel/35 dark:border-emerald-500/35'
                          : 'bg-white dark:bg-zinc-900 hover:bg-plum-soft/65 dark:hover:bg-white/10 text-zinc-800 dark:text-zinc-200 border-plum-border dark:border-white/12'
                      }`}
                    >
                      {isWorldRadio && <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                      {cat.id === 'radio' && <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                      <span>{cat.label}</span>
                      <span
                        className={`text-[11px] px-1.5 py-0.2 rounded-full tabular-nums ${
                          isActive
                            ? 'bg-white/20 dark:bg-black/15 text-current font-bold'
                            : isWorldRadio
                            ? 'bg-emerald-jewel/15 dark:bg-emerald-500/20 text-emerald-jewel dark:text-emerald-200'
                            : 'bg-plum-soft dark:bg-zinc-800 text-plum-royal dark:text-zinc-300'
                        }`}
                      >
                        {cat.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-emerald-jewel dark:text-emerald-300 px-0.5">
                <span className="flex items-center gap-1.5 flex-1 min-w-0 leading-[1.6]">
                  <CirclePlay className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {isAr
                      ? '24 محاضرة وسلسلة يوتيوب مختارة — تعمل بالخلفية أو بالفيديو'
                      : '24 curated YouTube lectures — audio or video'}
                  </span>
                </span>
                <span className="font-mono tabular-nums shrink-0">{filteredTracks.length}</span>
              </div>
            )}
          </div>

          {/* C. Edition 3 Opaline Glass Track Cards (Virtualized) */}
          <div className="p-3.5 space-y-2.5">
            {viewMode === 'tracks' && activeCategory === 'world_radio' && (
              <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-mist/90 dark:bg-emerald-950/45 border border-emerald-jewel/25 dark:border-emerald-500/30 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Globe className="w-4 h-4 text-emerald-jewel dark:text-emerald-300 shrink-0" aria-hidden="true" />
                  <p className="text-xs font-bold text-emerald-jewel dark:text-emerald-200 truncate">
                    {isAr
                      ? 'إذاعات عالمية للتركيز والعمل والأخبار (غير دينية • بث حي 24/7)'
                      : 'Non-Religious Focus, Ambient & Global News Radio (Live 24/7)'}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-jewel text-white text-[11px] font-bold shrink-0">
                  {isAr ? 'مباشر' : 'LIVE'}
                </span>
              </div>
            )}

            {filteredTracks.length === 0 ? (
              <div className="text-center py-14 px-4 rounded-3xl opaline-glass text-zinc-600 dark:text-zinc-400 text-xs font-bold">
                {isAr
                  ? 'لم يتم العثور على أي مقطع مطابق لبحثك — جرب اختيار تصنيف آخر أعلاه'
                  : 'No tracks found matching your query'}
              </div>
            ) : (
              <VirtualizedList
                items={filteredTracks}
                scrollElementRef={tracksScrollRef}
                getItemKey={getTrackItemKey}
                estimateSize={estimateTrackCardHeight}
                gap={10}
                overscan={8}
                measureKey={`${viewMode}:${activeCategory}:${Boolean(searchQuery.trim())}:${showMoodCompassFilter}:${topOrbStripMode}:${activeStoryId || ''}:${activeSosId || ''}`}
                renderItem={(track) => {
                  const isLiveRadioTrack =
                    track.category === 'radio' || track.category === 'world_radio';
                  const isPlayingThis =
                    audioState.isPlaying &&
                    ((track.category === 'radio' &&
                      audioState.mode === 'channel' &&
                      (audioState.currentChannelId === track.id.replace('track_radio_', '') ||
                        audioState.currentTitleAr === track.titleAr)) ||
                      audioState.currentCustomUrl === track.audioUrl ||
                      audioState.currentTitleAr === track.titleAr);
                  const isFav = favoriteIds.includes(track.id);
                  const isDone = completedTrackIds.includes(track.id);
                  const theme = getCategoryCardTheme(track.category);

                  return (
                    <div
                      onClick={() => handleTogglePlayTrack(track)}
                      className={`p-3.5 rounded-[24px] transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.985] flex flex-col gap-2 cursor-pointer border ${
                        isPlayingThis
                          ? 'plum-cockpit text-white border-solar-gold/80 ring-2 ring-solar-gold/30'
                          : `${theme.card} text-zinc-900 dark:text-zinc-100`
                      }`}
                    >
                      <div className="flex items-start sm:items-center justify-between gap-2.5">
                        <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                          <div
                            className={`w-11 h-11 rounded-2xl flex items-center justify-center text-lg shrink-0 border transition-transform ${
                              isPlayingThis
                                ? 'bg-solar-gold text-plum-deep border-solar-gold shadow-sm'
                                : theme.iconBox
                            }`}
                          >
                            {isPlayingThis ? (
                              <Disc3 className="w-5 h-5 animate-spin" />
                            ) : (
                              <span aria-hidden="true">{track.icon}</span>
                            )}
                          </div>

                          <div className="flex-1 min-w-0 space-y-1">
                            <p
                              className={`text-xs sm:text-sm font-bold line-clamp-2 leading-[1.65] ${
                                isPlayingThis ? 'text-white' : 'text-zinc-950 dark:text-white'
                              }`}
                            >
                              {isAr ? track.titleAr : track.titleEn}
                            </p>

                            <div
                              className={`flex items-center gap-1.5 text-[11px] flex-wrap ${
                                isPlayingThis ? 'text-white/80' : 'text-zinc-600 dark:text-zinc-400'
                              }`}
                            >
                              <span
                                className={`font-bold ${
                                  isPlayingThis ? 'text-solar-gold' : theme.sheikhText
                                }`}
                              >
                                {isAr ? track.sheikhAr : track.sheikhEn}
                              </span>
                              <span
                                aria-hidden="true"
                                className="w-1 h-1 rounded-full bg-current opacity-40 shrink-0"
                              />
                              <bdi dir="ltr" className="font-mono text-[11px] font-bold tabular-nums">
                                <SanctuaryTrackDurationText
                                  isActive={isPlayingThis}
                                  fallback={
                                    isLiveRadioTrack
                                      ? isAr
                                        ? 'مباشر 24/7'
                                        : 'Live 24/7'
                                      : track.durationFormatted
                                  }
                                />
                              </bdi>
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-bold border ${
                                  isPlayingThis
                                    ? 'bg-white/15 text-solar-gold border-solar-gold/40'
                                    : track.category === 'world_radio'
                                    ? 'bg-emerald-mist dark:bg-emerald-950/60 text-emerald-jewel dark:text-emerald-200 border-emerald-jewel/30 dark:border-emerald-500/35'
                                    : theme.badge
                                }`}
                              >
                                {isLiveRadioTrack && (
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                                      isPlayingThis
                                        ? 'bg-solar-gold'
                                        : track.category === 'world_radio'
                                        ? 'bg-emerald-jewel dark:bg-emerald-400'
                                        : 'bg-plum-royal dark:bg-purple-300'
                                    }`}
                                    aria-hidden="true"
                                  />
                                )}
                                <span>{isAr ? track.badgeAr : track.badgeEn || track.badgeAr}</span>
                              </span>
                              {track.viewsLabel && (
                                <span
                                  className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                                    isPlayingThis
                                      ? 'bg-solar-gold/25 text-solar-gold'
                                      : 'bg-solar-gold-soft dark:bg-amber-950/60 text-solar-gold-ink dark:text-amber-200'
                                  }`}
                                >
                                  {track.viewsLabel}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => toggleFavorite(track.id, e)}
                            aria-label={isAr ? 'مفضلة' : 'Favorite'}
                            className={`min-w-11 min-h-11 rounded-full flex items-center justify-center transition-colors border cursor-pointer ${
                              isFav
                                ? isPlayingThis
                                  ? 'text-rose-200 bg-rose-500/30 border-rose-300/50'
                                  : 'text-rose-700 bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-500/40'
                                : isPlayingThis
                                ? 'text-white/80 hover:text-white border-white/20 bg-white/10'
                                : 'text-zinc-500 hover:text-rose-700 bg-white/90 dark:bg-zinc-900 border-plum-border dark:border-white/12'
                            }`}
                          >
                            <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                          </button>

                          <button
                            type="button"
                            aria-label={
                              isPlayingThis
                                ? isAr
                                  ? 'إيقاف مؤقت'
                                  : 'Pause'
                                : isAr
                                ? 'تشغيل'
                                : 'Play'
                            }
                            className={`min-w-11 min-h-11 rounded-full flex items-center justify-center transition-transform active:scale-[0.97] cursor-pointer ${
                              isPlayingThis
                                ? 'bg-solar-gold text-plum-deep shadow-md font-bold'
                                : theme.playBtn
                            }`}
                          >
                            {isPlayingThis ? (
                              <Pause className="w-4 h-4 fill-current" />
                            ) : (
                              <Play className="w-4 h-4 fill-current ms-0.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      {track.takeawayAr && (
                        <div
                          className={`text-[11px] font-medium px-3 py-2 rounded-xl border leading-relaxed ${
                            isPlayingThis
                              ? 'bg-white/10 text-white/90 border-white/15'
                              : 'bg-opaline-canvas/85 dark:bg-zinc-950/65 text-zinc-700 dark:text-zinc-300 border-plum-border/80 dark:border-white/10'
                          }`}
                        >
                          <span
                            className={`font-bold me-1 ${
                              isPlayingThis
                                ? 'text-solar-gold'
                                : track.category === 'world_radio'
                                ? 'text-emerald-jewel dark:text-emerald-400'
                                : 'text-plum-royal dark:text-solar-gold'
                            }`}
                          >
                            {track.category === 'world_radio'
                              ? isAr
                                ? 'طابع الإذاعة:'
                                : 'Vibe:'
                              : isAr
                              ? 'خلاصة المحاضرة:'
                              : 'Takeaway:'}
                          </span>
                          {track.takeawayAr}
                        </div>
                      )}

                      {!isLiveRadioTrack && (
                        <div className={`pt-2 border-t ${isPlayingThis ? 'border-white/15' : 'border-plum-border/70 dark:border-white/10'}`}>
                          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                            {trackProgressMap[track.id] > 15 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  soundSynth.playTactileClick();
                                  haptic.vibrateMedium();
                                  const savedSec = trackProgressMap[track.id];
                                  if (!isPlayingThis) {
                                    handleTogglePlayTrack(track);
                                    setTimeout(() => gymFaithAudio.seekTo(savedSec), 450);
                                  } else {
                                    gymFaithAudio.seekTo(savedSec);
                                  }
                                  onRewardToast?.(`تم استئناف المجلس من الدقيقة ${formatSeconds(savedSec)}`);
                                }}
                                className="min-h-11 px-3 rounded-full text-[11px] font-bold bg-solar-gold text-plum-deep border border-solar-gold shadow-2xs cursor-pointer shrink-0 font-mono tabular-nums inline-flex items-center gap-1"
                                title={isAr ? 'استئناف الاستماع من آخر موضع توقفت عنده' : 'Resume playback'}
                              >
                                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <bdi dir="ltr">{formatSeconds(trackProgressMap[track.id])}</bdi>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                soundSynth.playTactileClick();
                                setGemDraftTrack(track);
                              }}
                              className={`min-h-11 px-3 rounded-full text-[11px] font-bold border cursor-pointer shrink-0 transition-colors inline-flex items-center gap-1.5 ${
                                isPlayingThis
                                  ? 'bg-white/15 hover:bg-white/25 text-white border-white/25'
                                  : 'bg-white dark:bg-zinc-900 hover:bg-plum-soft/70 text-plum-royal dark:text-zinc-200 border-plum-border dark:border-white/12'
                              }`}
                            >
                              <PenLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{isAr ? 'فائدة' : 'Note'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                soundSynth.playTactileClick();
                                haptic.vibrateLight();
                                setExpandedMindMapTrackId((prev) => (prev === track.id ? null : track.id));
                              }}
                              className={`min-h-11 px-3 rounded-full text-[11px] font-bold border cursor-pointer shrink-0 transition-colors inline-flex items-center gap-1.5 ${
                                expandedMindMapTrackId === track.id
                                  ? 'bg-solar-gold text-plum-deep border-solar-gold shadow-xs'
                                  : isPlayingThis
                                  ? 'bg-white/15 hover:bg-white/25 text-solar-gold border-solar-gold/35'
                                  : 'bg-solar-gold-soft/85 dark:bg-amber-950/45 text-solar-gold-ink dark:text-amber-200 border-solar-gold/35'
                              }`}
                            >
                              <GitBranch className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{isAr ? 'التشجير' : 'Mind-Map'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleToggleQueueTrack(track.id, e)}
                              className={`min-h-11 px-3 rounded-full text-[11px] font-bold border cursor-pointer shrink-0 transition-colors inline-flex items-center gap-1.5 ${
                                upNextQueueIds.includes(track.id)
                                  ? 'bg-plum-royal text-white border-solar-gold shadow-xs dark:bg-solar-gold dark:text-plum-deep'
                                  : isPlayingThis
                                  ? 'bg-white/15 hover:bg-white/25 text-white border-white/25'
                                  : 'bg-plum-soft/85 dark:bg-plum-royal/35 text-plum-royal dark:text-purple-200 border-plum-border dark:border-plum-royal/45'
                              }`}
                            >
                              {upNextQueueIds.includes(track.id) ? (
                                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              ) : (
                                <ListPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              )}
                              <span>
                                {upNextQueueIds.includes(track.id)
                                  ? isAr
                                    ? 'بالطابور'
                                    : 'Queued'
                                  : isAr
                                  ? 'للطابور'
                                  : 'Queue'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => toggleCompletedTrack(track.id, e)}
                              className={`min-h-11 px-3 rounded-full text-[11px] font-bold border cursor-pointer shrink-0 transition-colors inline-flex items-center gap-1.5 ${
                                isDone
                                  ? 'bg-emerald-jewel text-white border-emerald-jewel'
                                  : isPlayingThis
                                  ? 'bg-white/15 hover:bg-white/25 text-emerald-200 border-white/25'
                                  : 'bg-emerald-mist dark:bg-emerald-950/50 text-emerald-jewel dark:text-emerald-300 border-emerald-jewel/30 dark:border-emerald-500/30'
                              }`}
                            >
                              {isDone ? (
                                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              ) : (
                                <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              )}
                              <span>{isDone ? (isAr ? 'أتممت' : 'Done') : (isAr ? 'إتمام' : 'Complete')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                soundSynth.playTactileClick();
                                haptic.vibrateLight();
                                setManuscriptPreviewTrack(track);
                              }}
                              className={`min-h-11 px-3 rounded-full text-[11px] font-bold border cursor-pointer shrink-0 transition-colors inline-flex items-center gap-1.5 ${
                                isPlayingThis
                                  ? 'bg-solar-gold text-plum-deep border-solar-gold shadow-xs'
                                  : 'bg-white dark:bg-zinc-900 hover:bg-solar-gold-soft text-plum-royal dark:text-solar-gold border-solar-gold/40'
                              }`}
                            >
                              <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{isAr ? 'مخطوطة' : 'Poster'}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                }}
              />
            )}
          </div>

          {/* Hoisted portal so virtualizing/scrolling the track list never unmounts an open mind-map dialog */}
          {expandedMindMapTrack &&
            typeof document !== 'undefined' &&
            createPortal(
              <div
                role="dialog"
                aria-modal="true"
                className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-zinc-950/75 backdrop-blur-xs animate-fade-in"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedMindMapTrackId(null);
                }}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  dir={isAr ? 'rtl' : 'ltr'}
                  className="w-full max-w-lg p-4 rounded-[28px] bg-opaline-canvas dark:bg-plum-night border border-plum-border dark:border-white/15 shadow-2xl space-y-3 animate-scale-in text-zinc-900 dark:text-zinc-100"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-plum-border dark:border-white/10 pb-2.5">
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <span className="text-xs font-bold text-plum-royal dark:text-solar-gold flex items-center gap-1.5 leading-[1.6]">
                        <GitBranch className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{isAr ? 'خريطة التشجير العقلي للمجلس (3 محاور)' : 'Lecture Mind-Map (3 Stages)'}</span>
                      </span>
                      <p className="text-[11px] font-bold text-emerald-jewel dark:text-emerald-300 leading-[1.6]">
                        {expandedMindMapTrack.titleAr} • {expandedMindMapTrack.sheikhAr}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedMindMapTrackId(null)}
                      aria-label={isAr ? 'إغلاق' : 'Close'}
                      className="min-w-11 min-h-11 rounded-full bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-zinc-200 flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {getTrackVisualMindMap(expandedMindMapTrack).map((node, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-2xl border opaline-glass border-plum-border dark:border-white/12"
                      >
                        <div className="text-[11px] font-bold text-plum-royal dark:text-solar-gold mb-1 flex items-center gap-1">
                          <span aria-hidden="true">{node.icon}</span>
                          <span>{node.stage}</span>
                        </div>
                        <p className="text-[11px] leading-relaxed font-medium text-zinc-700 dark:text-zinc-300">
                          {node.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>,
              document.body
            )}
        </div>
      ) : (
        /* Scholars & Full Series Encyclopedia View */
        <div
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3.5 space-y-3 overscroll-contain relative z-10"
          style={scrollBottomPadStyle}
        >
          <div className="space-y-1.5">
            <span className="text-[11px] text-zinc-700 dark:text-zinc-300 font-bold px-1 block leading-[1.6]">
              {isAr
                ? 'اختر العالم أو المفكر لعرض سلاسله ومحاضراته الموثقة كاملة:'
                : 'Select Scholar to view verified series:'}
            </span>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-fade-end pb-1 -mx-1 px-1">
              {SCHOLARS_DIRECTORY.map((scholar) => {
                const isSelected = selectedScholarId === scholar.id;
                const seriesCount = FAITH_AUDIO_SERIES.filter(
                  (s) => s.scholarId === scholar.id
                ).length;
                return (
                  <button
                    key={scholar.id}
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      setSelectedScholarId(scholar.id);
                      const firstSeries = FAITH_AUDIO_SERIES.find(
                        (s) => s.scholarId === scholar.id
                      );
                      if (firstSeries) setExpandedSeriesId(firstSeries.id);
                    }}
                    className={`min-h-11 px-3.5 rounded-full text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 shrink-0 cursor-pointer border active:scale-[0.97] ${
                      isSelected
                        ? 'bg-plum-royal text-white border-solar-gold shadow-sm dark:bg-solar-gold dark:text-plum-deep'
                        : 'opaline-glass hover:bg-plum-soft/65 dark:hover:bg-white/10 text-zinc-800 dark:text-zinc-200 border-plum-border dark:border-white/12'
                    }`}
                  >
                    <span aria-hidden="true">{scholar.avatarEmoji}</span>
                    <span>{scholar.nameAr}</span>
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded-full tabular-nums ${
                        isSelected
                          ? 'bg-solar-gold text-plum-deep dark:bg-plum-deep dark:text-solar-gold font-bold'
                          : 'bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-zinc-300'
                      }`}
                    >
                      {seriesCount}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4 rounded-[24px] opaline-glass text-zinc-950 dark:text-white border border-plum-border dark:border-white/12 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-plum-royal text-solar-gold flex items-center justify-center text-2xl shrink-0 shadow-xs border border-solar-gold/40">
                  <span aria-hidden="true">{currentScholar.avatarEmoji}</span>
                </div>
                <div className="flex-1 min-w-0 space-y-0.5">
                  <h3 className="text-sm sm:text-base font-bold text-zinc-950 dark:text-white leading-[1.6]">
                    {currentScholar.nameAr}
                  </h3>
                  <p className="text-[11px] text-plum-royal dark:text-solar-gold font-bold leading-relaxed">
                    {currentScholar.specialityAr}
                  </p>
                </div>
              </div>
              <span className="self-start sm:self-center text-[11px] px-3 py-1 rounded-full bg-solar-gold-soft dark:bg-amber-950/50 text-solar-gold-ink dark:text-amber-200 border border-solar-gold/35 font-bold shrink-0 tabular-nums">
                {scholarSeriesList.length} {isAr ? 'سلاسل كاملة' : 'Series'}
              </span>
            </div>
            <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed font-medium">
              {currentScholar.descriptionAr}
            </p>
          </div>

          <div className="space-y-2.5">
            {scholarSeriesList.length === 0 ? (
              <div className="text-center py-10 rounded-[22px] opaline-glass text-zinc-500 text-xs font-bold">
                {isAr
                  ? 'لا توجد سلاسل مسجلة حالياً لهذا الشيخ'
                  : 'No series available for this scholar currently'}
              </div>
            ) : (
              scholarSeriesList.map((series) => {
                const isExpanded = expandedSeriesId === series.id;

                return (
                  <div
                    key={series.id}
                    className="rounded-[22px] border border-plum-border dark:border-white/12 opaline-glass overflow-hidden text-start transition-all"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      aria-expanded={isExpanded}
                      onClick={() => {
                        soundSynth.playTactileClick();
                        setExpandedSeriesId(isExpanded ? null : series.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          soundSynth.playTactileClick();
                          setExpandedSeriesId(isExpanded ? null : series.id);
                        }
                      }}
                      className="p-3.5 flex items-center justify-between gap-2.5 cursor-pointer hover:bg-plum-soft/40 dark:hover:bg-white/5 transition-colors min-h-11"
                    >
                      <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-solar-gold border border-plum-border dark:border-white/15 flex items-center justify-center text-lg shrink-0 font-bold">
                          <span aria-hidden="true">{series.icon}</span>
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <h4 className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white leading-[1.6]">
                            {series.titleAr}
                          </h4>
                          <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-zinc-600 dark:text-zinc-400">
                            <span className="text-emerald-jewel dark:text-emerald-300 font-bold">
                              {series.badgeAr}
                            </span>
                            <span aria-hidden="true" className="opacity-45">•</span>
                            <span className="font-bold tabular-nums">
                              {series.episodes.length} {isAr ? 'مجالس صوتية' : 'Episodes'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="min-w-11 min-h-11 rounded-full bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-solar-gold border border-plum-border dark:border-white/15 flex items-center justify-center shrink-0">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="px-3.5 pb-3.5 space-y-2.5 border-t border-plum-border/80 dark:border-white/10 pt-3 bg-opaline-canvas/65 dark:bg-zinc-950/55">
                        <p className="text-xs text-zinc-700 dark:text-zinc-300 px-0.5 leading-relaxed font-medium">
                          {series.descriptionAr}
                        </p>

                        {/* Series Playback Mode Control Bar: Whole Series vs Single Lesson Only */}
                        <div className="p-2.5 rounded-2xl opaline-glass border border-plum-border dark:border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                soundSynth.playTactileClick();
                                haptic.vibrateMedium();
                                gymFaithAudio.setSeriesPlayMode('all');
                                if (series.episodes[0]) {
                                  handlePlayScholarEpisode(series, series.episodes[0]);
                                }
                                onRewardToast?.(
                                  isAr
                                    ? `بدأ تشغيل السلسلة كاملة بالتتابع: ${series.titleAr}`
                                    : `Playing full series: ${series.titleEn}`
                                );
                              }}
                              className="min-h-11 px-3.5 rounded-xl bg-plum-royal hover:bg-plum-deep text-white dark:bg-solar-gold dark:text-plum-deep text-[11px] font-bold cursor-pointer shadow-2xs inline-flex items-center gap-1.5"
                            >
                              <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                              <span>{isAr ? 'تشغيل السلسلة كاملة' : 'Play Full Series'}</span>
                            </button>

                            {series.episodes[0] && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  soundSynth.playTactileClick();
                                  haptic.vibrateLight();
                                  gymFaithAudio.setSeriesPlayMode('single');
                                  const targetEp =
                                    series.episodes.find(
                                      (ep) =>
                                        audioState.currentSeriesId === series.id &&
                                        audioState.currentEpisodeId === ep.id
                                    ) || series.episodes[0];
                                  handlePlayScholarEpisode(series, targetEp);
                                  onRewardToast?.(
                                    isAr
                                      ? `تشغيل هذا الدرس فقط (يتوقف بعد انتهائه): ${targetEp.titleAr}`
                                      : `Playing single lesson only: ${targetEp.titleEn}`
                                  );
                                }}
                                className="min-h-11 px-3.5 rounded-xl bg-white dark:bg-zinc-900 hover:bg-plum-soft/65 dark:hover:bg-white/10 text-zinc-900 dark:text-zinc-100 border border-plum-border dark:border-white/12 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1.5"
                              >
                                <Target className="w-3.5 h-3.5 text-emerald-jewel dark:text-emerald-400 shrink-0" aria-hidden="true" />
                                <span>{isAr ? 'الدرس الحالي فقط' : 'This Lesson Only'}</span>
                              </button>
                            )}
                          </div>

                          <div className="inline-flex items-center self-start sm:self-center rounded-xl bg-plum-soft/80 dark:bg-white/10 p-1 border border-plum-border dark:border-white/12 gap-0.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                soundSynth.playTactileClick();
                                gymFaithAudio.setSeriesPlayMode('all');
                                onRewardToast?.(
                                  isAr
                                    ? 'وضع السلسلة: استماع متتابع لجميع دروس السلسلة'
                                    : 'Series Mode: Play All Continuously'
                                );
                              }}
                              className={`min-h-9 touch-target-y px-2.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all inline-flex items-center gap-1 ${
                                audioState.seriesPlayMode === 'all'
                                  ? 'bg-emerald-jewel text-white shadow-2xs'
                                  : 'text-zinc-700 dark:text-zinc-300'
                              }`}
                            >
                              <Repeat className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{isAr ? 'متتابع' : 'All'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                soundSynth.playTactileClick();
                                gymFaithAudio.setSeriesPlayMode('single');
                                onRewardToast?.(
                                  isAr
                                    ? 'وضع السلسلة: سماع الدرس المختار فقط دون انتقال تلقائي'
                                    : 'Series Mode: Single Lesson Only'
                                );
                              }}
                              className={`min-h-9 touch-target-y px-2.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all inline-flex items-center gap-1 ${
                                audioState.seriesPlayMode === 'single'
                                  ? 'bg-solar-gold text-plum-deep shadow-2xs'
                                  : 'text-zinc-700 dark:text-zinc-300'
                              }`}
                            >
                              <Target className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{isAr ? 'درس واحد' : 'Single'}</span>
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2 pt-1">
                          {series.episodes.map((ep, epIdx) => {
                            const isEpSelected =
                              audioState.currentSeriesId === series.id &&
                              audioState.currentEpisodeId === ep.id;
                            const isEpPlaying = isEpSelected && audioState.isPlaying;

                            return (
                              <div
                                key={ep.id}
                                onClick={() => handlePlayScholarEpisode(series, ep)}
                                className={`p-3 rounded-[22px] border flex items-start sm:items-center justify-between gap-2.5 cursor-pointer transition-all ${
                                  isEpSelected
                                    ? 'plum-cockpit text-white border-solar-gold/80 ring-2 ring-solar-gold/25'
                                    : 'opaline-glass hover:border-plum-royal/50 border-plum-border dark:border-white/12 text-zinc-900 dark:text-zinc-100'
                                }`}
                              >
                                <div className="flex items-start sm:items-center gap-2.5 flex-1 min-w-0">
                                  <div
                                    className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 tabular-nums ${
                                      isEpSelected
                                        ? 'bg-solar-gold text-plum-deep'
                                        : 'bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-solar-gold border border-plum-border dark:border-white/15'
                                    }`}
                                  >
                                    {isEpSelected && audioState.isLoading ? (
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : isEpPlaying ? (
                                      <Pause className="w-4 h-4 fill-current" />
                                    ) : (
                                      <span>{epIdx + 1}</span>
                                    )}
                                  </div>

                                  <div className="flex-1 min-w-0 space-y-1">
                                    <div
                                      className={`text-xs sm:text-sm font-bold leading-[1.6] ${
                                        isEpSelected
                                          ? 'text-white'
                                          : 'text-zinc-950 dark:text-white'
                                      }`}
                                    >
                                      {ep.titleAr}
                                    </div>
                                    <div
                                      className={`flex items-center gap-1.5 flex-wrap text-[11px] ${
                                        isEpSelected
                                          ? 'text-white/80'
                                          : 'text-zinc-600 dark:text-zinc-400'
                                      }`}
                                    >
                                      <span
                                        className={`font-mono font-bold tabular-nums shrink-0 ${
                                          isEpSelected
                                            ? 'text-solar-gold'
                                            : 'text-emerald-jewel dark:text-emerald-300'
                                        }`}
                                      >
                                        <bdi dir="ltr">
                                          <SanctuaryTrackDurationText
                                            isActive={isEpSelected}
                                            fallback={ep.durationFormatted}
                                          />
                                        </bdi>
                                      </span>
                                      {ep.summaryAr && (
                                        <>
                                          <span aria-hidden="true" className="opacity-45">•</span>
                                          <span className="leading-relaxed line-clamp-2">
                                            {ep.summaryAr}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  aria-label={
                                    isEpPlaying
                                      ? isAr
                                        ? 'إيقاف مؤقت'
                                        : 'Pause'
                                      : isAr
                                      ? 'تشغيل الدرس'
                                      : 'Play lesson'
                                  }
                                  className={`min-w-11 min-h-11 rounded-full shrink-0 flex items-center justify-center transition-transform active:scale-[0.97] cursor-pointer ${
                                    isEpSelected
                                      ? 'bg-solar-gold text-plum-deep shadow-sm'
                                      : 'bg-plum-royal hover:bg-plum-deep text-white dark:bg-solar-gold dark:text-plum-deep'
                                  }`}
                                >
                                  {isEpSelected && audioState.isLoading ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : isEpPlaying ? (
                                    <Pause className="w-4 h-4 fill-current" />
                                  ) : (
                                    <Play className="w-4 h-4 fill-current ms-0.5" />
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 5. Unified Collapsible Bottom Studio Dock — Edition 3 Plum Cockpit with Solar Gold CTA */}
      {hasActiveStudioDeck && (
        <div
          ref={studioDockRef}
          className="absolute bottom-2.5 inset-x-3 sm:inset-x-4 plum-cockpit text-white rounded-[24px] p-2.5 sm:p-3 flex flex-col gap-1.5 z-30 overflow-hidden transform-gpu"
        >
          {/* Thin Live Solar Gold Progress Ribbon along the top edge when collapsed */}
          {!isBottomDeckExpanded && <SanctuaryCollapsedProgressRibbon />}

          {/* Error Banner if Stream Failed */}
          {audioState.hasError && audioState.errorMessage && (
            <div className="px-2.5 py-1 rounded-xl bg-rose-500/20 text-rose-100 border border-rose-400/40 text-[11px] font-bold flex items-center justify-between gap-2">
              <span className="truncate">{audioState.errorMessage}</span>
              <button
                type="button"
                onClick={() => gymFaithAudio.togglePlay()}
                className="px-2.5 py-0.5 rounded-full bg-rose-500 text-white text-[11px] font-bold shrink-0 cursor-pointer"
              >
                {isAr ? 'إعادة' : 'Retry'}
              </button>
            </div>
          )}

          {/* Expandable Scrubber + Semantic Chapter Milestones + Studio Utility & Queue Tray */}
          {isBottomDeckExpanded && (
            <div className="space-y-2 pt-0.5 pb-1.5 border-b border-white/12">
              <SanctuaryExpandedScrubber
                allCombinedTracks={allCombinedTracks}
                playingTrackId={playingTrackId}
                currentTitleAr={audioState.currentTitleAr}
                isAr={isAr}
                onRewardToast={onRewardToast}
              />

              {/* Secondary Studio Utility Tray (De-crowds primary mobile bar!) */}
              <div className="flex items-center justify-between gap-1.5 px-1 flex-wrap" dir="rtl">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={handleSpeedCycle}
                    className="min-h-9 touch-target-y px-2.5 rounded-full bg-solar-gold/20 hover:bg-solar-gold/30 text-solar-gold font-mono text-[11px] font-bold border border-solar-gold/40 cursor-pointer tabular-nums inline-flex items-center gap-1"
                  >
                    <Zap className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{audioState.playbackRate}x</span>
                  </button>

                  {/* Series vs Single Lesson Mode Toggle right inside the player dock */}
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      const nextMode = gymFaithAudio.toggleSeriesPlayMode();
                      onRewardToast?.(
                        nextMode === 'all'
                          ? 'وضع التشغيل: السلسلة كاملة (ينتقل للدرس التالي تلقائياً)'
                          : 'وضع التشغيل: هذا الدرس فقط (يتوقف عند انتهاء الدرس الحالي)'
                      );
                    }}
                    className={`min-h-9 touch-target-y px-2.5 rounded-full text-[11px] font-bold border cursor-pointer transition-colors inline-flex items-center gap-1 ${
                      audioState.seriesPlayMode === 'all'
                        ? 'bg-emerald-jewel/40 text-emerald-200 border-emerald-400/40'
                        : 'bg-solar-gold text-plum-deep border-solar-gold'
                    }`}
                    title="اختر بين تشغيل السلسلة كاملة بالتتابع أو هذا الدرس فقط"
                  >
                    {audioState.seriesPlayMode === 'all' ? (
                      <><Repeat className="w-3 h-3 shrink-0" aria-hidden="true" /><span>{isAr ? 'السلسلة كاملة' : 'All Series'}</span></>
                    ) : (
                      <><Target className="w-3 h-3 shrink-0" aria-hidden="true" /><span>{isAr ? 'هذا الدرس فقط' : 'Single'}</span></>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => gymFaithAudio.seekBy(15)}
                    className="min-h-9 touch-target-y px-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/15 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                  >
                    <span>+15s</span>
                    <FastForward className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </button>

                  {audioState.mediaType === 'youtube' && audioState.youtubeVideoId && (
                    <button
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        haptic.vibrateLight();
                        gymFaithAudio.toggleAudioOnlyMode();
                      }}
                      className="min-h-9 touch-target-y px-2.5 rounded-full bg-white/10 hover:bg-white/20 text-solar-gold border border-solar-gold/35 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {audioState.isAudioOnlyMode ? (
                        <>
                          <Tv className="w-3 h-3 text-solar-gold" />
                          <span>{isAr ? 'إظهار الفيديو' : 'Video'}</span>
                        </>
                      ) : (
                        <>
                          <Headphones className="w-3 h-3 text-emerald-300" />
                          <span>{isAr ? 'صوت فقط' : 'Audio'}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handlePlayNextInQueue()}
                    className="min-h-9 touch-target-y px-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold cursor-pointer border border-white/20 inline-flex items-center gap-1"
                  >
                    <SkipForward className="w-3 h-3 rtl:-scale-x-100 shrink-0" aria-hidden="true" />
                    <span>{isAr ? 'التالي' : 'Next'} {upNextQueueIds.length > 0 ? `(${upNextQueueIds.length})` : ''}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      setIsZenModeOpen(true);
                    }}
                    className="min-h-9 touch-target-y px-2.5 rounded-full bg-emerald-jewel hover:bg-emerald-800 text-white border border-solar-gold/40 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3 text-solar-gold shrink-0" aria-hidden="true" />
                    <span>{isAr ? 'خلوة التدبر' : 'Zen Mode'}</span>
                  </button>
                </div>
              </div>

              {/* 🚗 Smart Up-Next Queue Strip when tracks are queued */}
              {upNextQueueIds.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-fade-end px-1 pt-0.5" dir="rtl">
                  <span className="text-[11px] font-bold text-solar-gold shrink-0">
                    🚗 طابور المجلس التلقائي:
                  </span>
                  {upNextQueueIds.map((qid, idx) => {
                    const qTrack = allCombinedTracks.find((t) => t.id === qid);
                    if (!qTrack) return null;
                    return (
                      <span
                        key={qid}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-white border border-white/15 text-[11px] font-bold shrink-0"
                      >
                        <span>
                          {idx + 1}. {qTrack.titleAr}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleQueueTrack(qid)}
                          className="text-rose-300 hover:text-rose-100 font-bold ms-0.5 cursor-pointer"
                        >
                          ✕
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Sleek Ergonomic Primary Transport Row (Uncrowded 360px Mobile Layout) */}
          <div className="flex items-center justify-between gap-2">
            <div
              onClick={() => setIsBottomDeckExpanded((prev) => !prev)}
              className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-white/12 text-solar-gold flex items-center justify-center shrink-0 border border-solar-gold/35 relative overflow-hidden">
                {audioState.isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : audioState.isPlaying ? (
                  <div className="flex items-end gap-[2px] h-3.5">
                    {[6, 12, 8, 13].map((h, idx) => (
                      <span
                        key={idx}
                        className="w-[2px] rounded-full bg-solar-gold wave-bar wave-bar-play"
                        style={{ height: `${h}px`, '--d': `${0.5 + idx * 0.08}s` } as React.CSSProperties}
                      />
                    ))}
                  </div>
                ) : (
                  <Volume2 className="w-4 h-4 stroke-[2.2]" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] sm:text-xs font-bold text-white truncate">
                  {audioState.currentTitleAr || (isAr ? 'مقطع صوتي' : 'Audio Track')}
                </p>
                <div className="flex items-center gap-1.5 text-[11px] text-white/75 font-bold min-w-0">
                  <span className="truncate min-w-0">
                    {audioState.currentSheikhAr || (isAr ? 'مَسمَع مضمار' : 'Masma‘ Audio')}
                  </span>
                  <SanctuaryDeckTimeLabel />
                  {audioState.mode === 'series' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        soundSynth.playTactileClick();
                        const nextMode = gymFaithAudio.toggleSeriesPlayMode();
                        onRewardToast?.(
                          nextMode === 'all'
                            ? 'وضع التشغيل: السلسلة كاملة بالتتابع'
                            : 'وضع التشغيل: هذا الدرس فقط'
                        );
                      }}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 cursor-pointer border inline-flex items-center gap-1 ${
                        audioState.seriesPlayMode === 'all'
                          ? 'bg-emerald-jewel/50 text-emerald-100 border-emerald-400/40'
                          : 'bg-solar-gold text-plum-deep border-solar-gold'
                      }`}
                      title="تبديل بين تشغيل السلسلة كاملة أو هذا الدرس فقط"
                    >
                      {audioState.seriesPlayMode === 'all' ? (isAr ? 'السلسلة' : 'All') : (isAr ? 'درس واحد' : 'One')}
                    </button>
                  )}
                  {upNextQueueIds.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-white/15 text-solar-gold text-[11px] font-bold shrink-0 tabular-nums">
                      +{upNextQueueIds.length}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Clean Primary Studio Transport Controls */}
            <div dir="ltr" className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => gymFaithAudio.seekBy(-15)}
                aria-label={isAr ? 'تأخير 15 ثانية' : 'Rewind 15s'}
                className="touch-target w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center cursor-pointer"
                title="-15s"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => gymFaithAudio.togglePlay()}
                aria-label={audioState.isPlaying ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'تشغيل' : 'Play')}
                className="w-11 h-11 rounded-full bg-solar-gold hover:bg-amber-400 text-plum-deep flex items-center justify-center shadow-md active:scale-[0.97] transition-transform cursor-pointer"
              >
                {audioState.isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : audioState.isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current pl-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleOneTapGoldenBookmark()}
                aria-label={isAr ? 'ختم اللحظة الذهبية' : 'Bookmark moment'}
                className="touch-target min-w-9 h-9 px-2.5 rounded-full bg-white/10 hover:bg-white/20 text-solar-gold border border-solar-gold/35 text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1"
                title={isAr ? 'ختم اللحظة الذهبية بضغطة واحدة' : '1-Tap Golden Timestamp Bookmark'}
              >
                <Bookmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden min-[420px]:inline">{isAr ? 'ختم' : 'Mark'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  setIsBottomDeckExpanded((prev) => !prev);
                }}
                aria-label={isBottomDeckExpanded ? (isAr ? 'تصغير الشريط' : 'Collapse dock') : (isAr ? 'توسيع الشريط' : 'Expand dock')}
                className="touch-target w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center cursor-pointer"
                title={isBottomDeckExpanded ? 'تصغير الشريط' : 'إظهار فصول المجلس وأدوات الاستوديو'}
              >
                {isBottomDeckExpanded ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronUp className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  gymFaithAudio.stop();
                  setPlayingTrackId(null);
                  setIsDeckStopped(true);
                }}
                aria-label={isAr ? 'إيقاف الصوت' : 'Stop Audio'}
                className="touch-target w-8 h-8 rounded-full text-white/70 hover:text-rose-200 hover:bg-rose-500/25 flex items-center justify-center cursor-pointer"
                title={isAr ? 'إيقاف' : 'Stop'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* Full-Screen Edition 3 Plum Deep Zen Contemplation Mode (وضع خلوة التدبر والتركيز العميق) */}
            {isZenModeOpen && (
              <div
                role="dialog"
                aria-modal="true"
                className="fixed inset-0 z-[90] flex flex-col items-center justify-between px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] bg-gradient-to-b from-plum-deep via-plum-royal to-plum-night text-white animate-in fade-in duration-200 overflow-y-auto"
              >
          <div className="pointer-events-none absolute inset-0 bg-islamic-pattern opacity-10" />

          {/* Top Bar */}
          <div className="w-full max-w-md flex items-center justify-between gap-2 relative z-10 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-solar-gold/20 border border-solar-gold/45 text-solar-gold text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'خلوة التدبر' : 'Zen Sanctuary'}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  setIsDrivingHudMode((prev) => !prev);
                }}
                className={`min-h-11 px-3.5 rounded-full text-xs font-bold border cursor-pointer transition-all inline-flex items-center gap-1.5 ${
                  isDrivingHudMode
                    ? 'bg-solar-gold text-plum-deep border-solar-gold shadow-md'
                    : 'bg-white/12 hover:bg-white/20 text-white border-white/25'
                }`}
              >
                <Car className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isDrivingHudMode ? (isAr ? 'وضع الخلوة' : 'Zen View') : (isAr ? 'وضع القيادة' : 'Driving HUD')}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsDrivingHudMode(false);
                setIsZenModeOpen(false);
              }}
              className="min-h-11 px-3.5 rounded-full bg-white/12 hover:bg-white/20 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 border border-white/20"
            >
              <span>{isAr ? 'العودة للاستوديو' : 'Exit Zen'}</span>
              <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>

          {/* Center Breathing Mamluk Shamsa Mandala OR Giant Hands-Free Driving HUD */}
          {isDrivingHudMode ? (
            <div className="my-auto py-3 flex flex-col items-center text-center max-w-md w-full space-y-4 relative z-10">
              <div className="w-full p-4 rounded-3xl bg-black/30 border border-solar-gold/35 space-y-1">
                <span className="text-xs font-bold text-solar-gold block">
                  {audioState.currentSheikhAr || (isAr ? 'وضع القيادة والسعي الآمن' : 'Safe Driving Mode')}
                </span>
                <h3 className="text-lg sm:text-xl font-bold text-white leading-[1.6] line-clamp-2">
                  {audioState.currentTitleAr || (isAr ? 'اختر مجلساً للبدء' : 'Choose a session')}
                </h3>
                <SanctuaryDrivingTimeLabel />
              </div>

              {/* Giant 2x2 Hands-Free Tactile Grid for Safe Eyes-Free Operation */}
              <div className="w-full grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    gymFaithAudio.togglePlay();
                  }}
                  className="min-h-[104px] rounded-3xl bg-solar-gold hover:bg-amber-400 text-plum-deep font-bold flex flex-col items-center justify-center gap-1.5 shadow-xl cursor-pointer active:scale-[0.97] transition-transform"
                >
                  {audioState.isPlaying ? (
                    <Pause className="w-7 h-7 fill-current" aria-hidden="true" />
                  ) : (
                    <Play className="w-7 h-7 fill-current" aria-hidden="true" />
                  )}
                  <span className="text-sm font-bold">
                    {audioState.isPlaying ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'تشغيل المجلس' : 'Play')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOneTapGoldenBookmark()}
                  className="min-h-[104px] rounded-3xl bg-emerald-jewel hover:bg-emerald-800 text-white border border-emerald-400/40 font-bold flex flex-col items-center justify-center gap-1.5 shadow-xl cursor-pointer active:scale-[0.97] transition-transform"
                >
                  <Bookmark className="w-7 h-7" aria-hidden="true" />
                  <span className="text-sm font-bold">{isAr ? 'ختم اللحظة الذهبية' : 'Bookmark'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    const { currentTime, duration } = gymFaithAudio.getProgress();
                    if (duration > 0) {
                      gymFaithAudio.seekTo(Math.max(0, currentTime - 15));
                    }
                  }}
                  className="min-h-[88px] rounded-3xl bg-white/12 hover:bg-white/20 border border-white/25 text-white font-bold flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-[0.97] transition-transform"
                >
                  <Rewind className="w-6 h-6" aria-hidden="true" />
                  <span className="text-xs text-solar-gold font-mono">-15s</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    const { currentTime, duration } = gymFaithAudio.getProgress();
                    if (upNextQueueIds.length > 0) {
                      handlePlayNextInQueue();
                    } else if (duration > 0) {
                      gymFaithAudio.seekTo(Math.min(duration, currentTime + 30));
                    }
                  }}
                  className="min-h-[88px] rounded-3xl bg-white/12 hover:bg-white/20 border border-white/25 text-white font-bold flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-[0.97] transition-transform"
                >
                  {upNextQueueIds.length > 0 ? (
                    <SkipForward className="w-6 h-6 rtl:-scale-x-100" aria-hidden="true" />
                  ) : (
                    <FastForward className="w-6 h-6" aria-hidden="true" />
                  )}
                  <span className="text-xs text-solar-gold font-mono">
                    {upNextQueueIds.length > 0 ? (isAr ? 'التالي بالطابور' : 'Next in Queue') : '+30s'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="my-auto py-4 flex flex-col items-center text-center max-w-md w-full space-y-4 relative z-10">
              <div className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center">
                <span className="pointer-events-none absolute -inset-3 rounded-full border-2 border-solar-gold/35 animate-ping opacity-30" />
                <span className="pointer-events-none absolute -inset-1.5 rounded-full border border-emerald-400/45 animate-pulse" />
                <svg
                  viewBox="0 0 100 100"
                  className={`w-full h-full drop-shadow-[0_14px_35px_rgba(212,155,53,0.3)] ${
                    audioState.isPlaying ? 'animate-[spin_14s_linear_infinite]' : ''
                  }`}
                >
                  <circle cx="50" cy="50" r="48" fill="#2a1633" stroke="#d49b35" strokeWidth="2.5" />
                  <circle cx="50" cy="50" r="39" fill="none" stroke="#fbf3e2" strokeWidth="0.9" strokeDasharray="4 3" opacity="0.65" />
                  <rect x="24" y="24" width="52" height="52" rx="5" fill="none" stroke="#d49b35" strokeWidth="1.6" />
                  <rect x="24" y="24" width="52" height="52" rx="5" fill="none" stroke="#d49b35" strokeWidth="1.6" transform="rotate(45 50 50)" />
                  <circle cx="50" cy="50" r="16" fill="#fbf3e2" stroke="#d49b35" strokeWidth="2.5" />
                </svg>
                <button
                  type="button"
                  onClick={() => gymFaithAudio.togglePlay()}
                  aria-label={audioState.isPlaying ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'تشغيل' : 'Play')}
                  className="absolute inset-0 flex items-center justify-center text-plum-deep cursor-pointer"
                >
                  {audioState.isPlaying ? (
                    <Pause className="w-6 h-6 fill-current" />
                  ) : (
                    <Play className="w-6 h-6 fill-current ms-0.5" />
                  )}
                </button>
              </div>

              <div className="space-y-1 px-2">
                <span className="text-xs font-bold text-solar-gold block">
                  {audioState.currentSheikhAr || (isAr ? 'مَسمَع مضمار' : 'Masma‘ Sanctuary')}
                </span>
                <h3 className="text-base sm:text-lg font-bold text-white leading-[1.65]">
                  {audioState.currentTitleAr || (isAr ? 'اختر مجلساً للبدء' : 'Choose a session')}
                </h3>
              </div>

              {/* Ambient Nature Soundscape Selector inside Zen Mode */}
              <div className="flex items-center justify-center gap-2 flex-wrap">
                {[
                  { id: 'off', label: isAr ? 'صمت الخلوة' : 'Silence', Icon: Moon },
                  { id: 'rain', label: isAr ? 'مطر السكينة' : 'Rain', Icon: CloudRain },
                  { id: 'breeze', label: isAr ? 'نسيم الفجر' : 'Breeze', Icon: Wind },
                  { id: 'warmth', label: isAr ? 'دفء المحراب' : 'Warmth', Icon: Flame },
                ].map((amb) => {
                  const AmbIcon = amb.Icon;
                  return (
                    <button
                      key={amb.id}
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        setAmbientMode(amb.id as any);
                      }}
                      className={`min-h-11 px-3.5 rounded-full text-xs font-bold border cursor-pointer transition-all inline-flex items-center gap-1.5 ${
                        ambientMode === amb.id
                          ? 'bg-solar-gold text-plum-deep border-solar-gold shadow-md'
                          : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                      }`}
                    >
                      <AmbIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{amb.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Scrubber & Quick Note inside Zen Mode */}
              <SanctuaryZenScrubber />
            </div>
          )}

          {/* Bottom Zen Controls */}
          <div className="w-full max-w-md flex items-center justify-between gap-2 flex-wrap relative z-10">
            <button
              type="button"
              onClick={() => handleOneTapGoldenBookmark()}
              className="flex-1 min-h-11 px-3.5 rounded-2xl bg-emerald-jewel hover:bg-emerald-800 text-white border border-emerald-400/35 text-xs font-bold cursor-pointer shadow-md inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Bookmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'ختم اللحظة' : 'Bookmark'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsZenModeOpen(false);
                const curTrack =
                  allCombinedTracks.find(
                    (t) => t.id === playingTrackId || t.titleAr === audioState.currentTitleAr
                  ) || allCombinedTracks[0];
                if (curTrack) setGemDraftTrack(curTrack);
              }}
              className="flex-1 min-h-11 px-3.5 rounded-2xl bg-solar-gold hover:bg-amber-400 text-plum-deep text-xs font-bold cursor-pointer shadow-md inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <PenLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'دوّن فائدة' : 'Add Note'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSleepModalOpen(true);
              }}
              className="min-h-11 px-3.5 rounded-2xl bg-white/12 hover:bg-white/20 text-white border border-white/25 text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Moon className="w-3.5 h-3.5 text-solar-gold shrink-0" aria-hidden="true" />
              <span>{isAr ? 'مؤقت النوم' : 'Sleep'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 🖼️ Royal Illuminated Manuscript Card Generator Modal (مُولِّد بطاقة المخطوطة المملوكية المصوّرة) */}
      {manuscriptPreviewTrack && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setManuscriptPreviewTrack(null)}
          className={`fixed inset-0 ${embeddedInPage ? 'z-[100]' : 'z-50'} flex items-center justify-center px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] bg-zinc-950/75 backdrop-blur-xs animate-in fade-in duration-150`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3"
          >
            {/* Theme Selector Pills */}
            <div className="flex items-center justify-between gap-1.5 plum-cockpit p-1.5 rounded-2xl">
              {[
                { id: 'parchment', label: isAr ? 'رقّ مذهّب' : 'Parchment' },
                { id: 'emerald', label: isAr ? 'زمرد المحراب' : 'Emerald' },
                { id: 'sapphire', label: isAr ? 'برقوق الليل' : 'Night Plum' },
              ].map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    setManuscriptTheme(th.id as 'parchment' | 'emerald' | 'sapphire');
                  }}
                  className={`flex-1 min-h-11 px-2 rounded-xl text-[11px] font-bold cursor-pointer transition-all ${
                    manuscriptTheme === th.id
                      ? 'bg-solar-gold text-plum-deep shadow-sm'
                      : 'text-white/85 hover:bg-white/10'
                  }`}
                >
                  {th.label}
                </button>
              ))}
            </div>

            {/* The Illuminated Manuscript Poster Frame */}
            <div
              className={`relative overflow-hidden rounded-[28px] p-5 border-2 shadow-2xl space-y-3.5 text-center transition-all ${
                manuscriptTheme === 'parchment'
                  ? 'bg-paper-sepia text-zinc-950 border-solar-gold'
                  : manuscriptTheme === 'emerald'
                  ? 'bg-gradient-to-b from-emerald-jewel to-plum-deep text-white border-solar-gold'
                  : 'plum-cockpit text-white border-solar-gold'
              }`}
            >
              <div className="pointer-events-none absolute inset-0 bg-islamic-pattern opacity-10" />
              <div className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-solar-gold/45" />

              {/* Top Shamsa Seal */}
              <div className="relative z-10 flex flex-col items-center gap-1">
                <span
                  className={`inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-[11px] font-bold border ${
                    manuscriptTheme === 'parchment'
                      ? 'bg-solar-gold-soft text-solar-gold-ink border-solar-gold/40'
                      : 'bg-solar-gold/20 text-solar-gold border-solar-gold/40'
                  }`}
                >
                  <Landmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isAr ? 'مخطوطة مَسمَع • مضمار' : 'Masma‘ Manuscript'}</span>
                </span>
                <h3
                  className={`text-base font-bold leading-[1.6] pt-1 ${
                    manuscriptTheme === 'parchment' ? 'text-plum-deep' : 'text-solar-gold'
                  }`}
                >
                  «{manuscriptPreviewTrack.titleAr}»
                </h3>
                <span
                  className={`text-xs font-bold ${
                    manuscriptTheme === 'parchment' ? 'text-solar-gold-ink' : 'text-emerald-300'
                  }`}
                >
                  {manuscriptPreviewTrack.sheikhAr}
                </span>
              </div>

              {/* Golden Rule Quote Box */}
              <div
                className={`relative z-10 p-3.5 rounded-2xl border text-xs font-bold leading-[1.9] ${
                  manuscriptTheme === 'parchment'
                    ? 'bg-white/85 border-solar-gold/55 text-zinc-900 shadow-xs'
                    : 'bg-black/25 border-solar-gold/35 text-white'
                }`}
              >
                {manuscriptPreviewTrack.takeawayAr || 'مجلس علمي وتزكوي مؤصل يحيي القلب ويرفع الهمة'}
              </div>

              {/* 3-Pillar Mini Summary inside Manuscript */}
              <div className="relative z-10 grid grid-cols-3 gap-1.5 text-start">
                {getTrackVisualMindMap(manuscriptPreviewTrack).map((node, idx) => (
                  <div
                    key={idx}
                    className={`p-2 rounded-xl border ${
                      manuscriptTheme === 'parchment'
                        ? 'bg-solar-gold-soft/80 border-solar-gold/40 text-zinc-900'
                        : 'bg-white/10 border-white/15 text-white'
                    }`}
                  >
                    <div
                      className={`text-[11px] font-bold mb-0.5 ${
                        manuscriptTheme === 'parchment' ? 'text-plum-royal' : 'text-solar-gold'
                      }`}
                    >
                      {node.stage}
                    </div>
                    <p className="text-[11px] leading-relaxed opacity-90 line-clamp-3">{node.text}</p>
                  </div>
                ))}
              </div>

              {/* Action Pledge Footer */}
              <div
                className={`relative z-10 p-2.5 rounded-xl text-[11px] font-bold ${
                  manuscriptTheme === 'parchment'
                    ? 'bg-plum-deep text-solar-gold'
                    : 'bg-solar-gold/20 text-solar-gold border border-solar-gold/40'
                }`}
              >
                الواجب العملي: {getTrackDailyActionPledge(manuscriptPreviewTrack)}
              </div>
            </div>

            {/* Modal Action Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  handleShareDawahCard(manuscriptPreviewTrack, e);
                  setManuscriptPreviewTrack(null);
                }}
                className="flex-1 min-h-11 px-3 rounded-2xl bg-solar-gold hover:bg-amber-400 text-plum-deep text-xs font-bold cursor-pointer shadow-lg inline-flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'نسخ ومشاركة المخطوطة' : 'Copy & Share'}</span>
              </button>
              <button
                type="button"
                onClick={() => setManuscriptPreviewTrack(null)}
                className="min-h-11 px-4 rounded-2xl bg-plum-royal hover:bg-plum-deep text-white border border-white/15 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
              >
                <span>{isAr ? 'إغلاق' : 'Close'}</span>
                <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 📜 Interactive Mamluk Academy Path Mastery Ijazah Scroll Modal (وثيقة وإجازة المسار المنهجي) */}
      {ijazahPreviewPath && (() => {
        const ijazahTracks = ijazahPreviewPath.trackIds
          .map((id) => allCombinedTracks.find((t) => t.id === id))
          .filter((t): t is MobileAudioTrack => Boolean(t));
        const doneCount = ijazahTracks.filter((t) => completedTrackIds.includes(t.id)).length;
        const totalCount = ijazahTracks.length;
        return (
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setIjazahPreviewPath(null)}
            className={`fixed inset-0 ${embeddedInPage ? 'z-[100]' : 'z-50'} flex items-center justify-center px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] bg-zinc-950/75 backdrop-blur-xs animate-in fade-in duration-150`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm space-y-3"
            >
              <div className="relative overflow-hidden rounded-[28px] p-5 border-2 border-solar-gold bg-paper-sepia text-zinc-950 shadow-2xl space-y-3.5 text-center">
                <div className="pointer-events-none absolute inset-0 bg-islamic-pattern opacity-10" />
                <div className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-solar-gold/45" />

                <div className="relative z-10 flex flex-col items-center gap-1">
                  <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-[11px] font-bold bg-plum-royal text-solar-gold border border-solar-gold/40">
                    <ScrollText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isAr ? 'وثيقة إجازة ومدارسة منهجية • مضمار' : 'Academy Certificate'}</span>
                  </span>
                  <h3 className="text-base font-bold text-plum-deep pt-1 leading-[1.6]">
                    {ijazahPreviewPath.emoji} {ijazahPreviewPath.titleAr}
                  </h3>
                  <p className="text-[11px] font-medium text-solar-gold-ink leading-relaxed">
                    {ijazahPreviewPath.subtitleAr}
                  </p>
                  <span className="px-2.5 py-0.5 rounded-full bg-solar-gold-soft border border-solar-gold/40 text-solar-gold-ink text-[11px] font-bold mt-0.5 tabular-nums">
                    {isAr ? 'نسبة الإتمام:' : 'Progress:'} {doneCount}/{totalCount} (
                    {Math.round((doneCount / Math.max(1, totalCount)) * 100)}%)
                  </span>
                </div>

                <div className="relative z-10 space-y-1.5 text-start max-h-52 overflow-y-auto pe-1">
                  {ijazahTracks.map((tr, idx) => {
                    const isDone = completedTrackIds.includes(tr.id);
                    return (
                      <div
                        key={tr.id}
                        className={`p-2.5 rounded-xl border flex items-start justify-between gap-2 ${
                          isDone
                            ? 'bg-emerald-mist border-emerald-jewel/35 text-emerald-jewel'
                            : 'bg-white/80 border-solar-gold/40 text-zinc-800'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-[11px] font-bold leading-[1.6]">
                            {idx + 1}. {tr.titleAr}
                          </div>
                          <div className="text-[11px] text-solar-gold-ink font-bold">
                            {tr.sheikhAr}
                          </div>
                        </div>
                        <span className="text-[11px] font-bold shrink-0 inline-flex items-center gap-1">
                          {isDone ? (
                            <><Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /><span>{isAr ? 'مُنجز' : 'Done'}</span></>
                          ) : (
                            <span>{isAr ? 'قيد السماع' : 'Pending'}</span>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="relative z-10 p-2.5 rounded-xl bg-plum-deep text-solar-gold text-[11px] font-bold">
                  منهج أهل السنة والجماعة • تلقي العلم للعمل والتزكية
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    soundSynth.playTactileClick();
                    const text = `وثيقة مدارسة «${ijazahPreviewPath.titleAr}» عبر مَسمَع (مضمار)\nالإنجاز المنهجي: ${doneCount}/${totalCount}\n\n${ijazahTracks
                      .map(
                        (t, i) =>
                          `${i + 1}. ${completedTrackIds.includes(t.id) ? '✅' : '▫️'} ${t.titleAr} — ${t.sheikhAr}`
                      )
                      .join('\n')}`;
                    try {
                      if (navigator.clipboard) {
                        await navigator.clipboard.writeText(text);
                        onRewardToast?.('تم نسخ وثيقة المسار المنهجي للحافظة!');
                      }
                    } catch {
                      // ignore
                    }
                    setIjazahPreviewPath(null);
                  }}
                  className="flex-1 min-h-11 px-3 rounded-2xl bg-solar-gold hover:bg-amber-400 text-plum-deep text-xs font-bold cursor-pointer shadow-lg inline-flex items-center justify-center gap-1.5"
                >
                  <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isAr ? 'نسخ ومشاركة الوثيقة' : 'Copy Certificate'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIjazahPreviewPath(null)}
                  className="min-h-11 px-4 rounded-2xl bg-plum-royal hover:bg-plum-deep text-white border border-white/15 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <span>{isAr ? 'إغلاق' : 'Close'}</span>
                  <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Sleep Timer Selection Modal (Edition 3 Opaline Plum & Solar Gold Card) */}
      {isSleepModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setIsSleepModalOpen(false)}
          className="fixed inset-0 z-[100] flex items-center justify-center px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] bg-zinc-950/65 backdrop-blur-xs animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            dir={isAr ? 'rtl' : 'ltr'}
            className="w-full max-w-xs rounded-[28px] bg-opaline-canvas dark:bg-plum-night border border-plum-border dark:border-white/15 shadow-2xl p-5 space-y-4 text-center"
          >
            <div className="w-12 h-12 rounded-2xl bg-plum-royal text-solar-gold flex items-center justify-center mx-auto shadow-sm border border-solar-gold/35">
              <Moon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white leading-[1.6]">
                {isAr ? 'مؤقت النوم الهادئ' : 'Calm Sleep Timer'}
              </h3>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1 font-medium leading-relaxed">
                {isAr
                  ? 'إيقاف تشغيل المقاطع تلقائياً بعد فترة محددة للنوم بسلام'
                  : 'Automatically pause audio after a set duration'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[15, 30, 45, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    startSleepTimer(mins * 60);
                    setIsSleepModalOpen(false);
                    onRewardToast?.(`تم ضبط مؤقت النوم على ${mins} دقيقة`);
                  }}
                  className="min-h-11 px-3 rounded-2xl opaline-glass hover:bg-plum-royal hover:text-white dark:hover:bg-solar-gold dark:hover:text-plum-deep text-zinc-900 dark:text-zinc-100 border border-plum-border dark:border-white/12 text-xs font-bold transition-all cursor-pointer tabular-nums"
                >
                  {mins} {isAr ? 'دقيقة' : 'min'}
                </button>
              ))}
            </div>

            {sleepSecondsLeft !== null && (
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  cancelSleepTimer();
                  setIsSleepModalOpen(false);
                  onRewardToast?.('تم إلغاء مؤقت النوم');
                }}
                className="w-full min-h-11 rounded-full bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-500/40 text-xs font-bold transition-all cursor-pointer"
              >
                {isAr ? 'إلغاء المؤقت' : 'Cancel Timer'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsSleepModalOpen(false)}
              className="min-h-11 px-5 rounded-full text-xs font-bold text-zinc-600 dark:text-zinc-300 hover:bg-plum-soft/60 dark:hover:bg-white/10 inline-flex items-center justify-center mx-auto cursor-pointer"
            >
              {isAr ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </div>
      )}
          </>,
          document.body
        )}
    </div>
  );
};

