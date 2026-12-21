import { RECORDS, type Disc, type Song } from "@/data/music";

// Looks every record up on the iTunes Search API and returns its official preview. Done on
// the server, once a day, so visitors' browsers never talk to the search API themselves.

type Result = {
  trackId: number;
  trackName: string;
  artistName: string;
  collectionName: string;
  releaseDate?: string;
  previewUrl?: string;
  trackViewUrl: string;
};

const DAY = 60 * 60 * 24;
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

async function find(record: Disc): Promise<Song | null> {
  const url = `https://itunes.apple.com/search?${new URLSearchParams({ term: record.term, entity: "song", limit: "10", country: "US" })}`;
  try {
    const response = await fetch(url, { next: { revalidate: DAY } });
    if (!response.ok) return null;
    const { results } = (await response.json()) as { results: Result[] };
    const withPreview = results.filter((r) => r.previewUrl);
    // Prefer the right artist and title, then any song by the right artist.
    const match =
      withPreview.find((r) => plain(r.artistName).includes(plain(record.artist)) && plain(r.trackName).startsWith(plain(record.title))) ??
      withPreview.find((r) => plain(r.artistName).includes(plain(record.artist))) ??
      null;
    if (!match?.previewUrl) return null;
    return {
      id: match.trackId,
      title: record.title,
      artist: record.artist,
      album: match.collectionName,
      year: match.releaseDate?.slice(0, 4) ?? "",
      preview: match.previewUrl,
      link: match.trackViewUrl,
    };
  } catch {
    return null;
  }
}

export async function GET() {
  const songs = (await Promise.all(RECORDS.map(find))).filter((song): song is Song => song !== null);
  return Response.json(
    { songs },
    { headers: { "Cache-Control": songs.length ? `public, s-maxage=${DAY}, stale-while-revalidate=${DAY}` : "no-store" } },
  );
}
