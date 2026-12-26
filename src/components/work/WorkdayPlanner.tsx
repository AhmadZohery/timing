import React, { useState, useEffect, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  CheckCircle2,
  Circle,
  Clock,
  Waves,
  Briefcase,
  Layers,
  VolumeX,
  Trash2,
  Target,
  Zap,
  Sparkles,
  Sun,
  Coffee,
  Heart,
  ChevronDown,
  ChevronUp,
  Shield,
  Lock,
  Bell,
} from 'lucide-react';
import type { WorkdayTask, FocusSessionMode, TaskPriority, AmbientSoundType } from '../../types';
import { useWorkerTimer } from '../../hooks/useWorkerTimer';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { db } from '../../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { useTranslation } from '../../i18n/LanguageContext';
import { aiCoach } from '../../services/aiCoachService';
import { getTodayWorkRhythm, DOMAIN_PRESETS, DEFAULT_WORK_RHYTHM_CONFIG } from '../../utils/workRhythm';
import { recordDailyCourseProgress } from '../../utils/courseStudyEngine';
import {
  calculatePrayerTimes,
  getNextPrayer,
  getLocalDayKey,
  dateFromLocalDayKey,
} from '../../utils/prayerCalculator';
import { autonomousNotificationScheduler } from '../../services/autonomousNotificationScheduler';
function generatePresetTaskId(): string {
  return `wt_preset_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
}

interface WorkdayPlannerProps {
  todayDate: string;
  onDeferToBuffer?: (taskTitle: string, durationMin: number) => void;
  bufferAvailableCount?: number;
  onOpenTwoMinuteRule?: (taskTitle?: string) => void;
}

export const WorkdayPlanner: React.FC<WorkdayPlannerProps> = ({
  todayDate,
  onDeferToBuffer,
  bufferAvailableCount = 2,
  onOpenTwoMinuteRule,
}) => {
  const { t, language } = useTranslation();
  const isAr = language === 'ar';

  // Profile & Work Rhythm
  const userState = useLiveQuery(async () => (await db.user_state.get('current_user')) || (await db.user_state.toCollection().first()));
  const activeProfile = useLiveQuery(
    () => db.profiles.get(userState?.activeProfileId || 'profile_default'),
    [userState?.activeProfileId]
  );

  const dateParts = todayDate.split('-').map(Number);
  const dateObj = new Date(dateParts[0], (dateParts[1] || 1) - 1, dateParts[2] || 1);
  const rhythm = getTodayWorkRhythm(dateObj, userState?.settings?.workRhythmConfig || DEFAULT_WORK_RHYTHM_CONFIG);
  const domain = activeProfile?.professionDomain || 'software_dev';
  const domainPreset = DOMAIN_PRESETS[domain] || DOMAIN_PRESETS.software_dev;
  const [showRestDayWorkArea, setShowRestDayWorkArea] = useState(false);
  const [tasksListRef] = useAutoAnimate<HTMLDivElement>();

  // Live queries for tasks with compound index [date+profileId]
  const tasks = useLiveQuery(
    async () => {
      const pId = activeProfile?.id || 'profile_default';
      const indexedTasks = await db.workday_tasks
        .where('[date+profileId]')
        .equals([todayDate, pId])
        .toArray();
      if (indexedTasks.length === 0) {
        return db.workday_tasks
          .where('date')
          .equals(todayDate)
          .filter(t => !t.profileId || t.profileId === pId)
          .toArray();
      }
      return indexedTasks;
    },
    [todayDate, activeProfile?.id]
  ) || [];

  // Active Focus Mode
  const [focusMode, setFocusMode] = useState<FocusSessionMode>('pomodoro_25');
  const [customMinutes, setCustomMinutes] = useState(45);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);

  const [currentTime, setCurrentTime] = useState(() => new Date());
  const dayKey = useMemo(() => getLocalDayKey(currentTime), [currentTime]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setCurrentTime(new Date());
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, []);

  // Prayer-Aware Focus Block (التقريب الزمني الذكي للصلوات)
  const nextPrayer = useMemo(() => {
    const pLoc = userState?.settings?.prayerLocation;
    const pTimes = calculatePrayerTimes(
      dateFromLocalDayKey(dayKey),
      pLoc?.latitude ?? 30.0444,
      pLoc?.longitude ?? 31.2357,
      pLoc?.calculationMethod ?? 'egyptian'
    );
    return getNextPrayer(pTimes, currentTime, isAr);
  }, [userState?.settings?.prayerLocation, dayKey, currentTime, isAr]);

  const prayerSprintMinutes = Math.max(5, (nextPrayer?.minutesRemaining ?? 30) - 2);

  // New Task form state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskEstimate, setNewTaskEstimate] = useState(25);
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('medium');
  const [newTaskRole, setNewTaskRole] = useState<'maker' | 'manager'>('maker');
  const [newTaskReminderEnabled, setNewTaskReminderEnabled] = useState(false);
  const [newTaskReminderTime, setNewTaskReminderTime] = useState(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    return `${String(d.getHours()).padStart(2, '0')}:00`;
  });
  const [showAddTask, setShowAddTask] = useState(false);

  // Ivy Lee 6-Task Sequential Lock Mode
  const [ivyLeeLockEnabled, setIvyLeeLockEnabled] = useState<boolean>(() => {
    return localStorage.getItem('midmar_ivy_lee_lock') === 'true';
  });

  // Session states
  const [completedSessionsCount, setCompletedSessionsCount] = useState(() => {
    return Number(localStorage.getItem(`midmar_sessions_${todayDate}`) || '0');
  });
  const [totalFocusMinutes, setTotalFocusMinutes] = useState(() => {
    return Number(localStorage.getItem(`midmar_focus_mins_${todayDate}`) || '0');
  });

  // Ambient sound state
  const [ambientSound, setAmbientSound] = useState<AmbientSoundType>('none');

  // Urge Control (ACT Therapy)
  const [isUrgeOpen, setIsUrgeOpen] = useState(false);
  const [urgeSeconds, setUrgeSeconds] = useState(60);
  const [surfedCount, setSurfedCount] = useState(() => {
    return Number(localStorage.getItem('midmar_urge_count') || '0');
  });

  // Worker Timer for drift-free precision
  const timer = useWorkerTimer();
  const [isBreakPhase, setIsBreakPhase] = useState<boolean>(() => {
    try {
      const savedRaw = localStorage.getItem('midmar_active_focus_target');
      if (savedRaw && savedRaw.startsWith('{')) {
        const parsed = JSON.parse(savedRaw);
        return !!parsed.isBreak;
      }
    } catch {}
    return false;
  });

  // Dopamine Sanctuary (محراب الاحتجاب) & 5-Second Friction Vault
  const [isSanctuaryOpen, setIsSanctuaryOpen] = useState(false);
  const [exitHoldProgress, setExitHoldProgress] = useState(0);
  const holdIntervalRef = React.useRef<any>(null);

  const startExitHold = () => {
    if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
    haptic.vibrateLight();
    holdIntervalRef.current = setInterval(() => {
      setExitHoldProgress((prev) => {
        if (prev >= 100) {
          if (holdIntervalRef.current) {
            clearInterval(holdIntervalRef.current);
            holdIntervalRef.current = null;
          }
          soundSynth.playTactileClick();
          haptic.vibrateSprintCelebration();
          setIsSanctuaryOpen(false);
          return 0;
        }
        return prev + 2; // +2% every 100ms = 5000ms (5.0s hold)
      });
    }, 100);
  };

  const cancelExitHold = () => {
    if (holdIntervalRef.current) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
    setExitHoldProgress(0);
  };

  useEffect(() => {
    return () => {
      if (holdIntervalRef.current) {
        clearInterval(holdIntervalRef.current);
      }
    };
  }, []);

  // Auto-inject tomorrow anchor as Task #1 in morning planner
  useEffect(() => {
    const checkAndInjectTomorrowAnchor = async () => {
      const anchor = localStorage.getItem('midmar_tomorrow_anchor');
      const lastInjectedKey = `midmar_anchor_injected_${todayDate}`;
      if (anchor && anchor.trim() && localStorage.getItem(lastInjectedKey) !== 'true') {
        const existing = await db.workday_tasks
          .where('date')
          .equals(todayDate)
          .filter((t) => t.title.includes(anchor.trim()))
          .first();

        if (!existing) {
          await db.workday_tasks.add({
            id: `wt_anchor_${Date.now()}`,
            title: `🎯 ${anchor.trim()}`,
            estimatedMinutes: 45,
            actualMinutes: 0,
            completed: false,
            priority: 'high',
            date: todayDate,
            profileId: activeProfile?.id || 'profile_default',
          });
          localStorage.setItem(lastInjectedKey, 'true');
        }
      }
    };
    checkAndInjectTomorrowAnchor();
  }, [todayDate, activeProfile]);

  // AI Deconstructor for tasks
  const [deconstructingTaskId, setDeconstructingTaskId] = useState<string | null>(null);

  const handleAiDeconstructTask = async (task: WorkdayTask) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setDeconstructingTaskId(task.id);
    try {
      const steps = await aiCoach.deconstructTask(task.title, {
        profileName: isAr ? 'صديقي' : 'User',
      });
      for (const st of steps) {
        await db.workday_tasks.add({
          id: `wt_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          title: st.title,
          estimatedMinutes: st.durationMin,
          actualMinutes: 0,
          completed: false,
          priority: task.priority,
          date: todayDate,
          profileId: task.profileId,
        });
      }
      soundSynth.playCompletionChime();
      haptic.vibrateSprintCelebration();
    } finally {
      setDeconstructingTaskId(null);
    }
  };

  const handleAddPresetTask = async (title: string, durationMin: number) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    await db.workday_tasks.add({
      id: generatePresetTaskId(),
      title,
      estimatedMinutes: durationMin,
      actualMinutes: 0,
      completed: false,
      priority: 'medium',
      date: todayDate,
      profileId: activeProfile?.id || 'profile_default',
    });
  };

  // Determine durations based on mode
  const getModeDurations = (mode: FocusSessionMode) => {
    switch (mode) {
      case 'pomodoro_25':
        return { workMin: 25, restMin: 5 };
      case 'deep_50':
        return { workMin: 50, restMin: 10 };
      case 'flow_90':
        return { workMin: 90, restMin: 15 };
      case 'quick_20':
        return { workMin: 20, restMin: 3 };
      case 'custom':
        return { workMin: customMinutes, restMin: Math.max(5, Math.round(customMinutes * 0.2)) };
    }
  };

  const { workMin, restMin } = getModeDurations(focusMode);

  // Ambient sound control
  useEffect(() => {
    if (timer.isRunning && ambientSound !== 'none') {
      soundSynth.startAmbient(ambientSound, 0.4);
    } else {
      soundSynth.stopAmbient();
    }
    return () => soundSynth.stopAmbient();
  }, [timer.isRunning, ambientSound]);

  // Urge wave countdown
  useEffect(() => {
    if (!isUrgeOpen || urgeSeconds <= 0) return;
    const interval = setInterval(() => {
      setUrgeSeconds((prev) => {
        if (prev <= 1) {
          soundSynth.playCompletionChime();
          haptic.vibrateSprintCelebration();
          setSurfedCount((sc) => {
            const next = sc + 1;
            try {
              localStorage.setItem('midmar_urge_count', String(next));
            } catch {
              // ignore
            }
            return next;
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isUrgeOpen, urgeSeconds]);

  // Session Persistence: Resume active focus session or break across page refreshes
  useEffect(() => {
    try {
      const savedRaw = localStorage.getItem('midmar_active_focus_target');
      if (savedRaw) {
        let targetMs = 0;
        let isBreak = false;
        if (savedRaw.startsWith('{')) {
          const parsed = JSON.parse(savedRaw);
          targetMs = Number(parsed.targetMs) || 0;
          isBreak = !!parsed.isBreak;
        } else {
          targetMs = Number(savedRaw) || 0;
        }

        const remainingSec = Math.round((targetMs - Date.now()) / 1000);
        if (remainingSec > 5) {
          timer.startTimer(remainingSec, () => {
            if (isBreak) {
              soundSynth.playGymRestChime();
              haptic.vibrateLight();
              setIsBreakPhase(false);
            } else {
              soundSynth.playCompletionChime();
              haptic.vibrateWorkDone();
              setIsBreakPhase(false);
            }
            localStorage.removeItem('midmar_active_focus_target');
          });
        } else {
          localStorage.removeItem('midmar_active_focus_target');
        }
      }
    } catch {}
  }, [timer]);

  const handleStartWork = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsBreakPhase(false);
    localStorage.setItem(
      'midmar_active_focus_target',
      JSON.stringify({
        targetMs: Date.now() + workMin * 60 * 1000,
        isBreak: false,
      })
    );
    timer.startTimer(workMin * 60, () => {
      soundSynth.playCompletionChime();
      haptic.vibrateWorkDone();
      localStorage.removeItem('midmar_active_focus_target');

      // Record session completion
      const newSessionCount = completedSessionsCount + 1;
      const newMins = totalFocusMinutes + workMin;
      setCompletedSessionsCount(newSessionCount);
      setTotalFocusMinutes(newMins);
      localStorage.setItem(`midmar_sessions_${todayDate}`, String(newSessionCount));
      localStorage.setItem(`midmar_focus_mins_${todayDate}`, String(newMins));

      // Update today's daily log in Dexie
      db.daily_logs.get(todayDate).then((log) => {
        if (log) {
          db.daily_logs.update(todayDate, {
            totalFocusMinutes: newMins,
            focusSessionsCount: newSessionCount,
          });
        }
      });

      // Update active task actual minutes if selected
      if (activeTaskId) {
        db.workday_tasks.get(activeTaskId).then((t) => {
          if (t) {
            db.workday_tasks.update(activeTaskId, {
              actualMinutes: (t.actualMinutes || 0) + workMin,
            });
          }
        });
      }

      // Transition to rest phase
      setIsBreakPhase(true);
      localStorage.setItem(
        'midmar_active_focus_target',
        JSON.stringify({
          targetMs: Date.now() + restMin * 60 * 1000,
          isBreak: true,
        })
      );
      timer.startTimer(restMin * 60, () => {
        soundSynth.playGymRestChime();
        haptic.vibrateLight();
        localStorage.removeItem('midmar_active_focus_target');
        setIsBreakPhase(false);
      });
    });
  };

  const handlePause = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    timer.pauseTimer();
  };

  const handleResume = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    timer.resumeTimer();
  };

  const handleReset = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    localStorage.removeItem('midmar_active_focus_target');
    timer.stopTimer();
    setIsBreakPhase(false);
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    soundSynth.playTactileClick();
    haptic.vibrateLight();

    const newTask: WorkdayTask = {
      id: `task-${Date.now()}`,
      title: newTaskTitle.trim(),
      estimatedMinutes: newTaskEstimate,
      actualMinutes: 0,
      completed: false,
      priority: newTaskPriority,
      date: todayDate,
      profileId: activeProfile?.id || 'profile_default',
      taskRole: newTaskRole,
      reminderTime: newTaskReminderEnabled && newTaskReminderTime ? newTaskReminderTime : undefined,
      reminderEnabled: newTaskReminderEnabled,
    };

    await db.workday_tasks.add(newTask);
    autonomousNotificationScheduler.scheduleAllUpcomingAlarms().catch(() => {});
    setNewTaskTitle('');
    setNewTaskReminderEnabled(false);
    setShowAddTask(false);
  };

  const handleToggleIvyLee = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const nextVal = !ivyLeeLockEnabled;
    setIvyLeeLockEnabled(nextVal);
    localStorage.setItem('midmar_ivy_lee_lock', String(nextVal));
  };

  const handleToggleTaskRole = async (task: WorkdayTask) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const nextRole = task.taskRole === 'manager' ? 'maker' : 'manager';
    await db.workday_tasks.update(task.id, { taskRole: nextRole });
  };

  const handleToggleTask = async (task: WorkdayTask) => {
    soundSynth.playCompletionChime();
    haptic.vibrateLight();
    const willBeCompleted = !task.completed;
    await db.workday_tasks.update(task.id, {
      completed: willBeCompleted,
    });

    // Auto-update course progress in db.study_courses if this is a study course task
    if (task.id.startsWith('course_task_')) {
      try {
        const parts = task.id.split('_'); // 'course', 'task', courseId, date
        const courseId = parts.slice(2, -1).join('_');
        if (courseId) {
          const course = await db.study_courses.get(courseId);
          if (course) {
            const count = course.recommendedDailyUnits || 1;
            const updated = recordDailyCourseProgress(
              course,
              willBeCompleted ? count : -count,
              todayDate
            );
            await db.study_courses.put(updated);
          }
        }
      } catch (err) {
        console.warn('Failed to auto-update study course progress from task toggle', err);
      }
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    soundSynth.playTactileClick();
    await db.workday_tasks.delete(taskId);
    if (activeTaskId === taskId) {
      setActiveTaskId(null);
    }
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Maker vs Manager Ratio Calculation
  const makerTasks = tasks.filter((t) => (t.taskRole || 'maker') === 'maker');
  const managerTasks = tasks.filter((t) => t.taskRole === 'manager');
  const totalMakerMins = makerTasks.reduce((acc, t) => acc + (t.estimatedMinutes || 25), 0);
  const totalManagerMins = managerTasks.reduce((acc, t) => acc + (t.estimatedMinutes || 25), 0);
  const totalTaskMins = totalMakerMins + totalManagerMins;
  const makerPercentage = totalTaskMins > 0 ? Math.round((totalMakerMins / totalTaskMins) * 100) : 100;
  const managerPercentage = 100 - makerPercentage;

  // Context-Switching Guard (alternating maker & manager tasks creates high cognitive thrash)
  let rapidSwitches = 0;
  for (let i = 1; i < tasks.length; i++) {
    const prevRole = tasks[i - 1].taskRole || 'maker';
    const currRole = tasks[i].taskRole || 'maker';
    if (prevRole !== currRole) rapidSwitches++;
  }
  const hasContextSwitchingPenalty = rapidSwitches >= 3;

  // Ivy Lee sequential active task
  const uncompletedTasks = tasks.filter((t) => !t.completed);
  const activeIvyLeeTask = uncompletedTasks[0] || null;

  const isSurvival = Boolean(userState?.survivalMode);
  const anchorTask = isSurvival ? tasks.find((t) => !t.completed) : null;
  const activeTask = tasks.find((t) => t.id === activeTaskId);

  const doFirstCount = tasks.filter((t) => !t.completed && t.priority === 'high').length;
  const scheduleCount = tasks.filter(
    (t) => !t.completed && t.priority !== 'high' && (t.taskRole || 'maker') === 'maker'
  ).length;
  const delegateCount = tasks.filter(
    (t) => !t.completed && t.priority !== 'high' && t.taskRole === 'manager'
  ).length;
  const completedTasksCount = tasks.filter((t) => t.completed).length;

  return (
    <div className="space-y-5 transition-colors duration-200">
      {/* Survival Mode MVD Banner */}
      {isSurvival && (
        <div className="bg-solar-gold-soft dark:bg-solar-gold/15 p-4 sm:p-5 rounded-[26px] border border-solar-gold/35 dark:border-solar-gold/45 text-plum-deep dark:text-solar-gold-soft flex items-start justify-between gap-3 animate-fade-in">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-2xl bg-plum-royal text-solar-gold shrink-0 shadow-sm">
              <Shield className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="font-bold text-sm">
                  {isAr ? 'وضع البقاء والحد الأدنى الفعال (MVD Survival Mode) 🛡️' : 'MVD Survival Mode Active 🛡️'}
                </h4>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-plum-royal text-solar-gold-soft font-mono tabular-nums">
                  1 Task = 100% Flame Protection
                </span>
              </div>
              <p className="text-xs text-plum-deep/80 dark:text-zinc-300 leading-relaxed">
                {isAr
                  ? 'أنت اليوم في وضع الطاقة المنخفضة أو الظرف الطارئ. إنجاز مهمة أساسية واحدة فقط (Anchor Task) كافٍ تماماً لحماية شعلتك ونجاح يومك دون أي ضغط أو تأنيب ضمير.'
                  : 'You are in emergency/low-energy mode today. Completing just ONE anchor task protects 100% of your streak with zero guilt.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Rhythm & Profile Status Header */}
      <div className="p-4 sm:p-5 rounded-[26px] opaline-glass flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-plum-royal text-solar-gold flex items-center justify-center text-xl shadow-xs border border-solar-gold/25">
            {activeProfile?.avatarEmoji || '⚡'}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-sm text-plum-deep dark:text-white">
                {activeProfile?.name || (isAr ? 'الملف الشخصي' : 'Profile')}
              </span>
              {activeProfile?.customRoleTitle && (
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-plum-soft border border-plum-border dark:border-plum-royal/50 font-bold">
                  {activeProfile.customRoleTitle}
                </span>
              )}
            </div>
            <div className="text-xs text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5 mt-0.5 tabular-nums">
              <span>{isAr ? rhythm.titleAr : rhythm.titleEn}</span>
              <span>•</span>
              <span className="font-mono"><bdi dir="ltr">{todayDate}</bdi></span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border ${
              rhythm.isRestDay
                ? 'bg-emerald-mist text-emerald-jewel dark:bg-emerald-jewel/25 dark:text-emerald-mist border-emerald-jewel/25 dark:border-emerald-jewel/40'
                : rhythm.isHalfDay
                ? 'bg-solar-gold-soft text-solar-gold-ink dark:bg-solar-gold/20 dark:text-solar-gold border-solar-gold/35 dark:border-solar-gold/40'
                : 'bg-plum-soft text-plum-royal dark:bg-plum-royal/35 dark:text-plum-soft border-plum-border dark:border-plum-royal/50'
            }`}
          >
            {isAr ? rhythm.badgeAr : rhythm.rhythm}
          </span>
          {rhythm.targetSessions > 0 ? (
            <span className="text-xs px-2.5 py-1 rounded-full bg-plum-soft/80 dark:bg-zinc-900 text-plum-deep dark:text-zinc-200 border border-plum-border/70 dark:border-white/10 font-mono tabular-nums font-bold">
              🎯 <bdi dir="ltr">{completedSessionsCount} / {rhythm.targetSessions}</bdi> {isAr ? 'جلسات' : 'sessions'}
            </span>
          ) : (
            <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-mist dark:bg-emerald-jewel/25 text-emerald-jewel dark:text-emerald-mist border border-emerald-jewel/25 font-bold flex items-center gap-1">
              <Coffee className="w-3.5 h-3.5 text-emerald-jewel dark:text-emerald-mist" />
              <span>{isAr ? 'راحة تامة' : 'Rest Mode'}</span>
            </span>
          )}
        </div>
      </div>

      {/* Sunday Rest Oasis Card */}
      {rhythm.isRestDay && (
        <div className="bg-emerald-mist dark:bg-emerald-jewel/20 p-5 rounded-[26px] border border-emerald-jewel/25 dark:border-emerald-jewel/40 space-y-3">
          <div className="flex items-start justify-between gap-3 flex-wrap sm:flex-nowrap">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-2xl bg-plum-royal text-emerald-mist shrink-0 mt-0.5 shadow-sm">
                <Coffee className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-plum-deep dark:text-emerald-mist">
                  {isAr ? rhythm.titleAr : rhythm.titleEn}
                </h4>
                <p className="text-xs text-plum-deep/80 dark:text-zinc-300 mt-1 leading-relaxed">
                  {isAr ? rhythm.descAr : `${rhythm.dayNameEn} is your day off! No forced tasks, streak is 100% protected.`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowRestDayWorkArea(!showRestDayWorkArea)}
              className="min-h-[44px] px-4 py-2 rounded-full bg-plum-royal hover:bg-plum-deep text-white text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0 shadow-xs"
            >
              <span>{showRestDayWorkArea ? (isAr ? 'إخفاء مساحة العمل' : 'Hide Work') : (isAr ? 'فتح جلسة خفيفة اختيارية' : 'Open Optional Work')}</span>
              {showRestDayWorkArea ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Sunday Rest Ideas */}
          {domainPreset.restDayIdeas.length > 0 && (
            <div className="pt-2 border-t border-emerald-jewel/15 dark:border-emerald-jewel/35 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-plum-deep dark:text-emerald-mist flex items-center gap-1">
                <Heart className="w-3.5 h-3.5 text-rose-500" />
                <span>{isAr ? 'أفكار لتجديد طاقتك:' : 'Recharge Ideas:'}</span>
              </span>
              {domainPreset.restDayIdeas.map((idea, idx) => (
                <span
                  key={idx}
                  className="px-3 py-1 bg-white/90 dark:bg-zinc-900/90 text-plum-deep dark:text-emerald-mist text-xs font-medium rounded-full border border-emerald-jewel/25 dark:border-emerald-jewel/40 shadow-2xs"
                >
                  🌿 {idea}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Saturday Half-Day Sprint Card */}
      {rhythm.isHalfDay && (
        <div className="bg-solar-gold-soft dark:bg-solar-gold/15 p-4 sm:p-5 rounded-[26px] border border-solar-gold/35 dark:border-solar-gold/45 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-plum-royal text-solar-gold shrink-0 shadow-sm">
              <Sun className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="font-bold text-sm text-plum-deep dark:text-solar-gold-soft">
                  {isAr ? rhythm.titleAr : rhythm.titleEn}
                </h4>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-plum-royal text-solar-gold-soft font-bold tabular-nums">
                  {isAr ? '2 إلى 3 جلسات فقط' : '2-3 Sessions Max'}
                </span>
              </div>
              <p className="text-xs text-plum-deep/80 dark:text-zinc-300 mt-0.5 leading-relaxed">
                {isAr ? rhythm.descAr : 'Saturday is half-day: wrap up weekly items early and enjoy the rest of your day!'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Productivity Stats Bar — Edition 3 Opaline Plum / Emerald / Gold Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
          }}
          className="p-4 rounded-[24px] bg-plum-soft/85 dark:bg-plum-royal/25 border border-plum-border dark:border-plum-royal/45 shadow-xs flex items-center gap-3 text-start transition-transform active:scale-[0.98] cursor-pointer"
        >
          <div className="p-2.5 rounded-2xl bg-plum-royal text-solar-gold shrink-0">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] text-plum-deep/75 dark:text-zinc-400 font-bold uppercase block">
              {isAr ? 'جلسات اليوم' : 'Sessions Today'}
            </span>
            <span className="text-base font-bold font-mono tabular-nums text-plum-deep dark:text-zinc-100">
              {completedSessionsCount}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
          }}
          className="p-4 rounded-[24px] bg-emerald-mist dark:bg-emerald-jewel/20 border border-emerald-jewel/25 dark:border-emerald-jewel/40 shadow-xs flex items-center gap-3 text-start transition-transform active:scale-[0.98] cursor-pointer"
        >
          <div className="p-2.5 rounded-2xl bg-emerald-jewel text-white shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] text-plum-deep/75 dark:text-zinc-400 font-bold uppercase block">
              {isAr ? 'التركيز الصافي' : 'Net Focus Time'}
            </span>
            <span className="text-base font-bold font-mono tabular-nums text-plum-deep dark:text-zinc-100">
              {totalFocusMinutes} {isAr ? 'دقيقة' : 'min'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
            setShowAddTask((prev) => !prev);
          }}
          className="p-4 rounded-[24px] opaline-glass flex items-center gap-3 text-start transition-transform active:scale-[0.98] cursor-pointer"
        >
          <div className="p-2.5 rounded-2xl bg-plum-royal text-plum-soft shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] text-zinc-600 dark:text-zinc-400 font-bold uppercase block">
              {isAr ? 'المهام المنجزة' : 'Tasks Done'}
            </span>
            <span className="text-base font-bold font-mono tabular-nums text-plum-deep dark:text-zinc-100">
              <bdi dir="ltr">{completedTasksCount} / {tasks.length}</bdi>
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
            setIsUrgeOpen(true);
            setUrgeSeconds(60);
          }}
          className="p-4 rounded-[24px] bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/35 dark:border-solar-gold/40 shadow-xs flex items-center gap-3 text-start transition-transform active:scale-[0.98] cursor-pointer"
        >
          <div className="p-2.5 rounded-2xl bg-solar-gold text-plum-deep shrink-0">
            <Waves className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] text-plum-deep/75 dark:text-zinc-400 font-bold uppercase block">
              {isAr ? 'حراسة اليقظة' : 'Attention Guard'}
            </span>
            <span className="text-base font-bold font-mono tabular-nums text-plum-deep dark:text-zinc-100">
              {surfedCount}
            </span>
          </div>
        </button>
      </div>

      {/* Main 2-Column Responsive Workspace */}
      {rhythm.isRestDay && !showRestDayWorkArea ? (
        <div className="p-8 rounded-[26px] opaline-glass border-emerald-jewel/25 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-emerald-mist dark:bg-emerald-jewel/25 text-plum-deep flex items-center justify-center text-3xl shadow-xs">
            🌴
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="font-bold text-base text-plum-deep dark:text-white">
              {isAr ? `عطلة ${rhythm.dayNameAr} سعيدة ومباركة! 🌴` : `Happy Restful ${rhythm.dayNameEn}! 🌴`}
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {isAr
                ? `اليوم ${rhythm.dayNameAr} هو يوم عطلتك: استمتع بالراحة، النوم الكافي، قضاء الوقت مع العائلة، وممارسة هواياتك. لوحة العمل في وضع الاسترخاء التام، وسلسلة التتابع محمية بدون أي ضغوط!`
                : `Enjoy your ${rhythm.dayNameEn} rest, quality family time, and hobbies. Your streak is protected, see you recharged tomorrow!`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowRestDayWorkArea(true)}
            className="min-h-[44px] px-5 py-2.5 rounded-full bg-plum-royal hover:bg-plum-deep text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs"
          >
            {isAr ? '✍️ فتح جلسة تركيز خفيفة اختيارية' : 'Open optional light focus session'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Focus Session Engine (Timer, Modes, Sounds) */}
        <div className="lg:col-span-6 p-5 sm:p-6 rounded-[26px] opaline-glass space-y-5">
          {/* Header & Focus Mode Switcher */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold text-plum-deep dark:text-emerald-mist uppercase flex items-center gap-2">
                <span className="w-7 h-7 rounded-xl bg-plum-royal text-solar-gold flex items-center justify-center">
                  <Briefcase className="w-3.5 h-3.5" />
                </span>
                <span>{t('workday_planner_title')}</span>
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    setIsSanctuaryOpen(true);
                  }}
                  className="touch-target-y min-h-[40px] py-1.5 px-3.5 rounded-full bg-plum-royal hover:bg-plum-deep text-white border border-solar-gold/30 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-2xs"
                  title={isAr ? 'دخول وضع التركيز العميق وعزل المشتتات' : 'Enter Deep Focus Sanctuary'}
                >
                  <Shield className="w-3.5 h-3.5 text-solar-gold" />
                  <span>{isAr ? 'خلوة التركيز 🛡️' : 'Deep Focus 🛡️'}</span>
                </button>
                {isBreakPhase && (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-solar-gold-soft dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold font-bold animate-pulse tabular-nums">
                    ☕ {isAr ? 'فترة استراحة' : 'Rest Break'} ({restMin}m)
                  </span>
                )}
              </div>
            </div>

            {/* Mode Pills */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {[
                { id: 'quick_20', label: '20/3m', desc: isAr ? '✨ المقترحة لك' : 'Optimal' },
                { id: 'pomodoro_25', label: '25/5m', desc: 'Pomodoro' },
                { id: 'deep_50', label: '50/10m', desc: 'Deep Work' },
                { id: 'flow_90', label: '90/15m', desc: 'Flow' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    setFocusMode(m.id as FocusSessionMode);
                    timer.stopTimer();
                    setIsBreakPhase(false);
                  }}
                  className={`min-h-[48px] p-2.5 rounded-2xl text-center border transition-all cursor-pointer active:scale-95 ${
                    focusMode === m.id
                      ? 'bg-plum-royal dark:bg-solar-gold border-plum-royal dark:border-solar-gold text-white dark:text-plum-deep shadow-sm font-bold'
                      : 'bg-opaline-canvas dark:bg-zinc-900/90 border-plum-border dark:border-white/10 text-plum-deep dark:text-zinc-300 hover:border-plum-royal/45'
                  }`}
                >
                  <span className="text-xs block font-mono tabular-nums font-bold">{m.label}</span>
                  <span className="text-[11px] opacity-85 block">{m.desc}</span>
                </button>
              ))}
            </div>

            {/* Prayer-Aware Focus Block (التقريب الزمني الذكي للصلوات) */}
            {nextPrayer && nextPrayer.minutesRemaining > 5 && nextPrayer.minutesRemaining <= 120 && (
              <div className="p-3.5 rounded-2xl bg-emerald-mist dark:bg-emerald-jewel/20 border border-emerald-jewel/25 dark:border-emerald-jewel/40 flex items-center justify-between gap-2 shadow-2xs mt-2 flex-wrap sm:flex-nowrap">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-plum-royal text-solar-gold flex items-center justify-center text-sm shrink-0">
                    🕌
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-plum-deep dark:text-emerald-mist">
                        {isAr
                          ? `سويعة إنجاز حتى أذان ${nextPrayer.arabicName}`
                          : `Sprint until ${nextPrayer.englishName}`}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums font-bold px-2 py-0.5 rounded-full bg-plum-royal text-solar-gold-soft">
                        {prayerSprintMinutes} {isAr ? 'دقيقة' : 'min'}
                      </span>
                    </div>
                    <span className="text-[11px] text-plum-deep/75 dark:text-zinc-300 block truncate tabular-nums">
                      {isAr
                        ? `ينتهي قبل الأذان بدقيقتين للتهيئة والوضوء (الأذان: ${nextPrayer.formattedTime})`
                        : `Ends 2m before Adhan at ${nextPrayer.formattedTime}`}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    setFocusMode('custom');
                    setCustomMinutes(prayerSprintMinutes);
                    timer.stopTimer();
                    setIsBreakPhase(false);
                  }}
                  className={`min-h-[40px] py-1.5 px-3.5 rounded-full text-xs font-bold transition-all cursor-pointer shadow-2xs shrink-0 active:scale-95 tabular-nums ${
                    focusMode === 'custom' && customMinutes === prayerSprintMinutes
                      ? 'bg-emerald-jewel text-white'
                      : 'bg-plum-royal hover:bg-plum-deep text-white'
                  }`}
                >
                  {focusMode === 'custom' && customMinutes === prayerSprintMinutes
                    ? (isAr ? 'مُفعّل ✓' : 'Active ✓')
                    : (isAr ? `تطبيق (${prayerSprintMinutes} د)` : `Apply (${prayerSprintMinutes}m)`)}
                </button>
              </div>
            )}
          </div>

          {/* Active Task Working Banner */}
          {activeTask ? (
            <div className="p-3.5 rounded-2xl bg-plum-soft dark:bg-plum-royal/30 border border-plum-border dark:border-plum-royal/50 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 truncate">
                <Target className="w-4 h-4 text-plum-royal dark:text-solar-gold shrink-0" />
                <span className="font-bold text-plum-deep dark:text-plum-soft truncate">
                  {t('active_working_on')} {activeTask.title}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTaskId(null)}
                className="min-h-[36px] text-[11px] px-3 py-1 rounded-full bg-white dark:bg-zinc-900 text-plum-deep dark:text-zinc-200 border border-plum-border/70 dark:border-white/10 font-bold hover:opacity-85 cursor-pointer shrink-0"
              >
                {isAr ? 'إلغاء التحديد' : 'Deselect'}
              </button>
            </div>
          ) : (
            <div className="p-3 rounded-2xl bg-opaline-canvas dark:bg-zinc-900/70 border border-dashed border-plum-border dark:border-white/15 text-center text-xs text-zinc-600 dark:text-zinc-400">
              {t('select_task_to_focus')}
            </div>
          )}

          {/* Timer Clock Dial */}
          <div className="relative flex flex-col items-center justify-center py-2">
            <div
              className={`w-48 h-48 sm:w-52 sm:h-52 rounded-full border-4 flex flex-col items-center justify-center transition-all duration-500 shadow-inner ${
                isBreakPhase
                  ? 'border-solar-gold bg-solar-gold-soft/60 dark:bg-solar-gold/15'
                  : timer.isRunning
                  ? 'border-emerald-jewel bg-emerald-mist/50 dark:bg-emerald-jewel/15 shadow-[0_0_32px_rgba(18,110,85,0.22)]'
                  : 'border-plum-border dark:border-white/15 bg-opaline-canvas dark:bg-zinc-900/90'
              }`}
            >
              <span className="text-5xl font-mono font-bold tabular-nums tracking-tight text-plum-deep dark:text-zinc-100">
                <bdi dir="ltr">
                  {timer.remainingSec > 0
                    ? formatTime(timer.remainingSec)
                    : `${isBreakPhase ? restMin : workMin}:00`}
                </bdi>
              </span>
              <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 mt-1 uppercase">
                {isBreakPhase ? (isAr ? 'استراحة واستجمام' : 'Break Time') : (isAr ? 'سويعة إنجاز هادئة' : 'Deep Focus Sprint')}
              </span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-center gap-3 flex-wrap">
            {!timer.isRunning ? (
              <button
                type="button"
                onClick={timer.remainingSec > 0 ? handleResume : handleStartWork}
                className="min-h-[44px] py-3 px-7 rounded-full bg-plum-royal hover:bg-plum-deep dark:bg-emerald-jewel dark:hover:bg-emerald-jewel/90 text-white font-bold text-sm flex items-center gap-2 shadow-md active:scale-95 transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{timer.remainingSec > 0 ? (isAr ? 'متابعة الإنجاز' : t('resume_focus_session')) : (isAr ? 'بدء سويعة الإنجاز ⚡' : t('start_focus_session'))}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePause}
                className="min-h-[44px] py-3 px-7 rounded-full bg-solar-gold hover:bg-solar-gold/90 text-plum-deep font-bold text-sm flex items-center gap-2 border border-solar-gold/60 shadow-md active:scale-95 transition-all cursor-pointer"
              >
                <Pause className="w-4 h-4" />
                <span>{isAr ? 'إيقاف مؤقت' : t('pause_focus_session')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleReset}
              aria-label={isAr ? 'إعادة ضبط' : 'Reset'}
              title="إعادة ضبط / Reset"
              className="w-11 h-11 rounded-full bg-plum-soft hover:bg-plum-border/70 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-plum-deep dark:text-zinc-200 flex items-center justify-center active:scale-95 transition-all cursor-pointer shadow-2xs"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            {onOpenTwoMinuteRule && (
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  onOpenTwoMinuteRule(activeTask?.title);
                }}
                title={isAr ? 'قاعدة الدقيقتين: ابدأ بـ 120 ثانية فقط لكسر حاجز المقاومة' : '2-Minute Rule: Kickstart with 120s'}
                className="min-h-[44px] py-2.5 px-4 rounded-full bg-solar-gold-soft hover:bg-solar-gold/25 dark:bg-solar-gold/15 border border-solar-gold/40 text-solar-gold-ink dark:text-solar-gold font-bold text-xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-2xs"
              >
                <Zap className="w-4 h-4 fill-solar-gold text-solar-gold-ink dark:text-solar-gold" />
                <span>{isAr ? '⚡ 2 دقيقة' : '⚡ 2-Min'}</span>
              </button>
            )}
          </div>

          {/* Ambient Sound Selector & Urge Surfing */}
          <div className="pt-3 border-t border-plum-border/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400">
                {isAr ? 'الصوت:' : 'Sound:'}
              </span>
              {(['none', 'brown', 'rain', 'alpha', 'theta'] as AmbientSoundType[]).map((snd) => (
                <button
                  key={snd}
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    setAmbientSound(snd);
                  }}
                  aria-label={snd === 'none' ? (isAr ? 'صامت' : 'Mute sound') : snd}
                  className={`touch-target-y min-h-[34px] px-2.5 py-1 rounded-full text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                    ambientSound === snd
                      ? 'bg-plum-royal dark:bg-solar-gold text-white dark:text-plum-deep'
                      : 'bg-plum-soft/75 dark:bg-zinc-800 text-plum-deep/80 dark:text-zinc-300 hover:bg-plum-soft'
                  }`}
                >
                  {snd === 'none' ? <VolumeX className="w-3.5 h-3.5" /> : snd}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                setIsUrgeOpen(true);
                setUrgeSeconds(60);
              }}
              className="touch-target-y min-h-[40px] py-1.5 px-3.5 rounded-full bg-plum-soft hover:bg-plum-border/70 dark:bg-plum-royal/35 border border-plum-border dark:border-plum-royal/50 text-plum-deep dark:text-plum-soft text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
            >
              <Waves className="w-3.5 h-3.5 text-plum-royal dark:text-solar-gold" />
              <span>{isAr ? 'مقاومة التشتت (60ث) 🌊' : 'Urge Control (60s) 🌊'}</span>
            </button>
          </div>

          {/* Defer to Buffer */}
          {onDeferToBuffer && (
            <div className="pt-2 flex items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400 flex-wrap">
              <span>{t('defer_hint')}</span>
              <button
                type="button"
                onClick={() => {
                  const taskTitle = activeTask?.title || (isAr ? 'جلسة عمل مؤجلة' : 'Deferred Focus Task');
                  onDeferToBuffer(taskTitle, workMin);
                }}
                className="touch-target-y min-h-[38px] py-1.5 px-3.5 rounded-full bg-solar-gold-soft hover:bg-solar-gold/25 dark:bg-solar-gold/15 text-solar-gold-ink dark:text-solar-gold font-bold border border-solar-gold/35 text-xs cursor-pointer tabular-nums"
              >
                {t('defer_to_buffer')} (<bdi dir="ltr">{bufferAvailableCount}/2</bdi>)
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Workday Tasks Backlog & Eisenhower Matrix */}
        <div className="lg:col-span-6 p-5 sm:p-6 rounded-[26px] opaline-glass space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-xl bg-plum-royal text-solar-gold flex items-center justify-center">
                <Layers className="w-3.5 h-3.5" />
              </span>
              <h3 className="font-bold text-sm text-plum-deep dark:text-zinc-100">
                {t('workday_tasks_title')}
              </h3>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {/* Ivy Lee Sequential Lock Mode Toggle */}
              <button
                type="button"
                onClick={handleToggleIvyLee}
                className={`touch-target-y min-h-[40px] px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                  ivyLeeLockEnabled
                    ? 'bg-solar-gold-soft border-solar-gold text-solar-gold-ink dark:bg-solar-gold/20 dark:text-solar-gold shadow-xs ring-1 ring-solar-gold/40'
                    : 'bg-plum-soft/75 dark:bg-zinc-800 border-plum-border dark:border-white/10 text-plum-deep/80 dark:text-zinc-300 hover:bg-plum-soft'
                }`}
                title={
                  isAr
                    ? 'وضع آيفي لي 6: تركيز تسلسلي صارم، يُقفل الانتقال لأي مهمة حتى إتمام المهمة الحالية لمنع التشتت'
                    : 'Ivy Lee Sequential Lock: locks subsequent tasks until current one is finished'
                }
              >
                <span>{ivyLeeLockEnabled ? '🔒' : '🔓'}</span>
                <span>{isAr ? 'قفل آيفي لي' : 'Ivy Lee Lock'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAddTask(!showAddTask)}
                className="touch-target-y min-h-[40px] px-3.5 py-1.5 rounded-full bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold dark:hover:bg-solar-gold/90 text-white dark:text-plum-deep text-xs font-bold flex items-center gap-1 cursor-pointer shadow-2xs transition-all active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('add_work_task')}</span>
              </button>
            </div>
          </div>

          {/* Eisenhower Matrix Quadrant Header Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {/* Do First */}
            <div className="p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/50 flex items-center justify-between gap-1.5">
              <div>
                <span className="text-[11px] font-bold text-rose-900 dark:text-rose-200 block">
                  {isAr ? '🔥 أنجز فوراً' : '🔥 Do First'}
                </span>
                <span className="text-[11px] text-rose-800/75 dark:text-rose-300/80 block">
                  {isAr ? 'أولوية قصوى' : 'Urgent / High'}
                </span>
              </div>
              <span className="w-6 h-6 rounded-full bg-rose-700 text-white text-xs font-mono tabular-nums font-bold flex items-center justify-center shrink-0">
                {doFirstCount}
              </span>
            </div>

            {/* Schedule */}
            <div className="p-2.5 rounded-2xl bg-plum-soft dark:bg-plum-royal/30 border border-plum-border dark:border-plum-royal/50 flex items-center justify-between gap-1.5">
              <div>
                <span className="text-[11px] font-bold text-plum-deep dark:text-plum-soft block">
                  {isAr ? '🎨 جدولة عميقة' : '🎨 Schedule'}
                </span>
                <span className="text-[11px] text-plum-deep/70 dark:text-plum-soft/75 block">
                  {isAr ? 'صانع • تركيز' : 'Maker Flow'}
                </span>
              </div>
              <span className="w-6 h-6 rounded-full bg-plum-royal text-white text-xs font-mono tabular-nums font-bold flex items-center justify-center shrink-0">
                {scheduleCount}
              </span>
            </div>

            {/* Delegate */}
            <div className="p-2.5 rounded-2xl bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/35 dark:border-solar-gold/40 flex items-center justify-between gap-1.5">
              <div>
                <span className="text-[11px] font-bold text-solar-gold-ink dark:text-solar-gold block">
                  {isAr ? '📋 تفويض وتنسيق' : '📋 Delegate'}
                </span>
                <span className="text-[11px] text-solar-gold-ink/75 dark:text-solar-gold/80 block">
                  {isAr ? 'مدير • متابعة' : 'Manager Ops'}
                </span>
              </div>
              <span className="w-6 h-6 rounded-full bg-solar-gold-ink text-white text-xs font-mono tabular-nums font-bold flex items-center justify-center shrink-0">
                {delegateCount}
              </span>
            </div>

            {/* Completed */}
            <div className="p-2.5 rounded-2xl bg-emerald-mist dark:bg-emerald-jewel/25 border border-emerald-jewel/30 flex items-center justify-between gap-1.5">
              <div>
                <span className="text-[11px] font-bold text-emerald-jewel dark:text-emerald-mist block">
                  {isAr ? '✓ مكتملة' : '✓ Completed'}
                </span>
                <span className="text-[11px] text-emerald-jewel/80 dark:text-emerald-mist/80 block">
                  {isAr ? 'حصاد اليوم' : 'Done Today'}
                </span>
              </div>
              <span className="w-6 h-6 rounded-full bg-emerald-jewel text-white text-xs font-mono tabular-nums font-bold flex items-center justify-center shrink-0">
                {completedTasksCount}
              </span>
            </div>
          </div>

          {/* Quick Domain-Tailored Task Chips */}
          <div className="p-3.5 bg-opaline-canvas dark:bg-zinc-900/70 rounded-2xl border border-plum-border/80 dark:border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-plum-deep dark:text-zinc-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold" />
                <span>
                  {isAr
                    ? `اقتراحات سريعة لمجالك (${domainPreset.titleAr}):`
                    : `Quick Suggestions (${domainPreset.titleEn}):`}
                </span>
              </span>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">
                {isAr ? 'اضغط للإضافة الفورية' : '1-tap to add'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(rhythm.isHalfDay ? domainPreset.halfDayTasks : domainPreset.weekdayTasks).map(
                (preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleAddPresetTask(preset.title, preset.durationMin)}
                    className="touch-target-y min-h-[36px] px-3 py-1 rounded-full bg-white dark:bg-zinc-900 hover:bg-emerald-mist/70 dark:hover:bg-zinc-800 border border-plum-border dark:border-white/10 text-plum-deep dark:text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-all shadow-2xs active:scale-95 cursor-pointer"
                  >
                    <Plus className="w-3 h-3 text-emerald-jewel dark:text-emerald-mist" />
                    <span>{preset.title}</span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                      {preset.durationMin}m
                    </span>
                  </button>
                )
              )}
            </div>
          </div>

          {/* Add Task Form */}
          {showAddTask && (
            <form
              onSubmit={handleAddTask}
              className="p-4 rounded-2xl bg-opaline-canvas dark:bg-zinc-900 border border-plum-border dark:border-white/10 space-y-3 animate-fade-in"
            >
              <input
                type="text"
                placeholder={t('task_title_placeholder')}
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                className="w-full py-2.5 px-3 rounded-xl bg-white dark:bg-zinc-950 border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-100 focus:outline-hidden focus:border-plum-royal dark:focus:border-solar-gold font-medium"
              />
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex-1 min-w-[120px] flex items-center gap-1.5">
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-400">{t('task_estimated_min')}:</span>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    step={5}
                    value={newTaskEstimate}
                    onChange={(e) => setNewTaskEstimate(Number(e.target.value))}
                    className="w-16 py-1.5 px-2 rounded-lg bg-white dark:bg-zinc-950 border border-plum-border dark:border-white/15 text-xs font-mono tabular-nums font-bold text-center text-plum-deep dark:text-zinc-100"
                  />
                </div>
                <select
                  value={newTaskPriority}
                  onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                  className="py-1.5 px-2.5 rounded-lg bg-white dark:bg-zinc-950 border border-plum-border dark:border-white/15 text-xs font-medium text-plum-deep dark:text-zinc-100"
                >
                  <option value="high">{t('task_priority_high')}</option>
                  <option value="medium">{t('task_priority_medium')}</option>
                  <option value="normal">{t('task_priority_normal')}</option>
                </select>

                {/* Maker vs Manager Selector */}
                <div className="flex items-center gap-1 bg-white dark:bg-zinc-950 p-0.5 rounded-lg border border-plum-border dark:border-white/15">
                  <button
                    type="button"
                    onClick={() => setNewTaskRole('maker')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                      newTaskRole === 'maker'
                        ? 'bg-plum-soft text-plum-royal shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    🎨 {isAr ? 'صانع' : 'Maker'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewTaskRole('manager')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                      newTaskRole === 'manager'
                        ? 'bg-solar-gold-soft text-solar-gold-ink shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    📋 {isAr ? 'مدير' : 'Manager'}
                  </button>
                </div>

                {/* Optional Task Alarm Reminder */}
                <div className="flex items-center gap-1.5 bg-white dark:bg-zinc-950 px-2.5 py-1 rounded-lg border border-plum-border dark:border-white/15">
                  <label className="flex items-center gap-1 cursor-pointer text-[11px] font-bold text-zinc-600 dark:text-zinc-400">
                    <input
                      type="checkbox"
                      checked={newTaskReminderEnabled}
                      onChange={(e) => setNewTaskReminderEnabled(e.target.checked)}
                      className="w-3.5 h-3.5 accent-plum-royal rounded cursor-pointer"
                    />
                    <span>⏰ {isAr ? 'تنبيه' : 'Alarm'}</span>
                  </label>
                  {newTaskReminderEnabled && (
                    <input
                      type="time"
                      value={newTaskReminderTime}
                      onChange={(e) => setNewTaskReminderTime(e.target.value)}
                      className="px-1.5 py-0.5 rounded bg-opaline-canvas dark:bg-zinc-800 border border-plum-border dark:border-white/15 text-[11px] font-mono tabular-nums font-bold text-plum-deep dark:text-white"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  className="min-h-[40px] py-1.5 px-4 rounded-full bg-emerald-jewel hover:bg-emerald-jewel/90 text-white text-xs font-bold cursor-pointer"
                >
                  {isAr ? 'إضافة' : 'Add'}
                </button>
              </div>
            </form>
          )}

          {/* Maker vs Manager Ratio & Context-Switching Guard */}
          {tasks.length > 0 && (
            <div className="p-3.5 bg-opaline-canvas dark:bg-zinc-900/70 rounded-2xl border border-plum-border/90 dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs gap-2 flex-wrap tabular-nums">
                <div className="flex items-center gap-1.5 font-bold">
                  <span className="w-2.5 h-2.5 rounded-full bg-plum-royal inline-block" />
                  <span className="text-plum-deep dark:text-zinc-200">
                    {isAr ? 'صانع (عمل عميق):' : 'Maker:'} {makerPercentage}% ({totalMakerMins}m)
                  </span>
                </div>
                <div className="flex items-center gap-1.5 font-bold">
                  <span className="w-2.5 h-2.5 rounded-full bg-solar-gold inline-block" />
                  <span className="text-zinc-600 dark:text-zinc-400">
                    {isAr ? 'مدير (تنسيق واجتماعات):' : 'Manager:'} {managerPercentage}% ({totalManagerMins}m)
                  </span>
                </div>
              </div>

              {/* Segmented Progress bar */}
              <div className="w-full h-2.5 rounded-full bg-plum-soft dark:bg-zinc-800 overflow-hidden flex">
                <div
                  style={{ width: `${makerPercentage}%` }}
                  className="h-full bg-plum-royal border-e border-white/30 transition-all duration-500"
                />
                <div
                  style={{ width: `${managerPercentage}%` }}
                  className="h-full bg-solar-gold transition-all duration-500"
                />
              </div>

              {hasContextSwitchingPenalty && (
                <div className="p-2.5 rounded-xl bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/35 text-[11px] text-plum-deep dark:text-solar-gold-soft flex items-center gap-1.5 font-medium">
                  <span>⚠️</span>
                  <span>
                    {isAr
                      ? 'تنبيه التبديل الذهني: هناك تنقل متكرر بين مهام الصانع والمدير! يُنصح بجدولة مهام المدير في كتلة واحدة بعد الظهر لحماية التركيز العميق.'
                      : 'Context Switch Warning: Alternating frequently between Maker and Manager tasks costs cognitive momentum.'}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Tasks List */}
          <div ref={tasksListRef} className="space-y-2.5">
            {tasks.map((task) => {
              const isCurrent = activeTaskId === task.id;
              const isIvyLeeActive =
                ivyLeeLockEnabled && !task.completed && task.id === activeIvyLeeTask?.id;
              const isIvyLeeLocked =
                ivyLeeLockEnabled && !task.completed && task.id !== activeIvyLeeTask?.id;
              const isMaker = (task.taskRole || 'maker') === 'maker';

              return (
                <div
                  key={task.id}
                  className={`p-3.5 rounded-[24px] border transition-all flex items-center justify-between gap-3 ${
                    task.completed
                      ? 'bg-emerald-mist/60 dark:bg-emerald-jewel/20 border-emerald-jewel/30 dark:border-emerald-jewel/40 opacity-85'
                      : isIvyLeeActive
                      ? 'bg-solar-gold-soft/80 dark:bg-solar-gold/15 border-solar-gold/55 shadow-sm ring-2 ring-solar-gold/30'
                      : isIvyLeeLocked
                      ? 'bg-opaline-canvas/60 dark:bg-zinc-950/30 border-plum-border/60 dark:border-zinc-900/80 opacity-75'
                      : isCurrent
                      ? 'bg-plum-soft/85 dark:bg-plum-royal/30 border-plum-royal/45 dark:border-solar-gold/45 shadow-xs'
                      : isSurvival && task.id === anchorTask?.id
                      ? 'bg-solar-gold-soft/80 dark:bg-solar-gold/15 border-solar-gold/50 shadow-xs ring-1 ring-solar-gold/30'
                      : 'bg-white dark:bg-zinc-900/90 border-plum-border/80 dark:border-white/10 hover:border-plum-royal/35'
                  }`}
                >
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleToggleTask(task)}
                      aria-label={task.completed ? (isAr ? 'إلغاء الإنجاز' : 'Mark incomplete') : (isAr ? 'إتمام المهمة' : 'Complete task')}
                      className="touch-target cursor-pointer shrink-0 transition-transform active:scale-90 flex items-center justify-center"
                    >
                      {task.completed ? (
                        <span className="w-5 h-5 rounded-full bg-emerald-jewel text-white flex items-center justify-center shadow-2xs">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </span>
                      ) : (
                        <Circle className="w-5 h-5 text-plum-border dark:text-zinc-600 hover:text-emerald-jewel" />
                      )}
                    </button>
                    <div className="truncate">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-xs font-bold block truncate ${
                            task.completed
                              ? 'line-through text-zinc-500 dark:text-zinc-500'
                              : 'text-plum-deep dark:text-zinc-100'
                          }`}
                        >
                          {task.title}
                        </span>
                        {isIvyLeeActive && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-plum-royal text-solar-gold-soft shrink-0">
                            🎯 {isAr ? 'المهمة النشطة #1' : 'Ivy Lee Active #1'}
                          </span>
                        )}
                        {isIvyLeeLocked && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-plum-soft dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 shrink-0 flex items-center gap-1">
                            🔒 {isAr ? 'مقفلة حتى إتمام #1' : 'Locked until #1 done'}
                          </span>
                        )}
                        {isSurvival && !task.completed && task.id === anchorTask?.id && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-plum-royal text-solar-gold-soft shrink-0">
                            ⭐ {isAr ? 'مهمة النجاة 100%' : 'MVD Anchor'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-400 font-mono tabular-nums mt-0.5 flex-wrap">
                        <span>{task.estimatedMinutes}m est</span>
                        {task.actualMinutes > 0 && (
                          <span className="text-emerald-jewel dark:text-emerald-mist font-bold">
                            ({task.actualMinutes}m actual)
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            task.completed
                              ? 'bg-emerald-mist text-emerald-jewel dark:bg-emerald-jewel/30 dark:text-emerald-mist'
                              : task.priority === 'high'
                              ? 'bg-rose-100 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200'
                              : task.priority === 'medium'
                              ? 'bg-solar-gold-soft text-solar-gold-ink dark:bg-solar-gold/20 dark:text-solar-gold'
                              : 'bg-plum-soft/75 text-plum-deep/80 dark:bg-zinc-800 dark:text-zinc-400'
                          }`}
                        >
                          {task.priority === 'high'
                            ? isAr
                              ? 'أنجز فوراً'
                              : 'Do First'
                            : task.priority}
                        </span>

                        {/* Maker vs Manager Toggle Chip */}
                        <button
                          type="button"
                          onClick={() => handleToggleTaskRole(task)}
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold cursor-pointer transition-all ${
                            isMaker
                              ? 'bg-plum-soft text-plum-royal dark:bg-plum-royal/40 dark:text-plum-soft'
                              : 'bg-solar-gold-soft text-solar-gold-ink dark:bg-solar-gold/20 dark:text-solar-gold'
                          }`}
                          title={isAr ? 'اضغط للتبديل بين صانع (عميق) ومدير (تنسيق)' : 'Toggle Maker / Manager'}
                        >
                          {isMaker ? (isAr ? '🎨 صانع' : '🎨 Schedule') : (isAr ? '📋 مدير' : '📋 Delegate')}
                        </button>

                        {/* Reminder Badge */}
                        {task.reminderTime && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums font-bold flex items-center gap-0.5 ${
                              task.reminderEnabled
                                ? 'bg-solar-gold-soft text-solar-gold-ink border border-solar-gold/35'
                                : 'bg-plum-soft/60 text-zinc-400 dark:bg-zinc-800 line-through'
                            }`}
                          >
                            ⏰ {task.reminderTime}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!task.completed && (
                      <>
                        {/* Alarm Reminder Toggle */}
                        <button
                          type="button"
                          onClick={async () => {
                            soundSynth.playTactileClick();
                            haptic.vibrateLight();
                            const nextEnabled = !task.reminderEnabled;
                            const nextTime = task.reminderTime || '12:00';
                            await db.workday_tasks.update(task.id, {
                              reminderEnabled: nextEnabled,
                              reminderTime: nextTime,
                            });
                            autonomousNotificationScheduler.scheduleAllUpcomingAlarms().catch(() => {});
                          }}
                          aria-label={isAr ? 'تبديل المنبه' : 'Toggle alarm'}
                          title={
                            task.reminderEnabled
                              ? (isAr ? `تنبيه نشط في ${task.reminderTime} (انقر لتعطيل المنبه)` : `Alarm active at ${task.reminderTime}`)
                              : (isAr ? 'ضبط منبه مستقل لهذه المهمة ⏰' : 'Set alarm for this task')
                          }
                          className={`touch-target w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                            task.reminderEnabled
                              ? 'bg-solar-gold-soft text-solar-gold-ink border-solar-gold/40 shadow-2xs'
                              : 'bg-opaline-canvas dark:bg-zinc-900 text-zinc-500 hover:text-solar-gold-ink border-plum-border dark:border-white/10'
                          }`}
                        >
                          <Bell className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleAiDeconstructTask(task)}
                          disabled={deconstructingTaskId === task.id}
                          aria-label={isAr ? 'تفكيك المهمة' : 'Deconstruct task'}
                          title={isAr ? 'تفكيك المهمة بالذكاء الاصطناعي لـ 3 خطوات مجهرية' : 'Deconstruct with AI into 3 tiny steps'}
                          className="touch-target w-9 h-9 rounded-full bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-plum-soft hover:opacity-85 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Sparkles className={`w-3.5 h-3.5 ${deconstructingTaskId === task.id ? 'animate-spin' : ''}`} />
                        </button>

                        {onOpenTwoMinuteRule && (
                          <button
                            type="button"
                            onClick={() => {
                              soundSynth.playTactileClick();
                              haptic.vibrateLight();
                              setActiveTaskId(task.id);
                              onOpenTwoMinuteRule(task.title);
                            }}
                            aria-label={isAr ? 'بدء قاعدة الدقيقتين' : 'Start 2-minute rule'}
                            title={isAr ? 'بدء قاعدة الدقيقتين (120 ثانية) لهذه المهمة ⚡' : 'Start 2-Minute Rule (120s) ⚡'}
                            className="touch-target w-9 h-9 rounded-full bg-solar-gold-soft dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold hover:opacity-85 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Zap className="w-3.5 h-3.5 fill-solar-gold" />
                          </button>
                        )}

                        {isIvyLeeLocked ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundSynth.playWarningSound();
                              haptic.vibrateLight();
                            }}
                            className="min-h-[36px] px-2.5 py-1 rounded-full text-xs font-bold bg-plum-soft/60 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 cursor-not-allowed flex items-center gap-1 border border-plum-border dark:border-white/10"
                            title={
                              isAr
                                ? 'مقفلة بوضع آيفي لي: أنجز المهمة الأولى أولاً لمنع التشتت الذهني!'
                                : 'Locked by Ivy Lee: complete Task #1 first!'
                            }
                          >
                            <span>🔒</span>
                            <span>{isAr ? 'مقفل' : 'Locked'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              soundSynth.playTactileClick();
                              setActiveTaskId(task.id);
                            }}
                            className={`touch-target-y min-h-[36px] px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                              isCurrent
                                ? 'bg-plum-royal dark:bg-emerald-jewel text-white shadow-xs'
                                : 'bg-plum-soft/80 dark:bg-zinc-800 hover:bg-emerald-mist text-plum-deep dark:text-zinc-200'
                            }`}
                          >
                            {isCurrent ? (isAr ? 'نشطة ⚡' : 'Active ⚡') : (isAr ? 'تركيز' : 'Focus')}
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(task.id)}
                      aria-label={isAr ? 'حذف المهمة' : 'Delete task'}
                      className="touch-target w-9 h-9 rounded-full flex items-center justify-center text-zinc-400 hover:text-rose-600 dark:text-zinc-500 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {tasks.length === 0 && (
              <div className="text-center py-6 text-xs text-zinc-500 dark:text-zinc-400 border border-dashed border-plum-border dark:border-white/15 rounded-2xl">
                {t('no_tasks_today')}
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* Urge Control Wave Overlay Modal */}
      {isUrgeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('urge_surfing_title')}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-plum-deep/75 backdrop-blur-xs animate-fade-in"
        >
          <div className="w-full max-w-md p-6 rounded-[28px] bg-opaline-canvas dark:bg-zinc-950 border border-plum-border dark:border-white/15 text-center space-y-5 relative overflow-hidden shadow-2xl">
            {/* Box Breathing Circle (4s Inhale -> 4s Hold -> 4s Exhale -> 4s Rest) */}
            {(() => {
              const cycleSec = (60 - urgeSeconds) % 16;
              let phaseTitle = isAr ? 'شهيق عميق من الأنف (4ث)' : 'Deep Inhale (4s)';
              let phaseColor = 'text-plum-royal dark:text-plum-soft';
              let circleClass = 'scale-115 border-plum-royal bg-plum-soft dark:bg-plum-royal/35 shadow-lg';

              if (cycleSec >= 4 && cycleSec < 8) {
                phaseTitle = isAr ? 'حبس النفس بهدوء (4ث)' : 'Hold Breath (4s)';
                phaseColor = 'text-solar-gold-ink dark:text-solar-gold';
                circleClass = 'scale-125 border-solar-gold bg-solar-gold-soft dark:bg-solar-gold/20 shadow-xl';
              } else if (cycleSec >= 8 && cycleSec < 12) {
                phaseTitle = isAr ? 'زفير بطيء ومريح (4ث)' : 'Slow Exhale (4s)';
                phaseColor = 'text-emerald-jewel dark:text-emerald-mist';
                circleClass = 'scale-95 border-emerald-jewel bg-emerald-mist dark:bg-emerald-jewel/25 shadow-md';
              } else if (cycleSec >= 12) {
                phaseTitle = isAr ? 'سكون وفراغ واسترخاء (4ث)' : 'Rest & Stillness (4s)';
                phaseColor = 'text-plum-deep dark:text-zinc-200';
                circleClass = 'scale-90 border-plum-border bg-white dark:bg-zinc-900';
              }

              return (
                <div className="space-y-4">
                  <div className={`w-28 h-28 mx-auto rounded-full border-3 flex flex-col items-center justify-center transition-all duration-1000 ease-in-out ${circleClass}`}>
                    <span className="text-3xl font-mono tabular-nums font-bold text-plum-deep dark:text-white">
                      {urgeSeconds}s
                    </span>
                    <span className="text-[11px] font-mono font-bold text-plum-deep/75 dark:text-zinc-400">
                      {isAr ? 'ركوب الموجة' : 'Urge Surfing'}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <span className={`text-xs font-bold ${phaseColor} block transition-colors duration-500`}>
                      🧘 {phaseTitle}
                    </span>
                    <h3 className="font-bold text-sm text-plum-deep dark:text-zinc-100">
                      {t('urge_surfing_title')}
                    </h3>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-xs mx-auto">
                      {t('urge_surfing_desc')}
                    </p>
                  </div>
                </div>
              );
            })()}

            {urgeSeconds === 0 ? (
              <div className="p-3 rounded-2xl bg-emerald-mist text-emerald-jewel dark:bg-emerald-jewel/25 dark:text-emerald-mist text-xs font-bold animate-bounce">
                🎉 {t('urge_surfing_resisted')}
              </div>
            ) : (
              <div className="text-[11px] font-mono font-semibold text-plum-deep dark:text-plum-soft bg-plum-soft dark:bg-plum-royal/30 py-1.5 px-3.5 rounded-full inline-block border border-plum-border dark:border-plum-royal/50">
                🌊 الرغبة كالموجة: ترتفع ثم تبلغ ذروتها وتتلاشى تماماً دون أن تستجيب لها
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsUrgeOpen(false)}
              className="w-full min-h-[44px] py-2.5 rounded-full bg-plum-royal hover:bg-plum-deep dark:bg-emerald-jewel dark:hover:bg-emerald-jewel/90 text-white text-xs font-bold cursor-pointer transition-all active:scale-95"
            >
              {isAr ? 'إغلاق والعودة للتركيز' : 'Close and Return to Focus'}
            </button>
          </div>
        </div>
      )}

      {/* Dopamine Sanctuary (محراب الاحتجاب) & 5-Second Friction Vault */}
      {isSanctuaryOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? 'خلوة التركيز العميق وعزل المشتتات' : 'Deep Focus Sanctuary'}
          className="fixed inset-0 z-50 bg-plum-deep text-white flex flex-col justify-between p-6 sm:p-10 select-none animate-fade-in"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-solar-gold/15 border border-solar-gold/35 text-solar-gold flex items-center justify-center shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2 flex-wrap">
                  <span>{isAr ? 'خلوة التركيز العميق وعزل المشتتات' : 'Deep Focus Sanctuary'}</span>
                  <span className="text-[11px] uppercase font-mono px-2.5 py-0.5 rounded-full bg-emerald-jewel/35 text-emerald-mist border border-emerald-mist/30">
                    {isAr ? 'عزل كامل' : 'Total Isolation'}
                  </span>
                </h2>
                <p className="text-xs text-white/70">
                  {isAr ? 'صفر إشعارات، صفر محفزات لحظية، تدفق ذهني كامل' : 'Zero notifications, zero dopamine traps, pure flow state'}
                </p>
              </div>
            </div>

            {/* Ambient Sound Selector within Sanctuary */}
            <div className="flex items-center gap-1.5 bg-plum-royal/60 border border-solar-gold/25 p-1.5 rounded-xl">
              <span className="text-[11px] text-white/75 px-1 font-bold">{isAr ? 'الخلفية:' : 'Sound:'}</span>
              {(['none', 'brown', 'rain', 'alpha', 'theta'] as AmbientSoundType[]).map((snd) => (
                <button
                  key={snd}
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    setAmbientSound(snd);
                  }}
                  aria-label={snd === 'none' ? (isAr ? 'صامت' : 'Mute sound') : snd}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition-all cursor-pointer ${
                    ambientSound === snd
                      ? 'bg-solar-gold text-plum-deep'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {snd === 'none' ? <VolumeX className="w-3.5 h-3.5" /> : snd}
                </button>
              ))}
            </div>
          </div>

          {/* Center Focus Orb & Giant Tabular Timer */}
          <div className="flex flex-col items-center justify-center my-auto space-y-6 text-center">
            {/* Active Task Banner */}
            {activeTask ? (
              <div className="max-w-2xl px-6 py-3.5 rounded-2xl bg-plum-royal/55 border border-solar-gold/25">
                <span className="text-xs font-bold text-solar-gold uppercase block mb-1">
                  {isAr ? 'الهدف الموجه الحالي' : 'Active Singular Focus'}
                </span>
                <p className="text-xl sm:text-2xl font-bold text-white truncate">
                  {activeTask.title}
                </p>
              </div>
            ) : (
              <div className="text-white/60 text-sm font-medium">
                {isAr ? 'جلسة تدفق حر بدون مهام محددة' : 'Open Flow Deep Focus'}
              </div>
            )}

            {/* Giant tabular digits with subtle solar gold radiance */}
            <div className="relative flex flex-col items-center justify-center">
              <div className="text-8xl sm:text-9xl font-bold font-mono tracking-tighter text-white tabular-nums drop-shadow-[0_0_40px_rgba(212,155,53,0.22)]">
                <bdi dir="ltr">
                  {timer.remainingSec > 0
                    ? formatTime(timer.remainingSec)
                    : `${isBreakPhase ? restMin : workMin}:00`}
                </bdi>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-solar-gold animate-ping" />
                <span className="text-xs uppercase font-mono text-white/75">
                  {isBreakPhase
                    ? (isAr ? 'فترة استراحة هادئة' : 'Quiet Rest Interval')
                    : (isAr ? 'عقل حاضر • صفر مشتتات' : 'Deep Work State')}
                </span>
              </div>
            </div>

            {/* Quick Play/Pause Control */}
            <div className="flex items-center gap-3 pt-2">
              {!timer.isRunning ? (
                <button
                  type="button"
                  onClick={timer.remainingSec > 0 ? handleResume : handleStartWork}
                  className="min-h-[48px] py-3 px-8 rounded-2xl bg-solar-gold hover:bg-solar-gold/90 text-plum-deep font-bold text-sm flex items-center gap-2 shadow-lg active:scale-95 transition-all cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{timer.remainingSec > 0 ? (isAr ? 'متابعة الجلسة' : 'Resume') : (isAr ? 'بدء سويعة الإنجاز' : 'Start Focus')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePause}
                  className="min-h-[48px] py-3 px-8 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm flex items-center gap-2 border border-white/15 active:scale-95 transition-all cursor-pointer"
                >
                  <Pause className="w-4 h-4" />
                  <span>{isAr ? 'إيقاف مؤقت' : 'Pause'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Bottom Bar: 5-Second Friction Vault */}
          <div className="flex flex-col items-center space-y-3 pt-6 border-t border-white/10">
            <div className="text-center space-y-1">
              <p className="text-xs text-white/65">
                {isAr
                  ? 'لحماية تدفقك الذهني من الاندفاع اللحظي، كسر الخلوة يتطلب ضغطاً متواصلاً لمدة 5 ثوانٍ'
                  : 'To guard deep flow against impulsive tab switching, exiting requires a continuous 5-second hold'}
              </p>
            </div>

            {/* Hold Button with Progress Bar */}
            <div className="relative w-full max-w-sm">
              <button
                type="button"
                onMouseDown={startExitHold}
                onMouseUp={cancelExitHold}
                onMouseLeave={cancelExitHold}
                onTouchStart={startExitHold}
                onTouchEnd={cancelExitHold}
                className="relative w-full min-h-[48px] overflow-hidden py-3.5 px-6 rounded-2xl bg-plum-royal/55 border border-white/15 text-white/90 font-bold text-xs flex items-center justify-center gap-2 select-none active:scale-[0.99] transition-transform cursor-pointer tabular-nums"
              >
                {/* Progress fill */}
                <div
                  className="absolute inset-0 bg-rose-900/70 border-e-2 border-rose-400 transition-all duration-75 pointer-events-none"
                  style={{ width: `${exitHoldProgress}%` }}
                />
                <span className="relative z-10 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-rose-300" />
                  {exitHoldProgress > 0
                    ? (isAr ? `جاري إنهاء الجلسة... (${Math.round(exitHoldProgress)}%)` : `Exiting session... (${Math.round(exitHoldProgress)}%)`)
                    : (isAr ? 'اضغط مطولاً لمدة 5 ثوانٍ للإنهاء 🔒' : 'Press & Hold 5s to Exit 🔒')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
