/**
 * Backup localStorage key registry (RFC-001 Wave 2 — backup completeness).
 *
 * Every `midmar_*` localStorage key used by the app is classified here into
 * exactly one of three categories:
 *
 *  - 'user'      → user data / settings. Exported in backups and restored on import.
 *  - 'secret'    → credentials, sessions, device identity, security config.
 *                  NEVER exported and NEVER restored (even if present in a crafted file).
 *  - 'transient' → caches, notification dedup markers, lockout counters, device-local
 *                  UI flags, sync cursors. Skipped on export and ignored on import.
 *
 * Policy: explicit allowlist. A `midmar_*` key that matches none of the rules is
 * 'unknown' and is EXCLUDED from export (a dev-only warning lists it so that it can
 * be classified here).
 *
 * Non-storage identifiers that merely look like keys (intentionally NOT registered):
 *  - `midmar_switch_work_mode`          → CustomEvent name (window event, not storage)
 *  - `midmar_vocabulary_anki_export_*`  → download file name
 */

export type BackupKeyCategory = 'user' | 'secret' | 'transient' | 'unknown';

// ─────────────────────────────────────────────────────────────────────────────
// (a) USER DATA & SETTINGS — backed up and restored
// ─────────────────────────────────────────────────────────────────────────────

/** Exact user-data keys (sorted). */
export const USER_DATA_KEYS: readonly string[] = [
  // Focus / work / productivity
  'midmar_active_focus_target',
  'midmar_active_station',
  'midmar_hud_parking_lot',
  'midmar_ivy_lee_lock',
  'midmar_prayer_sprint_minutes',
  'midmar_sprint_ambient',
  'midmar_sprint_checkpoints',
  'midmar_sprint_focus',
  'midmar_sprint_output',
  'midmar_sprint_selected_mins',
  'midmar_urge_count',
  'midmar_user_schedule_prefs',
  'midmar_work_niyyah',
  'midmar_work_view_mode',
  // Evening / retro / journaling
  'midmar_day_rating',
  'midmar_endorphin_rating',
  'midmar_evening_coding_notes',
  'midmar_evening_mode',
  'midmar_evening_univ_notes',
  'midmar_evening_univ_title',
  'midmar_gratitude_note',
  'midmar_retro_rating',
  'midmar_retro_reflection',
  'midmar_today_quote',
  'midmar_tomorrow_anchor',
  'midmar_win_1',
  'midmar_win_2',
  'midmar_win_3',
  // AI coach conversation (user content, not credentials)
  'midmar_ai_chat_history',
  // Spiritual / Quran / dhikr / audio
  'midmar_asr_method',
  'midmar_atheer_daily_pledges_v1',
  'midmar_atheer_queue_v1',
  'midmar_atheer_studio_prefs_v1',
  'midmar_atheer_track_progress_v1',
  'midmar_audio_favs',
  'midmar_audio_gems_v1',
  'midmar_body_niyyah',
  'midmar_completed_audio_ids_v1',
  'midmar_custom_dhikrs_v1',
  'midmar_custom_faith_series',
  'midmar_faith_audio_resume',
  'midmar_faith_favorites',
  'midmar_faith_series_play_mode',
  'midmar_friday_salawat',
  'midmar_hifz_mastery_log_v1',
  'midmar_hifz_studio_state_v2',
  'midmar_island_confirmed_prayers',
  'midmar_island_quick_tasbih',
  'midmar_niyyah_locked_date',
  'midmar_pre_adhan_alert_armed',
  'midmar_qadaa_state_v1',
  'midmar_quran_echo_gap',
  'midmar_quran_reciter',
  'midmar_quran_repeat',
  'midmar_selected_niyyah_ids',
  'midmar_tadabbur_bookmarks',
  'midmar_tasbih_cycles',
  // Body / gym / sport
  'midmar_athlete_age',
  'midmar_athlete_level',
  'midmar_body_goal',
  'midmar_calisthenics_skill',
  'midmar_gym_audio_channel',
  'midmar_gym_audio_speed',
  'midmar_gym_audio_vol',
  'midmar_last_completed_split',
  'midmar_movement_cat',
  'midmar_neat_spark',
  'midmar_secondary_sport',
  'midmar_sleep_hygiene_checks',
  'midmar_team_matches_log',
  'midmar_user_gender_profile',
  'midmar_workout_exercises',
  'midmar_yesterday_split',
  // Learning / language / reading / chess
  'midmar_book_quotes_v1',
  'midmar_books_library_v1',
  'midmar_chess_attempts_date',
  'midmar_chess_attempts_left',
  'midmar_chess_gauntlet_date',
  'midmar_chess_repertoire_notes',
  'midmar_chess_solved_puzzles',
  'midmar_chess_today_solved',
  'midmar_english_level',
  'midmar_english_persona',
  'midmar_english_region',
  'midmar_english_role',
  'midmar_english_studio_ignored',
  'midmar_language_active',
  'midmar_language_custom_words',
  'midmar_language_progress',
  'midmar_language_quota',
  'midmar_language_target',
  'midmar_learning_logs_v1',
  'midmar_learning_subtab',
  'midmar_learning_tracks_v1',
  'midmar_poetry_bookmarks',
  'midmar_reading_daily_stats_v1',
  'midmar_wisdom_bookmarks',
  // Appearance / language / UX preferences
  'midmar_full_width',
  'midmar_header_pins',
  'midmar_lang',
  'midmar_language',
  'midmar_luxury_theme',
  'midmar_notification_tones',
  'midmar_palette',
  'midmar_sound_muted',
  'midmar_theme',
  'midmar_theme_mode',
  'midmar_theme_palette',
  // One-time migration / onboarding flags that MUST travel with restored data:
  // without the calm-notifications flag the scheduler would re-run its migration
  // and overwrite the restored notification settings.
  'midmar_calm_notifications_migrated_v1',
  'midmar_onboarding_wizard_seen',
];

