// The records in the Hi-Fi: what the speaker on the desk and the computer's music player play.
// Each is an iTunes track id: the number after `?i=` in the song's Apple Music link. The server
// looks them up for the official 30-second preview, the album and a link to the full song, so
// nothing is hosted here. An id pins the exact recording; a search by name can land on an
// instrumental or a compilation, and leaves explicit albums out. Add, remove or reorder freely.

export type Disc = { id: number; title: string; artist: string };

export const RECORDS: Disc[] = [
  { id: 211429895, title: "Smooth Operator", artist: "Sade" }, // Diamond Life, 1984
  { id: 949550091, title: "Can't Help Falling in Love", artist: "Elvis Presley" }, // Blue Hawaii, 1961
  { id: 887699536, title: "All Caps", artist: "Madvillain" }, // Madvillainy, 2004
  { id: 1440842313, title: "Lady", artist: "D'Angelo" }, // Brown Sugar, 1995
  { id: 158796562, title: "No Ordinary Love", artist: "Sade" }, // Love Deluxe, 1992
  { id: 1654811473, title: "Rhymes Like Dimes", artist: "MF DOOM" }, // Operation: Doomsday, 1999
  { id: 671019867, title: "Blue Moon", artist: "Elvis Presley" }, // Elvis Presley, 1956
  { id: 158796603, title: "Kiss of Life", artist: "Sade" }, // Love Deluxe, 1992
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
