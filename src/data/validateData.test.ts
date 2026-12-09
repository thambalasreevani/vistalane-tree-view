import { describe, it, expect } from 'vitest';
import {
  validateHierarchicalData,
  isHierarchicalData,
} from './validateData';
import sampleDataJson from './sample_data.json';

describe('validateHierarchicalData', () => {
  it('accepts the supplied sample_data.json', () => {
    expect(validateHierarchicalData(sampleDataJson)).toEqual([]);
  });

  it('rejects non-object documents', () => {
    expect(validateHierarchicalData(null)).toHaveLength(1);
    expect(validateHierarchicalData([1, 2])).toHaveLength(1);
    expect(validateHierarchicalData('root')).toHaveLength(1);
  });

  it('requires schemaVersion "1.0"', () => {
    const doc = {
      ...sampleDataJson,
      schemaVersion: '2.0',
    };
    const errors = validateHierarchicalData(doc);
    expect(errors.some((e) => e.includes('schemaVersion'))).toBe(true);
  });

  it('rejects unexpected document-level properties', () => {
    const doc = { ...sampleDataJson, extra: true };
    const errors = validateHierarchicalData(doc);
    expect(errors.some((e) => e.includes('"extra"'))).toBe(true);
  });

  it('rejects nodes with unexpected properties', () => {
    const doc = {
      schemaVersion: '1.0',
      root: {
        id: 'x',
        label: 'X',
        value: 0,
        children: [],
        bogus: 1,
      },
    };
    const errors = validateHierarchicalData(doc);
    expect(errors.some((e) => e.includes('"bogus"'))).toBe(true);
  });

  it('rejects negative values', () => {
    const doc = {
      schemaVersion: '1.0',
      root: {
        id: 'x',
        label: 'X',
        value: -5,
        children: [],
      },
    };
    const errors = validateHierarchicalData(doc);
    expect(errors.some((e) => e.includes('>= 0'))).toBe(true);
  });

  it('rejects empty ids and reports the path', () => {
    const doc = {
      schemaVersion: '1.0',
      root: {
        id: '',
        label: 'X',
        value: 0,
        children: [{ id: 'ok', label: 'Ok', value: 1, children: [] }],
      },
    };
    const errors = validateHierarchicalData(doc);
    expect(errors.some((e) => e.includes('"root.id"'))).toBe(true);
  });

  it('validates children recursively with paths', () => {
    const doc = {
      schemaVersion: '1.0',
      root: {
        id: 'x',
        label: 'X',
        value: 1,
        children: [
          {
            id: 'y',
            label: 'Y',
            value: 2,
            children: [{ id: 'z', label: 'Z', value: 'oops', children: [] }],
          },
        ],
      },
    };
    const errors = validateHierarchicalData(doc);
    expect(errors.some((e) => e.includes('root.children[0].children[0].value')))
      .toBe(true);
  });

  it('requires the children array even on leaves', () => {
    const doc = {
      schemaVersion: '1.0',
      root: { id: 'x', label: 'X', value: 1 },
    };
    const errors = validateHierarchicalData(doc);
    expect(errors.some((e) => e.includes('"root.children"'))).toBe(true);
  });

  it('isHierarchicalData narrows the type for valid documents only', () => {
    expect(isHierarchicalData(sampleDataJson)).toBe(true);
    expect(isHierarchicalData({ nope: 1 })).toBe(false);
  });
});
