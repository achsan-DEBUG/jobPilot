export type DiffLine = [mark: " " | "+" | "-", line: string];
export interface DiffRow {
  left?: DiffLine;
  right?: DiffLine;
}

export function diffLines(a: string[], b: string[]): DiffLine[] {
  const t = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const out: DiffLine[] = [];
  let i = 0,
    j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push([" ", a[i]]);
      i++;
      j++;
    } else if (j < b.length && (i === a.length || t[i][j + 1] >= t[i + 1][j]))
      out.push(["+", b[j++]]);
    else out.push(["-", a[i++]]);
  }
  return out;
}

export function alignDiff(lines: DiffLine[]): DiffRow[] {
  const rows: DiffRow[] = [];
  let i = 0;
  while (i < lines.length) {
    if (lines[i][0] === " ") {
      rows.push({ left: lines[i], right: lines[i] });
      i++;
      continue;
    }
    const removed: DiffLine[] = [];
    const added: DiffLine[] = [];
    while (i < lines.length && lines[i][0] !== " ") {
      (lines[i][0] === "-" ? removed : added).push(lines[i]);
      i++;
    }
    for (let j = 0; j < Math.max(removed.length, added.length); j++) {
      rows.push({ left: removed[j], right: added[j] });
    }
  }
  return rows;
}
