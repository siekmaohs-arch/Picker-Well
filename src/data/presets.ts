import { ToolDefinition, ToolId, WheelEntry, WheelSettings, WheelTheme } from '../types/wheel';

export function createEntryId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function makeEntries(labels: string[]): WheelEntry[] {
  return labels.map((label) => ({
    id: createEntryId(),
    label,
    hidden: false,
    weight: 1,
  }));
}

/** Exact 3-column layout matching the Tools dropdown reference */
export const TOOL_DEFINITIONS: ToolDefinition[] = [
  // Column 1
  {
    id: 'picker',
    name: 'Picker Wheel',
    nameKm: 'កង់បង្វិលឈ្មោះ',
    description: 'Spin custom names, tasks, or classroom rosters.',
    descriptionKm: 'បង្វិលជ្រើសរើសឈ្មោះសិស្ស ឬបញ្ជីផ្ទាល់ខ្លួន។',
    column: 1,
  },
  {
    id: 'team',
    name: 'Team Picker Wheel',
    nameKm: 'កង់បង្វិលចែកក្រុម',
    description: 'Randomly divide people into balanced teams.',
    descriptionKm: 'ចែកសមាជិកជាក្រុមដោយចៃដន្យ។',
    column: 1,
  },
  {
    id: 'yesno',
    name: 'Yes No Picker Wheel',
    nameKm: 'កង់បង្វិល បាទ/ទេ',
    description: 'Quick Yes, No, or Maybe decision spinner.',
    descriptionKm: 'សម្រេចចិត្តរហ័ស បាទ / ទេ ឬ ប្រហែល។',
    column: 1,
  },
  {
    id: 'number',
    name: 'Number Picker Wheel',
    nameKm: 'កង់បង្វិលលេខ',
    description: 'Generate and spin custom number ranges.',
    descriptionKm: 'បង្កើត និងបង្វិលជ្រើសរើសលេខតាមចន្លោះ។',
    column: 1,
  },
  {
    id: 'letter',
    name: 'Letter Picker Wheel',
    nameKm: 'កង់បង្វិលអក្សរ',
    description: 'Spin English A–Z or Khmer consonants ក–អ.',
    descriptionKm: 'បង្វិលជ្រើសរើសអក្សរអង់គ្លេស A–Z ឬព្យញ្ជនៈខ្មែរ។',
    column: 1,
  },
  {
    id: 'country',
    name: 'Country Picker Wheel',
    nameKm: 'កង់បង្វិលប្រទេស',
    description: 'Pick random countries filtered by continent.',
    descriptionKm: 'ជ្រើសរើសឈ្មោះប្រទេសជុំវិញពិភពលោក។',
    column: 1,
  },

  // Column 2
  {
    id: 'state',
    name: 'State Picker Wheel',
    nameKm: 'កង់បង្វិលរដ្ឋ និងខេត្ត',
    description: 'Spin US States or all 25 Cambodian Provinces.',
    descriptionKm: 'បង្វិលរដ្ឋអាមេរិក ឬរាជធានី-ខេត្តទាំង២៥របស់កម្ពុជា។',
    column: 2,
  },
  {
    id: 'color',
    name: 'Color Picker Wheel',
    nameKm: 'កង់បង្វិលពណ៌',
    description: 'Spin curated palette swatches with HEX values.',
    descriptionKm: 'បង្វិលជ្រើសរើសពណ៌ និងកូដ HEX។',
    column: 2,
  },
  {
    id: 'image',
    name: 'Image Picker Wheel',
    nameKm: 'កង់បង្វិលរូបភាព',
    description: 'Upload your own photos or spin visual cards.',
    descriptionKm: 'បញ្ចូលរូបភាពផ្ទាល់ខ្លួនសម្រាប់បង្វិល។',
    column: 2,
  },
  {
    id: 'date',
    name: 'Date Picker Wheel',
    nameKm: 'កង់បង្វិលកាលបរិច្ឆេទ',
    description: 'Pick random dates, weekdays, or months.',
    descriptionKm: 'ជ្រើសរើសថ្ងៃ ខែ ឬចន្លោះកាលបរិច្ឆេទ។',
    column: 2,
  },
  {
    id: 'instagram',
    name: 'Instagram Comment Picker Wheel',
    nameKm: 'កង់បង្វិលជ្រើសរើសអ្នកឈ្នះ',
    description: 'Paste giveaway comments and pick a fair winner.',
    descriptionKm: 'បិទភ្ជាប់ឈ្មោះអ្នកខមិនដើម្បីចាប់រង្វាន់។',
    column: 2,
  },
  {
    id: 'mlb',
    name: 'MLB Picker Wheel',
    nameKm: 'កង់បង្វិលក្រុម MLB',
    description: 'Spin all 30 Major League Baseball teams.',
    descriptionKm: 'បង្វិលជ្រើសរើសក្រុមបេស្បល MLB ទាំង ៣០។',
    column: 2,
  },

  // Column 3
  {
    id: 'nba',
    name: 'NBA Picker Wheel',
    nameKm: 'កង់បង្វិលក្រុម NBA',
    description: 'Spin all 30 NBA basketball franchises.',
    descriptionKm: 'បង្វិលជ្រើសរើសក្រុមបាល់បោះ NBA ទាំង ៣០។',
    column: 3,
  },
  {
    id: 'nfl',
    name: 'NFL Picker Wheel',
    nameKm: 'កង់បង្វិលក្រុម NFL',
    description: 'Spin all 32 National Football League teams.',
    descriptionKm: 'បង្វិលជ្រើសរើសក្រុមបាល់ឱប NFL ទាំង ៣២។',
    column: 3,
  },
  {
    id: 'flag',
    name: 'Flag Quiz Picker Wheel',
    nameKm: 'កង់បង្វិលទាយទង់ជាតិ',
    description: 'Spin a flag and test your world geography score.',
    descriptionKm: 'បង្វិលទង់ជាតិ ហើយទាយឈ្មោះប្រទេស។',
    column: 3,
  },
  {
    id: 'truth',
    name: 'Truth or Dare Picker Wheel',
    nameKm: 'កង់បង្វិល ពិត ឬ ហ៊ាន',
    description: 'Fun Truth or Dare prompts for parties & class.',
    descriptionKm: 'សំណួរពិត និងលក្ខខណ្ឌហ៊ានសម្រាប់កម្សាន្ត។',
    column: 3,
  },
  {
    id: 'animal',
    name: 'Animal Picker Wheel',
    nameKm: 'កង់បង្វិលសត្វ',
    description: 'Random animals filtered by land, ocean, or sky.',
    descriptionKm: 'បង្វិលជ្រើសរើសឈ្មោះសត្វតាមប្រភេទ។',
    column: 3,
  },
  {
    id: 'fishing',
    name: 'Fishing Picker',
    nameKm: 'ស្ទូចត្រីជ្រើសឈ្មោះ',
    description: 'Cast a hook into an animated pond to catch random names.',
    descriptionKm: 'ស្ទូចត្រីជ្រើសរើសឈ្មោះសិស្សដោយចៃដន្យ ឬស្ទូចអូតូដល់អស់។',
    column: 3,
  },
  {
    id: 'reading',
    name: 'Color Reading',
    nameKm: 'អានតាមពណ៌',
    description: 'Color-coded classroom reading with auto-follow pacer & word game.',
    descriptionKm: 'អានអត្ថបទតាមពណ៌ កំណត់ល្បឿនអាន និងហ្គេមអានពាក្យពណ៌។',
    column: 3,
  },
  {
    id: 'timer',
    name: 'Stopwatch & Timer',
    nameKm: 'នាឡិកាកំណត់ម៉ោង',
    description: 'Count up stopwatch with laps and countdown timer with custom minutes.',
    descriptionKm: 'រាប់ឡើង និងរាប់ថយក្រោយ កំណត់នាទីបានតាមចិត្ត។',
    column: 3,
  },
  {
    id: 'menti',
    name: 'Menti Live Poll',
    nameKm: 'ស្ទង់មតិ Menti',
    description: 'Interactive live polls with QR code, word clouds, scales & real-time results.',
    descriptionKm: 'បង្កើតការស្ទង់មតិផ្ទាល់ មាន QR Code ពពកពាក្យ និងលទ្ធផល Real-time។',
    column: 3,
  },
  {
    id: 'kahoot',
    name: 'Kahoot! Quiz Studio',
    nameKm: 'ហ្គេមសំណួរ Kahoot',
    description: 'Khmer quiz studio with Discover, Study flashcards, Make editor, Play & Live PIN.',
    descriptionKm: 'បង្កើត ស្វែងរក រៀនប័ណ្ណពាក្យ និងលេងហ្គេមសំណួរផ្ទាល់ Offline & Live PIN។',
    column: 3,
  },
  {
    id: 'forms',
    name: 'Google Form (Exit Ticket)',
    nameKm: 'ទម្រង់ Google Form',
    description: 'Create Exit Tickets & surveys with QR Code, direct link, CSV export & live responses.',
    descriptionKm: 'បង្កើត Exit Ticket និងកម្រងសំណួរ មាន QR Code, Link ផ្ទាល់ខ្លួន និងទាញយក CSV។',
    column: 3,
  },
  {
    id: 'cards',
    name: 'Card Flip Game (Offline)',
    nameKm: 'ហ្គេមបើកសន្លឹកបៀរ',
    description: 'Flip playing cards to reveal names or play Memory Match pairs offline.',
    descriptionKm: 'ចុចបើកសន្លឹកបៀររើសឈ្មោះ ឬលេងផ្គូផ្គងបៀរ (Memory) ដោយមិនបាច់មានអ៊ីនធឺណិត។',
    column: 3,
  },
  {
    id: 'wayground',
    name: 'Wayground Learning Platform',
    nameKm: 'វេទិកា Wayground',
    description: 'Complete curriculum quiz & lesson platform with live codes, QR, flashcards, MathType & mastery reports.',
    descriptionKm: 'វេទិកាបង្រៀន និងសំណួរ Wayground ពេញលេញ មានកូដចូលរួម QR Flashcards MathType និងរបាយការណ៍។',
    column: 3,
  },
  {
    id: 'baamboozle',
    name: 'Baamboozle Team Game',
    nameKm: 'ហ្គេម Baamboozle',
    description: 'One-screen team trivia board with colorful numbered tiles, power-ups, scoreboards & MathType.',
    descriptionKm: 'ហ្គេមប្រកួតក្រុមលើអេក្រង់តែមួយ មានក្រឡាលេខចម្រុះពណ៌ Power-Ups តារាងពិន្ទុ និង MathType។',
    column: 3,
  },
];

