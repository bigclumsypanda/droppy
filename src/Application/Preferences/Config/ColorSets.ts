/** Colors live in `index.css` (`html[data-palette]`), each set for light and dark alike. */
export const COLOR_SETS = ["iris", "sapphire", "onedark", "catppuccin", "gruvbox"] as const;

export const DEFAULT_COLOR_SET = "iris" satisfies (typeof COLOR_SETS)[number];
