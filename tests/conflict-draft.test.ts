import test from 'node:test';
import assert from 'node:assert/strict';
import { history, redo, undo } from '@codemirror/commands';
import { EditorState } from '@codemirror/state';
import { createConflictDraft, pendingConflicts, resolveBlock, trackConflicts } from '../src/renderer/conflict-draft';

const fixture = 'header\r\n<<<<<<< HEAD\r\nleft one\r\n=======\r\nright one\r\n>>>>>>> topic\r\nkept\r\n<<<<<<< HEAD\r\n=======\r\nright two\r\n>>>>>>> topic\r\ntail';

test('marker-free pending blocks follow edits and each arrow changes only its own block', () => {
  const draft = createConflictDraft(fixture, 7);
  assert.equal(draft.text, 'header\n\nkept\n\ntail');
  let state = EditorState.create({ doc: draft.text, extensions: [trackConflicts(draft.pending), history()] });
  state = state.update({ changes: { from: 0, insert: 'added\n' } }).state;
  state = state.update(resolveBlock(state, 2, 'theirs')!).state;
  assert.equal(state.doc.toString(), 'added\nheader\n\nkept\nright two\ntail');
  assert.deepEqual(state.field(pendingConflicts).map(block => block.id), [1]);
  state = state.update(resolveBlock(state, 1, 'ours')!).state;
  assert.equal(state.doc.toString(), 'added\nheader\nleft one\nkept\nright two\ntail');
  assert.equal(state.field(pendingConflicts)[0].applied, 'ours');
  assert.equal(resolveBlock(state, 1, 'ours'), undefined);
  state = state.update(resolveBlock(state, 1, 'manual')!).state;
  assert.equal(state.field(pendingConflicts).length, 0);
  assert.ok(undo({ state, dispatch: transaction => { state = transaction.state; } }));
  assert.equal(state.field(pendingConflicts)[0].id, 1);
  assert.equal(state.doc.toString(), 'added\nheader\nleft one\nkept\nright two\ntail');
  assert.ok(redo({ state, dispatch: transaction => { state = transaction.state; } }));
  assert.equal(state.field(pendingConflicts).length, 0);
});

test('the second side appends in click order and undo restores the first choice', () => {
  const draft = createConflictDraft(fixture, 7);
  for (const [first, second, firstText, secondText] of [
    ['ours', 'theirs', 'left one', 'right one'],
    ['theirs', 'ours', 'right one', 'left one'],
  ] as const) {
    let state = EditorState.create({ doc: draft.text, extensions: [trackConflicts(draft.pending), history()] });
    state = state.update(resolveBlock(state, 1, first)!).state;
    const block = state.field(pendingConflicts)[0];
    assert.equal(block.applied, first);
    state = state.update({ changes: { from: block.to - 1, insert: ' edited' } }).state;
    const partial = state.doc.toString();
    state = state.update(resolveBlock(state, 1, second)!).state;
    assert.equal(state.doc.toString(), `header\n${firstText} edited\n${secondText}\nkept\n\ntail`);
    const [remaining] = state.field(pendingConflicts);
    assert.equal(remaining.id, 2);
    assert.equal(state.doc.sliceString(remaining.from, remaining.to), '\n');
    assert.ok(undo({ state, dispatch: transaction => { state = transaction.state; } }));
    assert.equal(state.doc.toString(), partial);
    assert.equal(state.field(pendingConflicts)[0].applied, first);
    assert.ok(redo({ state, dispatch: transaction => { state = transaction.state; } }));
    assert.deepEqual(state.field(pendingConflicts).map(entry => entry.id), [2]);
  }
});

test('manual edits keep a block pending until confirmed and undo restores its range', () => {
  const draft = createConflictDraft(fixture, 7);
  let state = EditorState.create({ doc: draft.text, extensions: [trackConflicts(draft.pending), history()] });
  const block = state.field(pendingConflicts)[0];
  state = state.update({ changes: { from: block.from, insert: 'combined' } }).state;
  assert.equal(state.field(pendingConflicts).length, 2);
  state = state.update(resolveBlock(state, 1, 'manual')!).state;
  assert.equal(state.doc.toString(), 'header\ncombined\nkept\n\ntail');
  assert.equal(state.field(pendingConflicts).length, 1);
  assert.ok(undo({ state, dispatch: transaction => { state = transaction.state; } }));
  const restored = state.field(pendingConflicts)[0];
  assert.equal(state.doc.sliceString(restored.from, restored.to), 'combined\n');
});