/** Prefix (template-literal) user-data keys, e.g. `midmar_muhasabah_${date}`. */
export const USER_DATA_PREFIXES: readonly string[] = [
  'midmar_active_tasbih_', // `${presetId}` in-progress tasbih session
  'midmar_focus_mins_', // `${date}` daily focus minutes
  'midmar_language_passed_exams_', // `${targetLang}`
  'midmar_muhasabah_', // `${date}` self-accounting journal
  'midmar_sadaqah_', // `${date}` charity log
  'midmar_sessions_', // `${date}` daily focus session count
  'midmar_standup_', // `${date}` agile stand-up notes
];

// ─────────────────────────────────────────────────────────────────────────────
// (b) SECRETS / SESSIONS / DEVICE IDENTITY / SECURITY CONFIG — never backed up
// ─────────────────────────────────────────────────────────────────────────────

export const SECRET_KEYS: readonly string[] = [
  'midmar_ai_config', // AI provider config (may contain API keys)
  'midmar_auth_persistent_session',
  'midmar_auth_session',
  'midmar_auth_session_local',
  'midmar_server_sync_token', // companion-server bearer token
  'midmar_client_device_id', // per-device identity; must not be cloned to another device
  'midmar_autolock_minutes', // security config; a crafted backup must not weaken auto-lock
  'midmar_explicit_locked', // lock state (sessionStorage)
  'midmar_last_active_account_id', // session identity hint
  'midmar_last_activity_ts', // auto-lock idle timer
];

export const SECRET_PREFIXES: readonly string[] = ['midmar_auth_'];

/**
 * Heuristic guard: any key containing one of these whole `_`-separated segments
 * is treated as a secret, even if it is (mistakenly) added to the user allowlist.
 * Whole-segment matching avoids false positives like `header_pins`, `sessions_`,
 * `tokens_saved_counter`.
 */
const SECRET_SEGMENTS = new Set([
  'token',
  'secret',
  'session',
  'apikey',
  'pin',
  'password',
  'passwd',
  'credential',
  'credentials',
  'auth',
  // Two-segment names like `api_key`, `gemini_key`, `private_key`, `bearer_value`, `jwt`
  'key',
  'keys',
  'bearer',
  'jwt',
  'private',
]);

