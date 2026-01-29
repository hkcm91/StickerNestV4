/**
 * StickerNest v4 - Productivity Widget Manifests
 *
 * Manifests for productivity, task management, and organization widgets.
 *
 * @module productivityManifests
 */

import type { WidgetManifestV4, SlotDefinition } from '../../types/hierarchy';

// =============================================================================
// HELPER
// =============================================================================

const slot = (
  id: string,
  name: string,
  direction: 'input' | 'output',
  type: string,
  options: Partial<SlotDefinition> = {}
): SlotDefinition => ({
  id,
  name,
  direction,
  type,
  cardinality: options.cardinality ?? 'optional',
  ...options,
});

// =============================================================================
// TODO LIST WIDGET
// =============================================================================

export const todoListManifest: WidgetManifestV4 = {
  id: 'sn:todo-list',
  name: 'Todo List',
  version: '4.0.0',
  description: 'A simple, effective todo list with priorities and due dates.',

  category: 'todo',
  additionalCategories: ['checklist'],
  tags: ['tasks', 'productivity', 'list', 'checklist', 'organize'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('items', 'Initial Items', 'input', 'object[]', {
      description: 'Pre-populate with todo items',
      group: 'Data',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Persist todos to a database',
      suggestedCategories: ['database-bridge'],
      group: 'Persistence',
    }),
    slot('addItem', 'Add Item', 'input', 'event', {
      description: 'Add a new todo via event',
      group: 'Actions',
    }),
    slot('filter', 'Filter', 'input', 'string', {
      description: 'Filter by tag or status',
      group: 'Display',
    }),

    // OUTPUTS
    slot('allItems', 'All Items', 'output', 'object[]', {
      description: 'All todo items',
      group: 'Data',
    }),
    slot('completedItems', 'Completed', 'output', 'object[]', {
      description: 'Completed items only',
      group: 'Data',
    }),
    slot('pendingItems', 'Pending', 'output', 'object[]', {
      description: 'Pending items only',
      group: 'Data',
    }),
    slot('completedCount', 'Completed Count', 'output', 'integer', {
      description: 'Number of completed items',
      group: 'Stats',
    }),
    slot('totalCount', 'Total Count', 'output', 'integer', {
      description: 'Total number of items',
      group: 'Stats',
    }),
    slot('events', 'Todo Events', 'output', 'event', {
      description: 'Events: itemAdded, itemCompleted, itemDeleted',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/ToDoListWidget.tsx',
  defaultSize: { width: 300, height: 400 },
  defaultState: { items: [], showCompleted: true },
};

// =============================================================================
// KANBAN BOARD WIDGET
// =============================================================================

export const kanbanManifest: WidgetManifestV4 = {
  id: 'sn:kanban',
  name: 'Kanban Board',
  version: '4.0.0',
  description: 'Visual task board with columns for workflow management.',

  category: 'kanban',
  additionalCategories: ['project-tracker'],
  tags: ['tasks', 'board', 'agile', 'workflow', 'columns', 'drag-drop'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
    container: true,
  },

  slots: [
    // INPUTS
    slot('columns', 'Columns Config', 'input', 'object[]', {
      description: 'Column definitions (name, color, limit)',
      group: 'Config',
      defaultValue: [
        { id: 'todo', name: 'To Do', color: '#6366F1' },
        { id: 'in-progress', name: 'In Progress', color: '#F59E0B' },
        { id: 'done', name: 'Done', color: '#22C55E' },
      ],
    }),
    slot('cards', 'Cards Data', 'input', 'object[]', {
      description: 'Card data to populate board',
      group: 'Data',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Persist cards to database',
      suggestedCategories: ['database-bridge'],
      group: 'Persistence',
    }),
    slot('addCard', 'Add Card', 'input', 'event', {
      description: 'Add a new card via event',
      group: 'Actions',
    }),

    // OUTPUTS
    slot('allCards', 'All Cards', 'output', 'object[]', {
      description: 'All cards across all columns',
      group: 'Data',
    }),
    slot('cardsByColumn', 'Cards by Column', 'output', 'object', {
      description: 'Cards grouped by column ID',
      group: 'Data',
    }),
    slot('columnCounts', 'Column Counts', 'output', 'object', {
      description: 'Count of cards per column',
      group: 'Stats',
    }),
    slot('events', 'Board Events', 'output', 'event', {
      description: 'Events: cardMoved, cardAdded, cardDeleted',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/KanbanWidget.tsx',
  defaultSize: { width: 800, height: 500 },
  defaultState: {
    columns: [
      { id: 'todo', name: 'To Do' },
      { id: 'in-progress', name: 'In Progress' },
      { id: 'done', name: 'Done' },
    ],
    cards: [],
  },
};

// =============================================================================
// NOTES WIDGET
// =============================================================================

export const notesManifest: WidgetManifestV4 = {
  id: 'sn:notes',
  name: 'Notes',
  version: '4.0.0',
  description: 'Rich text note-taking with tagging and search.',

  category: 'notes',
  additionalCategories: ['document', 'markdown'],
  tags: ['notes', 'writing', 'text', 'rich-text', 'tags'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('content', 'Initial Content', 'input', 'richtext', {
      description: 'Pre-populate with content',
      group: 'Content',
    }),
    slot('title', 'Title', 'input', 'text', {
      description: 'Note title',
      group: 'Content',
    }),
    slot('tags', 'Tags', 'input', 'string[]', {
      description: 'Tags for organization',
      group: 'Metadata',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Auto-save to database',
      suggestedCategories: ['database-bridge'],
      group: 'Persistence',
    }),

    // OUTPUTS
    slot('contentOutput', 'Content', 'output', 'richtext', {
      description: 'Current note content',
      group: 'Content',
    }),
    slot('plainText', 'Plain Text', 'output', 'text', {
      description: 'Content as plain text',
      group: 'Content',
    }),
    slot('wordCount', 'Word Count', 'output', 'integer', {
      description: 'Word count of content',
      group: 'Stats',
    }),
    slot('characterCount', 'Character Count', 'output', 'integer', {
      description: 'Character count',
      group: 'Stats',
    }),
    slot('events', 'Note Events', 'output', 'event', {
      description: 'Events: contentChanged, saved',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/NotesWidget.tsx',
  defaultSize: { width: 400, height: 500 },
  defaultState: { content: '', title: 'Untitled', tags: [] },
};

// =============================================================================
// TIMER WIDGET
// =============================================================================

export const timerManifest: WidgetManifestV4 = {
  id: 'sn:timer',
  name: 'Timer',
  version: '4.0.0',
  description: 'Countdown timer and stopwatch with alerts.',

  category: 'timer',
  additionalCategories: ['pomodoro'],
  tags: ['timer', 'countdown', 'stopwatch', 'time', 'productivity'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('duration', 'Duration', 'input', 'duration', {
      description: 'Timer duration in milliseconds',
      group: 'Config',
      defaultValue: 25 * 60 * 1000, // 25 minutes
    }),
    slot('mode', 'Mode', 'input', 'string', {
      description: 'countdown or stopwatch',
      group: 'Config',
      defaultValue: 'countdown',
    }),
    slot('start', 'Start', 'input', 'trigger', {
      description: 'Start the timer',
      group: 'Controls',
    }),
    slot('pause', 'Pause', 'input', 'trigger', {
      description: 'Pause the timer',
      group: 'Controls',
    }),
    slot('reset', 'Reset', 'input', 'trigger', {
      description: 'Reset the timer',
      group: 'Controls',
    }),
    slot('audio', 'Alert Sound', 'input', 'audio', {
      description: 'Sound to play when timer completes',
      suggestedCategories: ['audio-player'],
      group: 'Alerts',
    }),

    // OUTPUTS
    slot('remaining', 'Remaining', 'output', 'duration', {
      description: 'Time remaining (countdown)',
      group: 'Time',
    }),
    slot('elapsed', 'Elapsed', 'output', 'duration', {
      description: 'Time elapsed (stopwatch)',
      group: 'Time',
    }),
    slot('progress', 'Progress', 'output', 'percentage', {
      description: 'Progress as percentage (0-1)',
      group: 'Time',
    }),
    slot('isRunning', 'Is Running', 'output', 'boolean', {
      description: 'Whether timer is currently running',
      group: 'State',
    }),
    slot('events', 'Timer Events', 'output', 'event', {
      description: 'Events: started, paused, completed',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/TimerWidget.tsx',
  defaultSize: { width: 200, height: 200 },
  defaultState: { mode: 'countdown', duration: 25 * 60 * 1000 },
};

// =============================================================================
// CALENDAR WIDGET
// =============================================================================

export const calendarManifest: WidgetManifestV4 = {
  id: 'sn:calendar',
  name: 'Calendar',
  version: '4.0.0',
  description: 'Calendar view with events and scheduling.',

  category: 'calendar',
  additionalCategories: ['scheduler'],
  tags: ['calendar', 'events', 'schedule', 'dates', 'planning'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('events', 'Events', 'input', 'object[]', {
      description: 'Calendar events to display',
      group: 'Data',
    }),
    slot('view', 'View Mode', 'input', 'string', {
      description: 'month, week, day, or agenda',
      group: 'Display',
      defaultValue: 'month',
    }),
    slot('startDate', 'Start Date', 'input', 'date', {
      description: 'Initial date to display',
      group: 'Display',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Sync events with database',
      suggestedCategories: ['database-bridge'],
      group: 'Persistence',
    }),
    slot('addEvent', 'Add Event', 'input', 'event', {
      description: 'Add an event via trigger',
      group: 'Actions',
    }),

    // OUTPUTS
    slot('selectedDate', 'Selected Date', 'output', 'date', {
      description: 'Currently selected date',
      group: 'Selection',
    }),
    slot('selectedEvent', 'Selected Event', 'output', 'object', {
      description: 'Currently selected event',
      group: 'Selection',
    }),
    slot('visibleEvents', 'Visible Events', 'output', 'object[]', {
      description: 'Events visible in current view',
      group: 'Data',
    }),
    slot('calendarEvents', 'Calendar Events', 'output', 'event', {
      description: 'Events: dateClicked, eventClicked, eventAdded',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/CalendarWidget.tsx',
  defaultSize: { width: 350, height: 400 },
  defaultState: { view: 'month', events: [] },
};

// =============================================================================
// POMODORO WIDGET
// =============================================================================

export const pomodoroManifest: WidgetManifestV4 = {
  id: 'sn:pomodoro',
  name: 'Pomodoro Timer',
  version: '4.0.0',
  description: 'Pomodoro technique timer with work/break cycles.',

  category: 'pomodoro',
  additionalCategories: ['timer'],
  tags: ['pomodoro', 'focus', 'productivity', 'timer', 'work', 'break'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('workDuration', 'Work Duration', 'input', 'duration', {
      description: 'Work session length',
      group: 'Config',
      defaultValue: 25 * 60 * 1000,
    }),
    slot('shortBreak', 'Short Break', 'input', 'duration', {
      description: 'Short break length',
      group: 'Config',
      defaultValue: 5 * 60 * 1000,
    }),
    slot('longBreak', 'Long Break', 'input', 'duration', {
      description: 'Long break length (after 4 sessions)',
      group: 'Config',
      defaultValue: 15 * 60 * 1000,
    }),
    slot('start', 'Start', 'input', 'trigger', {
      description: 'Start the pomodoro',
      group: 'Controls',
    }),
    slot('pause', 'Pause', 'input', 'trigger', {
      description: 'Pause the pomodoro',
      group: 'Controls',
    }),
    slot('skip', 'Skip', 'input', 'trigger', {
      description: 'Skip to next phase',
      group: 'Controls',
    }),

    // OUTPUTS
    slot('phase', 'Current Phase', 'output', 'string', {
      description: 'work, shortBreak, or longBreak',
      group: 'State',
    }),
    slot('remaining', 'Time Remaining', 'output', 'duration', {
      description: 'Time remaining in current phase',
      group: 'Time',
    }),
    slot('sessionsCompleted', 'Sessions', 'output', 'integer', {
      description: 'Number of work sessions completed',
      group: 'Stats',
    }),
    slot('totalWorkTime', 'Total Work Time', 'output', 'duration', {
      description: 'Total time spent working',
      group: 'Stats',
    }),
    slot('events', 'Pomodoro Events', 'output', 'event', {
      description: 'Events: workStarted, breakStarted, sessionCompleted',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/PomodoroWidget.tsx',
  defaultSize: { width: 250, height: 300 },
  defaultState: { phase: 'work', sessionsCompleted: 0 },
};

// =============================================================================
// BOOKMARK WIDGET
// =============================================================================

export const bookmarkManifest: WidgetManifestV4 = {
  id: 'sn:bookmark',
  name: 'Bookmarks',
  version: '4.0.0',
  description: 'Quick access bookmarks with icons and categories.',

  category: 'bookmark',
  tags: ['bookmarks', 'links', 'quick-access', 'favorites'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('bookmarks', 'Bookmarks', 'input', 'object[]', {
      description: 'Bookmark data',
      group: 'Data',
      defaultValue: [],
    }),
    slot('layout', 'Layout', 'input', 'string', {
      description: 'grid, list, or icons',
      group: 'Display',
      defaultValue: 'grid',
    }),
    slot('addBookmark', 'Add Bookmark', 'input', 'event', {
      description: 'Add a new bookmark',
      group: 'Actions',
    }),

    // OUTPUTS
    slot('allBookmarks', 'All Bookmarks', 'output', 'object[]', {
      description: 'All bookmarks',
      group: 'Data',
    }),
    slot('clickedUrl', 'Clicked URL', 'output', 'url', {
      description: 'Last clicked bookmark URL',
      group: 'Interaction',
    }),
    slot('events', 'Bookmark Events', 'output', 'event', {
      description: 'Events: clicked, added, removed',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/BookmarkWidget.tsx',
  defaultSize: { width: 300, height: 200 },
  defaultState: { bookmarks: [], layout: 'grid' },
};

// =============================================================================
// EXPORT ALL
// =============================================================================

export const productivityManifests: WidgetManifestV4[] = [
  todoListManifest,
  kanbanManifest,
  notesManifest,
  timerManifest,
  calendarManifest,
  pomodoroManifest,
  bookmarkManifest,
];
