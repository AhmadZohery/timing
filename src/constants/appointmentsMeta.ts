import type { ReminderCategory, ReminderRecurrence } from '../types';

export interface AppointmentCategoryMeta {
  id: ReminderCategory;
  labelAr: string;
  labelEn: string;
  emoji: string;
  cardBg: string;
  badgeBg: string;
  defaultLeadMins: number;
  smartPrepSuggestions: string[];
}

export const APPOINTMENT_CATEGORIES: AppointmentCategoryMeta[] = [
  {
    id: 'occasion',
    labelAr: 'مناسبات وهدايا',
    labelEn: 'Occasions & Gifts',
    emoji: '🎉',
    cardBg: 'bg-gradient-to-br from-rose-50/95 via-white to-amber-50/80 dark:from-rose-950/45 dark:via-zinc-900 dark:to-amber-950/35 border-rose-300/85 dark:border-rose-500/30',
    badgeBg: 'bg-rose-100 dark:bg-rose-900/50 text-rose-950 dark:text-rose-200 border-rose-300/70',
    defaultLeadMins: 1440,
    smartPrepSuggestions: [
      '🎁 هات هدية مناسبة أو بوكيه ورد',
      '🍰 خد معاك حلويات أو شوكولاتة للزيارة',
      '👔 تجهيز الملابس والمظهر قبل الموعد بوقت كافٍ',
      '🤲 استحضار نية صلة الرحم وإدخال السرور',
    ],
  },
  {
    id: 'outing',
    labelAr: 'خروجات وفسح',
    labelEn: 'Outings & Friends',
    emoji: '☕',
    cardBg: 'bg-gradient-to-br from-emerald-50/95 via-white to-teal-50/80 dark:from-emerald-950/45 dark:via-zinc-900 dark:to-teal-950/35 border-emerald-300/85 dark:border-emerald-500/30',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-950 dark:text-emerald-200 border-emerald-300/70',
    defaultLeadMins: 60,
    smartPrepSuggestions: [
      '🔋 خد معاك الباور بانك والشاحن',
      '🪪 خد معاك المحفظة والبطاقة والمفاتيح',
      '🚗 اتحرك بدري 30 دقيقة لتفادي الزحمة',
      '💧 خد معاك زجاجة مياه أو مستلزماتك الشخصية',
    ],
  },
  {
    id: 'work',
    labelAr: 'مواعيد شغل واجتماعات',
    labelEn: 'Work & Meetings',
    emoji: '💼',
    cardBg: 'bg-gradient-to-br from-indigo-50/95 via-white to-sky-50/80 dark:from-indigo-950/45 dark:via-zinc-900 dark:to-sky-950/35 border-indigo-300/85 dark:border-indigo-500/30',
    badgeBg: 'bg-indigo-100 dark:bg-indigo-900/50 text-indigo-950 dark:text-indigo-200 border-indigo-300/70',
    defaultLeadMins: 30,
    smartPrepSuggestions: [
      '💻 خد معاك اللابتوب والشاحن والنوتة',
      '📋 راجع نقاط الاجتماع والملفات المطلوبة',
      '☕ جهز مكان هادئ واختبر الصوت قبل الميتنج',
      '📇 خد معاك الكروت الشخصية أو العينات',
    ],
  },
  {
    id: 'errand',
    labelAr: 'مشاوير ومواعيد طبية',
    labelEn: 'Medical & Errands',
    emoji: '🏥',
    cardBg: 'bg-gradient-to-br from-amber-50/95 via-white to-orange-50/80 dark:from-amber-950/45 dark:via-zinc-900 dark:to-orange-950/35 border-amber-300/85 dark:border-amber-500/30',
    badgeBg: 'bg-amber-100 dark:bg-amber-900/50 text-amber-950 dark:text-amber-200 border-amber-300/70',
    defaultLeadMins: 120,
    smartPrepSuggestions: [
      '📄 خد معاك الأوراق الرسمية والبطاقة الشخصية',
      '🩺 خد معاك الروشتات والتحاليل والأشعة السابقة',
      '💵 تأكد من وجود كاش كافٍ أو الفيزا للمشوار',
      '📍 راجع اللوكيشن ومواعيد العمل قبل التحرك',
    ],
  },
  {
    id: 'family',
    labelAr: 'التزامات عائلية ومنزلية',
    labelEn: 'Family & Home',
    emoji: '👨‍👩‍👧‍👦',
    cardBg: 'bg-gradient-to-br from-purple-50/95 via-white to-pink-50/80 dark:from-purple-950/45 dark:via-zinc-900 dark:to-pink-950/35 border-purple-300/85 dark:border-purple-500/30',
    badgeBg: 'bg-purple-100 dark:bg-purple-900/50 text-purple-950 dark:text-purple-200 border-purple-300/70',
    defaultLeadMins: 180,
    smartPrepSuggestions: [
      '🛍️ هات طلبات البيت أو فاكهة في طريقك',
      '🎁 هات حاجة تفرح الأولاد أو أهل البيت',
      '📞 اتصل للاطمئنان والتأكيد قبل الموعد',
    ],
  },
];

