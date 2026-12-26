import { profile } from "@/data/portfolio";

export type Day = { date: string; count: number };

// The past year from the public profile, oldest day first. GitHub's API wants a key for this, so it
// is read from the calendar the profile page itself loads. Empty if that ever fails or changes.
export async function getContributions(): Promise<Day[]> {
  const user = profile.links.github.split("/").pop();
  try {
    const response = await fetch(`https://github.com/users/${user}/contributions`, {
      next: { revalidate: 6 * 60 * 60 },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return [];
    const html = await response.text();

    const counts = new Map<string, number>();
    for (const [, id, text] of html.matchAll(/<tool-tip[^>]*\sfor="([^"]+)"[^>]*>([^<]*)/g)) {
      counts.set(id, parseInt(text.replace(/,/g, ""), 10) || 0);
    }
    return [...html.matchAll(/<td[^>]*\sdata-date="([^"]+)"[^>]*\sid="([^"]+)"/g)]
      .map(([, date, id]) => ({ date, count: counts.get(id) ?? 0 }))
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return [];
  }
}
