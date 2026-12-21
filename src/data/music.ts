// The records in the Hi-Fi: what the speaker on the desk and the computer's music player play.
// Each is looked up on the iTunes Search API, which serves an official 30-second preview of
// the recording, its album and a link to the full song. Nothing is hosted here.
// Add, remove or reorder freely: `term` is what is searched for, `artist` checks the match.

export type Disc = { title: string; artist: string; term: string };

export const RECORDS: Disc[] = [
  { title: "Smooth Operator", artist: "Sade", term: "Sade Smooth Operator" },
  { title: "Can't Help Falling in Love", artist: "Elvis Presley", term: "Elvis Presley Can't Help Falling in Love" },
  { title: "All Caps", artist: "Madvillain", term: "Madvillain All Caps" },
  { title: "Lady", artist: "D'Angelo", term: "D'Angelo Lady" },
  { title: "No Ordinary Love", artist: "Sade", term: "Sade No Ordinary Love" },
  { title: "Rhymes Like Dimes", artist: "MF DOOM", term: "MF DOOM Rhymes Like Dimes" },
  { title: "Blue Moon", artist: "Elvis Presley", term: "Elvis Presley Blue Moon" },
  { title: "Kiss of Life", artist: "Sade", term: "Sade Kiss of Life" },
];

// What the player gets back for each record that was found.
export type Song = {
  id: number;
  title: string;
  artist: string;
  album: string;
  year: string;
  preview: string; // 30-second AAC preview
  link: string; // the full song on Apple Music
};
