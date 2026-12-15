import { useMemo, useRef, useState } from 'react';
import { ThreeWayConflict, type ConflictEditorControls } from './ThreeWayConflict';
import { createConflictDraft, type BlockChoice } from './conflict-draft';
import { hasConflictMarkers } from '../shared/conflict-blocks';
import type { Conflict, Failure } from '../shared/types';

type Choice = 'ours' | 'theirs' | 'manual';

interface Props {
  conflict: Conflict;
  busy: boolean;
  error: Failure | null;
  oursLabel: string;
  theirsLabel: string;
  onClose(): void;
  onResolve(choice: Choice, content?: string): void;
}

function FullVersions({ conflict, oursLabel, theirsLabel, children }: Pick<Props, 'conflict' | 'oursLabel' | 'theirsLabel'> & { children?: React.ReactNode }) {
  return <details className="conflict-versions">
    <summary>完整版本和共同祖先</summary>
    <div className="conflict-versions-grid">
      <section><h3>{oursLabel}</h3><pre>{conflict.binary ? '二进制内容' : conflict.ours ?? '此侧无文件'}</pre></section>
      <section><h3>共同祖先</h3><pre>{conflict.binary ? '二进制内容' : conflict.base ?? '没有共同祖先版本'}</pre></section>
      <section><h3>{theirsLabel}</h3><pre>{conflict.binary ? '二进制内容' : conflict.theirs ?? '此侧无文件'}</pre></section>
    </div>
    {children}
  </details>;
}

