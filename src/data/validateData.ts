import type { HierarchicalData } from '@/components/TreeView/types';

/**
 * Validates an unknown parsed value against the instructor-supplied
 * `data_schema.json` (JSON Schema draft-07):
 *
 * - document object with exactly `schemaVersion` (const "1.0") and `root`
 * - every node object has exactly `id` (non-empty string), `label` (string),
 *   `value` (number >= 0) and `children` (array of nodes)
 *
 * Returns a list of human-readable error messages with JSON paths; an empty
 * list means the document is valid.
 */

const NODE_KEYS = ['id', 'label', 'value', 'children'];
const DOC_KEYS = ['schemaVersion', 'root'];

export function validateHierarchicalData(value: unknown): string[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return ['The file must contain a JSON object.'];
  }

  const errors: string[] = [];
  const doc = value as Record<string, unknown>;

  for (const key of Object.keys(doc)) {
    if (!DOC_KEYS.includes(key)) {
      errors.push(`Unexpected property "${key}" at the document root.`);
    }
  }

  if (typeof doc.schemaVersion !== 'string') {
    errors.push('"schemaVersion" must be a string.');
  } else if (doc.schemaVersion !== '1.0') {
    errors.push(
      `"schemaVersion" must be "1.0" (got "${doc.schemaVersion}").`,
    );
  }

  validateNode(doc.root, 'root', errors);
  return errors;
}

function validateNode(node: unknown, path: string, errors: string[]): void {
  if (typeof node !== 'object' || node === null || Array.isArray(node)) {
    errors.push(`"${path}" must be an object.`);
    return;
  }

  const n = node as Record<string, unknown>;

  for (const key of Object.keys(n)) {
    if (!NODE_KEYS.includes(key)) {
      errors.push(`Unexpected property "${key}" at "${path}".`);
    }
  }

  if (typeof n.id !== 'string') {
    errors.push(`"${path}.id" must be a string.`);
  } else if (n.id.length < 1) {
    errors.push(`"${path}.id" must not be empty.`);
  }

  if (typeof n.label !== 'string') {
    errors.push(`"${path}.label" must be a string.`);
  }

  if (typeof n.value !== 'number' || Number.isNaN(n.value)) {
    errors.push(`"${path}.value" must be a number.`);
  } else if (n.value < 0) {
    errors.push(`"${path}.value" must be >= 0.`);
  }

  if (!Array.isArray(n.children)) {
    errors.push(`"${path}.children" must be an array.`);
    return;
  }

  n.children.forEach((child, i) =>
    validateNode(child, `${path}.children[${i}]`, errors),
  );
}

/** Type guard for a validated document, for callers that need the typed value. */
export function isHierarchicalData(value: unknown): value is HierarchicalData {
  return validateHierarchicalData(value).length === 0;
}
