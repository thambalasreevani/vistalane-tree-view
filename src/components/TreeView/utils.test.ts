import { describe, it, expect } from 'vitest';
import {
  flattenVisibleTree,
  countNodes,
  countVisibleRows,
  collectAllParentIds,
} from './utils';
import type { TreeNode } from './types';
import rootJson from '@/data/sample_data.json';
import { generateLargeData } from '@/data/generateLargeData';

const data = (rootJson as unknown as { root: TreeNode }).root;

const expandedAll = (node: TreeNode): Set<string> => {
  const ids = new Set<string>();
  const walk = (n: TreeNode) => {
    if (n.children.length) {
      ids.add(n.id);
      n.children.forEach(walk);
    }
  };
  walk(node);
  return ids;
};

describe('flattenVisibleTree with the supplied sample_data.json', () => {
  it('renders only the root row when nothing is expanded', () => {
    const rows = flattenVisibleTree(data, new Set());
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe('root');
    expect(rows[0].node.label).toBe('Total');
    expect(rows[0].node.value).toBe(1646);
    expect(rows[0].hasChildren).toBe(true);
    expect(rows[0].isExpanded).toBe(false);
  });

  it('shows direct children of the root in order when expanded', () => {
    const rows = flattenVisibleTree(data, new Set(['root']));
    expect(rows.map((r) => r.id)).toEqual(['root', 'a', 'b', 'c', 'd', 'e']);
    expect(rows[1].depth).toBe(2);
  });

  it('expands multiple nodes simultaneously', () => {
    const rows = flattenVisibleTree(data, new Set(['root', 'a', 'b']));
    const ids = rows.map((r) => r.id);
    expect(ids).toContain('a1');
    expect(ids).toContain('b1');
    expect(ids).not.toContain('c1');
  });

  it('exposes labels and values from the dataset fields', () => {
    const rows = flattenVisibleTree(data, new Set(['root', 'a']));
    const a1 = rows.find((r) => r.id === 'a1');
    expect(a1?.node.label).toBe('Section A1');
    expect(a1?.node.value).toBe(245);
  });

  it('handles leaf nodes (empty children arrays) as non-expandable', () => {
    const rows = flattenVisibleTree(data, expandedAll(data));
    const leaf = rows.find((r) => r.id === 'a1-1');
    expect(leaf?.hasChildren).toBe(false);
    expect(leaf?.isExpanded).toBe(false);
    expect(leaf?.node.children).toHaveLength(0);
  });

  it('hides descendants beyond maxDepth but keeps depth-limited parents visible', () => {
    const rows = flattenVisibleTree(data, expandedAll(data), 2);
    const ids = rows.map((r) => r.id);
    expect(ids).toContain('a');
    expect(ids).not.toContain('a1');
  });

  it('prevents expansion at the depth limit', () => {
    const rows = flattenVisibleTree(data, new Set(['root']), 1);
    expect(rows).toHaveLength(1);
    expect(rows[0].isExpanded).toBe(false);
  });

  it('handles zero-value nodes without special-casing', () => {
    const rows = flattenVisibleTree(data, new Set(['root', 'd']));
    const d1 = rows.find((r) => r.id === 'd1');
    expect(d1?.node.value).toBe(0);
    expect(d1?.node.label).toBe('Item D1');
  });

  it('preserves Unicode, special characters and long labels', () => {
    const rows = flattenVisibleTree(
      data,
      new Set(['root', 'c', 'c1', 'b', 'b2']),
    );
    const labels = rows.map((r) => r.node.label);
    expect(labels).toContain('Élément C1-1');
    expect(labels).toContain('项目 C1-2');
    expect(labels).toContain('Item C1-3 & <special> "chars"');
    expect(labels.some((l) => l.includes('deliberately long label'))).toBe(true);
  });

  it('handles a missing root gracefully', () => {
    expect(
      flattenVisibleTree(undefined as unknown as TreeNode, new Set()),
    ).toEqual([]);
  });
});

describe('large-scale data processing (~100,000 nodes)', () => {
  const large = generateLargeData(100_000);

  it('generates a fixture of approximately 100,000 nodes', () => {
    const total = countNodes(large);
    expect(total).toBeGreaterThan(99_000);
    expect(total).toBeLessThanOrEqual(100_000);
  });

  it('flattens the collapsed 100k tree from the root instantly', () => {
    const start = performance.now();
    const rows = flattenVisibleTree(large, new Set());
    const elapsed = performance.now() - start;
    expect(rows).toHaveLength(1);
    expect(elapsed).toBeLessThan(1000);
  });

  it('flattens a partially expanded group within interactive budgets', () => {
    const expanded = new Set(['stress-root', 'g3']);
    const start = performance.now();
    const rows = flattenVisibleTree(large, expanded);
    const elapsed = performance.now() - start;
    // root + 10 groups + group 3's 10 sections (its 1000 items stay collapsed).
    expect(rows.length).toBe(1 + 10 + 10);
    expect(elapsed).toBeLessThan(1000);
  });

  it('counts nodes and visible rows consistently at scale', () => {
    expect(countVisibleRows(large, new Set(['stress-root']))).toBe(11);
    // root + 10 groups + 100 sections are expandable.
    expect(collectAllParentIds(large)).toHaveLength(111);
  });
});

describe('countNodes with the supplied sample data', () => {
  it('counts every node including root and leaves', () => {
    expect(countNodes(data)).toBe(43);
  });
});
