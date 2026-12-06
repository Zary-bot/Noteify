import { z } from 'zod';

export const PrioritySchema = z.enum(['low', 'medium', 'high', 'urgent']);
export type Priority = z.infer<typeof PrioritySchema>;

export const RecurrenceFrequencySchema = z.enum([
  'none',
  'daily',
  'weekly',
  'monthly',
  'yearly',
]);
export type RecurrenceFrequency = z.infer<typeof RecurrenceFrequencySchema>;

export const RecurrenceRuleSchema = z.object({
  frequency: RecurrenceFrequencySchema,
  interval: z.number().int().min(1).max(365).default(1),
  endDate: z.string().nullable().optional(),
});
export type RecurrenceRule = z.infer<typeof RecurrenceRuleSchema>;

export const NotificationChannelSchema = z.enum([
  'local',
  'push',
  'web_push',
  'email',
]);
export type NotificationChannel = z.infer<typeof NotificationChannelSchema>;

export const ReminderUnitSchema = z.enum(['minutes', 'hours', 'days']);
export type ReminderUnit = z.infer<typeof ReminderUnitSchema>;

export const ReminderSchema = z.object({
  id: z.string(),
  activityId: z.string(),
  label: z.string(),
  value: z.number().int().min(0),
  unit: ReminderUnitSchema,
  offsetMinutes: z.number().int().min(0),
  channels: z.array(NotificationChannelSchema).default(['local']),
  triggerAt: z.string(),
  sentAt: z.string().nullable().default(null),
  enabled: z.boolean().default(true),
});
export type Reminder = z.infer<typeof ReminderSchema>;

export const SubtaskSchema = z.object({
  id: z.string(),
  activityId: z.string(),
  title: z.string().min(1).max(200),
  completed: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
  updatedAt: z.string(),
});
export type Subtask = z.infer<typeof SubtaskSchema>;

export const CategorySchema = z.object({
  id: z.string(),
  userId: z.string().nullable().default(null),
  name: z.string().min(1).max(50),
  color: z.string().default('#D97757'),
  icon: z.string().default('folder'),
  sortOrder: z.number().int().default(0),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().default(null),
});
export type Category = z.infer<typeof CategorySchema>;

export const TagSchema = z.object({
  id: z.string(),
  userId: z.string().nullable().default(null),
  name: z.string().min(1).max(40),
  color: z.string().default('#6E8B74'),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().default(null),
});
export type Tag = z.infer<typeof TagSchema>;

export const ActivitySchema = z.object({
  id: z.string(),
  userId: z.string().nullable().default(null),
  categoryId: z.string().nullable().default(null),
  tagIds: z.array(z.string()).default([]),
  title: z.string().min(1).max(140),
  richNotes: z.string().max(10000).default(''),
  priority: PrioritySchema.default('medium'),
  deadline: z.string(),
  recurrenceRule: RecurrenceRuleSchema.nullable().default(null),
  subtasks: z.array(SubtaskSchema).default([]),
  reminders: z.array(ReminderSchema).default([]),
  completed: z.boolean().default(false),
  completedAt: z.string().nullable().default(null),
  archived: z.boolean().default(false),
  archivedAt: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().default(null),
});
export type Activity = z.infer<typeof ActivitySchema>;

export const NotificationSoundModeSchema = z.enum(['system', 'signature', 'custom']);
export type NotificationSoundMode = z.infer<typeof NotificationSoundModeSchema>;

export const UserPreferencesSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']).default('system'),
  defaultDayReminder: z.boolean().default(true),
  defaultHourReminder: z.boolean().default(true),
  pushRemindersEnabled: z.boolean().default(true),
  emailRemindersEnabled: z.boolean().default(false),
  notificationSound: NotificationSoundModeSchema.default('system'),
  customSoundName: z.string().nullable().default(null),
  customSoundUri: z.string().nullable().default(null),
});
export type UserPreferences = z.infer<typeof UserPreferencesSchema>;

export const OutboxEntitySchema = z.enum(['activity', 'category', 'tag']);
export type OutboxEntity = z.infer<typeof OutboxEntitySchema>;

export const OutboxMutationSchema = z.object({
  id: z.string(),
  entityType: OutboxEntitySchema,
  entityId: z.string(),
  action: z.enum(['upsert', 'delete']),
  createdAt: z.string(),
});
export type OutboxMutation = z.infer<typeof OutboxMutationSchema>;

export const WorkspaceSnapshotSchema = z.object({
  activities: z.array(ActivitySchema).default([]),
  categories: z.array(CategorySchema).default([]),
  tags: z.array(TagSchema).default([]),
  outbox: z.array(OutboxMutationSchema).default([]),
  lastSyncedAt: z.string().nullable().default(null),
  preferences: UserPreferencesSchema.default({
    theme: 'system',
    defaultDayReminder: true,
    defaultHourReminder: true,
    pushRemindersEnabled: true,
    emailRemindersEnabled: false,
    notificationSound: 'system',
    customSoundName: null,
    customSoundUri: null,
  }),
});
export type WorkspaceSnapshot = z.infer<typeof WorkspaceSnapshotSchema>;

export interface ActivityDraftInput {
  id?: string;
  title: string;
  richNotes?: string;
  priority?: Priority;
  categoryId?: string | null;
  tagIds?: string[];
  deadline: string;
  recurrenceRule?: RecurrenceRule | null;
  subtasks?: Array<{ id?: string; title: string; completed?: boolean }>;
  dayReminder?: boolean;
  hourReminder?: boolean;
  customReminder?: {
    enabled: boolean;
    value: number;
    unit: ReminderUnit;
  } | null;
  channels?: NotificationChannel[];
}
