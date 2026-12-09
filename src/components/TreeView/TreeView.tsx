import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ChevronRight } from 'lucide-react';
import type { FlatRow, TreeViewProps } from './types';
import { flattenVisibleTree } from './utils';
import './treeView.css';

interface RowProps {
  row: FlatRow;
  label: string;
  value: number;
  isSelected: boolean;
  isTabbable: boolean;
  isDepthLimited: boolean;
  rowHeight: number;
  onSelect: (row: FlatRow) => void;
  onToggle: (row: FlatRow) => void;
  registerRef: (id: string, el: HTMLDivElement | null) => void;
}

const RowInner = ({
  row,
  label,
  value,
  isSelected,
  isTabbable,
  isDepthLimited,
  rowHeight,
  onSelect,
  onToggle,
  registerRef,
}: RowProps) => {
  return (
    <div
      ref={(el) => registerRef(row.id, el)}
      role="treeitem"
      aria-level={row.depth}
      aria-selected={isSelected}
      aria-expanded={row.hasChildren ? row.isExpanded : undefined}
      data-node-id={row.id}
      tabIndex={isTabbable ? 0 : -1}
      className={
        'treeRow' +
        (isSelected ? ' treeRowSelected' : '') +
        (isDepthLimited ? ' treeRowDimmed' : '') +
        (row.hasChildren ? ' treeRowParent' : ' treeRowLeaf')
      }
      style={{
        paddingLeft: `${(row.depth - 1) * 20 + 8}px`,
        height: `${rowHeight}px`,
      }}
      onClick={() => onSelect(row)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(row);
        } else if (e.key === 'ArrowRight' && row.hasChildren && !row.isExpanded) {
          e.preventDefault();
          onToggle(row);
        } else if (e.key === 'ArrowLeft' && row.isExpanded) {
          e.preventDefault();
          onToggle(row);
        }
      }}
    >
      {row.hasChildren ? (
        <button
          type="button"
          className={'treeToggle' + (row.isExpanded ? ' treeToggleOpen' : '')}
          aria-label={row.isExpanded ? `Collapse ${label}` : `Expand ${label}`}
          tabIndex={-1}
          onClick={(e) => {
            e.stopPropagation();
            onToggle(row);
          }}
        >
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      ) : (
        <span className="treeLeafDot" aria-hidden="true" />
      )}
      <span className="treeLabel" title={label}>
        {label}
      </span>
      <span className="treeValue">{value.toLocaleString()}</span>
    </div>
  );
};

const Row = memo(RowInner);

/**
 * Virtualized, accessible tree view for the supplied hierarchical JSON.
 *
 * Only visible (expanded) rows are materialized in the DOM; the virtualizer
 * renders a windowed slice of the flattened list, so even 100,000-node trees
 * stay responsive. Labels and values come straight from the dataset's
 * `label` and `value` fields; nothing is hardcoded.
 */
export function TreeView({
  data,
  maxDepth,
  height = 600,
  rowHeight = 36,
  onNodeSelect,
  selectedNodeId,
  expandedIds: controlledExpanded,
  onExpandedIdsChange,
  ariaLabel = 'Hierarchical data',
}: TreeViewProps) {
  const [uncontrolledExpanded, setUncontrolledExpanded] = useState<ReadonlySet<string>>(
    () => new Set(controlledExpanded ?? []),
  );
  // Fully controlled only when the parent also listens for changes; otherwise
  // the prop just seeds the initial state.
  const expandedIds = onExpandedIdsChange
    ? (controlledExpanded ?? uncontrolledExpanded)
    : uncontrolledExpanded;

  const rows = useMemo(
    () => flattenVisibleTree(data, expandedIds, maxDepth),
    [data, expandedIds, maxDepth],
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef(new Map<string, HTMLDivElement>());
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);
  const selectedId = selectedNodeId !== undefined ? selectedNodeId : internalSelectedId;

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 8,
    // Keeps rows rendering in environments without real layout (tests, SSR).
    initialRect: { width: 800, height },
  });

  useEffect(() => {
    virtualizer.measure();
  }, [rowHeight, virtualizer]);

  const setExpanded = useCallback(
    (next: ReadonlySet<string>) => {
      if (onExpandedIdsChange) onExpandedIdsChange(next);
      else setUncontrolledExpanded(next);
    },
    [onExpandedIdsChange],
  );

  const toggle = useCallback(
    (row: FlatRow) => {
      if (!row.hasChildren) return;
      // Depth-limited parents cannot expand further; ignore rather than crash.
      if (maxDepth !== undefined && row.depth >= maxDepth) return;
      const next = new Set(expandedIds);
      if (next.has(row.id)) next.delete(row.id);
      else next.add(row.id);
      setExpanded(next);
    },
    [expandedIds, maxDepth, setExpanded],
  );

  const select = useCallback(
    (row: FlatRow) => {
      setInternalSelectedId(row.id);
      onNodeSelect?.(row.node);
    },
    [onNodeSelect],
  );

  const registerRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) rowRefs.current.set(id, el);
    else rowRefs.current.delete(id);
  }, []);

  /** DOM element for a row, requesting the virtualizer to render it first
   * (handles targets outside the current window, e.g. via End). */
  const focusRow = useCallback(
    (index: number) => {
      const target = rows[index];
      if (!target) return;
      setInternalSelectedId(target.id);
      onNodeSelect?.(target.node);
      // Ask the virtualizer to mount this row if it is outside the window,
      // then focus it on the next frame once the ref is registered.
      virtualizer.scrollToIndex(index);
      requestAnimationFrame(() => {
        const el = rowRefs.current.get(target.id);
        el?.focus();
        el?.scrollIntoView({ block: 'nearest' });
      });
    },
    [rows, onNodeSelect, virtualizer],
  );

  const moveFocus = useCallback(
    (fromIndex: number, delta: number) => {
      focusRow(fromIndex + delta);
    },
    [focusRow],
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    const current = selectedId
      ? rows.findIndex((r) => r.id === selectedId)
      : -1;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        moveFocus(current, 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        moveFocus(current, -1);
        break;
      case 'End':
        e.preventDefault();
        if (rows.length) focusRow(rows.length - 1);
        break;
      default:
        break;
    }
  };

  if (!data) {
    return (
      <div className="treeEmpty" role="status">
        No data to display.
      </div>
    );
  }

  const items = virtualizer.getVirtualItems();

  // Roving tabindex: exactly one row (the selected one, or the first row when
  // nothing is selected) is tabbable, so Tab reaches the tree in one stop.
  const tabbableId = selectedId ?? rows[0]?.id ?? null;

  return (
    <div
      ref={scrollRef}
      role="tree"
      aria-label={ariaLabel}
      className="treeScroll"
      style={{ height }}
      onKeyDown={onKeyDown}
    >
      <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
        {items.map((vi) => {
          const row = rows[vi.index];
          const isSelected = selectedId === row.id;
          return (
            <div
              key={row.id}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                transform: `translateY(${vi.start}px)`,
              }}
            >
              <Row
                row={row}
                label={row.node.label}
                value={row.node.value}
                isSelected={isSelected}
                isTabbable={tabbableId === row.id}
                isDepthLimited={
                  maxDepth !== undefined &&
                  row.depth >= maxDepth &&
                  row.hasChildren
                }
                rowHeight={rowHeight}
                onSelect={select}
                onToggle={toggle}
                registerRef={registerRef}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default TreeView;
