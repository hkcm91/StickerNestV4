/**
 * StickerNest v2 - Demo Data Table Widget
 *
 * A data table widget for displaying demo datasets.
 * Works without Supabase connection - perfect for testing and demos.
 * Features: Dataset selector, sorting, filtering, pagination, and row selection.
 */

import type { WidgetManifest } from '../../types/manifest';
import type { BuiltinWidget } from './types';

export const DemoDataTableWidgetManifest: WidgetManifest = {
  id: 'stickernest.demo-data-table',
  name: 'Demo Data Table',
  version: '1.0.0',
  kind: 'display',
  entry: 'index.html',
  description: 'Interactive data table for demo datasets. Works without database connection.',
  author: 'StickerNest',
  tags: ['data', 'table', 'demo', 'display', 'pipeline', 'testing'],
  inputs: {
    dataset: {
      type: 'string',
      description: 'Demo dataset: products, tasks, contacts',
      default: 'products',
    },
    pageSize: {
      type: 'number',
      description: 'Number of rows per page',
      default: 10,
    },
    theme: {
      type: 'string',
      description: 'Color theme: dark, light',
      default: 'dark',
    },
  },
  outputs: {
    rowSelected: {
      type: 'object',
      description: 'Emitted when a row is selected',
    },
    dataLoaded: {
      type: 'array',
      description: 'Emitted when data is loaded',
    },
  },
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },
  io: {
    inputs: ['data.refresh', 'config.set', 'state.set'],
    outputs: ['data.loaded', 'row.selected', 'state.changed'],
  },
  size: {
    width: 600,
    height: 400,
    minWidth: 400,
    minHeight: 300,
    scaleMode: 'stretch',
  },
};

