import test from 'node:test';
import assert from 'node:assert/strict';
import { alignConflict, columns } from '../src/renderer/conflict-alignment';
import { createConflictDraft } from '../src/renderer/conflict-draft';

function alignment(ours: string, result: string, theirs: string, size = 7) {
  const draft = createConflictDraft(result, size);
  const model = alignConflict(ours, draft.text, theirs, draft.pending);
  // One displayed row for every real line; gaps never exist in the documents.
  for (const column of columns) {
    assert.deepEqual(model.rows.flatMap(row => row[column] === undefined ? [] : [row[column]]),
      model.texts[column].map((_, i) => i));
  }
  return model.rows.map(row => columns.map(column => {
    const i = row[column];
    return i === undefined ? null : model.texts[column][i];
  }));
}

test('three-way rows stay aligned around insertions and unequal conflict sides', () => {
  const ours = 'head\ncommon=1\nleft\nshared\nfinish\n';
  const theirs = 'head\nincoming-only\ncommon=1\nright\nmore\nshared\nfinish\n';
  const draft = 'head\nincoming-only\ncommon=1\n<<<< HEAD\nleft\nshared\n|||| base\nbase\n====\nright\nmore\nshared\n>>>> topic\nfinish\n';
  const rows = alignment(ours, draft, theirs, 4);
  assert.ok(rows.some(row => row[0] === null && row[1] === 'incoming-only' && row[2] === 'incoming-only'));
  assert.ok(rows.some(row => row[0] === 'left' && row[1] === '' && row[2] === 'right'));
  assert.ok(rows.some(row => row[0] === 'shared' && row[1] === null && row[2] === 'shared'));
  assert.ok(rows.some(row => row.every(line => line === 'finish')));
});

test('manual insertions and deletions move gaps without shifting matching context', () => {
  const rows = alignment('top\nold\ncommon\nend', 'top\ncustom\nextra\ncommon\nend', 'top\ncommon\nend');
  assert.ok(rows.some(row => row[0] === 'old' && row[2] === null));
  assert.ok(rows.some(row => row[0] === null && row[1] === 'extra' && row[2] === null));
  assert.ok(rows.some(row => row.every(line => line === 'common')));
  assert.ok(rows.some(row => row.every(line => line === 'end')));
});
