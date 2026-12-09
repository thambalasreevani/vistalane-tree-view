/**
 * Strict TypeScript interfaces matching the instructor-provided
 * `data_schema.json` (JSON Schema draft-07).
 *
 * Every node has exactly: id, label, value, children. No extra properties are
 * allowed by the schema (`additionalProperties: false`), and `value` must be a
 * non-negative number.
 */

/** A single node of the hierarchical dataset. */
export interface TreeNode {
  /** Unique, stable identifier. Non-empty string. */
  readonly id: string;
  /** Display label. */
  readonly label: string;
  /** Non-negative numeric value (leaf value; parents carry rolled-up values). */
  readonly value: number;
  /** Child nodes; empty array for leaves. */
  children: TreeNode[];
}

/** Shape of the supplied sample_data.json document. */
export interface HierarchicalData {
  readonly schemaVersion: string;
  readonly root: TreeNode;
}

/** A single flattened (currently visible) row in the tree. */
export interface FlatRow {
  readonly node: TreeNode;
  readonly id: string;
  readonly depth: number;
  readonly hasChildren: boolean;
  readonly isExpanded: boolean;
}

export interface TreeViewProps {
  /** Root node of the hierarchy (from sample_data.json's `root` field). */
  data: TreeNode;
  /** Maximum visible depth (root = depth 1). Undefined = unlimited. */
  maxDepth?: number;
  /** Viewport height in px. Default 600. */
  height?: number;
  /** Row height in px. Default 36. */
  rowHeight?: number;
  /** Called when a row is selected via mouse or keyboard. */
  onNodeSelect?: (node: TreeNode) => void;
  /** Controlled selected node id. */
  selectedNodeId?: string | null;
  /** Controlled expanded-id set; uncontrolled when omitted. */
  expandedIds?: ReadonlySet<string>;
  /** Notified of expand/collapse changes in controlled mode. */
  onExpandedIdsChange?: (ids: ReadonlySet<string>) => void;
  /** Accessible name for the tree widget. */
  ariaLabel?: string;
}