export const DemoDataTableWidgetHTML = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    .container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      background: linear-gradient(135deg, #1e1e2e 0%, #2d2d44 100%);
      border-radius: 8px;
      overflow: hidden;
      color: #fff;
    }
    .container.light {
      background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
      color: #333;
    }

    /* Header */
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px;
      background: rgba(0,0,0,0.2);
      border-bottom: 1px solid rgba(255,255,255,0.1);
      gap: 12px;
      flex-wrap: wrap;
    }
    .container.light .header {
      background: rgba(0,0,0,0.05);
      border-color: rgba(0,0,0,0.1);
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .header-right {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    /* Dataset selector */
    .dataset-select {
      padding: 6px 10px;
      border: 1px solid rgba(255,255,255,0.2);
      border-radius: 6px;
      background: rgba(255,255,255,0.1);
      color: inherit;
      font-size: 13px;
      cursor: pointer;
    }
    .container.light .dataset-select {
      border-color: rgba(0,0,0,0.2);
      background: rgba(255,255,255,0.8);
    }

    /* Search input */
    .search-input {
      padding: 6px 10px;
      border: 1px solid rgba(255,255,255,0.2);
      border-radius: 6px;
      background: rgba(255,255,255,0.1);
      color: inherit;
      font-size: 13px;
      width: 180px;
    }
    .search-input::placeholder {
      color: rgba(255,255,255,0.5);
    }
    .container.light .search-input {
      border-color: rgba(0,0,0,0.2);
      background: rgba(255,255,255,0.8);
    }
    .container.light .search-input::placeholder {
      color: rgba(0,0,0,0.4);
    }

    /* Count badge */
    .count-badge {
      font-size: 11px;
      padding: 4px 8px;
      background: rgba(79, 209, 197, 0.2);
      color: #4fd1c5;
      border-radius: 4px;
    }

    /* Table */
    .table-wrapper {
      flex: 1;
      overflow: auto;
      padding: 0 16px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    th, td {
      padding: 10px 12px;
      text-align: left;
      border-bottom: 1px solid rgba(255,255,255,0.1);
    }
    .container.light th,
    .container.light td {
      border-color: rgba(0,0,0,0.1);
    }
    th {
      position: sticky;
      top: 0;
      background: rgba(0,0,0,0.3);
      font-weight: 600;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      cursor: pointer;
      user-select: none;
      white-space: nowrap;
    }
    th:hover {
      background: rgba(0,0,0,0.4);
    }
    .container.light th {
      background: rgba(0,0,0,0.08);
    }
    .container.light th:hover {
      background: rgba(0,0,0,0.12);
    }
    th .sort-icon {
      margin-left: 4px;
      opacity: 0.5;
    }
    th.sorted .sort-icon {
      opacity: 1;
    }
    tr:hover td {
      background: rgba(255,255,255,0.05);
    }
    tr.selected td {
      background: rgba(79, 209, 197, 0.15);
    }
    .container.light tr:hover td {
      background: rgba(0,0,0,0.03);
    }
    .container.light tr.selected td {
      background: rgba(79, 209, 197, 0.1);
    }
    tr {
      cursor: pointer;
    }

    /* Cell types */
    .cell-boolean {
      display: inline-block;
      width: 8px;
      height: 8px;
      border-radius: 50%;
    }
    .cell-boolean.true { background: #4fd1c5; }
    .cell-boolean.false { background: #f56565; }
    .cell-status {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 10px;
      font-size: 10px;
      font-weight: 500;
      text-transform: uppercase;
    }
    .cell-status.pending { background: rgba(251, 191, 36, 0.2); color: #fbbf24; }
    .cell-status.in_progress { background: rgba(96, 165, 250, 0.2); color: #60a5fa; }
    .cell-status.completed { background: rgba(52, 211, 153, 0.2); color: #34d399; }
    .cell-priority {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 10px;
      font-size: 10px;
      font-weight: 500;
      text-transform: uppercase;
    }
    .cell-priority.low { background: rgba(148, 163, 184, 0.2); color: #94a3b8; }
    .cell-priority.medium { background: rgba(251, 191, 36, 0.2); color: #fbbf24; }
    .cell-priority.high { background: rgba(248, 113, 113, 0.2); color: #f87171; }
    .cell-tags {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
    }
    .cell-tag {
      display: inline-block;
      padding: 1px 6px;
      background: rgba(167, 139, 250, 0.2);
      color: #a78bfa;
      border-radius: 4px;
      font-size: 10px;
    }
    .cell-currency {
      font-variant-numeric: tabular-nums;
      color: #4fd1c5;
    }
    .cell-truncate {
      max-width: 200px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* Footer / Pagination */
    .footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 16px;
      background: rgba(0,0,0,0.2);
      border-top: 1px solid rgba(255,255,255,0.1);
      font-size: 12px;
    }
    .container.light .footer {
      background: rgba(0,0,0,0.05);
      border-color: rgba(0,0,0,0.1);
    }
    .pagination {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .page-btn {
      padding: 4px 10px;
      border: 1px solid rgba(255,255,255,0.2);
      border-radius: 4px;
      background: transparent;
      color: inherit;
      cursor: pointer;
      font-size: 12px;
    }
    .page-btn:hover:not(:disabled) {
      background: rgba(255,255,255,0.1);
    }
    .page-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
    .container.light .page-btn {
      border-color: rgba(0,0,0,0.2);
    }
    .page-info {
      color: rgba(255,255,255,0.6);
    }
    .container.light .page-info {
      color: rgba(0,0,0,0.6);
    }

    /* Loading */
    .loading {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100%;
      color: rgba(255,255,255,0.5);
    }
    .container.light .loading {
      color: rgba(0,0,0,0.5);
    }

    /* Empty state */
    .empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100%;
      color: rgba(255,255,255,0.4);
    }
    .container.light .empty {
      color: rgba(0,0,0,0.4);
    }
    .empty-icon {
      font-size: 36px;
      margin-bottom: 8px;
    }
  </style>
</head>
<body>
  <div class="container" id="container">
    <div class="header">
      <div class="header-left">
        <select class="dataset-select" id="datasetSelect">
          <option value="products">Products</option>
          <option value="tasks">Tasks</option>
          <option value="contacts">Contacts</option>
        </select>
        <span class="count-badge" id="countBadge">0 records</span>
      </div>
      <div class="header-right">
        <input type="text" class="search-input" id="searchInput" placeholder="Search...">
      </div>
    </div>
    <div class="table-wrapper" id="tableWrapper">
      <div class="loading" id="loading">Loading data...</div>
    </div>
    <div class="footer">
      <div class="page-info" id="pageInfo">Page 1 of 1</div>
      <div class="pagination">
        <button class="page-btn" id="prevBtn" disabled>&larr; Prev</button>
        <button class="page-btn" id="nextBtn" disabled>Next &rarr;</button>
      </div>
    </div>
  </div>
  <script>
    (function() {
      const API = window.WidgetAPI;
      const container = document.getElementById('container');
      const datasetSelect = document.getElementById('datasetSelect');
      const countBadge = document.getElementById('countBadge');
      const searchInput = document.getElementById('searchInput');
      const tableWrapper = document.getElementById('tableWrapper');
      const loadingEl = document.getElementById('loading');
      const pageInfo = document.getElementById('pageInfo');
      const prevBtn = document.getElementById('prevBtn');
      const nextBtn = document.getElementById('nextBtn');

      // State
      let dataset = 'products';
      let theme = 'dark';
      let pageSize = 10;
      let currentPage = 0;
      let totalCount = 0;
      let sortColumn = null;
      let sortDirection = 'asc';
      let searchQuery = '';
      let data = [];
      let selectedRowId = null;

      // Schema definitions
      const schemas = {
        products: {
          columns: [
            { key: 'name', label: 'Name', width: '180px' },
            { key: 'product_type', label: 'Type', width: '80px' },
            { key: 'category', label: 'Category', width: '100px' },
            { key: 'price_cents', label: 'Price', type: 'currency', width: '80px' },
            { key: 'in_stock', label: 'Stock', type: 'boolean', width: '60px' },
            { key: 'tags', label: 'Tags', type: 'array', width: '150px' },
          ],
        },
        tasks: {
          columns: [
            { key: 'title', label: 'Title', width: '200px' },
            { key: 'status', label: 'Status', type: 'status', width: '100px' },
            { key: 'priority', label: 'Priority', type: 'priority', width: '80px' },
            { key: 'assignee', label: 'Assignee', width: '120px' },
            { key: 'due_date', label: 'Due Date', type: 'date', width: '100px' },
          ],
        },
        contacts: {
          columns: [
            { key: 'name', label: 'Name', width: '150px' },
            { key: 'email', label: 'Email', width: '180px' },
            { key: 'company', label: 'Company', width: '150px' },
            { key: 'role', label: 'Role', width: '120px' },
            { key: 'tags', label: 'Tags', type: 'array', width: '120px' },
          ],
        },
      };

      function formatCurrency(cents) {
        return '$' + (cents / 100).toFixed(2);
      }

      function formatDate(dateStr) {
        if (!dateStr) return '-';
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      }

      function formatCell(value, type) {
        if (value === null || value === undefined) return '-';

        switch (type) {
          case 'boolean':
            return '<span class="cell-boolean ' + (value ? 'true' : 'false') + '"></span>';
          case 'status':
            return '<span class="cell-status ' + value + '">' + value.replace('_', ' ') + '</span>';
          case 'priority':
            return '<span class="cell-priority ' + value + '">' + value + '</span>';
          case 'currency':
            return '<span class="cell-currency">' + formatCurrency(value) + '</span>';
          case 'date':
            return formatDate(value);
          case 'array':
            if (!Array.isArray(value)) return '-';
            return '<div class="cell-tags">' +
              value.slice(0, 3).map(t => '<span class="cell-tag">' + escapeHtml(t) + '</span>').join('') +
              (value.length > 3 ? '<span class="cell-tag">+' + (value.length - 3) + '</span>' : '') +
            '</div>';
          default:
            return '<span class="cell-truncate">' + escapeHtml(String(value)) + '</span>';
        }
      }

      function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
      }

      function renderTable() {
        const schema = schemas[dataset];
        if (!schema || data.length === 0) {
          tableWrapper.innerHTML = '<div class="empty"><div class="empty-icon">' +
            (data.length === 0 && !loadingEl.style.display ? '📭' : '') +
            '</div><div>No records found</div></div>';
          return;
        }

        let html = '<table><thead><tr>';
        schema.columns.forEach(col => {
          const isSorted = sortColumn === col.key;
          const arrow = isSorted ? (sortDirection === 'asc' ? '↑' : '↓') : '↕';
          html += '<th class="' + (isSorted ? 'sorted' : '') + '" data-key="' + col.key + '" style="width:' + (col.width || 'auto') + '">';
          html += escapeHtml(col.label) + '<span class="sort-icon">' + arrow + '</span></th>';
        });
        html += '</tr></thead><tbody>';

        data.forEach(row => {
          const isSelected = selectedRowId === row.id;
          html += '<tr class="' + (isSelected ? 'selected' : '') + '" data-id="' + row.id + '">';
          schema.columns.forEach(col => {
            html += '<td>' + formatCell(row[col.key], col.type) + '</td>';
          });
          html += '</tr>';
        });

        html += '</tbody></table>';
        tableWrapper.innerHTML = html;

        // Add event listeners
        tableWrapper.querySelectorAll('th').forEach(th => {
          th.addEventListener('click', () => handleSort(th.dataset.key));
        });
        tableWrapper.querySelectorAll('tr[data-id]').forEach(tr => {
          tr.addEventListener('click', () => handleRowClick(tr.dataset.id));
        });
      }

      function handleSort(key) {
        if (sortColumn === key) {
          sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
        } else {
          sortColumn = key;
          sortDirection = 'asc';
        }
        currentPage = 0;
        loadData();
      }

      function handleRowClick(id) {
        selectedRowId = id;
        const row = data.find(r => r.id === id);
        if (row) {
          API.emitOutput('row.selected', row);
          API.emit('rowSelected', row);
        }
        renderTable();
      }

      async function loadData() {
        loadingEl.style.display = 'flex';
        tableWrapper.innerHTML = '';
        tableWrapper.appendChild(loadingEl);

        try {
          // Build query options
          const options = {
            limit: pageSize,
            offset: currentPage * pageSize,
          };

          // Add sorting
          if (sortColumn) {
            options.orderBy = [{ field: sortColumn, direction: sortDirection }];
          }

          // Add search filter
          if (searchQuery) {
            const searchFields = {
              products: 'name',
              tasks: 'title',
              contacts: 'name',
            };
            options.where = [{
              field: searchFields[dataset],
              operator: 'ilike',
              value: searchQuery,
            }];
          }

          // Use message passing to query demo data
          const response = await new Promise((resolve, reject) => {
            const requestId = 'req_' + Date.now();

            // Send request through widget bridge
            API.request('data:query', {
              source: 'demo.' + dataset,
              options: options,
            }).then(resolve).catch(reject);

            // Fallback: try direct fetch if bridge not available
            setTimeout(() => {
              reject(new Error('Request timeout'));
            }, 5000);
          }).catch(async () => {
            // Fallback: fetch directly through parent window
            try {
              if (window.parent && window.parent.__demoDataQuery) {
                return window.parent.__demoDataQuery(dataset, options);
              }
            } catch {
              // Ignore cross-origin access failures
            }
            // Last resort: return empty
            return { data: [], count: 0, hasMore: false };
          });

          data = response.data || [];
          totalCount = response.count || 0;

          countBadge.textContent = totalCount + ' record' + (totalCount !== 1 ? 's' : '');

          const totalPages = Math.ceil(totalCount / pageSize) || 1;
          pageInfo.textContent = 'Page ' + (currentPage + 1) + ' of ' + totalPages;

          prevBtn.disabled = currentPage === 0;
          nextBtn.disabled = currentPage >= totalPages - 1;

          loadingEl.style.display = 'none';
          renderTable();

          API.emitOutput('data.loaded', data);

        } catch (err) {
          console.error('Failed to load data:', err);
          loadingEl.textContent = 'Failed to load data';
        }
      }

      function applyTheme() {
        container.className = 'container ' + theme;
      }

      // Event handlers
      datasetSelect.addEventListener('change', (e) => {
        dataset = e.target.value;
        currentPage = 0;
        sortColumn = null;
        searchQuery = '';
        searchInput.value = '';
        selectedRowId = null;
        loadData();
        API.setState({ dataset });
      });

      let searchTimeout;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
          searchQuery = e.target.value;
          currentPage = 0;
          loadData();
        }, 300);
      });

      prevBtn.addEventListener('click', () => {
        if (currentPage > 0) {
          currentPage--;
          loadData();
        }
      });

      nextBtn.addEventListener('click', () => {
        const totalPages = Math.ceil(totalCount / pageSize);
        if (currentPage < totalPages - 1) {
          currentPage++;
          loadData();
        }
      });

      // Initialize
      API.onMount(function(context) {
        const state = context.state || {};
        dataset = state.dataset || 'products';
        theme = state.theme || 'dark';
        pageSize = state.pageSize || 10;

        datasetSelect.value = dataset;
        applyTheme();
        loadData();
        API.log('DemoDataTableWidget mounted with dataset:', dataset);
      });

      // Pipeline inputs
      API.onInput('data.refresh', function() {
        loadData();
      });

      API.onInput('config.set', function(config) {
        if (config.dataset && config.dataset !== dataset) {
          dataset = config.dataset;
          datasetSelect.value = dataset;
          currentPage = 0;
          sortColumn = null;
          loadData();
        }
        if (config.pageSize) {
          pageSize = config.pageSize;
          currentPage = 0;
          loadData();
        }
        if (config.theme) {
          theme = config.theme;
          applyTheme();
        }
        API.setState(config);
      });

      API.onInput('state.set', function(state) {
        if (state.dataset !== undefined) {
          dataset = state.dataset;
          datasetSelect.value = dataset;
        }
        if (state.theme !== undefined) {
          theme = state.theme;
          applyTheme();
        }
        if (state.pageSize !== undefined) {
          pageSize = state.pageSize;
        }
        currentPage = 0;
        loadData();
        API.setState(state);
      });

      API.onDestroy(function() {
        API.log('DemoDataTableWidget destroyed');
      });
    })();
  </script>
</body>
</html>
`;

export const DemoDataTableWidget: BuiltinWidget = {
  manifest: DemoDataTableWidgetManifest,
  html: DemoDataTableWidgetHTML,
};
