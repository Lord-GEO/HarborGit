import { Chunk } from '@codemirror/merge';
import { Text } from '@codemirror/state';
import type { PendingConflict } from './conflict-draft';

export type Column = 'ours' | 'result' | 'theirs';
export const columns: Column[] = ['ours', 'result', 'theirs'];
type Side = 'ours' | 'theirs';
export type AlignedRow = Partial<Record<Column, number>> & { block?: number };
interface ExpectedRow extends AlignedRow {
  expected?: Partial<Record<Side, string>>;
}
type Pair = [number | undefined, number | undefined];

function linePairs(left: string[], right: string[]): Pair[] {
  const pairs: Pair[] = [];
  let a = 0, b = 0;
  const append = (toA: number, toB: number) => {
    while (a < toA || b < toB) pairs.push([a < toA ? a++ : undefined, b < toB ? b++ : undefined]);
  };
  if (left.length && right.length) {
    const docs = [Text.of(left), Text.of(right)];
    const lineIndex = (doc: Text, offset: number) => offset > doc.length ? doc.lines : doc.lineAt(offset).number - 1;
    for (const chunk of Chunk.build(docs[0], docs[1], { scanLimit: 300, timeout: 20 })) {
      append(lineIndex(docs[0], chunk.fromA), lineIndex(docs[1], chunk.fromB));
      append(lineIndex(docs[0], chunk.toA), lineIndex(docs[1], chunk.toB));
    }
  }
  append(left.length, right.length);
  return pairs;
}

const chunkLines = (text: string) => text ? text.replace(/\n$/, '').split('\n') : [];

/** Logical rows align the files without adding alignment gaps to the result. */
export function alignConflict(ours: string, draft: string, theirs: string, pending: readonly PendingConflict[]) {
  const texts = { ours: ours.split('\n'), result: draft.split('\n'), theirs: theirs.split('\n') };
  const resultDoc = Text.of(texts.result);
  const expected: ExpectedRow[] = [];
  let current = 0;
  const contextUntil = (end: number) => {
    while (current < end) {
      const line = texts.result[current];
      expected.push({ result: current++, expected: { ours: line, theirs: line } });
    }
  };
  for (const block of pending) {
    const firstLine = resultDoc.lineAt(block.from);
    const lastLine = resultDoc.lineAt(Math.max(block.from, block.to - 1));
    contextUntil(firstLine.number - 1);
    const left = chunkLines(block.ours), right = chunkLines(block.theirs);
    for (const [a, b] of linePairs(left, right)) {
      expected.push({
        result: current < lastLine.number ? current++ : undefined,
        block: block.id,
        expected: { ours: a === undefined ? undefined : left[a], theirs: b === undefined ? undefined : right[b] },
      });
    }
    while (current < lastLine.number) expected.push({ result: current++, block: block.id });
  }
  contextUntil(texts.result.length);

  const insertions = new Map<number, Partial<Record<Side, number[]>>>();
  for (const side of ['ours', 'theirs'] as const) {
    const lines: string[] = [], rowNumbers: number[] = [];
    expected.forEach((row, rowIndex) => {
      const text = row.expected?.[side];
      if (text !== undefined) { lines.push(text); rowNumbers.push(rowIndex); }
    });
    let projectionIndex = 0;
    for (const [a, b] of linePairs(lines, texts[side])) {
      if (a !== undefined) {
        expected[rowNumbers[a]][side] = b;
        projectionIndex = a + 1;
      } else if (b !== undefined) {
        const row = rowNumbers[projectionIndex] ?? expected.length;
        const entry = insertions.get(row) ?? {};
        (entry[side] ??= []).push(b);
        insertions.set(row, entry);
      }
    }
  }

  const rows: AlignedRow[] = [];
  for (let i = 0; i <= expected.length; i++) {
    const insert = insertions.get(i);
    if (insert) {
      const left = insert.ours ?? [], right = insert.theirs ?? [];
      for (const [a, b] of linePairs(left.map(idx => texts.ours[idx]), right.map(idx => texts.theirs[idx]))) {
        rows.push({ ours: a === undefined ? undefined : left[a], theirs: b === undefined ? undefined : right[b] });
      }
    }
    if (i < expected.length) rows.push(expected[i]);
  }
  return { rows, texts };
}
