export interface ConflictBlock {
  start: number;
  end: number;
  startLine: number;
  endLine: number;
  ours: string;
  base: string | null;
  theirs: string;
}

function marker(line: string, size: number) {
  const match = /^([<>=|]+)(?:[ \t].*)?$/.exec(line);
  if (!match || match[1].length !== size || match[1] !== match[1][0].repeat(size)) return '';
  return match[1][0];
}

export function hasConflictMarkers(text: string, size = 7): boolean {
  if (size < 7 && conflictBlocks(text, size).length) return true;
  // An incomplete block must still be removed before saving.
  for (const match of text.matchAll(/^(?:[<>=|]+)(?:[ \t][^\r\n]*)?\r?$/gm)) {
    const line = match[0].replace(/\r$/, '');
    const kind = marker(line, size);
    if (kind && (size >= 7 || (kind !== '=' && line.length > size))) return true;
  }
  return false;
}

/** Read Git's existing merge result. Offsets include marker line endings. */
export function conflictBlocks(text: string, size = 7): ConflictBlock[] {
  const blocks: ConflictBlock[] = [];
  let current: { start: number; line: number; oursStart: number; base?: { start: number; end: number }; separator?: { start: number; end: number } } | undefined;
  let line = 1;
  for (let start = 0; start < text.length; line++) {
    const lf = text.indexOf('\n', start);
    const end = lf < 0 ? text.length : lf + 1;
    const last = lf < 0 ? end : lf;
    const kind = marker(text.slice(start, last).replace(/\r$/, ''), size);
    if (kind === '<') {
      current = { start, line, oursStart: end };
    } else if (current) {
      if (kind === '|' && !current.base && !current.separator) current.base = { start, end };
      if (kind === '=' && !current.separator) current.separator = { start, end };
      if (kind === '>') {
        const { base, separator } = current;
        if (separator) blocks.push({
          start: current.start, end, startLine: current.line, endLine: line,
          ours: text.slice(current.oursStart, base?.start ?? separator.start),
          base: base ? text.slice(base.end, separator.start) : null,
          theirs: text.slice(separator.end, start),
        });
        current = undefined;
      }
    }
    start = end;
  }
  return blocks;
}
