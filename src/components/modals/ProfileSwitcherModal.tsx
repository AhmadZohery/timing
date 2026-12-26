import React, { useState } from 'react';
import {
  X,
  Users,
  UserCheck,
  Plus,
  Trash2,
  Share2,
  Copy,
  Sparkles,
  ShieldCheck,
  Laptop,
  GraduationCap,
  Briefcase,
  Sliders,
  KeyRound,
} from 'lucide-react';
import type { UserProfile, LifeRoleTemplate, UserState } from '../../types';
import { db } from '../../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';
import { notify } from '../../ui/toast';

interface ProfileSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
  userState: UserState | undefined;
  onOpenPinModal?: () => void;
}

export const ProfileSwitcherModal: React.FC<ProfileSwitcherModalProps> = ({
  isOpen,
  onClose,
  userState,
  onOpenPinModal,
}) => {
  const { t, language } = useTranslation();
  const isAr = language === 'ar';

  const profiles = useLiveQuery(() => db.profiles.toArray()) || [];
  const activeProfileId = userState?.activeProfileId || 'profile_default';

  const [showAddForm, setShowAddForm] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<LifeRoleTemplate>('software_engineer');
  const [selectedEmoji, setSelectedEmoji] = useState('⚡');

  if (!isOpen) return null;

  const emojiOptions = ['⚡', '💻', '🎓', '💼', '🎯', '🚀', '💡', '🛡️', '🏋️', '📚'];

  const templateDescriptions: Record<LifeRoleTemplate, { title: string; desc: string; icon: any }> = {
    software_engineer: {
      title: isAr ? 'المبرمج والمهندس' : 'Software Engineer',
      desc: isAr
        ? 'جلسات عمل عميق (50 دقيقة)، تتبع مشاريع الكود، وتواصل مستمر مع العملاء.'
        : 'Deep focus sessions (50m), code project backlog, and technical sprints.',
      icon: Laptop,
    },
    student_researcher: {
      title: isAr ? 'الطالب والباحث' : 'Student & Researcher',
      desc: isAr
        ? 'جلسات استذكار متكررة (25 دقيقة)، قراءة مكثفة، ورد قرآني ومراجعة دورية.'
        : 'Pomodoro study blocks (25m), literature reading, and structured review checks.',
      icon: GraduationCap,
    },
    freelancer_creator: {
      title: isAr ? 'المستقل وصانع المحتوى' : 'Freelancer & Creator',
      desc: isAr
        ? 'إدارة خطوط التواصل المباشر (CRM)، إنتاجية مرنة، وجلسات تدفق إبداعي (90 دقيقة).'
        : 'Direct client outreach CRM, agile workflows, and 90-min creative flow sprints.',
      icon: Briefcase,
    },
    custom_general: {
      title: isAr ? 'قالب مخصص مرن' : 'Custom Flexible Profile',
      desc: isAr
        ? 'تصميم جدول يومي مخصص وفق أولوياتك الحياتية وأهدافك الشخصية.'
        : 'Fully customizable daily rhythms, habits, and target milestones.',
      icon: Sliders,
    },
  };

  const handleSelectProfile = async (profileId: string) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    if (userState) {
      await db.user_state.update(userState.id, {
        activeProfileId: profileId,
      });
    }
  };

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;

    soundSynth.playCompletionChime();
    haptic.vibrateSprintCelebration();

    const newId = `profile_${Date.now()}`;
    const newProfile: UserProfile = {
      id: newId,
      name: newProfileName.trim(),
      roleTemplate: selectedTemplate,
      createdAt: new Date().toISOString(),
      avatarEmoji: selectedEmoji,
      isDefault: false,
    };

    await db.profiles.add(newProfile);

    // Switch to new profile
    if (userState) {
      await db.user_state.update(userState.id, {
        activeProfileId: newId,
      });
    }

    setNewProfileName('');
    setShowAddForm(false);
  };

  const handleDeleteProfile = async (profileId: string) => {
    if (profileId === 'profile_default') return;
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    if (confirm(isAr ? 'هل أنت متأكد من حذف هذا الملف الشخصي؟' : 'Are you sure you want to delete this profile?')) {
      await db.profiles.delete(profileId);
      if (activeProfileId === profileId && userState) {
        await db.user_state.update(userState.id, {
          activeProfileId: 'profile_default',
        });
      }
    }
  };

  const handleCopyShareLink = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const appUrl = window.location.origin;
    navigator.clipboard
      .writeText(appUrl)
      .then(() => {
        notify.success(t('link_copied'), { duration: 3000 });
      })
      .catch(() => {
        notify.error(isAr ? 'تعذر نسخ الرابط' : 'Failed to copy link');
      });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('profile_switcher_title')}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 animate-fade-in"
    >
      {/* Backdrop - Click outside to close */}
      <div
        className="fixed inset-0 bg-plum-deep/65 backdrop-blur-xs cursor-pointer"
        onClick={() => {
          soundSynth.playTactileClick();
          haptic.vibrateLight();
          onClose();
        }}
      />
      <div className="relative z-10 w-full max-w-2xl max-h-[92dvh] rounded-[28px] bg-opaline-canvas dark:bg-zinc-950 border border-plum-border/80 dark:border-white/10 flex flex-col overflow-hidden shadow-2xl animate-scale-in">
        {/* Header */}
        <div className="p-4 sm:p-5 plum-cockpit border-0 border-b border-solar-gold/25 flex items-center justify-between text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-solar-gold/20 text-solar-gold shadow-inner border border-solar-gold/35 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2 flex-wrap">
                {t('profile_switcher_title')}
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-solar-gold/20 text-solar-gold-soft border border-solar-gold/35 tabular-nums">
                  {profiles.length} {isAr ? 'حسابات' : 'Profiles'}
                </span>
              </h3>
              <p className="text-xs text-white/75">
                {t('profile_switcher_sub')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="touch-target w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {onOpenPinModal && (
          <div className="p-3 px-4 sm:px-6 bg-solar-gold-soft dark:bg-solar-gold/15 border-b border-solar-gold/30 flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
            <div className="flex items-center gap-2 text-xs text-solar-gold-ink dark:text-solar-gold">
              <KeyRound className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold shrink-0" />
              <span className="font-bold">{isAr ? 'تغيير رمز PIN السريع أو تعديل اسم المستخدم واللقب:' : 'Change Quick PIN or account identity:'}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPinModal();
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-solar-gold hover:bg-solar-gold/90 text-plum-deep text-xs font-bold transition-all cursor-pointer shadow-xs shrink-0"
            >
              {isAr ? 'تعديل الـ PIN والاسم 🔑' : 'Change PIN & Name 🔑'}
            </button>
          </div>
        )}

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Active Profiles Grid */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase text-plum-deep dark:text-zinc-300">
                {t('current_active_profile')}
              </h4>

              {!showAddForm && (
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="touch-target-y min-h-[40px] py-1.5 px-3.5 rounded-xl bg-plum-soft hover:bg-plum-border/70 dark:bg-plum-royal/40 dark:hover:bg-plum-royal/60 text-plum-royal dark:text-plum-soft text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border border-plum-border dark:border-plum-royal/60 shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('create_profile_btn')}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {profiles.map((prof) => {
                const isActive = prof.id === activeProfileId;
                const tmpl = templateDescriptions[prof.roleTemplate] || templateDescriptions.custom_general;
                const TmplIcon = tmpl.icon;

                return (
                  <div
                    key={prof.id}
                    onClick={() => handleSelectProfile(prof.id)}
                    className={`p-4 rounded-2xl text-start flex flex-col justify-between transition-all cursor-pointer relative ${
                      isActive
                        ? 'bg-plum-soft dark:bg-plum-royal/35 border border-plum-royal/45 dark:border-solar-gold/45 ring-2 ring-plum-royal/20 dark:ring-solar-gold/25'
                        : 'opaline-glass hover:border-plum-royal/40 dark:hover:border-solar-gold/35'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl p-1.5 rounded-xl bg-white/90 dark:bg-zinc-800 border border-plum-border/60 dark:border-white/10">
                          {prof.avatarEmoji || '⚡'}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-bold text-plum-deep dark:text-zinc-100">
                              {prof.name}
                            </span>
                            {prof.isDefault && (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white/85 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-plum-border/60 dark:border-white/10">
                                {isAr ? 'الأساسي' : 'Default'}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-zinc-600 dark:text-zinc-400 flex items-center gap-1 mt-0.5">
                            <TmplIcon className="w-3.5 h-3.5 text-plum-royal dark:text-solar-gold" />
                            {tmpl.title}
                          </span>
                        </div>
                      </div>

                      {isActive ? (
                        <div className="p-1.5 rounded-full bg-emerald-jewel text-white shrink-0">
                          <UserCheck className="w-3.5 h-3.5" />
                        </div>
                      ) : (
                        !prof.isDefault && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteProfile(prof.id);
                            }}
                            className="touch-target w-10 h-10 rounded-xl text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors shrink-0"
                            title={isAr ? 'حذف الملف' : 'Delete Profile'}
                            aria-label={isAr ? 'حذف الملف' : 'Delete Profile'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )
                      )}
                    </div>

                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-3 line-clamp-2 leading-relaxed">
                      {tmpl.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add Profile Form */}
          {showAddForm && (
            <form onSubmit={handleCreateProfile} className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/15 space-y-4 shadow-sm animate-fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-plum-border/80 dark:border-white/10">
                <span className="text-xs font-bold text-plum-royal dark:text-solar-gold flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-plum-royal dark:text-solar-gold" />
                  {t('create_profile_btn')}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="text-xs text-zinc-500 dark:text-zinc-400 hover:text-plum-deep dark:hover:text-zinc-200 cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>

              {/* Profile Name & Emoji */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-8 space-y-1">
                  <label className="text-xs font-semibold text-plum-deep dark:text-zinc-300">
                    {t('profile_name_label')}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={t('profile_name_placeholder')}
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    className="w-full py-2.5 px-3 rounded-xl bg-opaline-canvas dark:bg-zinc-950 border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-100 focus:outline-hidden focus:border-plum-royal dark:focus:border-solar-gold font-medium"
                  />
                </div>

                <div className="sm:col-span-4 space-y-1">
                  <label className="text-xs font-semibold text-plum-deep dark:text-zinc-300 block">
                    {isAr ? 'الأيقونة التعبيرية:' : 'Avatar Emoji:'}
                  </label>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {emojiOptions.slice(0, 5).map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setSelectedEmoji(em)}
                        className={`w-10 h-10 rounded-xl text-sm flex items-center justify-center cursor-pointer transition-all shrink-0 ${
                          selectedEmoji === em
                            ? 'bg-plum-royal dark:bg-solar-gold text-white dark:text-plum-deep shadow-xs'
                            : 'bg-opaline-canvas dark:bg-zinc-800 border border-plum-border dark:border-white/15'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Life Template Selection */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-plum-deep dark:text-zinc-300 block">
                  {t('profile_role_label')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(Object.keys(templateDescriptions) as LifeRoleTemplate[]).map((key) => {
                    const item = templateDescriptions[key];
                    const isSel = selectedTemplate === key;
                    const Icon = item.icon;

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedTemplate(key)}
                        className={`p-3 rounded-xl border text-start transition-all cursor-pointer flex items-start gap-2.5 ${
                          isSel
                            ? 'bg-plum-soft/80 dark:bg-plum-royal/30 border-plum-royal dark:border-solar-gold shadow-xs'
                            : 'bg-opaline-canvas dark:bg-zinc-950 border-plum-border dark:border-white/10 hover:border-plum-royal/40'
                        }`}
                      >
                        <div className={`p-1.5 rounded-lg ${isSel ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep' : 'bg-plum-soft dark:bg-zinc-800 text-plum-royal dark:text-zinc-400'}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-xs font-bold text-plum-deep dark:text-zinc-100 block">
                            {item.title}
                          </span>
                          <span className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed block mt-0.5">
                            {item.desc}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="submit"
                  className="min-h-[44px] py-2.5 px-5 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs shadow-md active:scale-95 transition-all cursor-pointer"
                >
                  {t('save_profile_btn')}
                </button>
              </div>
            </form>
          )}

          {/* Share with Friends Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-emerald-mist dark:bg-emerald-jewel/20 border border-emerald-jewel/25 dark:border-emerald-jewel/40 space-y-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-jewel/15 dark:bg-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist">
                <Share2 className="w-4 h-4" />
              </div>
              <h4 className="text-sm font-bold text-plum-deep dark:text-zinc-100">
                {t('share_with_friends_title')}
              </h4>
            </div>

            <p className="text-xs text-plum-deep/80 dark:text-zinc-300 leading-relaxed">
              {t('share_with_friends_desc')}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2 text-xs text-emerald-jewel dark:text-emerald-mist">
                <ShieldCheck className="w-4 h-4 text-emerald-jewel dark:text-emerald-mist shrink-0" />
                <span className="font-semibold">{isAr ? 'خصوصية تامة: لا تُرسل أي بيانات إلى السحابة أو طرف ثالث.' : '100% Private & Local Storage.'}</span>
              </div>

              <button
                type="button"
                onClick={handleCopyShareLink}
                className="w-full sm:w-auto min-h-[44px] py-2 px-4 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>{t('copy_share_link')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Modal Bottom Footer */}
        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-plum-border dark:border-white/10 flex items-center justify-between gap-3 bg-white/90 dark:bg-zinc-900/90">
          <span className="text-xs text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-plum-royal dark:text-solar-gold shrink-0" />
            {isAr ? 'التبديل بين الحسابات فوري وبدون أي إعادة تحميل للصفحة' : 'Instant 0ms local switching'}
          </span>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] py-2 px-5 rounded-xl bg-plum-soft hover:bg-plum-border/70 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-plum-deep dark:text-zinc-200 text-xs font-bold transition-all cursor-pointer shrink-0"
          >
            {t('close')}
          </button>
        </div>
      </div>
    </div>
  );
};