export const WHEEL_THEMES: WheelTheme[] = [
  {
    id: 'classic',
    name: 'Classic Olive & Gold',
    colors: ['#245308', '#F7B917', '#959F36', '#FCEB8C'],
  },
  {
    id: 'vibrant',
    name: 'Classroom Brights',
    colors: ['#1D4ED8', '#F59E0B', '#059669', '#DC2626', '#7C3AED', '#0891B2'],
  },
  {
    id: 'ocean',
    name: 'Coastal Breeze',
    colors: ['#0F4C5C', '#3B8EA5', '#F4A261', '#E9C46A'],
  },
  {
    id: 'pastel',
    name: 'Soft Chalkboard',
    colors: ['#A7C957', '#F2CC8F', '#81B29A', '#E07A5F'],
  },
  {
    id: 'slate',
    name: 'Editorial Contrast',
    colors: ['#1E293B', '#475569', '#94A3B8', '#E2E8F0'],
  },
];

export const DEFAULT_SETTINGS: WheelSettings = {
  spinDuration: 5,
  soundPreset: 'classic',
  soundVolume: 0.75,
  confetti: true,
  autoHideWinner: false,
  mysteryMode: false,
  showSliceBorders: false,
  themeId: 'classic',
  customColors: ['#245308', '#F7B917', '#959F36', '#FCEB8C'],
  language: 'en',
};

