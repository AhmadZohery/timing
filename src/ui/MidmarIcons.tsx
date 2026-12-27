import React from 'react';

export interface MidmarIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  className?: string;
}

const baseProps = (size: number, className: string, rest: React.SVGProps<SVGSVGElement>) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  className,
  ...rest,
});

/** 1. اليوم (Today) — Rising sun rays above horizon */
export const MidmarTodayIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <path d="M7 16a5 5 0 0 1 10 0Z" fill="currentColor" fillOpacity={0.22} stroke="none" />
    <path d="M4 16h16" />
    <path d="M7 16a5 5 0 0 1 10 0" />
    <path d="M12 6v2M6.3 8.3l1.4 1.4M17.7 8.3l-1.4 1.4M4 12h1.5M18.5 12H20" />
    <path d="M8 19.5h8" strokeOpacity={0.55} />
  </svg>
);

/** 2. المحراب (Mihrab) — Pointed Islamic arch enclosing an 8-point star */
export const MidmarMihrabIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <path d="M5 20V11c0-3.2 2.9-5.8 7-7.5 4.1 1.7 7 4.3 7 7.5v9Z" fill="currentColor" fillOpacity={0.2} stroke="none" />
    <path d="M5 20V11c0-3.2 2.9-5.8 7-7.5 4.1 1.7 7 4.3 7 7.5v9H5Z" />
    <path d="M12 9.5l1.1 2.2 2.4.4-1.7 1.7.4 2.4L12 15l-2.2 1.2.4-2.4-1.7-1.7 2.4-.4L12 9.5Z" fill="currentColor" fillOpacity={0.35} />
  </svg>
);

/** 3. العمل (Work) — Clean sculpted executive briefcase */
export const MidmarWorkIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <rect x="3.5" y="7.5" width="17" height="12" rx="3" fill="currentColor" fillOpacity={0.2} stroke="none" />
    <rect x="3.5" y="7.5" width="17" height="12" rx="3" />
    <path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5" />
    <path d="M3.5 12.5h17" strokeOpacity={0.65} />
    <path d="M11 12.5h2v1.5h-2z" fill="currentColor" />
  </svg>
);

/** 4. المزيد (More) — 4 tactile squircle bento tiles */
export const MidmarMoreIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="2" fill="currentColor" fillOpacity={0.25} />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="2" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="2" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" fill="currentColor" fillOpacity={0.25} />
  </svg>
);

/** 5. القرآن (Qur'an) — Open mushaf on subtle stand */
export const MidmarQuranIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <path d="M12 6.5c-2.2-1.4-5.2-1.5-8-.5v11.5c2.8-1 5.8-.9 8 .5 2.2-1.4 5.2-1.5 8-.5V6c-2.8-1-5.8-.9-8 .5Z" fill="currentColor" fillOpacity={0.2} stroke="none" />
    <path d="M12 6.5c-2.2-1.4-5.2-1.5-8-.5v11.5c2.8-1 5.8-.9 8 .5 2.2-1.4 5.2-1.5 8-.5V6c-2.8-1-5.8-.9-8 .5Z" />
    <path d="M12 6.5V18" />
    <path d="M7.5 19.5h9" strokeOpacity={0.65} />
  </svg>
);

/** 6. الأذكار (Adhkar) — Rosette tasbih ring */
export const MidmarAdhkarIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <circle cx="12" cy="12" r="7" fill="currentColor" fillOpacity={0.18} />
    <circle cx="12" cy="5" r="1.4" fill="currentColor" />
    <circle cx="12" cy="19" r="1.4" fill="currentColor" />
    <circle cx="5" cy="12" r="1.4" fill="currentColor" />
    <circle cx="19" cy="12" r="1.4" fill="currentColor" />
  </svg>
);

/** 7. مَسمَع (Masma‘ Audio) — Sound waves inside a sanctuary arch */
export const MidmarMasmaIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <path d="M5 19.5V11a7 7 0 0 1 14 0v8.5Z" fill="currentColor" fillOpacity={0.2} stroke="none" />
    <path d="M5 19.5V11a7 7 0 0 1 14 0v8.5H5Z" />
    <path d="M9 13.5v2.5M12 10.5v5.5M15 13v3" strokeWidth={2} />
  </svg>
);

