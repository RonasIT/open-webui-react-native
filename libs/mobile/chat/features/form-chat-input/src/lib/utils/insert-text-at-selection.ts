export interface TextSelection {
  start: number;
  end: number;
}

export interface InsertTextResult {
  value: string;
  selection: TextSelection;
}

// NOTE: The selection may predate a reset or a programmatic change of the value, so clamp it.
export const insertTextAtSelection = (
  value: string,
  text: string,
  selection: TextSelection | null,
): InsertTextResult => {
  const start = Math.min(selection?.start ?? value.length, value.length);
  const end = Math.min(selection?.end ?? value.length, value.length);
  const from = Math.min(start, end);
  const to = Math.max(start, end);
  const before = value.slice(0, from);
  const after = value.slice(to);

  if (!text) {
    return { value, selection: { start: from, end: to } };
  }

  const cursor = before.length + text.length;

  return {
    value: `${before}${text}${after}`,
    selection: { start: cursor, end: cursor },
  };
};
