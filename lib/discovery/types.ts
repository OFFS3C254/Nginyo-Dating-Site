/** One card in Discover, safe to send to the browser. */
export type DeckCard = {
  id: string;
  firstName: string;
  age: number;
  town: string;
  county: string;
  distanceKm: number | null; // null when hidden
  isVerified: boolean;
  photos: string[]; // short-lived signed links
};

/** Cards per request. Fewer than this back means there is no one left. */
export const DECK_SIZE = 10;

/** Signed photo links in the deck last this long... */
export const DECK_LINK_SECONDS = 30 * 60;
/** ...and a deck left open is fetched again after this. */
export const DECK_STALE_MS = 20 * 60 * 1000;
