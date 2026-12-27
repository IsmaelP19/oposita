const HEADING = /^##\s+Para ampliar\s*$/i;

/** Takes the links of «Para ampliar» out of a summary, to show them apart. */
export function splitSummary(summary: string): { text: string; links: string } {
  const lines = summary.split('\n');
  const start = lines.findIndex((line) => HEADING.test(line.trim()));
  if (start < 0) return { text: summary, links: '' };
  let end = start + 1;
  while (end < lines.length && /^\s*([-*]\s|$)/.test(lines[end])) end++;
  return {
    text: [...lines.slice(0, start), ...lines.slice(end)].join('\n').trim(),
    links: lines
      .slice(start + 1, end)
      .join('\n')
      .trim(),
  };
}