/** Default "11 D" Khmer student roster matching the reference screenshot */
export const CLASS_11D_NAMES: string[] = [
  'រីម មករា',
  'ហ៊ា ភិរុណ',
  'និត្យ ផារិន',
  'យិន ស្រីកា',
  'លឹម សៀវលី',
  'សេង ពេជ្រ',
  'ម៉េង សុបញ្ញា',
  'បញ្ញា ឬទ្ធី',
  'វិរៈ ឧត្តម',
  'ស្រី សុភ័ក្រ',
  'ណារ៉ុង បញ្ញា',
  'ឃីម ស្រីលក្ខណ៍',
  'ដួង រតនៈ',
  'ប្រាក់ ហេង',
  'តាំង ឡាយផេង',
  'ទឹម ម៉េងស៊ាង',
  'ផន ភារុន',
  'ផេង រ៉េនហាវ',
  'ណាត នីតា',
  'ទិត គឹមហេង',
  'ថន វិច្ឆិកា',
  'ថា ចាន់ឌី',
  'ទិត សុផាន់ណា',
  'ទី សៀវឡាង',
  'គ្រឿន ស៊ីដានីត',
  'តាំង ឡាយហួយ',
  'ប៊ន បូរ៉ាវិត',
  'សុខា ពុទ្ធី',
];

