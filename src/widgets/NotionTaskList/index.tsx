import React, { useState, useEffect } from 'react';
import { useDataBinding } from '../../hooks/useDataBinding';
import { CheckCircle2, Circle, Calendar, Tag, ChevronDown, ChevronUp, RefreshCw, ExternalLink } from 'lucide-react';

interface NotionTask {
  id: string;
  task_name?: string;
  description?: string;
  status?: string;
  priority?: string;
  due_date?: string;
  tags?: string[];
  completed?: boolean;
  url?: string;
  _notion_url?: string;
  [key: string]: unknown;
}

interface NotionTaskListProps {
  api?: any;
  databaseId?: string;
}

export const NotionTaskListWidget: React.FC<NotionTaskListProps> = ({
  api: propApi,
  databaseId = ''
}) => {
  const API = propApi || (window as any).WidgetAPI || {
    emitOutput: console.log,
    setState: console.log,
    onInput: () => {},
    onStateChange: () => {},
    onMount: (cb: any) => cb({ state: {} }),
    log: console.log
  };

  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dbId, setDbId] = useState<string>(databaseId);

  // Data binding to Notion database
  // Only fetch when we have a valid database ID
  const hasValidDb = !!dbId && dbId !== 'test';

  const {
    data: tasks,
    isLoading,
    error,
    refresh,
    filter,
    sort,
    totalCount,
  } = useDataBinding<NotionTask>({
    source: hasValidDb ? `bridge.notion.${dbId}` : 'bridge.notion.__placeholder__',
    // Field mappings: widget role -> Notion field (slugified)
    // Notion fields like "Task name" become "task_name", "Due date" -> "due_date"
    mappings: {
      title: 'task_name',       // "Task name" title field
      content: 'description',   // "Description" rich_text field
      status: 'status',         // "Status" status field
      priority: 'priority',     // "Priority" select field
      dueDate: 'due_date',      // "Due date" date field
      tags: 'tags',             // "Tags" multi_select field
      completed: 'completed',   // "Completed" checkbox field
      url: 'userdefined_url',   // "URL" -> "userDefined:URL" -> "userdefined_url"
    },
    features: ['search', 'filter', 'sort'],
    autoFetch: hasValidDb, // Only auto-fetch when we have a valid database
    pageSize: 50,
  });

  useEffect(() => {
    // Safely call API methods if they exist
    if (typeof API.onMount === 'function') {
      API.onMount((context: any) => {
        if (context.state) {
          if (context.state.theme) setTheme(context.state.theme);
          if (context.state.databaseId) setDbId(context.state.databaseId);
          if (context.state.statusFilter) setStatusFilter(context.state.statusFilter);
        }
      });
    }

    if (typeof API.onInput === 'function') {
      API.onInput('theme', (newTheme: 'light' | 'dark') => {
        setTheme(newTheme);
        API.setState?.({ theme: newTheme });
      });

      API.onInput('databaseId', (id: string) => {
        setDbId(id);
        API.setState?.({ databaseId: id });
      });
    }

    if (typeof API.onStateChange === 'function') {
      API.onStateChange((newState: any) => {
        if (newState.theme) setTheme(newState.theme);
        if (newState.databaseId) setDbId(newState.databaseId);
      });
    }
  }, []);

  // Apply status filter
  useEffect(() => {
    if (statusFilter === 'all') {
      filter([]);
    } else {
      filter([{ field: 'status', operator: 'eq', value: statusFilter }]);
    }
  }, [statusFilter, filter]);

  const isDark = theme === 'dark';

  const toggleTaskExpanded = (taskId: string) => {
    const newExpanded = new Set(expandedTasks);
    if (newExpanded.has(taskId)) {
      newExpanded.delete(taskId);
    } else {
      newExpanded.add(taskId);
    }
    setExpandedTasks(newExpanded);
  };

  const handleTaskClick = (task: NotionTask) => {
    API.emitOutput?.('task:selected', {
      taskId: task.id,
      taskName: task.task_name,
      status: task.status,
      timestamp: Date.now(),
    });
  };

  const handleRefresh = async () => {
    await refresh();
    API.emitOutput?.('tasks:refreshed', { timestamp: Date.now() });
  };

  const getPriorityColor = (priority?: string): string => {
    switch (priority?.toLowerCase()) {
      case 'high':
        return isDark ? 'text-red-400' : 'text-red-600';
      case 'medium':
        return isDark ? 'text-yellow-400' : 'text-yellow-600';
      case 'low':
        return isDark ? 'text-green-400' : 'text-green-600';
      default:
        return isDark ? 'text-gray-400' : 'text-gray-600';
    }
  };

  const getStatusColor = (status?: string): string => {
    switch (status?.toLowerCase()) {
      case 'done':
      case 'completed':
        return isDark ? 'bg-green-500/20 text-green-300' : 'bg-green-100 text-green-700';
      case 'in progress':
      case 'in_progress':
        return isDark ? 'bg-blue-500/20 text-blue-300' : 'bg-blue-100 text-blue-700';
      case 'todo':
        return isDark ? 'bg-purple-500/20 text-purple-300' : 'bg-purple-100 text-purple-700';
      default:
        return isDark ? 'bg-gray-500/20 text-gray-300' : 'bg-gray-100 text-gray-700';
    }
  };

  const formatDate = (dateStr?: string): string => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className={`
      w-full h-full overflow-hidden flex flex-col
      ${isDark ? 'bg-[#1a1b26] text-white' : 'bg-white text-black'}
      transition-colors duration-300
    `}>
      {/* Header */}
      <div className={`
        p-4 border-b flex items-center justify-between
        ${isDark ? 'border-white/10 bg-[#1a1b26]/80' : 'border-black/10 bg-gray-50'}
      `}>
        <div>
          <h2 className="text-lg font-bold">Notion Tasks</h2>
          <p className={`text-xs ${isDark ? 'text-white/50' : 'text-black/50'}`}>
            {totalCount} task{totalCount !== 1 ? 's' : ''} total
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isLoading}
          className={`
            p-2 rounded-lg transition-all
            ${isDark
              ? 'hover:bg-white/10 text-white/70 hover:text-white'
              : 'hover:bg-black/10 text-black/70 hover:text-black'
            }
            ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}
          `}
          title="Refresh tasks"
        >
          <RefreshCw size={18} className={isLoading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Filter Bar */}
      <div className={`
        p-3 border-b flex gap-2 flex-wrap
        ${isDark ? 'border-white/10 bg-[#1a1b26]/60' : 'border-black/10 bg-gray-50'}
      `}>
        {['all', 'todo', 'in progress', 'done'].map((status) => (
          <button
            key={status}
            onClick={() => setStatusFilter(status)}
            className={`
              px-3 py-1.5 rounded-lg text-xs font-medium transition-all
              ${statusFilter === status
                ? isDark
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'bg-indigo-100 text-indigo-700 border border-indigo-300'
                : isDark
                  ? 'bg-white/5 text-white/60 hover:bg-white/10 border border-white/10'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-300'
              }
            `}
          >
            {status.charAt(0).toUpperCase() + status.slice(1)}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {isLoading && tasks.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <div className={`text-center ${isDark ? 'text-white/50' : 'text-black/50'}`}>
              <RefreshCw size={32} className="animate-spin mx-auto mb-2" />
              <p>Loading tasks...</p>
            </div>
          </div>
        )}

        {error && (
          <div className={`
            p-4 rounded-lg border
            ${isDark
              ? 'bg-red-500/10 border-red-500/30 text-red-300'
              : 'bg-red-50 border-red-300 text-red-700'
            }
          `}>
            <p className="font-medium">Error loading tasks</p>
            <p className="text-sm mt-1">{error}</p>
          </div>
        )}

        {!isLoading && !error && tasks.length === 0 && (
          <div className={`text-center py-12 ${isDark ? 'text-white/50' : 'text-black/50'}`}>
            <Circle size={48} className="mx-auto mb-3 opacity-30" />
            <p className="text-lg font-medium">
              {!hasValidDb ? 'No database configured' : 'No tasks found'}
            </p>
            <p className="text-sm mt-1">
              {!hasValidDb
                ? 'Configure a Notion database ID in widget settings'
                : statusFilter !== 'all'
                  ? `No tasks with status "${statusFilter}"`
                  : 'Connect a Notion database to get started'
              }
            </p>
          </div>
        )}

        {/* Task List */}
        <div className="space-y-2">
          {tasks.map((task) => {
            const isExpanded = expandedTasks.has(task.id);
            const hasDetails = task.description || task.due_date || (task.tags && task.tags.length > 0);

            return (
              <div
                key={task.id}
                className={`
                  rounded-lg border transition-all
                  ${isDark
                    ? 'bg-white/5 border-white/10 hover:bg-white/10'
                    : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                  }
                `}
              >
                {/* Task Header */}
                <div
                  className="p-3 cursor-pointer flex items-start gap-3"
                  onClick={() => handleTaskClick(task)}
                >
                  {/* Checkbox Icon */}
                  <div className="pt-0.5">
                    {task.completed || task.status?.toLowerCase() === 'done' ? (
                      <CheckCircle2 size={20} className="text-green-500" />
                    ) : (
                      <Circle size={20} className={isDark ? 'text-white/30' : 'text-black/30'} />
                    )}
                  </div>

                  {/* Task Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className={`
                        font-medium text-sm
                        ${task.completed || task.status?.toLowerCase() === 'done'
                          ? 'line-through opacity-60'
                          : ''
                        }
                      `}>
                        {task.task_name || 'Untitled Task'}
                      </h3>

                      {task._notion_url && (
                        <a
                          href={task._notion_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className={`
                            p-1 rounded hover:bg-white/10 transition-colors
                            ${isDark ? 'text-white/50 hover:text-white' : 'text-black/50 hover:text-black'}
                          `}
                          title="Open in Notion"
                        >
                          <ExternalLink size={14} />
                        </a>
                      )}
                    </div>

                    {/* Status and Priority Badges */}
                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                      {task.status && (
                        <span className={`
                          px-2 py-0.5 rounded text-xs font-medium
                          ${getStatusColor(task.status)}
                        `}>
                          {task.status}
                        </span>
                      )}
                      {task.priority && (
                        <span className={`text-xs font-medium ${getPriorityColor(task.priority)}`}>
                          {task.priority}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Expand Button */}
                  {hasDetails && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleTaskExpanded(task.id);
                      }}
                      className={`
                        p-1 rounded transition-colors
                        ${isDark ? 'hover:bg-white/10' : 'hover:bg-black/10'}
                      `}
                    >
                      {isExpanded ? (
                        <ChevronUp size={16} />
                      ) : (
                        <ChevronDown size={16} />
                      )}
                    </button>
                  )}
                </div>

                {/* Expanded Details */}
                {isExpanded && hasDetails && (
                  <div className={`
                    px-3 pb-3 pt-0 space-y-2 border-t
                    ${isDark ? 'border-white/10' : 'border-black/10'}
                  `}>
                    {task.description && (
                      <p className={`text-sm ${isDark ? 'text-white/70' : 'text-black/70'}`}>
                        {task.description}
                      </p>
                    )}

                    {task.due_date && (
                      <div className="flex items-center gap-2 text-sm">
                        <Calendar size={14} className={isDark ? 'text-white/50' : 'text-black/50'} />
                        <span className={isDark ? 'text-white/70' : 'text-black/70'}>
                          {formatDate(task.due_date)}
                        </span>
                      </div>
                    )}

                    {task.tags && task.tags.length > 0 && (
                      <div className="flex items-center gap-2 flex-wrap">
                        <Tag size={14} className={isDark ? 'text-white/50' : 'text-black/50'} />
                        {task.tags.map((tag, idx) => (
                          <span
                            key={idx}
                            className={`
                              px-2 py-0.5 rounded-full text-xs
                              ${isDark
                                ? 'bg-purple-500/20 text-purple-300'
                                : 'bg-purple-100 text-purple-700'
                              }
                            `}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default NotionTaskListWidget;
