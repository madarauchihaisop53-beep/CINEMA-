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
  /** Icon key resolved by the Header. */
  icon?: "home" | "film" | "tv" | "anime" | "grid";
  match?: (pathname: string) => boolean;
}

/** Primary navigation — the five core destinations. */
export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/movies", label: "Movies", icon: "film" },
  { href: "/tv", label: "TV Shows", icon: "tv" },
  { href: "/anime", label: "Anime", icon: "anime" },
  { href: "/genres", label: "Genres", icon: "grid" },
];

/** Secondary destinations shown as compact icon links in the header. */
export const LIBRARY_NAV_ITEMS: NavItem[] = [
  { href: "/watchlist", label: "My List" },
  { href: "/continue-watching", label: "Continue" },
  { href: "/recently-watched", label: "History" },
];
