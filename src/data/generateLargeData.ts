import type { TreeNode } from '@/components/TreeView/types';

/**
 * Deterministically generates a wide stress-test dataset conforming to the
 * same node shape as sample_data.json ({ id, label, value, children }).
 *
 * With target = 100_000 the structure is:
 *   root → 10 groups → 10 sections each → up to 1000 items each
 */
export function generateLargeData(target = 100_000): TreeNode {
  if (target < 1) throw new Error('target must be >= 1');

  const root: TreeNode = {
    id: 'stress-root',
    label: 'Stress Test Root',
    value: 0,
    children: [],
  };

  let remaining = target - 1;
  let valueSeq = 1;

  for (let g = 0; g < 10 && remaining > 0; g += 1) {
    const group: TreeNode = {
      id: `g${g}`,
      label: `Group ${g}`,
      value: 0,
      children: [],
    };
    root.children.push(group);
    remaining -= 1;

    const sectionCount = Math.min(10, remaining);
    for (let s = 0; s < sectionCount && remaining > 0; s += 1) {
      const section: TreeNode = {
        id: `g${g}-s${s}`,
        label: `Group ${g} / Section ${s}`,
        value: 0,
        children: [],
      };
      group.children.push(section);
      remaining -= 1;

      const itemCount = Math.min(1000, remaining);
      for (let i = 0; i < itemCount; i += 1) {
        section.children.push({
          id: `g${g}-s${s}-i${i}`,
          label: `Group ${g} / Section ${s} / Item ${i}`,
          value: valueSeq++,
          children: [],
        });
        remaining -= 1;
      }
    }
  }

  return root;
}