export const CAMBODIA_PROVINCES: string[] = [
  'ភ្នំពេញ (Phnom Penh)',
  'បន្ទាយមានជ័យ',
  'បាត់ដំបង',
  'កំពង់ចាម',
  'កំពង់ឆ្នាំង',
  'កំពង់ស្ពឺ',
  'កំពង់ធំ',
  'កំពត',
  'កណ្តាល',
  'កោះកុង',
  'ក្រចេះ',
  'មណ្ឌលគិរី',
  'ព្រះវិហារ',
  'ព្រៃវែង',
  'ពោធិ៍សាត់',
  'រតនគិរី',
  'សៀមរាប',
  'ព្រះសីហនុ',
  'ស្ទឹងត្រែង',
  'ស្វាយរៀង',
  'តាកែវ',
  'ឧត្តរមានជ័យ',
  'កែប',
  'ប៉ៃលិន',
  'ត្បូងឃ្មុំ',
];

export const US_STATES: string[] = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut',
  'Delaware', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa',
  'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan',
  'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire',
  'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio',
  'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota',
  'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia',
  'Wisconsin', 'Wyoming',
];

export const KHMER_CONSONANTS: string[] = [
  'ក', 'ខ', 'គ', 'ឃ', 'ង',
  'ច', 'ឆ', 'ជ', 'ឈ', 'ញ',
  'ដ', 'ឋ', 'ឌ', 'ឍ', 'ណ',
  'ត', 'ថ', 'ទ', 'ធ', 'ន',
  'ប', 'ផ', 'ព', 'ភ', 'ម',
  'យ', 'រ', 'ល', 'វ', 'ស',
  'ហ', 'ឡ', 'អ',
];

export const COUNTRIES_DATA: { name: string; code: string; region: string }[] = [
  { name: 'Cambodia', code: 'KH', region: 'Asia' },
  { name: 'Japan', code: 'JP', region: 'Asia' },
  { name: 'Thailand', code: 'TH', region: 'Asia' },
  { name: 'Vietnam', code: 'VN', region: 'Asia' },
  { name: 'South Korea', code: 'KR', region: 'Asia' },
  { name: 'Singapore', code: 'SG', region: 'Asia' },
  { name: 'Malaysia', code: 'MY', region: 'Asia' },
  { name: 'Indonesia', code: 'ID', region: 'Asia' },
  { name: 'India', code: 'IN', region: 'Asia' },
  { name: 'France', code: 'FR', region: 'Europe' },
  { name: 'Germany', code: 'DE', region: 'Europe' },
  { name: 'Italy', code: 'IT', region: 'Europe' },
  { name: 'Spain', code: 'ES', region: 'Europe' },
  { name: 'United Kingdom', code: 'GB', region: 'Europe' },
  { name: 'Switzerland', code: 'CH', region: 'Europe' },
  { name: 'Sweden', code: 'SE', region: 'Europe' },
  { name: 'United States', code: 'US', region: 'Americas' },
  { name: 'Canada', code: 'CA', region: 'Americas' },
  { name: 'Brazil', code: 'BR', region: 'Americas' },
  { name: 'Mexico', code: 'MX', region: 'Americas' },
  { name: 'Argentina', code: 'AR', region: 'Americas' },
  { name: 'Australia', code: 'AU', region: 'Oceania' },
  { name: 'New Zealand', code: 'NZ', region: 'Oceania' },
  { name: 'Egypt', code: 'EG', region: 'Africa' },
  { name: 'Morocco', code: 'MA', region: 'Africa' },
  { name: 'South Africa', code: 'ZA', region: 'Africa' },
  { name: 'Kenya', code: 'KE', region: 'Africa' },
];