/** 8. القبلة (Qibla) — Compass needle pointing gently toward Makkah */
export const MidmarQiblaIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity={0.18} />
    <path d="M15.6 8.4l-2.3 5-4.9 2.2 2.2-4.9 5-2.3Z" fill="currentColor" fillOpacity={0.35} />
  </svg>
);

/** 9. الصلاة (Prayer) — Minaret dome & finial */
export const MidmarPrayerIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <path d="M6 19.5v-5.5c0-3 2.5-5 6-7 3.5 2 6 4 6 7v5.5Z" fill="currentColor" fillOpacity={0.2} stroke="none" />
    <path d="M4.5 19.5h15M6 19.5v-5.5c0-3 2.5-5 6-7 3.5 2 6 4 6 7v5.5" />
    <path d="M12 4.5V7" />
  </svg>
);

/** 10. القيام (Qiyam / Night) — Crescent moon with star */
export const MidmarQiyamIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <path d="M16.5 14.5A6.5 6.5 0 0 1 9.5 7.5a6.5 6.5 0 1 0 7 7Z" fill="currentColor" fillOpacity={0.24} />
    <path d="M16.5 7l.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2L16.5 7Z" fill="currentColor" fillOpacity={0.35} />
  </svg>
);

/** 11. التركيز (Focus Timer) — Minimalist chronograph */
export const MidmarFocusIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <circle cx="12" cy="13" r="7.5" fill="currentColor" fillOpacity={0.18} />
    <path d="M12 9v4l2.5 1.5M9.5 3.5h5M12 3.5v2" />
  </svg>
);

/** 12. العادات (Habits) — Tactile rounded check tile */
export const MidmarHabitsIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <rect x="4" y="4" width="16" height="16" rx="5" fill="currentColor" fillOpacity={0.2} />
    <path d="M8.5 12.2l2.3 2.3 4.7-5" strokeWidth={2} />
  </svg>
);

/** 13. السلسلة والدروع (Streak / Shield) — Protection shield with flame core */
export const MidmarShieldIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <path d="M12 3.5l7 3v5.2c0 4.2-2.9 7.8-7 9-4.1-1.2-7-4.8-7-9V6.5l7-3Z" fill="currentColor" fillOpacity={0.2} />
    <path d="M12 8.5c1.5 1.8 2.2 3.1 2.2 4.3a2.2 2.2 0 1 1-4.4 0c0-1.2.7-2.5 2.2-4.3Z" fill="currentColor" fillOpacity={0.4} />
  </svg>
);

/** 14. التعلّم (Learning) — Scholar cap */
export const MidmarLearningIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <path d="M12 5L3 9.5l9 4.5 9-4.5L12 5Z" fill="currentColor" fillOpacity={0.22} />
    <path d="M6.5 11.5v4.2c1.6 1.5 3.6 2.3 5.5 2.3s3.9-.8 5.5-2.3v-4.2" />
    <path d="M21 9.5v4.5" />
  </svg>
);

/** 15. الإعدادات (Settings) — 8-point geometric star gear */
export const MidmarSettingsIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <path d="M12 3.5l2.1 2.1h3v3L19.5 12l-2.4 2.4v3h-3L12 19.5l-2.1-2.1h-3v-3L4.5 12l2.4-2.4v-3h3L12 3.5Z" fill="currentColor" fillOpacity={0.2} />
    <circle cx="12" cy="12" r="2.6" />
  </svg>
);

/** 16. التذكير (Reminder) — Refined bell */
export const MidmarReminderIcon: React.FC<MidmarIconProps> = ({ size = 24, className = '', ...rest }) => (
  <svg {...baseProps(size, className, rest)}>
    <path d="M18 16.5H6l1.3-1.8v-4.2a4.7 4.7 0 1 1 9.4 0v4.2l1.3 1.8Z" fill="currentColor" fillOpacity={0.2} />
    <path d="M10.2 19a1.8 1.8 0 0 0 3.6 0" />
  </svg>
);
