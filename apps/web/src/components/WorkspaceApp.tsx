'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CATEGORY_SWATCHES,
  PRIORITY_META,
  type Activity,
  type ActivitySortMode,
  type ActivityViewFilter,
  type Priority,
  filterAndSortActivities,
  formatDeadlineDisplay,
  formatRecurrenceLabel,
  formatRelativeDeadline,
  toLocalDateKey,
} from '@noteify/shared';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  Bell,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Layers,
  Menu,
  Moon,
  MoreVertical,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Settings,
  SlidersHorizontal,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { useNoteify } from '@/context/NoteifyProvider';
import { ActivityEditorModal } from './ActivityEditorModal';
import { BrandMark } from './BrandMark';
import { CalendarTimelineView } from './CalendarTimelineView';
import { MarkdownView } from './MarkdownView';
import { SettingsModal } from './SettingsModal';

type ActiveSection = ActivityViewFilter | 'calendar' | 'archive';

const SECTION_ORDER: ActiveSection[] = [
  'upcoming',
  'today',
  'overdue',
  'calendar',
  'completed',
  'all',
  'archive',
];

export function WorkspaceApp() {
  const {
    state,
    resolvedTheme,
    user,
    notificationPermission,
    toggleQuickTheme,
    requestNotifications,
    toggleComplete,
    toggleArchived,
    toggleSubtask,
    removeActivity,
    saveCategory,
    removeCategory,
    saveTag,
    removeTag,
  } = useNoteify();

  const [section, setSection] = useState<ActiveSection>('upcoming');
  const [transitionDir, setTransitionDir] = useState<'right' | 'left'>('right');
  const prevSectionIndexRef = useRef(0);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<Priority | null>(null);
  const [sortBy, setSortBy] = useState<ActivitySortMode>('deadline');
  const [searchQuery, setSearchQuery] = useState('');

  const [openMenuCardId, setOpenMenuCardId] = useState<string | null>(null);
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [quickDateKey, setQuickDateKey] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState<string>(CATEGORY_SWATCHES[0]);

  const [addingTag, setAddingTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Dismiss open triple-dot popover menu on outside click or Escape
  useEffect(() => {
    if (!openMenuCardId) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-card-menu-root]')) return;
      setOpenMenuCardId(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuCardId(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenuCardId]);

  // Dismiss filter popover on outside click or Escape
  useEffect(() => {
    if (!filterPopoverOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-filter-popover-root]')) return;
      setFilterPopoverOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterPopoverOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [filterPopoverOpen]);

  const switchSection = (next: ActiveSection) => {
    const nextIdx = SECTION_ORDER.indexOf(next);
    const dir = nextIdx >= prevSectionIndexRef.current ? 'right' : 'left';
    prevSectionIndexRef.current = nextIdx;
    setTransitionDir(dir);
    setSection(next);
    setOpenMenuCardId(null);
    setFilterPopoverOpen(false);
  };

  const activeCategories = useMemo(
    () => state.categories.filter((c) => !c.deletedAt),
    [state.categories]
  );
  const activeTags = useMemo(
    () => state.tags.filter((t) => !t.deletedAt),
    [state.tags]
  );
  const nonDeletedActivities = useMemo(
    () => state.activities.filter((a) => !a.deletedAt),
    [state.activities]
  );

  // Counts for sidebar
  const counts = useMemo(() => {
    const todayKey = toLocalDateKey(new Date(nowMs).toISOString());
    const unarchived = nonDeletedActivities.filter((a) => !a.archived);
    return {
      upcoming: unarchived.filter((a) => !a.completed).length,
      today: unarchived.filter(
        (a) => !a.completed && toLocalDateKey(a.deadline) === todayKey
      ).length,
      overdue: unarchived.filter(
        (a) => !a.completed && new Date(a.deadline).getTime() < nowMs
      ).length,
      completed: unarchived.filter((a) => a.completed).length,
      all: unarchived.length,
      archived: nonDeletedActivities.filter((a) => a.archived).length,
    };
  }, [nonDeletedActivities, nowMs]);

  const filteredActivities = useMemo(() => {
    if (section === 'archive') {
      const q = searchQuery.trim().toLowerCase();
      return nonDeletedActivities
        .filter((a) => a.archived)
        .filter((a) => {
          if (priorityFilter && a.priority !== priorityFilter) return false;
          if (selectedCategoryId && a.categoryId !== selectedCategoryId) return false;
          if (selectedTagId && !a.tagIds.includes(selectedTagId)) return false;
          if (!q) return true;
          return (
            a.title.toLowerCase().includes(q) ||
            a.richNotes.toLowerCase().includes(q)
          );
        })
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }

    const viewFilter: ActivityViewFilter =
      section === 'calendar' ? 'all' : section;
    return filterAndSortActivities(
      nonDeletedActivities,
      {
        search: searchQuery,
        view: viewFilter,
        categoryId: selectedCategoryId,
        tagId: selectedTagId,
        priority: priorityFilter,
        sortBy,
      },
      nowMs
    );
  }, [
    nonDeletedActivities,
    section,
    searchQuery,
    selectedCategoryId,
    selectedTagId,
    priorityFilter,
    sortBy,
    nowMs,
  ]);

  const activeFilterCount =
    (priorityFilter ? 1 : 0) +
    (selectedCategoryId ? 1 : 0) +
    (selectedTagId ? 1 : 0) +
    (section !== 'archive' && sortBy !== 'deadline' ? 1 : 0);

  const clearAllFilters = () => {
    setPriorityFilter(null);
    setSelectedCategoryId(null);
    setSelectedTagId(null);
    setSortBy('deadline');
  };

  const categoryMap = useMemo(
    () => new Map(activeCategories.map((c) => [c.id, c])),
    [activeCategories]
  );
  const tagMap = useMemo(
    () => new Map(activeTags.map((t) => [t.id, t])),
    [activeTags]
  );

  const openNewModal = (dateKey: string | null = null) => {
    setEditingActivity(null);
    setQuickDateKey(dateKey);
    setEditorOpen(true);
  };

  const openEditModal = (activity: Activity) => {
    setEditingActivity(activity);
    setQuickDateKey(null);
    setEditorOpen(true);
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    await saveCategory({ name: newCategoryName.trim(), color: newCategoryColor });
    setNewCategoryName('');
    setAddingCategory(false);
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    const color = CATEGORY_SWATCHES[activeTags.length % CATEGORY_SWATCHES.length];
    await saveTag({ name: newTagName.trim(), color });
    setNewTagName('');
    setAddingTag(false);
  };

  const headingLabel = useMemo(() => {
    if (selectedCategoryId) {
      return categoryMap.get(selectedCategoryId)?.name ?? 'Category';
    }
    if (selectedTagId) {
      const t = tagMap.get(selectedTagId);
      return t ? `#${t.name}` : 'Tag';
    }
    switch (section) {
      case 'upcoming':
        return 'Upcoming deadlines';
      case 'today':
        return 'Due today';
      case 'overdue':
        return 'Overdue';
      case 'calendar':
        return 'Calendar & horizon';
      case 'completed':
        return 'Completed';
      case 'all':
        return 'All activities & notes';
      case 'archive':
        return 'Archived activities';
    }
  }, [section, selectedCategoryId, selectedTagId, categoryMap, tagMap]);

  const transitionKey = `${section}-${selectedCategoryId ?? 'none'}-${selectedTagId ?? 'none'}`;

  return (
    <div className="workspace-shell">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'var(--backdrop)',
            zIndex: 45,
          }}
        />
      )}

      {/* Left Sidebar Rail */}
      <aside className={`workspace-sidebar ${sidebarOpen ? 'is-open' : ''}`}>
        <div className="sidebar-top">
          <Link href="/" className="brand-link" id="workspace-brand-link">
            <BrandMark size={32} borderRadius={9} />
            <span>Noteify</span>
          </Link>
          <div style={{ display: 'flex', gap: '0.35rem' }}>
            <button
              type="button"
              id="sidebar-theme-toggle"
              className="btn-icon"
              aria-label="Toggle theme"
              onClick={() => void toggleQuickTheme()}
            >
              {resolvedTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              type="button"
              id="sidebar-settings-btn"
              className="btn-icon"
              aria-label="Open settings"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings size={16} />
            </button>
          </div>
        </div>

        <button
          type="button"
          id="sidebar-new-activity-btn"
          className="btn btn-primary"
          style={{ width: '100%' }}
          onClick={() => {
            setSidebarOpen(false);
            openNewModal(null);
          }}
        >
          <Plus size={17} /> Add activity
        </button>

        {/* Smart Desk Views */}
        <div>
          <div className="sidebar-group-label">Desk Views</div>
          <div className="nav-list">
            {(
              [
                { id: 'upcoming', label: 'Upcoming', icon: Clock, count: counts.upcoming },
                { id: 'today', label: 'Due Today', icon: Bell, count: counts.today },
                { id: 'overdue', label: 'Overdue', icon: AlertCircle, count: counts.overdue },
                { id: 'calendar', label: 'Calendar & Horizon', icon: CalendarIcon, count: null },
                { id: 'completed', label: 'Completed', icon: CheckCircle2, count: counts.completed },
                { id: 'all', label: 'All Notes', icon: Layers, count: counts.all },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active =
                section === item.id && !selectedCategoryId && !selectedTagId;
              return (
                <button
                  key={item.id}
                  type="button"
                  id={`nav-view-${item.id}`}
                  className={`nav-item ${active ? 'is-active' : ''}`}
                  onClick={() => {
                    switchSection(item.id);
                    setSelectedCategoryId(null);
                    setSelectedTagId(null);
                    setSidebarOpen(false);
                  }}
                >
                  <span className="nav-item-left">
                    <Icon size={16} />
                    <span>{item.label}</span>
                  </span>
                  {item.count !== null && <span className="nav-count">{item.count}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Organize: Categories */}
        <div>
          <div className="sidebar-group-label">
            <span>Categories</span>
            <button
              type="button"
              id="add-category-toggle"
              aria-label="New category"
              style={{ border: 0, background: 'transparent', color: 'var(--accent-coral)' }}
              onClick={() => setAddingCategory((v) => !v)}
            >
              <Plus size={14} />
            </button>
          </div>

          {addingCategory && (
            <form onSubmit={handleCreateCategory} style={{ display: 'grid', gap: '0.45rem', marginBottom: '0.6rem' }}>
              <input
                id="new-category-input"
                className="input"
                style={{ padding: '0.45rem 0.65rem', fontSize: '0.83rem' }}
                placeholder="Category name..."
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
              />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: '0.3rem' }}>
                  {CATEGORY_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={`Select color ${swatch}`}
                      onClick={() => setNewCategoryColor(swatch)}
                      style={{
                        width: 16,
                        height: 16,
                        borderRadius: '50%',
                        background: swatch,
                        border:
                          newCategoryColor === swatch
                            ? '2px solid var(--text-primary)'
                            : '1px solid transparent',
                        padding: 0,
                      }}
                    />
                  ))}
                </div>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save
                </button>
              </div>
            </form>
          )}

          <div className="nav-list">
            {activeCategories.map((cat) => {
              const active = selectedCategoryId === cat.id;
              const count = nonDeletedActivities.filter(
                (a) => !a.completed && !a.archived && a.categoryId === cat.id
              ).length;
              return (
                <div key={cat.id} style={{ display: 'flex', alignItems: 'center' }}>
                  <button
                    type="button"
                    className={`nav-item ${active ? 'is-active' : ''}`}
                    onClick={() => {
                      setSelectedCategoryId(active ? null : cat.id);
                      setSelectedTagId(null);
                      if (section === 'calendar' || section === 'archive') {
                        switchSection('all');
                      }
                      setSidebarOpen(false);
                    }}
                  >
                    <span className="nav-item-left">
                      <span className="dot" style={{ background: cat.color }} />
                      <span>{cat.name}</span>
                    </span>
                    <span className="nav-count">{count}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${cat.name}`}
                    className="btn-ghost btn-sm"
                    style={{ padding: '0.25rem', opacity: 0.6 }}
                    onClick={() => void removeCategory(cat.id)}
                  >
                    <X size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Organize: Tags & Archive */}
        <div>
          <div className="sidebar-group-label">
            <span>Tags & Archive</span>
            <button
              type="button"
              id="add-tag-toggle"
              aria-label="New tag"
              style={{ border: 0, background: 'transparent', color: 'var(--accent-coral)' }}
              onClick={() => setAddingTag((v) => !v)}
            >
              <Plus size={14} />
            </button>
          </div>

          {addingTag && (
            <form onSubmit={handleCreateTag} style={{ display: 'flex', gap: '0.35rem', marginBottom: '0.55rem' }}>
              <input
                id="new-tag-input"
                className="input"
                style={{ padding: '0.42rem 0.6rem', fontSize: '0.82rem' }}
                placeholder="tag-name"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
              />
              <button type="submit" className="btn btn-secondary btn-sm">
                Add
              </button>
            </form>
          )}

          <div className="pill-row" style={{ padding: '0 0.35rem', marginBottom: '0.65rem' }}>
            {activeTags.map((tag) => {
              const active = selectedTagId === tag.id;
              return (
                <span
                  key={tag.id}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.15rem' }}
                >
                  <button
                    type="button"
                    className={`filter-pill ${active ? 'is-active' : ''}`}
                    style={{ fontSize: '0.74rem', padding: '0.25rem 0.58rem' }}
                    onClick={() => {
                      setSelectedTagId(active ? null : tag.id);
                      setSelectedCategoryId(null);
                      if (section === 'calendar' || section === 'archive') {
                        switchSection('all');
                      }
                      setSidebarOpen(false);
                    }}
                  >
                    #{tag.name}
                  </button>
                  {active && (
                    <button
                      type="button"
                      aria-label={`Delete #${tag.name}`}
                      className="btn-ghost btn-sm"
                      style={{ padding: '0.15rem' }}
                      onClick={() => {
                        setSelectedTagId(null);
                        void removeTag(tag.id);
                      }}
                    >
                      <X size={12} />
                    </button>
                  )}
                </span>
              );
            })}
          </div>

          <button
            type="button"
            id="nav-organize-archive"
            className={`nav-item ${
              section === 'archive' && !selectedCategoryId && !selectedTagId
                ? 'is-active'
                : ''
            }`}
            onClick={() => {
              switchSection('archive');
              setSelectedCategoryId(null);
              setSelectedTagId(null);
              setSidebarOpen(false);
            }}
          >
            <span className="nav-item-left">
              <Archive size={15} />
              <span>Archived</span>
            </span>
            <span className="nav-count">{counts.archived}</span>
          </button>
        </div>

        {/* Account & Offline Sync Footer */}
        <div className="sidebar-footer">
          <div className="sync-card">
            {user ? (
              <>
                <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {user.email}
                </div>
                <div style={{ color: 'var(--accent-sage)', fontSize: '0.75rem', marginTop: '0.2rem' }}>
                  ● Cloud sync active ({state.syncStatus})
                </div>
              </>
            ) : (
              <>
                <div style={{ fontWeight: 600 }}>Offline Guest Desk</div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', margin: '0.2rem 0 0.55rem' }}>
                  Saved locally in IndexedDB. Sign in anytime to sync across phone & web.
                </div>
                <Link href="/login" id="sidebar-signin-cta" className="btn btn-secondary btn-sm" style={{ width: '100%' }}>
                  Sign in & sync
                </Link>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="workspace-main">
        {/* Mobile Header */}
        <div className="mobile-topbar">
          <button
            type="button"
            id="mobile-menu-open"
            className="btn-icon"
            aria-label="Open menu"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={18} />
          </button>
          <span className="brand-link">
            <BrandMark size={26} borderRadius={8} />
            <span>Noteify</span>
          </span>
          <button
            type="button"
            id="mobile-quick-add"
            className="btn btn-primary btn-sm"
            onClick={() => openNewModal(null)}
          >
            <Plus size={15} /> Add
          </button>
        </div>

        <header className="workspace-header">
          <div>
            <p className="eyebrow">
              {section === 'archive' ? 'Organize · Archive' : 'Personal deadline desk'}
            </p>
            <h1 className="workspace-title">{headingLabel}</h1>
            <p className="workspace-subtitle">
              {section === 'archive'
                ? `${counts.archived} archived ${counts.archived === 1 ? 'activity' : 'activities'} · alarms paused`
                : counts.upcoming === 0
                ? 'Nothing active scheduled right now'
                : `${counts.upcoming} active ${counts.upcoming === 1 ? 'activity' : 'activities'} · ${counts.today} due today`}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            {notificationPermission !== 'granted' && notificationPermission !== 'unsupported' && (
              <button
                type="button"
                id="workspace-enable-alerts"
                className="btn btn-secondary btn-sm"
                onClick={() => void requestNotifications()}
              >
                <Bell size={15} /> Enable reminders
              </button>
            )}
            <button
              type="button"
              id="workspace-add-activity-btn"
              className="btn btn-primary"
              onClick={() => openNewModal(null)}
            >
              <Plus size={17} /> Add activity
            </button>
          </div>
        </header>

        {/* Search & Dedicated Filter Popover Toolbar */}
        {section !== 'calendar' && (
          <div>
            <div className="toolbar-controls">
              <div className="search-box">
                <Search size={16} />
                <input
                  id="workspace-search-input"
                  className="input"
                  placeholder="Search titles, Markdown notes, or subtasks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="filter-trigger-wrap" data-filter-popover-root>
                <button
                  type="button"
                  id="workspace-filter-btn"
                  className={`btn ${activeFilterCount > 0 ? 'btn-primary' : 'btn-secondary'}`}
                  aria-expanded={filterPopoverOpen}
                  aria-controls="workspace-filter-popover"
                  onClick={() => setFilterPopoverOpen((v) => !v)}
                >
                  <SlidersHorizontal size={15} />
                  <span>Filter</span>
                  {activeFilterCount > 0 && (
                    <span
                      className="filter-count-badge"
                      style={
                        activeFilterCount > 0
                          ? { background: '#ffffff', color: 'var(--accent-coral)' }
                          : undefined
                      }
                    >
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                {filterPopoverOpen && (
                  <div
                    id="workspace-filter-popover"
                    className="filter-popover"
                    role="region"
                    aria-label="Filter activities"
                  >
                    <div className="filter-popover-header">
                      <strong style={{ fontSize: '0.9rem' }}>Filter & Sort</strong>
                      {activeFilterCount > 0 && (
                        <button
                          type="button"
                          id="popover-clear-filters-btn"
                          className="btn btn-ghost btn-sm"
                          onClick={clearAllFilters}
                        >
                          Clear filters
                        </button>
                      )}
                    </div>

                    {/* Priority Selection */}
                    <div className="filter-popover-section">
                      <span className="filter-popover-label">Priority</span>
                      <div className="pill-row" role="group" aria-label="Filter by priority">
                        {(['all', 'urgent', 'high', 'medium', 'low'] as const).map((p) => {
                          const isActive =
                            (p === 'all' && priorityFilter === null) || priorityFilter === p;
                          return (
                            <button
                              key={p}
                              type="button"
                              id={`priority-filter-${p}`}
                              className={`filter-pill ${isActive ? 'is-active' : ''}`}
                              style={{ fontSize: '0.75rem', padding: '0.28rem 0.65rem' }}
                              onClick={() => setPriorityFilter(p === 'all' ? null : p)}
                            >
                              {p === 'all' ? 'All' : PRIORITY_META[p].label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Category Selection */}
                    {activeCategories.length > 0 && (
                      <div className="filter-popover-section">
                        <span className="filter-popover-label">Category</span>
                        <div className="pill-row">
                          <button
                            type="button"
                            className={`filter-pill ${selectedCategoryId === null ? 'is-active' : ''}`}
                            style={{ fontSize: '0.75rem', padding: '0.28rem 0.65rem' }}
                            onClick={() => setSelectedCategoryId(null)}
                          >
                            All
                          </button>
                          {activeCategories.map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              className={`filter-pill ${selectedCategoryId === cat.id ? 'is-active' : ''}`}
                              style={{
                                fontSize: '0.75rem',
                                padding: '0.28rem 0.65rem',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                              }}
                              onClick={() =>
                                setSelectedCategoryId(selectedCategoryId === cat.id ? null : cat.id)
                              }
                            >
                              <span className="dot" style={{ background: cat.color }} />
                              {cat.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Tag Selection */}
                    {activeTags.length > 0 && (
                      <div className="filter-popover-section">
                        <span className="filter-popover-label">Tag</span>
                        <div className="pill-row">
                          <button
                            type="button"
                            className={`filter-pill ${selectedTagId === null ? 'is-active' : ''}`}
                            style={{ fontSize: '0.75rem', padding: '0.28rem 0.65rem' }}
                            onClick={() => setSelectedTagId(null)}
                          >
                            All
                          </button>
                          {activeTags.map((tag) => (
                            <button
                              key={tag.id}
                              type="button"
                              className={`filter-pill ${selectedTagId === tag.id ? 'is-active' : ''}`}
                              style={{ fontSize: '0.75rem', padding: '0.28rem 0.65rem' }}
                              onClick={() =>
                                setSelectedTagId(selectedTagId === tag.id ? null : tag.id)
                              }
                            >
                              #{tag.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Sort Selection */}
                    {section !== 'archive' && (
                      <div className="filter-popover-section">
                        <span className="filter-popover-label">Sort by</span>
                        <div className="pill-row">
                          {(
                            [
                              { id: 'deadline', label: 'Deadline' },
                              { id: 'priority', label: 'Priority' },
                              { id: 'updated', label: 'Recently updated' },
                            ] as Array<{ id: ActivitySortMode; label: string }>
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              id={`sort-option-${opt.id}`}
                              className={`filter-pill ${sortBy === opt.id ? 'is-active' : ''}`}
                              style={{ fontSize: '0.75rem', padding: '0.28rem 0.65rem' }}
                              onClick={() => setSortBy(opt.id)}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Active Filter Chips */}
            {activeFilterCount > 0 && (
              <div className="active-filter-chips" aria-label="Active filters">
                {priorityFilter && (
                  <span className="active-filter-chip">
                    Priority: {PRIORITY_META[priorityFilter].label}
                    <button
                      type="button"
                      aria-label="Clear priority filter"
                      onClick={() => setPriorityFilter(null)}
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
                {selectedCategoryId && categoryMap.get(selectedCategoryId) && (
                  <span className="active-filter-chip">
                    Category: {categoryMap.get(selectedCategoryId)?.name}
                    <button
                      type="button"
                      aria-label="Clear category filter"
                      onClick={() => setSelectedCategoryId(null)}
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
                {selectedTagId && tagMap.get(selectedTagId) && (
                  <span className="active-filter-chip">
                    #{tagMap.get(selectedTagId)?.name}
                    <button
                      type="button"
                      aria-label="Clear tag filter"
                      onClick={() => setSelectedTagId(null)}
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
                {section !== 'archive' && sortBy !== 'deadline' && (
                  <span className="active-filter-chip">
                    Sort: {sortBy === 'priority' ? 'Priority' : 'Recently updated'}
                    <button
                      type="button"
                      aria-label="Reset sort to deadline"
                      onClick={() => setSortBy('deadline')}
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
                <button
                  type="button"
                  id="toolbar-clear-filters-btn"
                  className="btn btn-ghost btn-sm"
                  style={{ padding: '0.2rem 0.55rem', fontSize: '0.76rem' }}
                  onClick={clearAllFilters}
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        )}

        {/* Animated View Container */}
        <div
          key={transitionKey}
          className={
            transitionDir === 'right'
              ? 'view-transition-right'
              : 'view-transition-left'
          }
        >
          {section === 'calendar' ? (
            <CalendarTimelineView
              activities={nonDeletedActivities.filter((a) => !a.archived)}
              timeFormat={state.preferences.timeFormat}
              onSelectEdit={openEditModal}
              onToggleComplete={(id) => void toggleComplete(id)}
              onQuickAddDate={(dateKey) => openNewModal(dateKey)}
            />
          ) : filteredActivities.length === 0 ? (
            <section className="empty-desk">
              <span className="badge badge-coral">
                {section === 'archive' ? 'Archive Empty' : '01 · Quiet Desk'}
              </span>
              <h2>
                {section === 'archive'
                  ? 'No archived activities yet.'
                  : 'Make room for what matters.'}
              </h2>
              <p>
                {section === 'archive'
                  ? 'Click the top-right ⋮ menu on any activity card and choose Archive to tuck it away here.'
                  : searchQuery || priorityFilter || selectedCategoryId || selectedTagId
                  ? 'No activities match your current search or filter.'
                  : 'Plan your first deadline, attach Markdown notes or subtasks, and let Noteify remind you ahead of time.'}
              </p>
              {section !== 'archive' && (
                <button
                  type="button"
                  id="empty-state-add-btn"
                  className="btn btn-primary"
                  onClick={() => openNewModal(null)}
                >
                  <Plus size={16} /> Add your first activity
                </button>
              )}
            </section>
          ) : (
            <section className="activity-list" aria-live="polite">
              {filteredActivities.map((act) => {
                const rel = formatRelativeDeadline(act.deadline, nowMs);
                const cat = act.categoryId ? categoryMap.get(act.categoryId) : null;
                const recLabel = formatRecurrenceLabel(act.recurrenceRule);
                const activeReminders = act.reminders.filter((r) => r.enabled);
                const doneSubtasks = act.subtasks.filter((s) => s.completed).length;
                const menuOpen = openMenuCardId === act.id;

                const priorityBadgeClass =
                  act.priority === 'urgent'
                    ? 'badge-coral'
                    : act.priority === 'high'
                    ? 'badge-amber'
                    : act.priority === 'medium'
                    ? 'badge-sage'
                    : 'badge-muted';

                return (
                  <article
                    key={act.id}
                    className={`activity-card ${act.completed ? 'is-completed' : ''}`}
                  >
                    {/* Top Row: Title + Date/Meta on Left, Triple-Dot Popover Menu on Top-Right */}
                    <div className="activity-card-top">
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <h3 className="activity-title">{act.title}</h3>

                        <div className="activity-meta-row">
                          <span className="deadline-stamp">
                            {formatDeadlineDisplay(act.deadline, state.preferences.timeFormat)}
                          </span>
                          {!act.completed && !act.archived && (
                            <span
                              className={`badge ${
                                rel.isOverdue
                                  ? 'badge-danger'
                                  : rel.isDueSoon
                                  ? 'badge-coral'
                                  : 'badge-muted'
                              }`}
                            >
                              {rel.text}
                            </span>
                          )}
                          <span className={`badge ${priorityBadgeClass}`}>
                            {PRIORITY_META[act.priority].label}
                          </span>
                          {cat && (
                            <span className="badge badge-muted">
                              <span className="dot" style={{ background: cat.color }} />
                              {cat.name}
                            </span>
                          )}
                          {recLabel && (
                            <span className="badge badge-sage">
                              <Repeat size={11} /> {recLabel}
                            </span>
                          )}
                          {act.tagIds.map((tid) => {
                            const tag = tagMap.get(tid);
                            if (!tag) return null;
                            return (
                              <span key={tid} className="badge badge-muted mono-text">
                                #{tag.name}
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      <div className="triple-dot-wrapper" data-card-menu-root>
                        <button
                          type="button"
                          id={`card-menu-trigger-${act.id}`}
                          className="triple-dot-btn"
                          aria-label={`More options for ${act.title}`}
                          aria-expanded={menuOpen}
                          onClick={() =>
                            setOpenMenuCardId((curr) => (curr === act.id ? null : act.id))
                          }
                        >
                          <MoreVertical size={17} />
                        </button>

                        {menuOpen && (
                          <div className="ios-context-menu" role="menu">
                            <button
                              type="button"
                              role="menuitem"
                              className="ios-menu-item"
                              onClick={() => {
                                setOpenMenuCardId(null);
                                openEditModal(act);
                              }}
                            >
                              <span>Edit</span>
                              <Edit3 size={14} />
                            </button>

                            <button
                              type="button"
                              role="menuitem"
                              className="ios-menu-item"
                              onClick={() => {
                                setOpenMenuCardId(null);
                                void toggleArchived(act.id);
                              }}
                            >
                              <span>{act.archived ? 'Unarchive' : 'Archive'}</span>
                              {act.archived ? (
                                <ArchiveRestore size={14} />
                              ) : (
                                <Archive size={14} />
                              )}
                            </button>

                            <button
                              type="button"
                              role="menuitem"
                              className="ios-menu-item is-danger"
                              onClick={() => {
                                setOpenMenuCardId(null);
                                void removeActivity(act.id);
                              }}
                            >
                              <span>Delete</span>
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {act.richNotes && <MarkdownView content={act.richNotes} />}

                    {act.subtasks.length > 0 && (
                      <div className="subtasks-box">
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                          Subtasks ({doneSubtasks}/{act.subtasks.length})
                        </div>
                        {act.subtasks.map((st) => (
                          <label
                            key={st.id}
                            className={`subtask-row ${st.completed ? 'is-done' : ''}`}
                          >
                            <input
                              type="checkbox"
                              checked={st.completed}
                              onChange={() => void toggleSubtask(act.id, st.id)}
                            />
                            <span>{st.title}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {activeReminders.length > 0 && !act.archived && (
                      <div className="reminders-line">
                        <Bell size={13} />
                        <span>
                          Reminders: {activeReminders.map((r) => r.label).join(' · ')}
                        </span>
                      </div>
                    )}

                    {/* Bottom Row: Single Clean "Done" (or "Undo" / "Unarchive") Pill */}
                    <div className="activity-card-footer">
                      {act.archived ? (
                        <button
                          type="button"
                          className="done-pill-btn"
                          onClick={() => void toggleArchived(act.id)}
                        >
                          <ArchiveRestore size={14} /> Unarchive
                        </button>
                      ) : (
                        <button
                          type="button"
                          id={`card-done-btn-${act.id}`}
                          className={`done-pill-btn ${act.completed ? 'is-undo' : ''}`}
                          onClick={() => void toggleComplete(act.id)}
                        >
                          {act.completed ? (
                            <>
                              <RotateCcw size={13} /> Undo
                            </>
                          ) : (
                            <>
                              <Check size={14} /> Done
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </div>
      </main>

      <ActivityEditorModal
        open={editorOpen}
        editingActivity={editingActivity}
        initialDateKey={quickDateKey}
        onClose={() => setEditorOpen(false)}
      />

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
