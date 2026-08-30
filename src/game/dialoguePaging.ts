export function clampDialoguePage(lines: readonly string[], page: number) {
  return Math.min(Math.max(0, page), Math.max(0, lines.length - 1));
}

export function getDialoguePage(lines: readonly string[], page: number) {
  return lines[clampDialoguePage(lines, page)] ?? '';
}

export function advanceDialoguePage(lines: readonly string[], page: number) {
  const current = clampDialoguePage(lines, page);
  return current + 1 < lines.length
    ? { page: current + 1, complete: false }
    : { page: current, complete: true };
}
