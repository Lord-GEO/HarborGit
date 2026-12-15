import { StateEffect, StateField, type ChangeDesc, type EditorState } from '@codemirror/state';
import { invertedEffects, isolateHistory, undoDepth } from '@codemirror/commands';
import { conflictBlocks } from '../shared/conflict-blocks';

export type ConflictSide = 'ours' | 'theirs';

export interface PendingConflict {
  id: number;
  from: number;
  to: number;
  placeholder: string;
  ours: string;
  theirs: string;
  base: string | null;
  applied?: ConflictSide;
}

export interface MergeDraft {
  text: string;
  pending: readonly PendingConflict[];
}

export function createConflictDraft(worktree: string, markerSize: number): MergeDraft {
  const original = worktree.replace(/\r\n/g, '\n');
  const parts: string[] = [];
  const pending: PendingConflict[] = [];
  let end = 0, offset = 0;
  for (const block of conflictBlocks(original, markerSize)) {
    const context = original.slice(end, block.start);
    const placeholder = original[block.end - 1] === '\n' ? '\n' : '';
    parts.push(context, placeholder);
    const from = offset + context.length;
    offset = from + placeholder.length;
    pending.push({ id: pending.length + 1, from, to: offset, placeholder, ours: block.ours, theirs: block.theirs, base: block.base });
    end = block.end;
  }
  parts.push(original.slice(end));
  return { text: parts.join(''), pending };
}

function mapPending(blocks: readonly PendingConflict[], changes: ChangeDesc) {
  let end = 0;
  return blocks.map(block => {
    const from = Math.max(end, changes.mapPos(block.from, -1));
    const to = Math.max(from, changes.mapPos(block.to, block.from === block.to || block.to === changes.length ? 1 : -1));
    end = to;
    return from === block.from && to === block.to ? block : { ...block, from, to };
  });
}

const setPending = StateEffect.define<readonly PendingConflict[]>();
export const pendingConflicts = StateField.define<readonly PendingConflict[]>({
  create: () => [],
  update(blocks, transaction) {
    for (const effect of transaction.effects) if (effect.is(setPending)) return effect.value;
    return transaction.docChanged ? mapPending(blocks, transaction.changes) : blocks;
  },
});

export function trackConflicts(initial: readonly PendingConflict[]) {
  return [
    pendingConflicts.init(() => initial),
    invertedEffects.of(transaction => {
      const before = transaction.startState.field(pendingConflicts);
      const after = transaction.state.field(pendingConflicts);
      // Undo restores both the text and the ranges, even after a selection
      // deletion collapses multiple pending ranges into one position.
      return before === after ? [] : [setPending.of(before)];
    }),
  ];
}

export type BlockChoice = ConflictSide | 'manual';

export function resolveBlock(state: EditorState, id: number, choice: BlockChoice) {
  const pending = state.field(pendingConflicts);
  const index = pending.findIndex(block => block.id === id);
  if (state.readOnly || index < 0) return undefined;
  const block = pending[index];
  if (block.applied === choice) return undefined;
  const append = block.applied !== undefined;
  const from = append ? block.to : block.from;
  let insert = choice === 'manual' ? undefined : block[choice];
  if (append && insert && from > block.from &&
      state.doc.sliceString(from - 1, from) !== '\n' && !insert.startsWith('\n')) {
    insert = '\n' + insert;
  }
  const delta = insert === undefined ? 0 : insert.length - (block.to - from);
  const next = [...pending];
  for (let i = index + 1; delta && i < next.length; i++) {
    const other = next[i];
    next[i] = { ...other, from: other.from + delta, to: other.to + delta };
  }
  // A deletion has nothing to append. When both sides have text, keep the
  // other arrow available until the user takes it or confirms this result.
  if (choice !== 'manual' && !append && block.ours && block.theirs) {
    next[index] = { ...block, to: block.to + delta, applied: choice };
  } else {
    next.splice(index, 1);
  }
  return {
    changes: insert === undefined ? undefined : { from, to: block.to, insert },
    effects: setPending.of(next),
    annotations: isolateHistory.of('full'),
  };
}

export function replaceMergeResult(state: EditorState, text: string) {
  return { changes: { from: 0, to: state.doc.length, insert: text }, effects: setPending.of([]), annotations: isolateHistory.of('full') };
}

export function resultSnapshot(state: EditorState) {
  return { text: state.doc.toString(), pending: state.field(pendingConflicts), canUndo: undoDepth(state) > 0 };
}
