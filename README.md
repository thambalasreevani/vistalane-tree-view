# Hierarchical Data Explorer — Tree View Module

The Tree View module of a team-built Hierarchical Data Explorer. This module
renders the instructor-supplied hierarchical JSON as an interactive,
virtualized, accessible tree, ready to be integrated with the Navigation &
Filter and Level-by-Level Chart modules built by other team members.

## Project Overview

- Renders the supplied `sample_data.json` (schema v1.0) in an expandable,
  collapsible tree.
- Each row shows the node's `label` and its `value` from the dataset; nothing
  is hardcoded.
- Virtualized rendering keeps the UI responsive even with 100,000 total nodes.
- A demo page offers the supplied sample, a generated 100k stress dataset, a
  depth-limit selector, node selection, and live counts.

## Features

- Expand / collapse for parent nodes; multiple nodes can be open at once.
- Visual distinction between parents (chevron toggle) and leaves (dot).
- Indentation communicates depth; selected rows are highlighted.
- Configurable maximum depth (`maxDepth`); expansion past the limit is a
  safe no-op and shrinking the limit never crashes.
- Keyboard navigation: Arrow Up/Down to move, Arrow Right/Left to expand /
  collapse, Enter/Space to select, End to jump to the last visible row.
- ARIA roles (`tree`, `treeitem`, `aria-expanded`, `aria-level`,
  `aria-selected`) and visible focus indicators.
- Empty state when no data is available.
- Handles Unicode labels, special characters, long labels (CSS truncation
  with `title` tooltips) and zero values.
- **JSON upload** in the demo: users can load their own hierarchy file and
  test it against the schema without leaving the browser. Files are parsed
  client-side and validated field-by-field against `data_schema.json`
  (exact keys, types, non-empty ids, `value >= 0`); specific errors are
  reported with JSON paths, and invalid files are never rendered.

## Technologies

| Package | License |
| --- | --- |
| React, React DOM | MIT |
| TypeScript | Apache-2.0 |
| Vite | MIT |
| @tanstack/react-virtual | MIT |
| lucide-react | ISC |
| Vitest, jsdom | MIT |
| Testing Library (react, jest-dom, user-event) | MIT |
| Tailwind CSS (scaffolding) | MIT |

All licenses are on the approved list (MIT, Apache-2.0, BSD, ISC).

## Prerequisites

- Node.js 18 or newer (tested on Node 22)
- npm

## Installation

```bash
npm install
```

## Development

```bash
npm run dev
```

Open the printed URL (default `http://localhost:5173`).

## Testing

```bash
npm run test        # single run
npm run test:watch  # watch mode
```

## Type checking and production build

```bash
npm run typecheck
npm run build
npm run preview
```

## Component API

```tsx
import TreeView from '@/components/TreeView/TreeView';

<TreeView
  data={rootNode}              // TreeNode (the `root` field of the JSON)
  maxDepth={6}                 // optional: limit visible depth
  height={520}                 // viewport height in px
  rowHeight={36}               // row height in px
  onNodeSelect={(node) => ...} // optional selection callback
  selectedNodeId={id}          // optional controlled selection
  expandedIds={new Set([...])} // optional controlled expansion
  onExpandedIdsChange={(ids) => ...}
  ariaLabel="Sample data hierarchy"
/>
```

Types (`src/components/TreeView/types.ts`) match `data_schema.json` exactly:
every node is `{ id: string; label: string; value: number; children: TreeNode[] }`
and the document is `{ schemaVersion: string; root: TreeNode }`.

## Example Usage

```tsx
import sampleJson from './data/sample_data.json';
import TreeView from './components/TreeView/TreeView';

const { root } = sampleJson as unknown as HierarchicalData;

export function Demo() {
  return <TreeView data={root} height={600} rowHeight={36} />;
}
```

## Virtualization (100,000-node strategy)

1. **Flatten only what is visible.** `flattenVisibleTree` walks the tree with
   an explicit stack and visits only expanded branches, producing a flat row
   list. A collapsed 100k tree costs a single root visit; expanding one group
   touches only that group's rows.
2. **Window the rows.** `@tanstack/react-virtual` maps that flat list to a
   scroll viewport and renders only the visible slice plus a small overscan
   (8 rows), so the DOM never holds more than a few dozen nodes.
3. **Memoize.** The flat list is recomputed only when the data, expanded set,
   or depth limit changes; rows are `memo`-ized with stable `id` keys.
4. **Measure cheaply.** Rows use a fixed `rowHeight`, so size calculations
   are O(1) per row.

Tests assert both the logic (flattening a collapsed 100k fixture returns the
root row; one expanded group returns its 10 sections) and the DOM behavior
(a 100k tree renders fewer than 50 rows). Interaction timing on real hardware
was not benchmarked, so no perf number is claimed beyond these tests.

## Data Handling

`src/data/sample_data.json` is the instructor-supplied file and is used
as-is; its structure has not been modified. The app validates the document
shape at runtime (schema version present, root has `id` and `children`) and
shows an alert banner if validation fails. To use different data, replace the
JSON file — the component requires no changes as long as nodes keep the
`id` / `label` / `value` / `children` fields defined in `data_schema.json`.

## Project Structure

```
src/
  components/
    TreeView/
      TreeView.tsx        # virtualized tree component
      TreeView.test.tsx   # component tests (RTL)
      types.ts            # strict interfaces matching data_schema.json
      utils.ts            # flatten/count helpers
      utils.test.ts       # data-processing tests incl. 100k fixture
      treeView.css
  data/
    sample_data.json      # instructor-supplied dataset (unmodified)
    data_schema.json      # instructor-supplied schema (unmodified)
    generateLargeData.ts  # deterministic 100k stress fixture
    validateData.ts       # schema validation (used by demo upload)
    validateData.test.ts
  tests/
    setup.ts              # jsdom mocks (ResizeObserver, layout metrics)
  App.tsx                 # demo dashboard
  main.tsx
```
