/**
 * ViewWidget Integration Tests
 *
 * Tests for CardViewWidget, TableViewWidget, and supporting components.
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

// Mock the useDataBinding hook
vi.mock('../../../hooks/useDataBinding', () => ({
  useDataBinding: vi.fn(),
}));

// Import components after mocking
import { CardViewWidget } from '../CardViewWidget';
import { TableViewWidget } from '../TableViewWidget';
import { FieldRenderer } from '../components/FieldRenderer';
import { ViewWidgetShell } from '../components/ViewWidgetShell';
import { useDataBinding } from '../../../hooks/useDataBinding';

// ============================================
// Test Data
// ============================================

const mockRecord = {
  id: '1',
  title: 'Test Record',
  description: 'A test description for the record.',
  image: 'https://example.com/image.jpg',
  created_at: '2024-01-15T10:30:00Z',
  updated_at: '2024-01-16T14:45:00Z',
  tags: ['tag1', 'tag2'],
  status: 'active',
};

const mockRecords = [
  mockRecord,
  { id: '2', title: 'Second Record', description: 'Another description.', status: 'pending' },
  { id: '3', title: 'Third Record', description: 'Third description.', status: 'completed' },
];

const mockDataBinding = {
  data: mockRecords,
  isLoading: false,
  error: null,
  totalCount: 3,
  hasMore: false,
  search: vi.fn(),
  filter: vi.fn(),
  sort: vi.fn(),
  goToPage: vi.fn().mockResolvedValue(undefined),
  refetch: vi.fn(),
  update: vi.fn().mockResolvedValue(undefined),
  create: vi.fn().mockResolvedValue(undefined),
  remove: vi.fn().mockResolvedValue(undefined),
  getMappedField: vi.fn((role: string, record: Record<string, unknown>) => record[role]),
};

// ============================================
// FieldRenderer Tests
// ============================================

describe('FieldRenderer', () => {
  it('renders text values', () => {
    render(<FieldRenderer value="Hello World" type="text" />);
    expect(screen.getByText('Hello World')).toBeDefined();
  });

  it('renders null as dash', () => {
    render(<FieldRenderer value={null} type="text" />);
    expect(screen.getByText('-')).toBeDefined();
  });

  it('renders undefined as dash', () => {
    render(<FieldRenderer value={undefined} type="text" />);
    expect(screen.getByText('-')).toBeDefined();
  });

  it('truncates long text when maxLength provided', () => {
    const longText = 'This is a very long text that should be truncated';
    render(<FieldRenderer value={longText} type="text" maxLength={20} />);
    expect(screen.getByText('This is a very long ...')).toBeDefined();
  });

  it('renders numbers with formatting', () => {
    render(<FieldRenderer value={1234567} type="number" />);
    // Should include commas (locale-dependent)
    expect(screen.getByText(/1.*234.*567/)).toBeDefined();
  });

  it('renders boolean as checkmark/cross', () => {
    const { rerender } = render(<FieldRenderer value={true} type="boolean" />);
    expect(screen.getByText('✓')).toBeDefined();

    rerender(<FieldRenderer value={false} type="boolean" />);
    expect(screen.getByText('✗')).toBeDefined();
  });

  it('renders email as clickable link', () => {
    render(<FieldRenderer value="test@example.com" type="email" />);
    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toBe('mailto:test@example.com');
  });

  it('renders URL as clickable link', () => {
    render(<FieldRenderer value="https://example.com/path" type="url" />);
    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toBe('https://example.com/path');
  });

  it('renders enum as badge', () => {
    render(<FieldRenderer value="active" type="enum" />);
    expect(screen.getByText('active')).toBeDefined();
  });

  it('renders enum_multi as multiple badges', () => {
    render(<FieldRenderer value={['tag1', 'tag2', 'tag3']} type="enum_multi" />);
    expect(screen.getByText('tag1')).toBeDefined();
    expect(screen.getByText('tag2')).toBeDefined();
    expect(screen.getByText('tag3')).toBeDefined();
  });

  it('renders date in readable format', () => {
    render(<FieldRenderer value="2024-01-15" type="date" />);
    // Should show date in local format (may vary by timezone)
    expect(screen.getByText(/Jan.*\d+.*2024|2024.*Jan/)).toBeDefined();
  });

  it('renders datetime with time', () => {
    render(<FieldRenderer value="2024-01-15T10:30:00Z" type="datetime" />);
    // Should include date and time
    const text = screen.getByText(/Jan.*15.*2024|2024.*Jan.*15/);
    expect(text).toBeDefined();
  });

  it('renders JSON as code', () => {
    render(<FieldRenderer value={{ key: 'value' }} type="json" />);
    const code = document.querySelector('code');
    expect(code).toBeDefined();
  });
});

// ============================================
// ViewWidgetShell Tests
// ============================================

describe('ViewWidgetShell', () => {
  it('renders children when not loading', () => {
    render(
      <ViewWidgetShell loading={false} error={null} isEmpty={false}>
        <div data-testid="content">Content</div>
      </ViewWidgetShell>
    );
    expect(screen.getByTestId('content')).toBeDefined();
  });

  it('shows loading skeleton when loading', () => {
    render(
      <ViewWidgetShell loading={true} error={null} isEmpty={false}>
        <div data-testid="content">Content</div>
      </ViewWidgetShell>
    );
    expect(screen.queryByTestId('content')).toBeNull();
    // Should show loading indicator
    const skeleton = document.querySelector('.view-widget-skeleton');
    expect(skeleton).toBeDefined();
  });

  it('shows error message when error provided', () => {
    render(
      <ViewWidgetShell loading={false} error="Something went wrong" isEmpty={false}>
        <div data-testid="content">Content</div>
      </ViewWidgetShell>
    );
    expect(screen.getByText('Something went wrong')).toBeDefined();
  });

  it('shows empty state when isEmpty is true', () => {
    render(
      <ViewWidgetShell
        loading={false}
        error={null}
        isEmpty={true}
        emptyMessage="No items found"
      >
        <div data-testid="content">Content</div>
      </ViewWidgetShell>
    );
    expect(screen.getByText('No items found')).toBeDefined();
  });

  it('applies glass variant styles', () => {
    const { container } = render(
      <ViewWidgetShell variant="glass" loading={false} error={null} isEmpty={false}>
        <div>Content</div>
      </ViewWidgetShell>
    );
    // Glass variant should have backdrop-filter
    const shell = container.firstChild as HTMLElement;
    expect(shell.style.backdropFilter).toContain('blur');
  });
});

// ============================================
// CardViewWidget Tests
// ============================================

describe('CardViewWidget', () => {
  beforeEach(() => {
    vi.mocked(useDataBinding).mockReturnValue({
      ...mockDataBinding,
      data: [mockRecord],
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders card with title', async () => {
    render(
      <CardViewWidget instanceId="test-1" source="test.records" />
    );

    await waitFor(() => {
      expect(screen.getByText('Test Record')).toBeDefined();
    });
  });

  it('renders description', async () => {
    render(
      <CardViewWidget instanceId="test-1" source="test.records" />
    );

    await waitFor(() => {
      expect(screen.getByText('A test description for the record.')).toBeDefined();
    });
  });

  it('shows action buttons when showActions is true', async () => {
    render(
      <CardViewWidget instanceId="test-1" source="test.records" showActions={true} />
    );

    await waitFor(() => {
      expect(screen.getByTitle('Edit')).toBeDefined();
      expect(screen.getByTitle('Duplicate')).toBeDefined();
      expect(screen.getByTitle('Delete')).toBeDefined();
    });
  });

  it('hides action buttons when showActions is false', async () => {
    render(
      <CardViewWidget instanceId="test-1" source="test.records" showActions={false} />
    );

    await waitFor(() => {
      expect(screen.queryByTitle('Edit')).toBeNull();
    });
  });

  it('calls onSelect when card is clicked', async () => {
    const onSelect = vi.fn();
    render(
      <CardViewWidget
        instanceId="test-1"
        source="test.records"
        onSelect={onSelect}
      />
    );

    await waitFor(() => {
      fireEvent.click(screen.getByText('Test Record'));
    });

    expect(onSelect).toHaveBeenCalledWith(mockRecord);
  });

  it('shows loading state', () => {
    vi.mocked(useDataBinding).mockReturnValue({
      ...mockDataBinding,
      data: [],
      isLoading: true,
    });

    render(<CardViewWidget instanceId="test-1" source="test.records" />);

    const skeleton = document.querySelector('.view-widget-skeleton');
    expect(skeleton).toBeDefined();
  });

  it('shows empty state when no data', () => {
    vi.mocked(useDataBinding).mockReturnValue({
      ...mockDataBinding,
      data: [],
      isLoading: false,
    });

    render(<CardViewWidget instanceId="test-1" source="test.records" />);

    expect(screen.getByText('No record found')).toBeDefined();
  });

  it('renders compact variant correctly', async () => {
    render(
      <CardViewWidget instanceId="test-1" source="test.records" variant="compact" />
    );

    await waitFor(() => {
      expect(screen.getByText('Test Record')).toBeDefined();
    });
    // Description should not be shown in compact mode
    expect(screen.queryByText('A test description for the record.')).toBeNull();
  });
});

// ============================================
// TableViewWidget Tests
// ============================================

describe('TableViewWidget', () => {
  beforeEach(() => {
    vi.mocked(useDataBinding).mockReturnValue(mockDataBinding);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders table with data', async () => {
    render(
      <TableViewWidget instanceId="test-1" source="test.records" />
    );

    await waitFor(() => {
      expect(screen.getByText('Test Record')).toBeDefined();
      expect(screen.getByText('Second Record')).toBeDefined();
      expect(screen.getByText('Third Record')).toBeDefined();
    });
  });

  it('shows search input when searchable', () => {
    render(
      <TableViewWidget instanceId="test-1" source="test.records" searchable={true} />
    );

    expect(screen.getByPlaceholderText('Search records...')).toBeDefined();
  });

  it('hides search input when not searchable', () => {
    render(
      <TableViewWidget instanceId="test-1" source="test.records" searchable={false} />
    );

    expect(screen.queryByPlaceholderText('Search records...')).toBeNull();
  });

  it('calls search when typing in search input', async () => {
    render(
      <TableViewWidget instanceId="test-1" source="test.records" searchable={true} />
    );

    const input = screen.getByPlaceholderText('Search records...');
    fireEvent.change(input, { target: { value: 'test query' } });

    await waitFor(() => {
      expect(mockDataBinding.search).toHaveBeenCalledWith('test query');
    });
  });

  it('renders custom columns', async () => {
    const columns = [
      { key: 'title', label: 'Title', sortable: true },
      { key: 'status', label: 'Status', sortable: false },
    ];

    render(
      <TableViewWidget instanceId="test-1" source="test.records" columns={columns} />
    );

    await waitFor(() => {
      expect(screen.getByText('Title')).toBeDefined();
      expect(screen.getByText('Status')).toBeDefined();
    });
  });

  it('shows sort indicators on sortable columns', () => {
    const columns = [
      { key: 'title', label: 'Title', sortable: true },
    ];

    render(
      <TableViewWidget instanceId="test-1" source="test.records" columns={columns} sortable={true} />
    );

    // Should show sort indicator
    expect(screen.getByText('↕')).toBeDefined();
  });

  it('calls sort when clicking sortable column header', async () => {
    const columns = [
      { key: 'title', label: 'Title', sortable: true },
    ];

    render(
      <TableViewWidget instanceId="test-1" source="test.records" columns={columns} sortable={true} />
    );

    fireEvent.click(screen.getByText('Title'));

    await waitFor(() => {
      expect(mockDataBinding.sort).toHaveBeenCalled();
    });
  });

  it('shows pagination when totalCount exceeds pageSize', async () => {
    vi.mocked(useDataBinding).mockReturnValue({
      ...mockDataBinding,
      totalCount: 100,
    });

    render(
      <TableViewWidget instanceId="test-1" source="test.records" pageSize={25} />
    );

    await waitFor(() => {
      expect(screen.getByText(/1-25 of 100/)).toBeDefined();
    });
  });

  it('hides pagination when totalCount is less than pageSize', () => {
    vi.mocked(useDataBinding).mockReturnValue({
      ...mockDataBinding,
      totalCount: 3,
    });

    render(
      <TableViewWidget instanceId="test-1" source="test.records" pageSize={25} />
    );

    expect(screen.queryByText(/of 3/)).toBeNull();
  });

  it('shows checkbox column when selectable', () => {
    render(
      <TableViewWidget instanceId="test-1" source="test.records" selectable={true} />
    );

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes.length).toBeGreaterThan(0);
  });

  it('calls onRowSelect when row checkbox clicked', async () => {
    const onRowSelect = vi.fn();

    render(
      <TableViewWidget
        instanceId="test-1"
        source="test.records"
        selectable={true}
        onRowSelect={onRowSelect}
      />
    );

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);

    await waitFor(() => {
      expect(onRowSelect).toHaveBeenCalled();
    });
  });

  it('shows loading skeleton when loading with no data', () => {
    vi.mocked(useDataBinding).mockReturnValue({
      ...mockDataBinding,
      data: [],
      isLoading: true,
    });

    render(<TableViewWidget instanceId="test-1" source="test.records" />);

    const skeletons = document.querySelectorAll('.view-widget-skeleton');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('shows empty state when no records', () => {
    vi.mocked(useDataBinding).mockReturnValue({
      ...mockDataBinding,
      data: [],
      isLoading: false,
      totalCount: 0,
    });

    render(<TableViewWidget instanceId="test-1" source="test.records" />);

    expect(screen.getByText('No records found')).toBeDefined();
  });
});

// ============================================
// Integration Tests
// ============================================

describe('ViewWidget Integration', () => {
  beforeEach(() => {
    vi.mocked(useDataBinding).mockReturnValue(mockDataBinding);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('CardViewWidget passes correct options to useDataBinding', () => {
    render(
      <CardViewWidget
        instanceId="card-1"
        source="schema.users"
        mappings={{ title: 'name', description: 'bio' }}
        recordId="user-123"
      />
    );

    expect(useDataBinding).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'schema.users',
        mappings: { title: 'name', description: 'bio' },
        autoFetch: true,
      })
    );
  });

  it('TableViewWidget passes correct features to useDataBinding', () => {
    render(
      <TableViewWidget
        instanceId="table-1"
        source="schema.orders"
        searchable={true}
        sortable={true}
        filterable={true}
      />
    );

    expect(useDataBinding).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'schema.orders',
        features: expect.arrayContaining(['search', 'sort', 'filter', 'paginate']),
      })
    );
  });

  it('FieldRenderer handles all field types without errors', () => {
    const types = [
      { value: 'text', type: 'text' },
      { value: 123, type: 'number' },
      { value: true, type: 'boolean' },
      { value: '2024-01-15', type: 'date' },
      { value: '2024-01-15T10:30:00Z', type: 'datetime' },
      { value: 'https://example.com', type: 'url' },
      { value: 'test@example.com', type: 'email' },
      { value: 'active', type: 'enum' },
      { value: ['a', 'b'], type: 'enum_multi' },
      { value: { key: 'value' }, type: 'json' },
      { value: '/path/to/asset', type: 'asset_ref' },
      { value: { id: '1', name: 'Related' }, type: 'relation' },
      { value: '<p>Rich text</p>', type: 'richtext' },
    ] as const;

    types.forEach(({ value, type }) => {
      expect(() => {
        render(<FieldRenderer value={value} type={type as any} />);
      }).not.toThrow();
    });
  });
});
