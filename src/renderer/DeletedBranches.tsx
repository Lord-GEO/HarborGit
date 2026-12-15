import { useEffect, useState } from 'react';
import type { Branch, Commit, DeletedBranch, Requests, Responses } from '../shared/types';

interface Props {
  branches: Branch[];
  busy: boolean;
  blocked: boolean;
  call<K extends keyof Requests>(operation: K, payload: Requests[K]): Promise<Responses[K] | undefined>;
  restore(item: DeletedBranch): void;
}

export function DeletedBranches({ branches, busy, blocked, call, restore }: Props) {
  const [items, setItems] = useState<DeletedBranch[]>([]);
  const [selected, setSelected] = useState('');
  const [commits, setCommits] = useState<Commit[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let active = true;
    setSelected('');
    void call('deletedBranches', {}).then(rows => {
      if (active) setItems(rows ?? []);
    });
    return () => { active = false; };
  }, [branches, call]);

  async function showCommits(item: DeletedBranch, skip = 0) {
    setLoading(true);
    const page = await call('deletedCommits', { ref: item.ref, skip });
    setLoading(false);
    if (!page) return;
    setSelected(item.ref);
    setCommits(previous => skip ? previous.concat(page) : page);
    setMore(page.length === 50);
  }

  if (!items.length) return null;
  function row(item: DeletedBranch) {
    const expanded = selected === item.ref;
    return <div key={item.ref}>
      <div className="branch-row">
        <div className="branch-info">
          <strong>{item.name}</strong>
          <small>{new Date(item.time).toLocaleString()} · {item.hash.slice(0, 8)} · {item.subject}</small>
        </div>
        <div className="inline-actions">
          <button className="text-button" disabled={busy || loading} aria-expanded={expanded}
            onClick={() => expanded ? setSelected('') : void showCommits(item)}>{expanded ? '收起提交' : '查看提交'}</button>
          <button className="secondary-button compact" disabled={busy || blocked || loading}
            onClick={() => restore(item)}>恢复分支</button>
        </div>
      </div>
      {expanded && <div className="deleted-commits">
        <strong>{commits.length ? '当前 HEAD 尚未包含的提交' : '当前 HEAD 已包含该分支的全部提交'}</strong>
        {commits.map(commit => <div key={commit.hash}><code>{commit.shortHash}</code> {commit.subject} · {commit.author}</div>)}
        {more && <button className="text-button" disabled={busy || loading} onClick={() => void showCommits(item, commits.length)}>加载更多</button>}
      </div>}
    </div>;
  }
  return <section className="deleted-branches" aria-label="已删除分支">
    <div className="branch-heading"><h2>已删除分支</h2></div>
    <div className="branch-list">{row(items[0])}
      {items.length > 1 && <details><summary>更早的删除记录（{items.length - 1}）</summary>{items.slice(1).map(row)}</details>}
    </div>
  </section>;
}
