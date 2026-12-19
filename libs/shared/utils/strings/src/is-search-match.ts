// NOTE: Escaping makes typed regex characters plain text; "i" keeps Unicode case folding (Greek σ/ς still match).
export function isSearchMatch(value: string, query: string): boolean {
  return new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(value);
}