export const COLOR_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Forest Green', hex: '#245308' },
  { name: 'Marigold Gold', hex: '#F7B917' },
  { name: 'Crimson Red', hex: '#DC2626' },
  { name: 'Cobalt Blue', hex: '#2563EB' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Tangerine', hex: '#EA580C' },
  { name: 'Royal Purple', hex: '#7C3AED' },
  { name: 'Teal Cyan', hex: '#0891B2' },
  { name: 'Rose Pink', hex: '#E11D48' },
  { name: 'Amber', hex: '#D97706' },
  { name: 'Indigo', hex: '#4F46E5' },
  { name: 'Lime Olive', hex: '#65A30D' },
];

export const MLB_TEAMS: string[] = [
  'Arizona Diamondbacks', 'Atlanta Braves', 'Baltimore Orioles', 'Boston Red Sox',
  'Chicago Cubs', 'Chicago White Sox', 'Cincinnati Reds', 'Cleveland Guardians',
  'Colorado Rockies', 'Detroit Tigers', 'Houston Astros', 'Kansas City Royals',
  'Los Angeles Angels', 'Los Angeles Dodgers', 'Miami Marlins', 'Milwaukee Brewers',
  'Minnesota Twins', 'New York Mets', 'New York Yankees', 'Oakland Athletics',
  'Philadelphia Phillies', 'Pittsburgh Pirates', 'San Diego Padres', 'San Francisco Giants',
  'Seattle Mariners', 'St. Louis Cardinals', 'Tampa Bay Rays', 'Texas Rangers',
  'Toronto Blue Jays', 'Washington Nationals',
];

export const NBA_TEAMS: string[] = [
  'Atlanta Hawks', 'Boston Celtics', 'Brooklyn Nets', 'Charlotte Hornets',
  'Chicago Bulls', 'Cleveland Cavaliers', 'Dallas Mavericks', 'Denver Nuggets',
  'Detroit Pistons', 'Golden State Warriors', 'Houston Rockets', 'Indiana Pacers',
  'LA Clippers', 'Los Angeles Lakers', 'Memphis Grizzlies', 'Miami Heat',
  'Milwaukee Bucks', 'Minnesota Timberwolves', 'New Orleans Pelicans', 'New York Knicks',
  'Oklahoma City Thunder', 'Orlando Magic', 'Philadelphia 76ers', 'Phoenix Suns',
  'Portland Trail Blazers', 'Sacramento Kings', 'San Antonio Spurs', 'Toronto Raptors',
  'Utah Jazz', 'Washington Wizards',
];

export const NFL_TEAMS: string[] = [
  'Arizona Cardinals', 'Atlanta Falcons', 'Baltimore Ravens', 'Buffalo Bills',
  'Carolina Panthers', 'Chicago Bears', 'Cincinnati Bengals', 'Cleveland Browns',
  'Dallas Cowboys', 'Denver Broncos', 'Detroit Lions', 'Green Bay Packers',
  'Houston Texans', 'Indianapolis Colts', 'Jacksonville Jaguars', 'Kansas City Chiefs',
  'Las Vegas Raiders', 'Los Angeles Chargers', 'Los Angeles Rams', 'Miami Dolphins',
  'Minnesota Vikings', 'New England Patriots', 'New Orleans Saints', 'New York Giants',
  'New York Jets', 'Philadelphia Eagles', 'Pittsburgh Steelers', 'San Francisco 49ers',
  'Seattle Seahawks', 'Tampa Bay Buccaneers', 'Tennessee Titans', 'Washington Commanders',
];

