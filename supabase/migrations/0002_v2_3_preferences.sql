-- =============================================================================
-- Noteify 2.3 — User Preferences JSONB column for themes, fonts, time format,
-- and bypass mute settings
-- =============================================================================

alter table public.profiles
  add column if not exists preferences jsonb not null default '{
    "theme": "system",
    "colorTheme": "ivory-gold",
    "customAccentColor": null,
    "customBackgroundColor": null,
    "fontFamily": "system",
    "fontSize": "medium",
    "timeFormat": "12h",
    "bypassMute": true,
    "defaultDayReminder": true,
    "defaultHourReminder": true,
    "pushRemindersEnabled": true,
    "emailRemindersEnabled": false,
    "notificationSound": "system",
    "customSoundName": null,
    "customSoundUri": null
  }'::jsonb;
