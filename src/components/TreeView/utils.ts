import type { FlatRow, TreeNode } from './types';

/**
 * Flattens the currently visible (expanded) portion of the tree into a row
 * list for the virtualizer.
 *
 * Only expanded branches are visited, so a collapsed tree costs O(roots) and
 * an expanded one O(visible rows). Depth-limited parents stay visible but
 * never report themselves as expandable.
 */
export function flattenVisibleTree(
  root: TreeNode,
  expandedIds: ReadonlySet<string>,
  maxDepth?: number,
): FlatRow[] {
  const rows: FlatRow[] = [];
  if (!root) return rows;

  const stack: TreeNode[] = [root];
  const depths: number[] = [1];

  while (stack.length) {
    const node = stack.pop()!;
    const depth = depths.pop()!;
    const hasChildren = node.children.length > 0;
    const expanded =
      hasChildren &&
      (maxDepth === undefined || depth < maxDepth) &&
      expandedIds.has(node.id);

    rows.push({ node, id: node.id, depth, hasChildren, isExpanded: expanded });

    if (expanded) {
      // Push in reverse so children pop in their original order.
      for (let i = node.children.length - 1; i >= 0; i -= 1) {
        stack.push(node.children[i]);
        depths.push(depth + 1);
      }
    }
  }

  return rows;
}

/** Total node count of the subtree (root included). */
export function countNodes(root: TreeNode): number {
  if (!root) return 0;
  let count = 0;
  const stack: TreeNode[] = [root];
  while (stack.length) {
    const node = stack.pop()!;
    count += 1;
    for (const child of node.children) stack.push(child);
  }
  return count;
}

/** Number of rows currently visible given the expanded set and depth limit. */
export function countVisibleRows(
  root: TreeNode,
  expandedIds: ReadonlySet<string>,
  maxDepth?: number,
): number {
  return flattenVisibleTree(root, expandedIds, maxDepth).length;
}

/** Collects every expandable node id in the tree (for "expand all"). */
export function collectAllParentIds(root: TreeNode): string[] {
  const ids: string[] = [];
  if (!root) return ids;
  const stack: TreeNode[] = [root];
  while (stack.length) {
    const node = stack.pop()!;
    if (node.children.length > 0) {
      ids.push(node.id);
      for (const child of node.children) stack.push(child);
    }
  }
  return ids;
}
