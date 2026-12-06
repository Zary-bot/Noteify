import type {
  Activity,
  Category,
  NotificationChannel,
  Priority,
  RecurrenceRule,
  Reminder,
  ReminderUnit,
  Tag,
} from './schemas';

/**
 * Generates an RFC 4122 UUID v4 across Browser, Node.js, and React Native Hermes.
 */
export function createId(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = (Math.random() * 16) | 0;
    const val = char === 'x' ? rand : (rand & 0x3) | 0x8;
    return val.toString(16);
  });
}

export function unitToMinutes(value: number, unit: ReminderUnit): number {
  if (unit === 'days') return value * 1440;
  if (unit === 'hours') return value * 60;
  return value;
}

export function computeTriggerIso(deadlineIso: string, offsetMinutes: number): string {
  const deadlineMs = new Date(deadlineIso).getTime();
  return new Date(deadlineMs - offsetMinutes * 60_000).toISOString();
}

export interface BuildRemindersOptions {
  dayReminder: boolean;
  hourReminder: boolean;
  customReminder?: {
    enabled: boolean;
    value: number;
    unit: ReminderUnit;
  } | null;
  channels?: NotificationChannel[];
}

export function buildRemindersForDeadline(
  activityId: string,
  deadlineIso: string,
  options: BuildRemindersOptions
): Reminder[] {
  const channels: NotificationChannel[] = options.channels?.length
    ? options.channels
    : ['local', 'push', 'web_push'];
  const list: Reminder[] = [];

  if (options.dayReminder) {
    list.push({
      id: createId(),
      activityId,
      label: '1 day before',
      value: 1,
      unit: 'days',
      offsetMinutes: 1440,
      channels,
      triggerAt: computeTriggerIso(deadlineIso, 1440),
      sentAt: null,
      enabled: true,
    });
  }

  if (options.hourReminder) {
    list.push({
      id: createId(),
      activityId,
      label: '1 hour before',
      value: 1,
      unit: 'hours',
      offsetMinutes: 60,
      channels,
      triggerAt: computeTriggerIso(deadlineIso, 60),
      sentAt: null,
      enabled: true,
    });
  }

  if (options.customReminder && options.customReminder.value > 0) {
    const offsetMinutes = unitToMinutes(
      options.customReminder.value,
      options.customReminder.unit
    );
    const unitLabel =
      options.customReminder.value === 1
        ? options.customReminder.unit.replace(/s$/, '')
        : options.customReminder.unit;
    list.push({
      id: createId(),
      activityId,
      label: `${options.customReminder.value} ${unitLabel} before`,
      value: options.customReminder.value,
      unit: options.customReminder.unit,
      offsetMinutes,
      channels,
      triggerAt: computeTriggerIso(deadlineIso, offsetMinutes),
      sentAt: null,
      enabled: options.customReminder.enabled,
    });
  }

  return list;
}

export function recalculateReminders(
  reminders: Reminder[],
  newDeadlineIso: string,
  activityId?: string
): Reminder[] {
  return reminders.map((rem) => ({
    ...rem,
    id: activityId ? createId() : rem.id,
    activityId: activityId ?? rem.activityId,
    triggerAt: computeTriggerIso(newDeadlineIso, rem.offsetMinutes),
    sentAt: null,
  }));
}

/**
 * Computes the next deadline timestamp for a recurring activity.
 * Returns null if recurrence is 'none', absent, or past its endDate.
 */
export function computeNextOccurrence(
  currentDeadlineIso: string,
  rule: RecurrenceRule | null | undefined
): string | null {
  if (!rule || rule.frequency === 'none') return null;

  const next = new Date(currentDeadlineIso);
  const interval = Math.max(1, rule.interval || 1);

  switch (rule.frequency) {
    case 'daily':
      next.setDate(next.getDate() + interval);
      break;
    case 'weekly':
      next.setDate(next.getDate() + interval * 7);
      break;
    case 'monthly':
      next.setMonth(next.getMonth() + interval);
      break;
    case 'yearly':
      next.setFullYear(next.getFullYear() + interval);
      break;
    default:
      return null;
  }

  if (rule.endDate) {
    const end = new Date(rule.endDate);
    end.setHours(23, 59, 59, 999);
    if (next.getTime() > end.getTime()) return null;
  }

  return next.toISOString();
}

export function formatRecurrenceLabel(rule: RecurrenceRule | null | undefined): string | null {
  if (!rule || rule.frequency === 'none') return null;
  if (rule.interval === 1) {
    return `Repeats ${rule.frequency}`;
  }
  const unitMap: Record<string, string> = {
    daily: 'days',
    weekly: 'weeks',
    monthly: 'months',
    yearly: 'years',
  };
  return `Every ${rule.interval} ${unitMap[rule.frequency] ?? rule.frequency}`;
}

