import { useDeferredValue, useImperativeHandle, useLayoutEffect, useMemo, useRef, type Ref } from 'react';
import { defaultKeymap, history, historyKeymap, undo } from '@codemirror/commands';
import { Compartment, EditorState, RangeSet, StateEffect, StateField, type Range } from '@codemirror/state';
import { Decoration, EditorView, GutterMarker, WidgetType, drawSelection, gutter, keymap, lineNumbers, type DecorationSet } from '@codemirror/view';
import { alignConflict, columns, type Column } from './conflict-alignment';
import { pendingConflicts, replaceMergeResult, resolveBlock, resultSnapshot, trackConflicts, type BlockChoice, type ConflictSide, type MergeDraft } from './conflict-draft';

type Layout = ReturnType<typeof alignConflict>;
const rowHeight = 22;
const alignmentChanged = StateEffect.define<DecorationSet>();
const alignmentField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, transaction) {
    for (const effect of transaction.effects) if (effect.is(alignmentChanged)) return effect.value;
    return value.map(transaction.changes);
  },
  provide: field => EditorView.decorations.from(field),
});

class AlignmentGap extends WidgetType {
  constructor(readonly rows: number) { super(); }
  eq(other: AlignmentGap) { return this.rows === other.rows; }
  get estimatedHeight() { return this.rows * rowHeight; }
  toDOM() {
    const node = document.createElement('div');
    node.className = 'merge-alignment-gap';
    node.style.height = `${this.estimatedHeight}px`;
    node.setAttribute('aria-hidden', 'true');
    return node;
  }
}

class PendingLabel extends WidgetType {
  toDOM() {
    const node = document.createElement('span');
    node.className = 'merge-pending-label';
    node.textContent = '待处理';
    return node;
  }
}

