/** App-wide constants. */

export const SITE_NAME = "CINEMA+";
export const SITE_TAGLINE = "Your personal cinema. Every screen.";

/** Common ISO 639-1 languages offered for Nxsha `sub=` / `lang=` options. */
export const LANGUAGE_OPTIONS: { code: string; label: string }[] = [
  { code: "", label: "Player default" },
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "hi", label: "Hindi" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "it", label: "Italian" },
  { code: "pt", label: "Portuguese" },
  { code: "ru", label: "Russian" },
  { code: "ja", label: "Japanese" },
  { code: "ko", label: "Korean" },
  { code: "zh", label: "Chinese" },
  { code: "ar", label: "Arabic" },
  { code: "ur", label: "Urdu" },
  { code: "tr", label: "Turkish" },
  { code: "nl", label: "Dutch" },
  { code: "sv", label: "Swedish" },
  { code: "pl", label: "Polish" },
  { code: "th", label: "Thai" },
  { code: "vi", label: "Vietnamese" },
  { code: "id", label: "Indonesian" },
];

export interface NavItem {
  href: string;
  label: string;
  match?: (pathname: string) => boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/movies", label: "Movies" },
  { href: "/tv", label: "TV Shows" },
  { href: "/genres", label: "Genres" },
  { href: "/search", label: "Search" },
  { href: "/watchlist", label: "My List" },
  { href: "/continue-watching", label: "Continue" },
  { href: "/recently-watched", label: "History" },
];
