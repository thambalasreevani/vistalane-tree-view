import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  ChevronDown,
  ChevronUp,
  FolderTree,
  Gauge,
  ListTree,
  X,
} from 'lucide-react';
import TreeView from '@/components/TreeView/TreeView';
import type { HierarchicalData, TreeNode } from '@/components/TreeView/types';
import {
  collectAllParentIds,
  countNodes,
  countVisibleRows,
} from '@/components/TreeView/utils';
import { generateLargeData } from '@/data/generateLargeData';
import { validateHierarchicalData } from '@/data/validateData';
import sampleDataJson from '@/data/sample_data.json';
import './app.css';

const sampleData = sampleDataJson as unknown as HierarchicalData;

/** Size guard for uploads: the tree handles large sets, but a browser file
 * read of hundreds of MB is never a good idea. 10 MB comfortably fits any
 * dataset with 100k+ nodes. */
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const DEPTH_OPTIONS = [1, 2, 3, 4, 5, 6, 99] as const;

type Mode = 'sample' | 'stress' | 'upload';

interface UploadedFile {
  name: string;
  root: TreeNode;
  schemaVersion: string;
}

export default function App() {
  const [mode, setMode] = useState<Mode>('sample');
  const [maxDepth, setMaxDepth] = useState(6);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(
    () => new Set(['root']),
  );
  const [uploaded, setUploaded] = useState<UploadedFile | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const largeData = useMemo(() => generateLargeData(100_000), []);

  const data: TreeNode =
    mode === 'upload' && uploaded
      ? uploaded.root
      : mode === 'stress'
        ? largeData
        : sampleData.root;

  const totalNodes = useMemo(() => countNodes(data), [data]);
  const visibleRows = useMemo(
    () =>
      countVisibleRows(
        data,
        expandedIds,
        maxDepth === 99 ? undefined : maxDepth,
      ),
    [data, expandedIds, maxDepth],
  );

  const handleSelect = useCallback((node: TreeNode) => {
    setSelectedId(node.id);
  }, []);

  const resetToRoot = (rootId: string) => {
    setSelectedId(null);
    setExpandedIds(new Set([rootId]));
  };

  const expandAll = () => {
    // Only safe for small datasets: the stress dataset would flatten ~100k rows.
    if (mode === 'stress') return;
    setExpandedIds(new Set(collectAllParentIds(data)));
  };

  const collapseAll = () => setExpandedIds(new Set());

  const handleFile = useCallback(async (file: File) => {
    setUploadError(null);

    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(
        'That file is larger than 10 MB, which is beyond what the demo supports.',
      );
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      setUploadError('That file is not valid JSON. Please check it and try again.');
      return;
    }

    const errors = validateHierarchicalData(parsed);
    if (errors.length > 0) {
      setUploadError(
        `The file does not match data_schema.json: ${errors.slice(0, 3).join(' ')}${
          errors.length > 3 ? ` (+${errors.length - 3} more)` : ''
        }`,
      );
      return;
    }

    const doc = parsed as HierarchicalData;
    setUploaded({ name: file.name, root: doc.root, schemaVersion: doc.schemaVersion });
    setMode('upload');
    resetToRoot(doc.root.id);
  }, []);

  const clearUpload = () => {
    setUploaded(null);
    setUploadError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setMode('sample');
    resetToRoot('root');
  };

  const onFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
  };

  const isSample = mode === 'sample';
  const isUpload = mode === 'upload' && !!uploaded;
  const isStress = mode === 'stress';

  const datasetLabel = isUpload
    ? `Uploaded: ${uploaded!.name}`
    : isStress
      ? 'Generated (100k)'
      : 'Supplied sample';

  return (
    <div className="appShell">
      <header className="appHeader">
        <div className="appHeaderIcon" aria-hidden="true">
          <ListTree size={26} />
        </div>
        <div>
          <h1 className="appTitle">Hierarchical Data Explorer — Tree View</h1>
          <p className="appSubtitle">
            Virtualized, accessible tree for the team&apos;s hierarchical dataset
            (schema v{sampleData.schemaVersion}). Navigation &amp; Filter and the
            Level-by-Level Chart modules are separate deliverables and will
            integrate alongside this panel.
          </p>
        </div>
      </header>

      {uploadError && (
        <section className="uploadError" role="alert">
          <X size={16} aria-hidden="true" />
          <span>{uploadError}</span>
          <button
            type="button"
            className="dismissBtn"
            aria-label="Dismiss error"
            onClick={() => setUploadError(null)}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </section>
      )}

      <main className="appMain">
        <aside className="panel">
          <div className="panelHeader">
            <FolderTree size={16} aria-hidden="true" />
            <h2 className="panelTitle">Tree</h2>
          </div>

          <div className="controls">
            <span className="controlLabel" id="dataset-label">
              Dataset
            </span>
            <div
              className="segmented"
              role="group"
              aria-labelledby="dataset-label"
            >
              <button
                type="button"
                className={isSample ? 'segmentActive' : ''}
                aria-pressed={isSample}
                onClick={() => {
                  setMode('sample');
                  resetToRoot('root');
                }}
              >
                Sample JSON
              </button>
              <button
                type="button"
                className={isUpload ? 'segmentActive' : ''}
                aria-pressed={isUpload}
                onClick={() => uploaded && setMode('upload')}
                disabled={!uploaded}
                title={uploaded ? undefined : 'Upload a JSON file first'}
              >
                <FolderTree size={14} aria-hidden="true" /> My JSON
              </button>
              <button
                type="button"
                className={isStress ? 'segmentActive' : ''}
                aria-pressed={isStress}
                onClick={() => {
                  setMode('stress');
                  resetToRoot('stress-root');
                }}
              >
                <Gauge size={14} aria-hidden="true" /> 100k stress test
              </button>
            </div>

            <label className="controlLabel" htmlFor="upload">
              Upload your own JSON
            </label>
            <div className="uploadRow">
              <input
                ref={fileInputRef}
                id="upload"
                type="file"
                accept=".json,application/json"
                className="uploadInput"
                onChange={onFileInputChange}
                aria-describedby="upload-hint"
              />
              {isUpload && (
                <button type="button" className="btn" onClick={clearUpload}>
                  <X size={14} aria-hidden="true" /> Remove
                </button>
              )}
            </div>
            <p id="upload-hint" className="uploadHint">
              Files are validated against <code>data_schema.json</code> before
              rendering: object with <code>schemaVersion: &quot;1.0&quot;</code>{' '}
              and a <code>root</code> node of <code>id</code>,{' '}
              <code>label</code>, <code>value</code> (number ≥ 0),{' '}
              <code>children</code>. No data leaves your browser.
            </p>

            <label className="controlLabel" htmlFor="depth">
              Maximum depth
            </label>
            <select
              id="depth"
              className="select"
              value={maxDepth}
              onChange={(e) => setMaxDepth(Number(e.target.value))}
            >
              {DEPTH_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d === 99 ? 'Unlimited' : d}
                </option>
              ))}
            </select>

            <div className="buttonRow">
              <button
                type="button"
                className="btn"
                onClick={expandAll}
                disabled={isStress}
                title={
                  isStress
                    ? 'Disabled for the 100k dataset (would flatten ~100,000 rows)'
                    : 'Expand every parent node'
                }
              >
                <ChevronDown size={14} aria-hidden="true" /> Expand all
              </button>
              <button type="button" className="btn" onClick={collapseAll}>
                <ChevronUp size={14} aria-hidden="true" /> Collapse all
              </button>
            </div>
          </div>

          <dl className="stats">
            <div className="stat">
              <dt>Dataset</dt>
              <dd>{datasetLabel}</dd>
            </div>
            <div className="stat">
              <dt>Total nodes</dt>
              <dd>{totalNodes.toLocaleString()}</dd>
            </div>
            <div className="stat">
              <dt>Visible rows</dt>
              <dd>{visibleRows.toLocaleString()}</dd>
            </div>
          </dl>

          {selectedId && (
            <p className="selectionNote" aria-live="polite">
              Selected node: <strong>{selectedId}</strong>
            </p>
          )}

          <TreeView
            data={data}
            maxDepth={maxDepth === 99 ? undefined : maxDepth}
            height={520}
            rowHeight={36}
            onNodeSelect={handleSelect}
            selectedNodeId={selectedId}
            expandedIds={expandedIds}
            onExpandedIdsChange={setExpandedIds}
            ariaLabel={`${datasetLabel} hierarchy`}
          />
        </aside>

        <section className="panel panelPlaceholder" aria-label="Reserved panels">
          <h2 className="panelTitle">Reserved for other modules</h2>
          <p>
            Navigation &amp; Filter and Level-by-Level Chart components are
            separate team deliverables and will be integrated here.
          </p>
        </section>
      </main>
    </div>
  );
}
