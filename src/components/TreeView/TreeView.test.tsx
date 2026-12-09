import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TreeView from './TreeView';
import type { TreeViewProps, TreeNode } from './types';
import rootJson from '@/data/sample_data.json';
import { generateLargeData } from '@/data/generateLargeData';

const data = (rootJson as unknown as { root: TreeNode }).root;

function renderTree(overrides: Partial<TreeViewProps> = {}) {
  return render(<TreeView data={data} height={400} {...overrides} />);
}

describe('TreeView rendering with the supplied JSON', () => {
  it('renders the root node with its label and value', () => {
    renderTree();
    expect(screen.getByText('Total')).toBeInTheDocument();
    expect(screen.getByText('1,646')).toBeInTheDocument();
  });

  it('hides collapsed children', () => {
    renderTree();
    expect(screen.queryByText('Group A')).not.toBeInTheDocument();
  });

  it('renders children with correct labels and values after expanding', async () => {
    const user = userEvent.setup();
    renderTree();
    await user.click(screen.getByRole('button', { name: /Expand Total/i }));
    expect(screen.getByText('Group A')).toBeInTheDocument();
    expect(screen.getByText('Group B')).toBeInTheDocument();
    expect(screen.getByText('455')).toBeInTheDocument();
    expect(screen.getByText('706')).toBeInTheDocument();
  });

  it('collapses children again on the second click', async () => {
    const user = userEvent.setup();
    renderTree();
    await user.click(screen.getByRole('button', { name: /Expand Total/i }));
    expect(screen.getByText('Group A')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Collapse Total/i }));
    expect(screen.queryByText('Group A')).not.toBeInTheDocument();
  });

  it('expands nested levels correctly', async () => {
    const user = userEvent.setup();
    renderTree({ expandedIds: new Set(['root']) });
    await user.click(screen.getByRole('button', { name: /Expand Group A/i }));
    expect(screen.getByText('Section A1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Expand Section A1/i }));
    expect(screen.getByText('Item A1-1')).toBeInTheDocument();
    expect(screen.getByText('120')).toBeInTheDocument();
  });

  it('renders leaf nodes with a value but no expand button', () => {
    const leaf: TreeNode = {
      id: 'leaf',
      label: 'Lonely leaf',
      value: 42,
      children: [],
    };
    render(<TreeView data={leaf} height={200} />);
    expect(screen.getByText('Lonely leaf')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders zero-value nodes correctly', () => {
    const zero: TreeNode = {
      id: 'z',
      label: 'Zero node',
      value: 0,
      children: [{ id: 'z1', label: 'Zero child', value: 0, children: [] }],
    };
    render(<TreeView data={zero} height={200} />);
    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
    expect(screen.getByText('Zero node')).toBeInTheDocument();
  });

  it('renders Unicode, special characters and long labels without breaking', () => {
    const weird: TreeNode = {
      id: 'u',
      label: 'Élément & <special> "chars" — 项目',
      value: 7,
      children: [
        {
          id: 'u1',
          label:
            'A very long label designed to exceed the available row width and be truncated gracefully by CSS',
          value: 3,
          children: [],
        },
      ],
    };
    render(<TreeView data={weird} height={200} expandedIds={new Set(['u'])} />);
    expect(screen.getByText(/Élément & <special>/)).toBeInTheDocument();
    expect(screen.getByText(/项目/)).toBeInTheDocument();
    expect(
      screen.getByText(/A very long label designed to exceed/),
    ).toBeInTheDocument();
  });

  it('exposes long labels through the title attribute for truncation', () => {
    renderTree({ expandedIds: new Set(['root', 'b', 'b2']) });
    expect(screen.getByTitle(/deliberately long label/)).toBeInTheDocument();
  });
});

describe('TreeView selection', () => {
  it('calls onNodeSelect when a row is clicked', async () => {
    const onNodeSelect = vi.fn();
    const user = userEvent.setup();
    renderTree({ onNodeSelect });
    await user.click(screen.getByText('Total'));
    expect(onNodeSelect).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'root' }),
    );
  });

  it('marks the controlled selected node with aria-selected', () => {
    renderTree({ selectedNodeId: 'root' });
    expect(screen.getByRole('treeitem', { selected: true })).toHaveAttribute(
      'data-node-id',
      'root',
    );
  });
});

describe('TreeView max depth', () => {
  it('prevents expansion beyond the depth limit', async () => {
    const user = userEvent.setup();
    renderTree({ maxDepth: 1 });
    await user.click(screen.getByRole('button', { name: /Expand Total/i }));
    expect(screen.queryByText('Group A')).not.toBeInTheDocument();
  });

  it('handles shrinking maxDepth while deeply expanded without crashing', () => {
    const { rerender } = renderTree({
      expandedIds: new Set(['root', 'a', 'a1']),
    });
    rerender(<TreeView data={data} height={400} maxDepth={1} />);
    expect(screen.getByText('Total')).toBeInTheDocument();
    expect(screen.queryByText('Group A')).not.toBeInTheDocument();
  });
});

describe('TreeView virtualization', () => {
  it('renders only a small window of a 100,000-node tree', () => {
    const large = generateLargeData(100_000);
    render(
      <TreeView
        data={large}
        height={400}
        expandedIds={new Set(['stress-root'])}
      />,
    );
    const items = screen.getAllByRole('treeitem');
    expect(items.length).toBeLessThan(50);
    expect(items.length).toBeGreaterThan(0);
    expect(screen.getByText('Group 0')).toBeInTheDocument();
    expect(
      screen.queryByText('Group 9 / Section 9 / Item 999'),
    ).not.toBeInTheDocument();
  });
});

describe('TreeView keyboard interaction', () => {
  it('makes the first visible row tabbable when nothing is selected', () => {
    renderTree();
    expect(screen.getByRole('treeitem')).toHaveAttribute('tabindex', '0');
  });

  it('expands with ArrowRight and collapses with ArrowLeft', async () => {
    const user = userEvent.setup();
    renderTree();
    const rootItem = screen.getByRole('treeitem');
    rootItem.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByText('Group A')).toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');
    expect(screen.queryByText('Group A')).not.toBeInTheDocument();
  });

  it('selects with Enter', async () => {
    const onNodeSelect = vi.fn();
    const user = userEvent.setup();
    renderTree({ onNodeSelect });
    const rootItem = screen.getByRole('treeitem');
    rootItem.focus();
    await user.keyboard('{Enter}');
    expect(onNodeSelect).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'root' }),
    );
  });
});

describe('TreeView empty and invalid data', () => {
  it('shows an empty state for a missing root', () => {
    render(<TreeView data={undefined as unknown as TreeNode} height={200} />);
    expect(screen.getByText(/no data to display/i)).toBeInTheDocument();
  });
});