export function toLocalDateKey(isoString: string): string {
  const d = new Date(isoString);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDeadlineDisplay(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatRelativeDeadline(isoString: string, nowMs = Date.now()): {
  text: string;
  isOverdue: boolean;
  isDueSoon: boolean;
} {
  const targetMs = new Date(isoString).getTime();
  const diffMs = targetMs - nowMs;
  const absMin = Math.round(Math.abs(diffMs) / 60_000);

  if (diffMs < 0) {
    if (absMin < 60) return { text: `Overdue by ${absMin}m`, isOverdue: true, isDueSoon: false };
    const absHours = Math.round(absMin / 60);
    if (absHours < 24) return { text: `Overdue by ${absHours}h`, isOverdue: true, isDueSoon: false };
    const absDays = Math.round(absHours / 24);
    return { text: `Overdue by ${absDays}d`, isOverdue: true, isDueSoon: false };
  }

  const isDueSoon = diffMs <= 24 * 3_600_000;
  if (absMin < 60) return { text: `Due in ${Math.max(1, absMin)}m`, isOverdue: false, isDueSoon: true };
  const hours = Math.round(absMin / 60);
  if (hours < 24) return { text: `Due in ${hours}h`, isOverdue: false, isDueSoon: true };
  const days = Math.round(hours / 24);
  return { text: `In ${days} ${days === 1 ? 'day' : 'days'}`, isOverdue: false, isDueSoon };
}

export function stripMarkdownPreview(markdown: string, maxLength = 140): string {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^[-*+]\s+/gm, '• ')
    .replace(/\n+/g, ' ')
    .trim();

  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength - 1).trimEnd()}…`;
}

export type ActivityViewFilter = 'upcoming' | 'today' | 'overdue' | 'completed' | 'all';
export type ActivitySortMode = 'deadline' | 'priority' | 'updated';

export interface ActivityFilterCriteria {
  search?: string;
  view?: ActivityViewFilter;
  categoryId?: string | null;
  tagId?: string | null;
  priority?: Priority | null;
  dateKey?: string | null;
  sortBy?: ActivitySortMode;
}

const PRIORITY_WEIGHT: Record<Priority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export function filterAndSortActivities(
  activities: Activity[],
  criteria: ActivityFilterCriteria = {},
  nowMs = Date.now()
): Activity[] {
  const query = criteria.search?.trim().toLowerCase() ?? '';
  const todayKey = toLocalDateKey(new Date(nowMs).toISOString());
  const view = criteria.view ?? 'all';
  const sortBy = criteria.sortBy ?? 'deadline';

  return activities
    .filter((item) => {
      if (item.deletedAt || item.archived) return false;

      if (view === 'upcoming' && item.completed) return false;
      if (view === 'completed' && !item.completed) return false;
      if (view === 'today') {
        if (item.completed || toLocalDateKey(item.deadline) !== todayKey) return false;
      }
      if (view === 'overdue') {
        if (item.completed || new Date(item.deadline).getTime() >= nowMs) return false;
      }

      if (criteria.categoryId && item.categoryId !== criteria.categoryId) return false;
      if (criteria.tagId && !item.tagIds.includes(criteria.tagId)) return false;
      if (criteria.priority && item.priority !== criteria.priority) return false;
      if (criteria.dateKey && toLocalDateKey(item.deadline) !== criteria.dateKey) return false;

      if (query) {
        const inTitle = item.title.toLowerCase().includes(query);
        const inNotes = item.richNotes.toLowerCase().includes(query);
        const inSubtasks = item.subtasks.some((st) => st.title.toLowerCase().includes(query));
        if (!inTitle && !inNotes && !inSubtasks) return false;
      }

      return true;
    })
    .sort((a, b) => {
      if (a.completed !== b.completed && view === 'all') {
        return a.completed ? 1 : -1;
      }
      if (sortBy === 'priority') {
        const diff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        if (diff !== 0) return diff;
      }
      if (sortBy === 'updated') {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
    });
}

export function groupActivitiesByDate(activities: Activity[]): Record<string, Activity[]> {
  const map: Record<string, Activity[]> = {};
  for (const act of activities) {
    if (act.deletedAt || act.archived) continue;
    const key = toLocalDateKey(act.deadline);
    if (!map[key]) map[key] = [];
    map[key].push(act);
  }
  for (const key of Object.keys(map)) {
    map[key].sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
  }
  return map;
}

export function createStarterCategoriesAndTags(): {
  categories: Category[];
  tags: Tag[];
} {
  const now = new Date().toISOString();
  const categories: Category[] = [
    {
      id: createId(),
      userId: null,
      name: 'Work & Projects',
      color: '#D97757',
      icon: 'briefcase',
      sortOrder: 0,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: createId(),
      userId: null,
      name: 'Personal Desk',
      color: '#6E8B74',
      icon: 'home',
      sortOrder: 1,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: createId(),
      userId: null,
      name: 'Study & Research',
      color: '#C88A36',
      icon: 'book',
      sortOrder: 2,
      updatedAt: now,
      deletedAt: null,
    },
  ];

  const tags: Tag[] = [
    { id: createId(), userId: null, name: 'deep-work', color: '#D97757', updatedAt: now, deletedAt: null },
    { id: createId(), userId: null, name: 'quick-win', color: '#6E8B74', updatedAt: now, deletedAt: null },
    { id: createId(), userId: null, name: 'milestone', color: '#C88A36', updatedAt: now, deletedAt: null },
    { id: createId(), userId: null, name: 'follow-up', color: '#5B7B8C', updatedAt: now, deletedAt: null },
  ];

  return { categories, tags };
}
