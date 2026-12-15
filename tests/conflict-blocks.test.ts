import test from 'node:test';
import assert from 'node:assert/strict';
import { conflictBlocks, hasConflictMarkers } from '../src/shared/conflict-blocks';

test('conflict chunks preserve surrounding edits and CRLF when applying different sides', () => {
  let draft = 'automerged\r\n<<<<<<< HEAD\r\nleft\r\n=======\r\nright\r\n>>>>>>> branch\r\nunchanged\r\n<<<<<<< HEAD\r\nold\r\n=======\r\nnew\r\n>>>>>>> branch\r\nend';
  const blocks = conflictBlocks(draft);
  assert.deepEqual(blocks.map(b => [b.startLine, b.endLine]), [[2, 6], [8, 12]]);
  for (const [block, content] of [[blocks[1], blocks[1].theirs], [blocks[0], blocks[0].ours]] as const) {
    draft = draft.slice(0, block.start) + content + draft.slice(block.end);
  }
  assert.equal(draft, 'automerged\r\nleft\r\nunchanged\r\nnew\r\nend');
  assert.equal(hasConflictMarkers(draft), false);
});

test('custom-size diff3 supports empty sides and an end marker without newline', () => {
  const text = '<<<< HEAD\n|||| base\nold\n====\nnew\n>>>> topic';
  const [block] = conflictBlocks(text, 4);
  assert.equal(block.base, 'old\n');
  assert.equal(block.ours, '');
  assert.equal(block.theirs, 'new\n');
  assert.equal(block.end, text.length);
  assert.equal(hasConflictMarkers(text, 4), true);
  assert.equal(hasConflictMarkers('>>>> topic', 4), true);
  assert.equal(hasConflictMarkers('section\n====\n', 4), false);
  assert.deepEqual(conflictBlocks('<<<<<<< HEAD\nnew\n=======\n'), []);
  assert.equal(hasConflictMarkers('<<<<<<< HEAD\nnew\n=======\n'), true);
});
