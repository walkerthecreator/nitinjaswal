import { RECORDS, type Song } from "@/data/music";

// Looks the records up on the iTunes Lookup API and returns their official previews. Done on
// the server, once a day, so visitors' browsers never talk to the API themselves.

type Track = {
  trackId: number;
  collectionName: string;
  releaseDate?: string;
  previewUrl?: string;
  trackViewUrl: string;
};

const DAY = 60 * 60 * 24;

// "Blue Hawaii (Original Soundtrack)" reads as "Blue Hawaii" on the display.
const albumName = (name: string) => name.replace(/\s*[([][^()[\]]*[)\]]$/, "");

async function lookup(): Promise<Song[]> {
  const ids = RECORDS.map((record) => record.id).join(",");
  try {
    const response = await fetch(`https://itunes.apple.com/lookup?id=${ids}&country=US`, { next: { revalidate: DAY } });
    if (!response.ok) return [];
    const { results } = (await response.json()) as { results: Track[] };
    const tracks = new Map(results.map((track) => [track.trackId, track]));
    // In the records' order. One the store no longer has is left out.
    return RECORDS.flatMap(({ id, title, artist }) => {
      const track = tracks.get(id);
      if (!track?.previewUrl) return [];
      return [
        {
          id,
          title,
          artist,
          album: albumName(track.collectionName),
          year: track.releaseDate?.slice(0, 4) ?? "",
          preview: track.previewUrl,
          link: track.trackViewUrl,
        },
      ];
    });
  } catch {
    return [];
  }
}

export async function GET() {
  const songs = await lookup();
  return Response.json(
    { songs },
    { headers: { "Cache-Control": songs.length ? `public, s-maxage=${DAY}, stale-while-revalidate=${DAY}` : "no-store" } },
  );
}
