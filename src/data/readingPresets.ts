export interface ReadingColorGroup {
  id: string;
  nameKm: string;
  nameEn: string;
  /** Saturated ink/border color (WCAG strong on light bg) */
  hex: string;
  /** Soft background tint for light paper surface */
  tintBg: string;
  /** High-contrast dark-board ink color */
  darkHex: string;
  /** Soft glow tint on dark chalkboard surface */
  darkBg: string;
  /** Text color on solid button chip */
  onSolid: string;
}

export interface ReadingPassage {
  id: string;
  titleKm: string;
  titleEn: string;
  lang: 'km' | 'en';
  recommendedSplit: 'line' | 'sentence' | 'word';
  text: string;
  isCustom?: boolean;
}

/** 6 high-contrast, color-blind-friendly reading color groups with Khmer & English names */
export const READING_COLORS: ReadingColorGroup[] = [
  {
    id: 'red',
    nameKm: 'ក្រហម',
    nameEn: 'Red',
    hex: '#B91C1C',
    tintBg: '#FEE2E2',
    darkHex: '#FCA5A5',
    darkBg: 'rgba(239, 68, 68, 0.24)',
    onSolid: '#FFFFFF',
  },
  {
    id: 'blue',
    nameKm: 'ខៀវ',
    nameEn: 'Blue',
    hex: '#1D4ED8',
    tintBg: '#DBEAFE',
    darkHex: '#93C5FD',
    darkBg: 'rgba(59, 130, 246, 0.26)',
    onSolid: '#FFFFFF',
  },
  {
    id: 'green',
    nameKm: 'បៃតង',
    nameEn: 'Green',
    hex: '#15803D',
    tintBg: '#DCFCE7',
    darkHex: '#86EFAC',
    darkBg: 'rgba(34, 197, 94, 0.24)',
    onSolid: '#FFFFFF',
  },
  {
    id: 'amber',
    nameKm: 'លឿងទុំ',
    nameEn: 'Amber',
    hex: '#B45309',
    tintBg: '#FEF3C7',
    darkHex: '#FCD34D',
    darkBg: 'rgba(245, 158, 11, 0.24)',
    onSolid: '#FFFFFF',
  },
  {
    id: 'purple',
    nameKm: 'ស្វាយ',
    nameEn: 'Purple',
    hex: '#6D28D9',
    tintBg: '#EDE9FE',
    darkHex: '#C4B5FD',
    darkBg: 'rgba(139, 92, 246, 0.26)',
    onSolid: '#FFFFFF',
  },
  {
    id: 'teal',
    nameKm: 'ខៀវបៃតង',
    nameEn: 'Teal',
    hex: '#0F766E',
    tintBg: '#CCFBF1',
    darkHex: '#5EEAD4',
    darkBg: 'rgba(20, 184, 166, 0.24)',
    onSolid: '#FFFFFF',
  },
];

export const DEFAULT_READING_PASSAGES: ReadingPassage[] = [
  {
    id: 'km-study',
    titleKm: 'មេរៀនទី១៖ ការសិក្សា និងវិន័យ',
    titleEn: 'Khmer Lesson: Study & Discipline',
    lang: 'km',
    recommendedSplit: 'line',
    text: [
      'ពេលព្រឹកព្រលឹម សិស្សានុសិស្សដើរទៅសាលារៀនដោយទឹកមុខញញឹម។',
      'នៅក្នុងថ្នាក់រៀន គ្រប់គ្នាគោរពវិន័យ និងស្តាប់គ្រូពន្យល់យ៉ាងយកចិត្តទុកដាក់។',
      'ពេលគ្រូហៅឈ្មោះ ឬចង្អុលពណ៌ណា សិស្សអានឮៗ ព្រមៗគ្នាយ៉ាងច្បាស់។',
      'ការអានជាប្រចាំ ជួយបង្កើនចំណេះដឹង ការចងចាំ និងភាពក្លាហាន។',
      'យើងរួមគ្នាខិតខំរៀនសូត្រ ដើម្បីអនាគតភ្លឺស្វាង និងជួយសង្គមជាតិ។',
    ].join('\n'),
  },
  {
    id: 'km-proverb',
    titleKm: 'សុភាសិត និងដំបូន្មានល្អ',
    titleEn: 'Khmer Proverbs & Wisdom',
    lang: 'km',
    recommendedSplit: 'line',
    text: [
      'ចេះពីរៀន មានពីរក។',
      'តក់ៗពេញបំពង់។',
      'សូវឱ្យខាត កុំឱ្យខូច។',
      'ធ្វើបុណ្យទាន់ខែភ្លឺ។',
      'រៀនមិនចេះចប់ ទ្រព្យមិនចេះអស់។',
      'សាមគ្គីជាកម្លាំង ដើម្បីឈានទៅរកជោគជ័យ។',
    ].join('\n'),
  },
  {
    id: 'km-words',
    titleKm: 'ហ្វឹកហាត់អានពាក្យតាមពណ៌',
    titleEn: 'Khmer Word Practice',
    lang: 'km',
    recommendedSplit: 'word',
    text: [
      'សាលារៀន គ្រូបង្រៀន សិស្សពូកែ សៀវភៅ ប៊ិច ខ្មៅដៃ',
      'កម្ពុជា ភ្នំពេញ សៀមរាប បាត់ដំបង កំពត កំពង់ចាម',
      'ក្រហម ខៀវ បៃតង លឿង ស្វាយ ទឹកក្រូច',
      'សេចក្តីព្យាយាម មិត្តភាព ការគោរព ភាពស្មោះត្រង់',
    ].join('\n'),
  },
  {
    id: 'en-together',
    titleKm: 'English: Reading Together',
    titleEn: 'English: Reading Together',
    lang: 'en',
    recommendedSplit: 'line',
    text: [
      'Good morning, class! Today we will read together by color.',
      'Look closely at the highlighted line and follow the steady beat.',
      'Every group takes a turn to speak clearly and confidently.',
      'Reading aloud builds fluency, rhythm, and joyful teamwork.',
      'When we practice every day, every student becomes a strong reader!',
    ].join('\n'),
  },
];

export interface StroopColorItem {
  id: string;
  nameKm: string;
  nameEn: string;
  hex: string;
  darkHex: string;
}

export const STROOP_COLORS: StroopColorItem[] = [
  { id: 'red', nameKm: 'ក្រហម', nameEn: 'RED', hex: '#DC2626', darkHex: '#F87171' },
  { id: 'blue', nameKm: 'ខៀវ', nameEn: 'BLUE', hex: '#2563EB', darkHex: '#60A5FA' },
  { id: 'green', nameKm: 'បៃតង', nameEn: 'GREEN', hex: '#16A34A', darkHex: '#4ADE80' },
  { id: 'yellow', nameKm: 'លឿង', nameEn: 'YELLOW', hex: '#CA8A04', darkHex: '#FACC15' },
  { id: 'purple', nameKm: 'ស្វាយ', nameEn: 'PURPLE', hex: '#7C3AED', darkHex: '#A78BFA' },
  { id: 'orange', nameKm: 'ទឹកក្រូច', nameEn: 'ORANGE', hex: '#EA580C', darkHex: '#FB923C' },
];
