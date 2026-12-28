/**
 * Splits raw pasted text into indexed entries.
 * Handles CRLF/LF newlines, commas, and tabs (e.g. Excel pastes).
 * Skips blank entries while keeping the original 1-based line number.
 * Never mutates the token text except splitting on delimiters.
 */
export function parseInput(text) {
  if (typeof text !== "string" || text.length === 0) {
    return [];
  }

  const lines = text.split(/\r\n|\r|\n/);
  const entries = [];
  let index = 0;

  for (let i = 0; i < lines.length; i++) {
    const lineNumber = i + 1;
    const rawLine = lines[i];

    // Split on tabs or commas (common when copying columns/rows from Excel or CSV).
    const parts = rawLine.split(/[\t,]+/);

    for (const part of parts) {
      if (part.trim().length === 0) {
        continue;
      }
      index += 1;
      entries.push({
        index,
        line: lineNumber,
        raw: part,
      });
    }
  }

  return entries;
}
