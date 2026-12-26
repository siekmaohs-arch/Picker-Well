export type ToolId =
  | 'picker'
  | 'team'
  | 'yesno'
  | 'number'
  | 'letter'
  | 'country'
  | 'state'
  | 'color'
  | 'image'
  | 'date'
  | 'instagram'
  | 'mlb'
  | 'nba'
  | 'nfl'
  | 'flag'
  | 'truth'
  | 'animal'
  | 'fishing'
  | 'reading'
  | 'timer'
  | 'menti'
  | 'kahoot'
  | 'forms'
  | 'cards'
  | 'wayground'
  | 'baamboozle';

export type AppLanguage = 'en' | 'km';

export type SoundPreset = 'classic' | 'wood' | 'bell' | 'mute';

export interface WheelEntry {
  id: string;
  label: string;
  hidden?: boolean;
  weight?: number;
  color?: string;
  /** Optional metadata for specialized modes (e.g. country code for Flag Quiz, HEX for Color, image dataUrl for Image mode) */
  meta?: {
    flagCode?: string;
    answer?: string;
    hex?: string;
    imageUrl?: string;
    category?: string;
  };
}

export interface WheelTheme {
  id: string;
  name: string;
  colors: string[];
}

export interface WheelSettings {
  spinDuration: number; // seconds (1 - 15)
  soundPreset: SoundPreset;
  soundVolume: number; // 0 - 1
  confetti: boolean;
  autoHideWinner: boolean;
  mysteryMode: boolean;
  showSliceBorders: boolean;
  themeId: string;
  customColors: string[];
  language: AppLanguage;
}

export interface SpinResult {
  id: string;
  entry: WheelEntry;
  timestamp: number;
  toolId: ToolId;
}

export interface SavedWheel {
  id: string;
  title: string;
  toolId: ToolId;
  entries: WheelEntry[];
  updatedAt: number;
}

export interface ToolDefinition {
  id: ToolId;
  name: string;
  nameKm: string;
  description: string;
  descriptionKm: string;
  column: 1 | 2 | 3;
}