export const QUICK_TEMPLATES = [
  {
    title: '🎂 عيد ميلاد / مناسبة خاصة',
    category: 'occasion' as ReminderCategory,
    leadMins: 1440,
    prep: ['🎁 هات هدية مناسبة أو بوكيه ورد', '🍰 خد معاك تورتة أو حلويات'],
    recurrence: 'yearly' as ReminderRecurrence,
  },
  {
    title: '🏡 عزومة / زيارة عائلية',
    category: 'occasion' as ReminderCategory,
    leadMins: 180,
    prep: ['🍰 خد معاك حلويات أو فاكهة في إيدك', '👔 تجهيز الملابس قبل الموعد'],
    recurrence: 'once' as ReminderRecurrence,
  },
  {
    title: '☕ خروجة مع الأصحاب',
    category: 'outing' as ReminderCategory,
    leadMins: 60,
    prep: ['🔋 خد معاك الباور بانك والمحفظة والمفاتيح', '🚗 اتحرك بدري 30 دقيقة'],
    recurrence: 'once' as ReminderRecurrence,
  },
  {
    title: '💼 اجتماع عمل / مقابلة مهمة',
    category: 'work' as ReminderCategory,
    leadMins: 30,
    prep: ['💻 خد معاك اللابتوب والشاحن والنوتة', '📋 راجع النقاط والملفات المطلوبة'],
    recurrence: 'once' as ReminderRecurrence,
  },
  {
    title: '🏥 موعد دكتور / مشوار مهم',
    category: 'errand' as ReminderCategory,
    leadMins: 120,
    prep: ['📄 خد معاك البطاقة والروشتات والتحاليل السابقة', '💵 تحضير الكاش المطلوب'],
    recurrence: 'once' as ReminderRecurrence,
  },
];

export const LEAD_TIME_OPTIONS = [
  { mins: 30, labelAr: 'قبلها بـ 30 دقيقة' },
  { mins: 60, labelAr: 'قبلها بساعة' },
  { mins: 180, labelAr: 'قبلها بـ 3 ساعات' },
  { mins: 1440, labelAr: 'قبلها بيوم كامل (24 ساعة)' },
  { mins: 2880, labelAr: 'قبلها بيومين (لشراء هدية)' },
];

export const SATISFACTION_PRESETS = [
  { score: 100, emoji: '😍', labelAr: 'ممتاز ومبهج (100%)', color: 'bg-emerald-600 text-white border-emerald-700' },
  { score: 85, emoji: '😊', labelAr: 'راضٍ جداً (85%)', color: 'bg-teal-600 text-white border-teal-700' },
  { score: 65, emoji: '🙂', labelAr: 'مقبول (65%)', color: 'bg-amber-500 text-white border-amber-600' },
  { score: 35, emoji: '😕', labelAr: 'مرهق / غير مرضٍ (35%)', color: 'bg-rose-600 text-white border-rose-700' },
];

export function getCategoryMeta(cat: ReminderCategory): AppointmentCategoryMeta {
  return (
    APPOINTMENT_CATEGORIES.find((c) => c.id === cat) ||
    APPOINTMENT_CATEGORIES[1]
  );
}

/**
 * Automatically detects smart pre-appointment prep items (like buying a gift or taking items)
 * based on Arabic keywords in the title.
 */
export function detectSmartPrepFromTitle(title: string, category: ReminderCategory): {
  suggestedCategory: ReminderCategory;
  suggestedPrep: string[];
  suggestedLeadMins: number;
} {
  const t = title.trim();
  if (/عيد ميلاد|فرح|خطوب|زفاف|هدي[ةه]|مناسب|ذكرى|تخرج|سبوع|عقيق/i.test(t)) {
    return {
      suggestedCategory: 'occasion',
      suggestedPrep: ['🎁 هات هدية مناسبة أو بوكيه ورد', '👔 تجهيز الملابس قبل الموعد بوقت كافٍ'],
      suggestedLeadMins: 1440,
    };
  }
  if (/عزوم|زيار|عائلي|خالت|عمت|أهل|والد|إفطار|عشاء عائلي/i.test(t)) {
    return {
      suggestedCategory: 'occasion',
      suggestedPrep: ['🍰 خد معاك حلويات أو فاكهة في الزيارة', '🤲 استحضار نية صلة الرحم'],
      suggestedLeadMins: 180,
    };
  }
  if (/خروج|فسح|قهو|كافيه|ماتش|سفر|رحل|تمشي|غداء|عشاء|أصحاب|شباب/i.test(t)) {
    return {
      suggestedCategory: 'outing',
      suggestedPrep: ['🔋 خد معاك الباور بانك والمحفظة والمفاتيح', '🚗 اتحرك بدري 30 دقيقة لتجنب الزحمة'],
      suggestedLeadMins: 60,
    };
  }
  if (/اجتماع|ميتنج|شغل|عمل|انترفيو|مقابل|عميل|مشروع|تسليم|كورس/i.test(t)) {
    return {
      suggestedCategory: 'work',
      suggestedPrep: ['💻 خد معاك اللابتوب والشاحن والنوتة', '📋 راجع نقاط الاجتماع والملفات قبل البدء'],
      suggestedLeadMins: 30,
    };
  }
  if (/دكتور|طبيب|مستشف|عياد|أسنان|تحاليل|بنك|شهر عقاري|مرور|صيان|مشوار/i.test(t)) {
    return {
      suggestedCategory: 'errand',
      suggestedPrep: ['📄 خد معاك الأوراق المطلوبة والبطاقة والروشتات السابقة', '💵 تأكد من وجود كاش كافٍ'],
      suggestedLeadMins: 120,
    };
  }

  const meta = getCategoryMeta(category);
  return {
    suggestedCategory: category,
    suggestedPrep: meta.smartPrepSuggestions.slice(0, 2),
    suggestedLeadMins: meta.defaultLeadMins,
  };
}