export const TRUTH_PROMPTS: string[] = [
  'What is one skill you wish you could learn instantly?',
  'Who was your favorite teacher and why?',
  'What is the funniest thing that happened in class?',
  'If you could travel anywhere tomorrow, where would you go?',
  'What is a book or movie you have watched more than three times?',
  'What is your hidden talent that most people do not know?',
  'What food could you eat every single day?',
  'What is the bravest thing you have ever done?',
];

export const DARE_PROMPTS: string[] = [
  'Say a tongue twister three times fast!',
  'Do 10 jumping jacks right now.',
  'Sing the chorus of your favorite song.',
  'Compliment three people in the room.',
  'Speak without using the letter "A" for 20 seconds.',
  'Balance on one foot for 15 seconds.',
  'Draw an elephant in the air and have someone guess it.',
  'Give a 15-second motivational speech to the class.',
];

export const ANIMALS_DATA: { name: string; habitat: string }[] = [
  { name: 'Asian Elephant', habitat: 'Land' },
  { name: 'Bengal Tiger', habitat: 'Land' },
  { name: 'Giant Panda', habitat: 'Land' },
  { name: 'Kangaroo', habitat: 'Land' },
  { name: 'Giraffe', habitat: 'Land' },
  { name: 'Red Fox', habitat: 'Land' },
  { name: 'Blue Whale', habitat: 'Ocean' },
  { name: 'Bottlenose Dolphin', habitat: 'Ocean' },
  { name: 'Sea Turtle', habitat: 'Ocean' },
  { name: 'Octopus', habitat: 'Ocean' },
  { name: 'Emperor Penguin', habitat: 'Ocean' },
  { name: 'Golden Eagle', habitat: 'Sky' },
  { name: 'Barn Owl', habitat: 'Sky' },
  { name: 'Scarlet Macaw', habitat: 'Sky' },
  { name: 'Hummingbird', habitat: 'Sky' },
];

export const SAMPLE_IMAGE_CARDS: { label: string; emoji: string; bg: string }[] = [
  { label: 'Mountain Sunrise', emoji: '🏔️', bg: '#245308' },
  { label: 'Trophy Cup', emoji: '🏆', bg: '#F7B917' },
  { label: 'Rocket Launch', emoji: '🚀', bg: '#1D4ED8' },
  { label: 'Mystery Gift', emoji: '🎁', bg: '#DC2626' },
  { label: 'Golden Star', emoji: '⭐', bg: '#959F36' },
  { label: 'Books & Study', emoji: '📚', bg: '#0891B2' },
  { label: 'Music Note', emoji: '🎵', bg: '#7C3AED' },
  { label: 'Pizza Slice', emoji: '🍕', bg: '#EA580C' },
];

export function codeToFlagEmoji(code: string): string {
  return code
    .toUpperCase()
    .replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)));
}

