export interface GameOverride {
  title?: string;
  description?: string;
  accent?: string;
  /** Card image (URL or data URI). */
  image?: string;
  /** false hides the game from the hub. */
  visible?: boolean;
}

/** Field names match the earlier hub's config.json, so an existing file keeps working. */
export interface HubConfig {
  hubTitle: string;
  hubSubtitle: string;
  /** Accent override for buttons; empty = LVT Kingfisher. */
  accent: string;
  bgColor: string;
  bgImage: string;
  screensaverImg: string;
  idleSeconds: number;
  /** Keypad code for the hub settings. */
  passcode: string;
  games: Record<string, GameOverride>;
  updatedAt?: number;
}