export function ConflictEditor({ conflict, busy, error, oursLabel, theirsLabel, onClose, onResolve }: Props) {
  const editable = !conflict.binary && !conflict.truncated;
  const size = conflict.markerSize ?? 7;
  const [initial] = useState(() => editable ? createConflictDraft(conflict.worktree, size) : { text: '', pending: [] });
  const [draft, setDraft] = useState(() => ({ ...initial, canUndo: false }));
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const controls = useRef<ConflictEditorControls>(null);
  const index = Math.min(selected, draft.pending.length - 1);
  const block = draft.pending[index];
  const remainingMarkers = useMemo(() => editable && hasConflictMarkers(draft.text, size), [draft.text, editable, size]);
  const useCRLF = conflict.worktree.includes('\r\n') && !/(?<!\r)\n/.test(conflict.worktree);
  const [reveal, setReveal] = useState<{ offset: number; focus?: boolean } | undefined>(
    () => block ? { offset: block.from } : undefined,
  );

  const navigate = (target: number, focus = false) => {
    setSelected(target);
    setReveal({ offset: draft.pending[target].from, focus });
  };
  const accept = (id: number, side: BlockChoice) => {
    const target = draft.pending.findIndex(entry => entry.id === id);
    if (target < 0 || busy) return;
    setSelected(target);
    controls.current?.resolve(id, side);
  };
  const updateDraft = (next: typeof draft) => {
    if (next.pending.length > draft.pending.length) {
      const previous = new Set(draft.pending.map(entry => entry.id));
      const restored = next.pending.findIndex(entry => !previous.has(entry.id));
      if (restored >= 0) {
        setSelected(restored);
        setReveal({ offset: next.pending[restored].from });
      }
    }
    setDraft(next);
  };

  return <div className={`modal-backdrop conflict-backdrop${expanded ? ' expanded' : ''}`}>
    <section className={`conflict-dialog conflict-editor${editable ? ' text-conflict' : ''}`} role="dialog" aria-modal="true" aria-labelledby="conflict-title">
      <div className="modal-header">
        <div><span className="eyebrow">解决冲突</span><h2 id="conflict-title">{conflict.path}</h2></div>
        <div className="conflict-window-actions">
          <button type="button" className="secondary-button compact" aria-pressed={expanded} onClick={() => setExpanded(current => !current)}>{expanded ? '恢复窗口' : '最大化编辑区'}</button>
          <button className="icon-button" aria-label="关闭冲突编辑器" disabled={busy} onClick={onClose}>×</button>
        </div>
      </div>
      <div className="conflict-navigation">
        <strong role="status">{block ? `冲突 ${index + 1} / ${draft.pending.length}` : !editable ? '整文件处理' : remainingMarkers ? '请检查未识别的冲突标记' : initial.pending.length ? '冲突已处理，待保存' : '检查合并结果'}</strong>
        {block?.applied && <span className="conflict-applied-status">已取用{block.applied === 'ours' ? '左侧，可追加右侧' : '右侧，可追加左侧'}</span>}
        <div className="conflict-nav-actions">
          {block && <>
            <button className="secondary-button compact" disabled={busy || index === 0} onClick={() => navigate(index - 1)}>上一处</button>
            <button className="secondary-button compact" disabled={busy || index >= draft.pending.length - 1} onClick={() => navigate(index + 1)}>下一处</button>
            <button className="text-button" disabled={busy} onClick={() => navigate(index, true)}>定位到编辑区</button>
            <button className="secondary-button compact"
              disabled={busy || (!block.applied && draft.text.slice(block.from, block.to) === block.placeholder)}
              onClick={() => accept(block.id, 'manual')}>{block.applied ? '完成此块' : '确认此块手工结果'}</button>
          </>}
          {draft.canUndo && <button className="text-button" disabled={busy} onClick={() => controls.current?.undo()}>撤销</button>}
        </div>
      </div>
      {editable && <ThreeWayConflict
        ref={controls} initial={initial} draft={draft} disabled={busy} selected={block?.id} reveal={reveal}
        ours={conflict.ours} oursLabel={oursLabel} theirs={conflict.theirs} theirsLabel={theirsLabel}
        onAccept={accept} onChange={updateDraft}
      />}
      {block?.base != null && <details className="conflict-chunk-base"><summary>查看此处共同祖先</summary><pre>{block.base || '此处无内容'}</pre></details>}
      {!editable && <p className="conflict-editor-note">{conflict.binary ? '此文件包含二进制内容。' : '此文件超过文本编辑上限。'}可在下方选择一侧的完整文件。</p>}
      <FullVersions conflict={conflict} oursLabel={oursLabel} theirsLabel={theirsLabel}>
        {editable && <div className="conflict-whole-actions">
          <button className="secondary-button compact" disabled={busy} onClick={() => { if (conflict.ours !== null) controls.current?.replace(conflict.ours); }} hidden={conflict.ours === null}>取左侧整个文件到编辑区</button>
          <button className="secondary-button compact" disabled={busy} onClick={() => { if (conflict.theirs !== null) controls.current?.replace(conflict.theirs); }} hidden={conflict.theirs === null}>取右侧整个文件到编辑区</button>
        </div>}
      </FullVersions>
      {error && <div className="modal-error" role="alert"><strong>{error.message}</strong>{error.stderr && <pre>{error.stderr}</pre>}</div>}
      <div className="modal-actions">
        <button className="secondary-button" disabled={busy} onClick={onClose}>关闭</button>
        {(!editable || !block) && (conflict.ours === null || !editable) && <button className="secondary-button" disabled={busy} onClick={() => onResolve('ours')}>{conflict.ours === null ? '采用左侧删除并暂存' : '采用左侧文件并暂存'}</button>}
        {(!editable || !block) && (conflict.theirs === null || !editable) && <button className="secondary-button" disabled={busy} onClick={() => onResolve('theirs')}>{conflict.theirs === null ? '采用右侧删除并暂存' : '采用右侧文件并暂存'}</button>}
        {editable && <button className="primary-button" disabled={busy || draft.pending.length > 0 || remainingMarkers} onClick={() => onResolve('manual', useCRLF ? draft.text.replace(/\n/g, '\r\n') : draft.text)}>保存合并结果并暂存</button>}
      </div>
    </section>
  </div>;
}