class ApplyArrow extends GutterMarker {
  constructor(readonly id: number, readonly side: ConflictSide, readonly applied: ConflictSide | undefined, readonly disabled: boolean,
    readonly apply: (id: number, side: BlockChoice) => void) { super(); }
  eq(other: ApplyArrow) {
    return this.id === other.id && this.side === other.side && this.applied === other.applied && this.disabled === other.disabled;
  }
  toDOM() {
    const sideLabel = this.side === 'ours' ? '左侧' : '右侧';
    if (this.applied === this.side) {
      const check = document.createElement('span');
      check.className = 'merge-applied-side';
      check.textContent = '✓';
      check.title = `冲突块 ${this.id} 已取用${sideLabel}`;
      return check;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `merge-apply-arrow ${this.side}`;
    button.textContent = this.side === 'ours' ? '→' : '←';
    const title = this.applied ? `追加${sideLabel}到冲突块 ${this.id}` : `将${sideLabel}应用到冲突块 ${this.id}`;
    button.setAttribute('aria-label', title);
    button.title = title;
    button.disabled = this.disabled;
    button.addEventListener('click', () => this.apply(this.id, this.side));
    return button;
  }
}

function inlineChange(text: string, peer: string | undefined) {
  if (peer === undefined) return [0, text.length];
  const length = Math.min(text.length, peer.length);
  let prefix = 0, suffix = 0;
  while (prefix < length && text[prefix] === peer[prefix]) prefix++;
  while (suffix < length - prefix && text.at(-1 - suffix) === peer.at(-1 - suffix)) suffix++;
  return [prefix, text.length - suffix];
}

function decorations(view: EditorView, { rows, texts }: Layout, column: Column, selected?: number) {
  const ranges: Range<Decoration>[] = [];
  let gaps = 0;
  const doc = view.state.doc;
  for (const row of rows) {
    const index = row[column];
    if (index === undefined) { gaps++; continue; }
    const line = doc.line(index + 1);
    if (gaps) {
      ranges.push(Decoration.widget({ widget: new AlignmentGap(gaps), side: -1, block: true }).range(line.from));
      gaps = 0;
    }
    const ours = row.ours === undefined ? undefined : texts.ours[row.ours];
    const result = row.result === undefined ? undefined : texts.result[row.result];
    const theirs = row.theirs === undefined ? undefined : texts.theirs[row.theirs];
    const differs = row.block !== undefined || ours !== result || result !== theirs;
    if (!differs) continue;
    const active = row.block !== undefined && row.block === selected ? ' current' : '';
    ranges.push(Decoration.line({ class: `merge-highlight ${column}${active}` }).range(line.from));
    const compare = column === 'ours' ? theirs ?? result : column === 'theirs' ? ours ?? result : ours === line.text ? theirs : ours ?? theirs;
    const [from, to] = inlineChange(line.text, compare);
    if (from < to) ranges.push(Decoration.mark({ class: 'merge-inline-change' }).range(line.from + from, line.from + to));
  }
  if (gaps) ranges.push(Decoration.widget({ widget: new AlignmentGap(gaps), side: 1, block: true }).range(doc.length));
  return Decoration.set(ranges, true);
}

const waitingLabels = EditorView.decorations.compute([pendingConflicts, 'doc'], state => {
  const ranges: Range<Decoration>[] = [];
  const seen = new Set<number>();
  for (const block of state.field(pendingConflicts)) {
    const line = state.doc.lineAt(block.from);
    if (!line.text && !seen.has(line.from)) {
      ranges.push(Decoration.widget({ widget: new PendingLabel(), side: 1 }).range(line.from));
      seen.add(line.from);
    }
  }
  return Decoration.set(ranges);
});

const lockEditor = (locked: boolean) => [EditorState.readOnly.of(locked), EditorView.editable.of(!locked)];
const normalized = (text: string | null) => (text ?? '').replace(/\r\n/g, '\n');

export interface ConflictEditorControls {
  resolve(id: number, choice: BlockChoice): void;
  replace(text: string): void;
  undo(): void;
}

interface Props {
  ours: string | null;
  oursLabel: string;
  theirs: string | null;
  theirsLabel: string;
  initial: MergeDraft;
  draft: MergeDraft;
  disabled: boolean;
  selected?: number;
  reveal: { offset: number; focus?: boolean } | undefined;
  onChange(result: ReturnType<typeof resultSnapshot>): void;
  onAccept(id: number, side: BlockChoice): void;
  ref?: Ref<ConflictEditorControls>;
}

export function ThreeWayConflict(props: Props) {
  const { ours, theirs, draft, initial, selected, disabled, reveal, onChange, onAccept, ref } = props;
  const mount = useRef<Record<Column, HTMLDivElement | null>>({ ours: null, result: null, theirs: null });
  const views = useRef<Record<Column, EditorView> | undefined>(undefined);
  const changeCallback = useRef(onChange);
  const acceptCallback = useRef(onAccept);
  const lastReveal = useRef<Props['reveal']>(undefined);
  const lock = useRef(new Compartment());
  const editBuffer = useDeferredValue(draft);
  const visibleLimit = 40_000;
  const lineTotal = useMemo(() => [ours, editBuffer.text, theirs].reduce<number>(
    (sum, text) => sum + (text?.match(/\n/g)?.length ?? 0) + 1, 0,
  ), [ours, editBuffer.text, theirs]);
  const layout = useMemo(() => lineTotal <= visibleLimit
    ? alignConflict(normalized(ours), editBuffer.text, normalized(theirs), editBuffer.pending)
    : undefined, [ours, editBuffer, theirs, lineTotal]);

  useLayoutEffect(() => { changeCallback.current = onChange; }, [onChange]);
  useLayoutEffect(() => { acceptCallback.current = onAccept; }, [onAccept]);
  useImperativeHandle(ref, () => ({
    resolve(id, choice) {
      const view = views.current?.result;
      if (!view) return;
      const transaction = resolveBlock(view.state, id, choice);
      if (transaction) view.dispatch(transaction);
    },
    replace(text) {
      const view = views.current?.result;
      if (view && !view.state.readOnly) view.dispatch(replaceMergeResult(view.state, normalized(text)));
    },
    undo() {
      const view = views.current?.result;
      if (view && !view.state.readOnly) undo(view);
    },
  }), []);
  useLayoutEffect(() => {
    const editors = {} as Record<Column, EditorView>;
    const removeListeners: (() => void)[] = [];
    for (const column of columns) {
      const canEdit = column === 'result';
      editors[column] = new EditorView({
        parent: mount.current[column]!,
        doc: canEdit ? initial.text : normalized(column === 'ours' ? ours : theirs),
        extensions: [
          lineNumbers(),
          drawSelection(),
          alignmentField,
          EditorView.contentAttributes.of({
            'aria-label': canEdit ? '冲突合并结果' : column === 'ours' ? '当前侧完整内容' : '传入侧完整内容',
            'aria-multiline': 'true',
            spellcheck: 'false',
            tabindex: '0',
          }),
          canEdit ? [
            trackConflicts(initial.pending),
            waitingLabels,
            ...(['ours', 'theirs'] as const).map(side => gutter({
              class: 'merge-apply-gutter',
              side: side === 'ours' ? 'before' : 'after',
              markers: view => RangeSet.of(view.state.field(pendingConflicts).map(block =>
                new ApplyArrow(block.id, side, block.applied, view.state.readOnly, (id, choice) => acceptCallback.current(id, choice))
                  .range(view.state.doc.lineAt(block.from).from)), true),
            })),
            lock.current.of(lockEditor(false)),
            history({ joinToEvent: (transaction, adjacent) => adjacent && !transaction.startState.field(pendingConflicts).length }),
            keymap.of([...defaultKeymap, ...historyKeymap]),
            EditorView.updateListener.of(update => {
              if (update.docChanged || update.startState.field(pendingConflicts) !== update.state.field(pendingConflicts)) {
                changeCallback.current(resultSnapshot(update.state));
              }
            }),
          ] : lockEditor(true),
        ],
      });
      if (canEdit) {
        // CodeMirror hides decorative gutters by default. This one contains
        // real buttons, while the line numbers can stay out of the tab order.
        const editor = editors[column];
        editor.dom.querySelectorAll('.cm-gutters').forEach(node => node.removeAttribute('aria-hidden'));
        editor.dom.querySelector('.cm-lineNumbers')?.setAttribute('aria-hidden', 'true');
      }
    }
    // A programmatic scroll emits a second scroll event. Ignore it when the
    // viewport is still at the last position set by another column.
    const expectedScroll = new WeakMap<HTMLElement, number>();
    for (const view of Object.values(editors)) {
      const pane = view.scrollDOM;
      const synchronize = () => {
        const expected = expectedScroll.get(pane);
        expectedScroll.delete(pane);
        if (expected === pane.scrollTop) return;
        for (const other of Object.values(editors)) {
          if (other === view || other.scrollDOM.scrollTop === pane.scrollTop) continue;
          const scroller = other.scrollDOM;
          scroller.scrollTop = pane.scrollTop;
          expectedScroll.set(scroller, scroller.scrollTop);
        }
      };
      pane.addEventListener('scroll', synchronize, { passive: true });
      removeListeners.push(() => pane.removeEventListener('scroll', synchronize));
    }
    views.current = editors;
    return () => {
      removeListeners.forEach(remove => remove());
      Object.values(editors).forEach(view => view.destroy());
      views.current = undefined;
    };
  }, [ours, theirs, initial]);
  useLayoutEffect(() => {
    views.current?.result.dispatch({ effects: lock.current.reconfigure(lockEditor(disabled)) });
  }, [disabled]);
  useLayoutEffect(() => {
    if (!views.current || draft !== editBuffer) return;
    for (const column of columns) {
      const view = views.current[column];
      view.dispatch({ effects: alignmentChanged.of(layout ? decorations(view, layout, column, selected) : Decoration.none) });
    }
  }, [draft, editBuffer, layout, selected]);

  useLayoutEffect(() => {
    const view = views.current?.result;
    if (!view || !reveal || lastReveal.current === reveal || draft !== editBuffer) return;
    lastReveal.current = reveal;
    const offset = Math.max(0, Math.min(view.state.doc.length, reveal.offset));
    view.dispatch({
      ...(reveal.focus ? { selection: { anchor: offset } } : {}),
      effects: EditorView.scrollIntoView(offset, { y: 'center' }),
    });
    if (reveal.focus) view.focus();
  }, [reveal, draft, editBuffer]);

  return <>
    {lineTotal > visibleLimit && <p className="conflict-editor-note">文件行数较多，使用同步滚动的全文编辑视图。可继续按冲突跳转或逐块取用。</p>}
    <div className="merge-three-columns">
      {columns.map(column => <section key={column} className={`merge-column ${column}`} aria-label={
        column === 'result' ? '合并结果' : column === 'ours' ? props.oursLabel : props.theirsLabel
      }>
        <header>
          <h3>{column === 'result' ? '合并结果 · 可编辑' : column === 'ours' ? props.oursLabel : props.theirsLabel}</h3>
        </header>
        <div className="merge-document" ref={node => { mount.current[column] = node; }} />
      </section>)}
    </div>
  </>;
}
