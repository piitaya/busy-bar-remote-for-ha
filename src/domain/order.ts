export function applyOrder<T extends { id: string }>(items: T[], ids: string[]): T[] {
  const rank = new Map(ids.map((id, i) => [id, i]));
  const saved = items.filter((item) => rank.has(item.id));
  saved.sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
  return [...saved, ...items.filter((item) => !rank.has(item.id))];
}

export function move<T>(items: T[], index: number, delta: number): number {
  const to = Math.max(0, Math.min(items.length - 1, index + delta));
  const [item] = items.splice(index, 1);
  if (item !== undefined) items.splice(to, 0, item);
  return to;
}

export function readOrder(text: string | null): string[] {
  if (!text) return [];
  try {
    const ids: unknown = JSON.parse(text);
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}