// ─────────────────────────────────────────────────────────────────────────────
// (c) TRANSIENT / CACHE / DEDUP / DEVICE-LOCAL — skipped
// ─────────────────────────────────────────────────────────────────────────────

export const TRANSIENT_KEYS: readonly string[] = [
  // Per-build offline cache warm-up marker (device-local)
  'midmar_offline_warmed_build',
  // Notification dedup markers (restoring would suppress today's alerts)
  'midmar_notified_accountability_v2',
  'midmar_notified_prayers_v2',
  'midmar_notified_sleep_v2',
  // Caches & diagnostics
  'midmar_nlp_parse_cache',
  'midmar_tokens_saved_counter',
  'midmar_schedule_anomalies',
  'midmar_offline_audio_catalog', // index of CacheStorage audio (blobs are NOT in the backup)
  'midmar_gym_audio_channel_meta', // lazy-catalog UI cache for active channel
  // Lockout counters
  'midmar_pin_attempts_map',
  // Service worker / PWA / permission UI (device-local)
  'midmar_sw_reloaded_v13',
  'midmar_pwa_installed',
  'midmar_pwa_dismissed_until',
  'midmar_notif_banner_dismissed',
  // Companion-server sync cursors & pending queues (device-session specific;
  // restoring could skip deltas or double-submit)
  'midmar_server_last_synced_at',
  'midmar_server_last_delta_sync_ts',
  'midmar_community_dhikr_pending_v1',
];

export const TRANSIENT_PREFIXES: readonly string[] = [
  'midmar_prayer_online_', // online prayer-times API cache
  'midmar_online_prayer_synced_', // online prayer sync dedup
  'midmar_hifz_surah_v1_', // Quran text API cache
  'midmar_anchor_injected_', // daily anchor injection dedup
  'midmar_chunk_retry_', // lazy-chunk retry guard (sessionStorage)
  'midmar_notified_', // any future notification dedup marker
  'midmar_sw_reloaded_', // any future SW reload guard
];

// ─────────────────────────────────────────────────────────────────────────────
// Classification API
// ─────────────────────────────────────────────────────────────────────────────

const USER_SET = new Set(USER_DATA_KEYS);
const SECRET_SET = new Set(SECRET_KEYS);
const TRANSIENT_SET = new Set(TRANSIENT_KEYS);

const startsWithAny = (key: string, prefixes: readonly string[]) =>
  prefixes.some((p) => key.startsWith(p));

/** True if the key contains a credential-like `_`-separated segment. */
export function looksLikeSecretKey(key: string): boolean {
  return key
    .toLowerCase()
    .split(/[_\-.]/)
    .some((seg) => SECRET_SEGMENTS.has(seg));
}

/**
 * Classify a localStorage key. Precedence: secret → transient → user → unknown.
 * Secrets win over everything so that a misconfigured allowlist can never leak them.
 */
export function classifyLocalKey(key: string): BackupKeyCategory {
  if (SECRET_SET.has(key) || startsWithAny(key, SECRET_PREFIXES) || looksLikeSecretKey(key)) {
    return 'secret';
  }
  if (TRANSIENT_SET.has(key) || startsWithAny(key, TRANSIENT_PREFIXES)) {
    return 'transient';
  }
  if (USER_SET.has(key) || startsWithAny(key, USER_DATA_PREFIXES)) {
    return 'user';
  }
  return 'unknown';
}

/** Only category (a) keys may be exported or restored. */
export function isBackupableLocalKey(key: string): boolean {
  return classifyLocalKey(key) === 'user';
}

/** Max length (UTF-16 code units) of a single restored localStorage value (~1 MB). */
export const MAX_LOCAL_VALUE_LENGTH = 1_000_000;
/** Max combined length of all restored localStorage values (~5 MB, browser quota). */
export const MAX_LOCAL_TOTAL_LENGTH = 5_000_000;