export function getDefaultWheelForTool(toolId: ToolId): { title: string; entries: WheelEntry[] } {
  switch (toolId) {
    case 'picker':
      return {
        title: '11 D',
        entries: makeEntries(CLASS_11D_NAMES),
      };
    case 'team':
      return {
        title: 'Class 11 D — Teams',
        entries: makeEntries(CLASS_11D_NAMES.slice(0, 16)),
      };
    case 'yesno':
      return {
        title: 'Yes or No?',
        entries: [
          { id: createEntryId(), label: 'YES', color: '#245308' },
          { id: createEntryId(), label: 'NO', color: '#F7B917' },
          { id: createEntryId(), label: 'YES', color: '#959F36' },
          { id: createEntryId(), label: 'NO', color: '#FCEB8C' },
          { id: createEntryId(), label: 'YES', color: '#245308' },
          { id: createEntryId(), label: 'NO', color: '#F7B917' },
        ],
      };
    case 'number':
      return {
        title: 'Numbers 1 – 20',
        entries: makeEntries(Array.from({ length: 20 }, (_, i) => String(i + 1))),
      };
    case 'letter':
      return {
        title: 'English Alphabet A – Z',
        entries: makeEntries('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')),
      };
    case 'country':
      return {
        title: 'World Countries',
        entries: COUNTRIES_DATA.map((c) => ({
          id: createEntryId(),
          label: `${codeToFlagEmoji(c.code)} ${c.name}`,
          meta: { flagCode: c.code, category: c.region },
        })),
      };
    case 'state':
      return {
        title: 'រាជធានី-ខេត្ត កម្ពុជា (25 Provinces)',
        entries: makeEntries(CAMBODIA_PROVINCES),
      };
    case 'color':
      return {
        title: 'Color Palette',
        entries: COLOR_SWATCHES.map((c) => ({
          id: createEntryId(),
          label: c.name,
          color: c.hex,
          meta: { hex: c.hex },
        })),
      };
    case 'image':
      return {
        title: 'Image Spinner',
        entries: SAMPLE_IMAGE_CARDS.map((card) => ({
          id: createEntryId(),
          label: `${card.emoji} ${card.label}`,
          color: card.bg,
        })),
      };
    case 'date': {
      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      return {
        title: 'Days of the Week',
        entries: makeEntries(days),
      };
    }
    case 'instagram':
      return {
        title: 'Comment Giveaway',
        entries: makeEntries([
          '@sokha_p',
          '@dara_kem',
          '@vicheka_t',
          '@sreyka_yin',
          '@makara_r',
          '@nita_nat',
          '@pisey_ch',
          '@ratana_d',
        ]),
      };
    case 'mlb':
      return {
        title: 'MLB Teams (30)',
        entries: makeEntries(MLB_TEAMS),
      };
    case 'nba':
      return {
        title: 'NBA Teams (30)',
        entries: makeEntries(NBA_TEAMS),
      };
    case 'nfl':
      return {
        title: 'NFL Teams (32)',
        entries: makeEntries(NFL_TEAMS),
      };
    case 'flag':
      return {
        title: 'Flag Quiz Challenge',
        entries: COUNTRIES_DATA.slice(0, 16).map((c) => ({
          id: createEntryId(),
          label: codeToFlagEmoji(c.code),
          meta: { flagCode: c.code, answer: c.name, category: c.region },
        })),
      };
    case 'truth':
      return {
        title: 'Truth or Dare',
        entries: [
          ...TRUTH_PROMPTS.slice(0, 4).map((q) => ({
            id: createEntryId(),
            label: `Truth: ${q}`,
            meta: { category: 'Truth' },
          })),
          ...DARE_PROMPTS.slice(0, 4).map((d) => ({
            id: createEntryId(),
            label: `Dare: ${d}`,
            meta: { category: 'Dare' },
          })),
        ],
      };
    case 'animal':
      return {
        title: 'Animal Kingdom',
        entries: ANIMALS_DATA.map((a) => ({
          id: createEntryId(),
          label: a.name,
          meta: { category: a.habitat },
        })),
      };
    case 'fishing':
      return {
        title: '11 D — ស្ទូចត្រី',
        entries: makeEntries(CLASS_11D_NAMES),
      };
    case 'reading':
      return {
        title: 'អានតាមពណ៌ (Color Reading)',
        entries: makeEntries(CLASS_11D_NAMES),
      };
    case 'timer':
      return {
        title: 'នាឡិកាកំណត់ម៉ោង (Stopwatch)',
        entries: makeEntries(CLASS_11D_NAMES),
      };
    case 'menti':
      return {
        title: 'ស្ទង់មតិ Menti (Live Poll)',
        entries: makeEntries(CLASS_11D_NAMES),
      };
    case 'kahoot':
      return {
        title: 'ហ្គេមសំណួរ Kahoot!',
        entries: makeEntries(CLASS_11D_NAMES),
      };
    case 'forms':
      return {
        title: 'Exit Ticket',
        entries: makeEntries(CLASS_11D_NAMES),
      };
    case 'cards':
      return {
        title: 'ហ្គេមបើកសន្លឹកបៀរ (Offline)',
        entries: makeEntries(CLASS_11D_NAMES.slice(0, 7)),
      };
    case 'wayground':
      return {
        title: 'Wayground',
        entries: makeEntries(CLASS_11D_NAMES),
      };
    case 'baamboozle':
      return {
        title: 'Baamboozle',
        entries: makeEntries(CLASS_11D_NAMES),
      };
  }
}
