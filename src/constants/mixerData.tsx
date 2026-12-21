import React from 'react';
import { Platform, type TextStyle } from 'react-native';
import {
  Bell,
  Bird,
  BookOpen,
  Car,
  Cat,
  Clock,
  CloudLightning,
  CloudRain,
  Coffee,
  Compass,
  Disc3,
  Droplets,
  Fan,
  Feather,
  Flame,
  Hand,
  Headphones,
  Heart,
  Home,
  Keyboard,
  Moon,
  Pencil,
  Plane,
  Radio,
  Scissors,
  Snowflake,
  Sparkles,
  Trees,
  Volume2,
  Waves,
  Wind,
} from 'lucide-react-native';
import { EMPTY_MIX, type TrackId } from '../audio/mixerEngine';

export type MixState = Record<TrackId, number>;
export type ThemeId =
  | 'nebula'
  | 'violet'
  | 'pine'
  | 'twilight'
  | 'supernova'
  | 'arctic'
  | 'crimson'
  | 'matcha'
  | 'cyber'
  | 'obsidian'
  | 'sunset'
  | 'indigo'
  | 'jade'
  | 'amethyst'
  | 'copper';

export type SceneCategory = 'focus' | 'sleep' | 'nature' | 'lofi' | 'asmr' | 'custom';
export type BreakBehavior = 'duck' | 'pause' | 'keep';
export type SupporterTier = 'espresso' | 'latte' | 'studio';

export type AodStyleId =
  // 15 Free Defaults
  | 'minimal'
  | 'stacked'
  | 'retro_mono'
  | 'classic_serif'
  | 'ultra_thin'
  | 'split_card'
  | 'side_rail'
  | 'corner_bracket'
  | 'underline_glow'
  | 'outlined_num'
  | 'diagonal_split'
  | 'vertical_stack'
  | 'swiss_grid'
  | 'zen_circle'
  | 'roman_classic'
  // 15 Supporter Pro
  | 'neon_pulse'
  | 'cyber_matrix'
  | 'horizon_split'
  | 'halo_ring'
  | 'flip_desk'
  | 'astral_dot'
  | 'analog_minimal'
  | 'seven_seg'
  | 'radial_arc'
  | 'radar_sweep'
  | 'binary_led'
  | 'aurora_halo'
  | 'solar_eclipse'
  | 'kinetic_bars'
  | 'polar_clock';

export type AodFontId = 'sans' | 'mono' | 'serif' | 'condensed';

export interface AodConfig {
  styleId: AodStyleId;
  fontId: AodFontId;
  use24Hour: boolean;
  showSeconds: boolean;
  showDate: boolean;
  showSceneName: boolean;
  dimLevel: number;
  oledShift: boolean;
  accentTint: boolean;
}

export interface AodStylePreset {
  id: AodStyleId;
  name: string;
  subtitle: string;
  defaultFont: AodFontId;
  supporterOnly?: boolean;
}

export const DEFAULT_AOD_CONFIG: AodConfig = {
  styleId: 'minimal',
  fontId: 'sans',
  use24Hour: true,
  showSeconds: false,
  showDate: true,
  showSceneName: true,
  dimLevel: 0.44,
  oledShift: true,
  accentTint: false,
};

export const AOD_STYLES: AodStylePreset[] = [
  // 15 Free Default AOD Screens
  { id: 'minimal', name: 'Pure Minimal', subtitle: 'Clean OLED clock & 60s hairline', defaultFont: 'sans' },
  { id: 'stacked', name: 'Stacked Bold', subtitle: 'Vertical HH / MM with accent rail', defaultFont: 'condensed' },
  { id: 'retro_mono', name: 'Terminal Mono', subtitle: 'Fixed-width studio readout', defaultFont: 'mono' },
  { id: 'classic_serif', name: 'Editorial Serif', subtitle: 'Calm bedside serif with hairline', defaultFont: 'serif' },
  { id: 'ultra_thin', name: 'Airy Light', subtitle: 'Wide-tracked digits & dot separator', defaultFont: 'sans' },
  { id: 'split_card', name: 'Glass Pill', subtitle: 'Sleek hairline capsule frame', defaultFont: 'sans' },
  { id: 'side_rail', name: 'Studio Rail', subtitle: 'Side-mounted live progress bar', defaultFont: 'condensed' },
  { id: 'corner_bracket', name: 'Viewfinder', subtitle: 'Minimalist corner crop brackets', defaultFont: 'mono' },
  { id: 'underline_glow', name: 'Horizon Line', subtitle: 'Tapered accent bar beneath time', defaultFont: 'sans' },
  { id: 'outlined_num', name: 'Outline Wire', subtitle: 'Hollow OLED stroke-only numerals', defaultFont: 'condensed' },
  { id: 'diagonal_split', name: 'Diagonal Slash', subtitle: 'Angled accent divider between digits', defaultFont: 'sans' },
  { id: 'vertical_stack', name: 'Center Pillar', subtitle: 'Centered stacked hours & minutes', defaultFont: 'condensed' },
  { id: 'swiss_grid', name: 'Swiss Typo', subtitle: 'Precision hairline cross-grid', defaultFont: 'sans' },
  { id: 'zen_circle', name: 'Zen Ring', subtitle: 'Single whisper-thin circular halo', defaultFont: 'serif' },
  { id: 'roman_classic', name: 'Roman Hours', subtitle: 'Classic Roman hour with digital min', defaultFont: 'serif' },

  // 15 Supporter Pro AOD Screens
  { id: 'neon_pulse', name: 'Neon Glow', subtitle: 'Luminous digits & breathing frame', defaultFont: 'sans', supporterOnly: true },
  { id: 'cyber_matrix', name: 'Matrix Grid', subtitle: '5x7 LED dot-matrix telemetry', defaultFont: 'mono', supporterOnly: true },
  { id: 'horizon_split', name: 'Horizon Wave', subtitle: '13-bar live acoustic wave divider', defaultFont: 'condensed', supporterOnly: true },
  { id: 'halo_ring', name: 'Eclipse Halo', subtitle: '60-tick watch bezel & sweeping orb', defaultFont: 'sans', supporterOnly: true },
  { id: 'flip_desk', name: 'Retro Flip', subtitle: '3D mechanical split-flap tiles', defaultFont: 'condensed', supporterOnly: true },
  { id: 'astral_dot', name: 'Astral Orbit', subtitle: 'Dual celestial orbits & starfield', defaultFont: 'serif', supporterOnly: true },
  { id: 'analog_minimal', name: 'Bauhaus Dial', subtitle: 'Minimalist analog watch hands', defaultFont: 'sans', supporterOnly: true },
  { id: 'seven_seg', name: 'Retro 7-Seg', subtitle: 'Authentic 7-segment digital readout', defaultFont: 'mono', supporterOnly: true },
  { id: 'radial_arc', name: 'Chrono Arc', subtitle: 'Sweeping radial progress ring', defaultFont: 'sans', supporterOnly: true },
  { id: 'radar_sweep', name: 'Sonar Dial', subtitle: 'Concentric radar rings & marker', defaultFont: 'mono', supporterOnly: true },
  { id: 'binary_led', name: 'Binary Matrix', subtitle: 'BCD LED dot matrix & readout', defaultFont: 'mono', supporterOnly: true },
  { id: 'aurora_halo', name: 'Aurora Frame', subtitle: 'Dual-tone gradient OLED bezel', defaultFont: 'sans', supporterOnly: true },
  { id: 'solar_eclipse', name: 'Solar Eclipse', subtitle: 'Crescent corona crown above time', defaultFont: 'serif', supporterOnly: true },
  { id: 'kinetic_bars', name: 'Equalizer Deck', subtitle: 'Flanking live stereo wave bars', defaultFont: 'condensed', supporterOnly: true },
  { id: 'polar_clock', name: 'Polar Rings', subtitle: 'Triple concentric H / M / S arcs', defaultFont: 'sans', supporterOnly: true },
];

export const AOD_FONT_OPTIONS: {
  id: AodFontId;
  label: string;
  sample: string;
}[] = [
  { id: 'sans', label: 'Clean Sans', sample: '09:41' },
  { id: 'mono', label: 'Mono', sample: '09:41' },
  { id: 'serif', label: 'Serif', sample: '09:41' },
  { id: 'condensed', label: 'Tight Bold', sample: '09:41' },
];

export function getAodFontStyle(fontId: AodFontId) {
  switch (fontId) {
    case 'mono':
      return {
        fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
        letterSpacing: -1.5,
      };
    case 'serif':
      return {
        fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
        letterSpacing: -1,
      };
    case 'condensed':
      return {
        fontWeight: '800' as const,
        letterSpacing: -4.5,
      };
    case 'sans':
    default:
      return {
        fontWeight: '400' as const,
        letterSpacing: -3,
      };
  }
}

export interface Preset {
  id: string;
  name: string;
  tag: string;
  category: SceneCategory;
  mix: MixState;
  builtIn?: boolean;
  supporterOnly?: boolean;
}

export interface UserPrefs {
  name: string;
  theme: ThemeId;
  mixWithOthers: boolean;
  hapticsEnabled?: boolean;
  autoAodOnCharge?: boolean;
  fadeOutSec: 5 | 10 | 30;
  breakBehavior: BreakBehavior;
  startupPresetId: string;
  hasOnboarded: boolean;
  supporterTier: SupporterTier | null;
  aod?: AodConfig;
}

export interface ThemePalette {
  id: ThemeId;
  label: string;
  accent: string;
  bg: string;
  card: string;
  dock: string;
  supporterOnly?: boolean;
}

export const DEFAULT_PREFS: UserPrefs = {
  name: '',
  theme: 'nebula',
  mixWithOthers: false,
  hapticsEnabled: true,
  autoAodOnCharge: false,
  fadeOutSec: 10,
  breakBehavior: 'duck',
  startupPresetId: 'nebula-drift',
  hasOnboarded: false,
  supporterTier: null,
  aod: DEFAULT_AOD_CONFIG,
};

const SUPPORTER_CODE_MAP: Record<string, SupporterTier> = {
  'NEBULA-ESPRESSO': 'espresso',
  'NEBULA-LATTE': 'latte',
  'NEBULA-STUDIO': 'studio',
  'NEBULA-VIP': 'studio',
  'NEBULA-ADMIN': 'studio',
};

export function validateSupporterCode(raw: string): SupporterTier | null {
  const normalized = raw.trim().toUpperCase().replace(/\s+/g, '');
  return SUPPORTER_CODE_MAP[normalized] ?? null;
}

export const THEMES: Record<ThemeId, ThemePalette> = {
  // 4 Free Standard Themes
  nebula: {
    id: 'nebula',
    label: 'Warm Amber',
    accent: '#F5A665',
    bg: '#0D0D0F',
    card: '#161619',
    dock: '#1F1F23',
  },
  violet: {
    id: 'violet',
    label: 'Cosmic Violet',
    accent: '#A78BFA',
    bg: '#09090E',
    card: '#13131C',
    dock: '#1B1B27',
  },
  pine: {
    id: 'pine',
    label: 'Deep Pine',
    accent: '#34D399',
    bg: '#080C0B',
    card: '#111816',
    dock: '#18221F',
  },
  twilight: {
    id: 'twilight',
    label: 'Rose Dusk',
    accent: '#F472B6',
    bg: '#0E090C',
    card: '#181115',
    dock: '#22181E',
  },

  // 11 Paid Supporter-Only Themes
  supernova: {
    id: 'supernova',
    label: 'Supernova Gold',
    accent: '#FACC15',
    bg: '#08080A',
    card: '#141316',
    dock: '#1E1D21',
    supporterOnly: true,
  },
  arctic: {
    id: 'arctic',
    label: 'Arctic Frost',
    accent: '#38BDF8',
    bg: '#070B10',
    card: '#101720',
    dock: '#18222F',
    supporterOnly: true,
  },
  crimson: {
    id: 'crimson',
    label: 'Crimson Eclipse',
    accent: '#FB7185',
    bg: '#0F080A',
    card: '#1A1013',
    dock: '#25171B',
    supporterOnly: true,
  },
  matcha: {
    id: 'matcha',
    label: 'Zen Matcha',
    accent: '#A3E635',
    bg: '#090C07',
    card: '#131810',
    dock: '#1C2317',
    supporterOnly: true,
  },
  cyber: {
    id: 'cyber',
    label: 'Cyber Cyan',
    accent: '#22D3EE',
    bg: '#060B0E',
    card: '#0E161B',
    dock: '#162229',
    supporterOnly: true,
  },
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian Mono',
    accent: '#E4E4E7',
    bg: '#050506',
    card: '#111113',
    dock: '#1B1B1E',
    supporterOnly: true,
  },
  sunset: {
    id: 'sunset',
    label: 'Solar Flare',
    accent: '#FB923C',
    bg: '#0F0A07',
    card: '#1B130E',
    dock: '#261C15',
    supporterOnly: true,
  },
  indigo: {
    id: 'indigo',
    label: 'Midnight Indigo',
    accent: '#818CF8',
    bg: '#070812',
    card: '#101222',
    dock: '#191C32',
    supporterOnly: true,
  },
  jade: {
    id: 'jade',
    label: 'Emerald Mist',
    accent: '#2DD4BF',
    bg: '#070D0C',
    card: '#101A19',
    dock: '#182624',
    supporterOnly: true,
  },
  amethyst: {
    id: 'amethyst',
    label: 'Velvet Plum',
    accent: '#C084FC',
    bg: '#0C0810',
    card: '#17101F',
    dock: '#22182D',
    supporterOnly: true,
  },
  copper: {
    id: 'copper',
    label: 'Warm Copper',
    accent: '#D97706',
    bg: '#0C0907',
    card: '#18130F',
    dock: '#231C16',
    supporterOnly: true,
  },
};

export const BUILT_IN_PRESETS: Preset[] = [
  {
    id: 'nebula-drift',
    name: 'Nebula Drift',
    tag: 'Rain + Thunder + Brown',
    category: 'focus',
    builtIn: true,
    mix: { ...EMPTY_MIX, rain: 0.55, thunder: 0.25, brown: 0.35 },
  },
  {
    id: 'deep-work',
    name: 'Deep Work',
    tag: 'Rain + Brown',
    category: 'focus',
    builtIn: true,
    mix: { ...EMPTY_MIX, rain: 0.6, brown: 0.35 },
  },
  {
    id: 'rainy-cafe',
    name: 'Rainy Café',
    tag: 'Rain + Café',
    category: 'focus',
    builtIn: true,
    mix: { ...EMPTY_MIX, rain: 0.5, cafe: 0.45, brown: 0.1 },
  },
  {
    id: 'night-express',
    name: 'Night Express',
    tag: 'Train + Rain',
    category: 'focus',
    builtIn: true,
    mix: { ...EMPTY_MIX, train: 0.6, rain_roof: 0.45 },
  },
  {
    id: 'stormy-night',
    name: 'Stormy Night',
    tag: 'Heavy Rain + Thunder',
    category: 'nature',
    builtIn: true,
    mix: { ...EMPTY_MIX, heavy_rain: 0.6, thunder: 0.55, wind: 0.3 },
  },
  {
    id: 'ocean-breeze',
    name: 'Ocean Breeze',
    tag: 'Waves + Wind Chimes',
    category: 'nature',
    builtIn: true,
    mix: { ...EMPTY_MIX, ocean_waves: 0.65, wind_chimes: 0.3 },
  },
  {
    id: 'morning-woods',
    name: 'Morning Woods',
    tag: 'Birds + Stream',
    category: 'nature',
    builtIn: true,
    mix: { ...EMPTY_MIX, birds: 0.6, forest_stream: 0.45 },
  },
  {
    id: 'lofi-study',
    name: 'Lo-Fi Study',
    tag: 'Vinyl + Café',
    category: 'lofi',
    builtIn: true,
    mix: { ...EMPTY_MIX, vinyl: 0.5, rain: 0.35, cafe: 0.4 },
  },
  {
    id: 'cozy-hearth',
    name: 'Cozy Hearth',
    tag: 'Fire + Vinyl',
    category: 'lofi',
    builtIn: true,
    mix: { ...EMPTY_MIX, fireplace: 0.72, rain: 0.3, vinyl: 0.25 },
  },
  {
    id: 'sleep-drift',
    name: 'Sleep Drift',
    tag: 'Black Noise + Space',
    category: 'sleep',
    builtIn: true,
    mix: { ...EMPTY_MIX, black: 0.55, space_drone: 0.4, wind: 0.2 },
  },
  // Curated Supporter ASMR Scenes
  {
    id: 'asmr-creamy-desk',
    name: 'Creamy Desk',
    tag: 'Keys + Pencil + Rain',
    category: 'asmr',
    builtIn: true,
    supporterOnly: true,
    mix: { ...EMPTY_MIX, asmr_keyboard: 0.55, asmr_pencil: 0.35, asmr_rain_glass: 0.3 },
  },
  {
    id: 'asmr-quiet-library',
    name: 'Quiet Library',
    tag: 'Pages + Watch + Paper',
    category: 'asmr',
    builtIn: true,
    supporterOnly: true,
    mix: { ...EMPTY_MIX, asmr_page_turn: 0.55, asmr_clock_tick: 0.3, asmr_crinkle: 0.35 },
  },
  {
    id: 'asmr-cozy-cat',
    name: 'Cozy Cat Nap',
    tag: 'Purr + Linen + Rain',
    category: 'asmr',
    builtIn: true,
    supporterOnly: true,
    mix: { ...EMPTY_MIX, asmr_purr: 0.65, asmr_fabric_rub: 0.35, asmr_rain_glass: 0.25 },
  },
  {
    id: 'asmr-tingle-spa',
    name: 'Tingle Spa',
    tag: 'Brushing + Air + Rumble',
    category: 'asmr',
    builtIn: true,
    supporterOnly: true,
    mix: { ...EMPTY_MIX, asmr_brushing: 0.55, asmr_whisper_wind: 0.4, asmr_ear_massage: 0.45 },
  },
  {
    id: 'asmr-vintage-study',
    name: 'Vintage Study',
    tag: 'Typewriter + Crackle + Ice',
    category: 'asmr',
    builtIn: true,
    supporterOnly: true,
    mix: { ...EMPTY_MIX, asmr_typewriter: 0.5, asmr_vinyl_crackle: 0.4, asmr_ice_clink: 0.25 },
  },
  {
    id: 'asmr-zen-taps',
    name: 'Zen Taps',
    tag: 'Bamboo + Water + Glass',
    category: 'asmr',
    builtIn: true,
    supporterOnly: true,
    mix: { ...EMPTY_MIX, asmr_bamboo: 0.5, asmr_water_pour: 0.45, asmr_glass_tapping: 0.35 },
  },
  {
    id: 'asmr-close-tingles',
    name: 'Close Tingles',
    tag: 'Kisses + Mouth + Ear Air',
    category: 'asmr',
    builtIn: true,
    supporterOnly: true,
    mix: {
      ...EMPTY_MIX,
      asmr_mouth_sounds: 0.5,
      asmr_kisses: 0.4,
      asmr_ear_blowing: 0.45,
    },
  },
  {
    id: 'asmr-ear-melt',
    name: 'Ear Melt',
    tag: 'Licking + Breath + Whispers',
    category: 'asmr',
    builtIn: true,
    supporterOnly: true,
    mix: {
      ...EMPTY_MIX,
      asmr_slow_licking: 0.55,
      asmr_soft_breathing: 0.4,
      asmr_inaudible_whisper: 0.35,
    },
  },
  {
    id: 'asmr-velvet-kisses',
    name: 'Velvet Kisses',
    tag: 'Kisses + Wet Mouth + Air',
    category: 'asmr',
    builtIn: true,
    supporterOnly: true,
    mix: {
      ...EMPTY_MIX,
      asmr_wet_kisses: 0.5,
      asmr_wet_mouth: 0.4,
      asmr_ear_blowing: 0.35,
    },
  },
];

export function normalizeMix(partial?: Partial<MixState>): MixState {
  return { ...EMPTY_MIX, ...(partial ?? {}) };
}

export function mixesMatch(a: MixState, b: MixState) {
  const keys = new Set<TrackId>([
    ...(Object.keys(EMPTY_MIX) as TrackId[]),
    ...(Object.keys(a) as TrackId[]),
    ...(Object.keys(b) as TrackId[]),
  ]);
  for (const k of keys) {
    if (Math.abs((a[k] ?? 0) - (b[k] ?? 0)) >= 0.025) return false;
  }
  return true;
}

export function formatTime(totalSec: number) {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getGreeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Late night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export const FONTS = {
  regular: 'Montserrat_400Regular',
  medium: 'Montserrat_500Medium',
  semiBold: 'Montserrat_600SemiBold',
  bold: 'Montserrat_700Bold',
  extraBold: 'Montserrat_800ExtraBold',
} as const;

export type FontWeightKey = keyof typeof FONTS;

export const TYPOGRAPHY = {
  display: {
    fontFamily: FONTS.extraBold,
    fontSize: 56,
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
  },
  h1: {
    fontFamily: FONTS.bold,
    fontSize: 28,
    letterSpacing: -0.6,
  },
  h2: {
    fontFamily: FONTS.bold,
    fontSize: 22,
    letterSpacing: -0.4,
  },
  h3: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    letterSpacing: -0.2,
  },
  eyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  body: {
    fontFamily: FONTS.medium,
    fontSize: 13,
  },
  caption: {
    fontFamily: FONTS.regular,
    fontSize: 12,
  },
  numeric: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
} satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof TYPOGRAPHY;

export function renderTrackIcon(id: TrackId, color: string, size = 20) {
  switch (id) {
    case 'rain':
    case 'heavy_rain':
    case 'asmr_rain_glass':
      return <CloudRain size={size} color={color} strokeWidth={2} />;
    case 'rain_tent':
    case 'rain_roof':
      return <Home size={size} color={color} strokeWidth={2} />;
    case 'thunder':
      return <CloudLightning size={size} color={color} strokeWidth={2} />;
    case 'cafe':
      return <Coffee size={size} color={color} strokeWidth={2} />;
    case 'brown':
    case 'white':
    case 'pink':
    case 'green':
      return <Radio size={size} color={color} strokeWidth={2} />;
    case 'black':
    case 'space_drone':
      return <Moon size={size} color={color} strokeWidth={2} />;
    case 'fireplace':
    case 'campfire':
      return <Flame size={size} color={color} strokeWidth={2} />;
    case 'wind':
    case 'asmr_whisper_wind':
    case 'asmr_ear_blowing':
    case 'asmr_soft_breathing':
      return <Wind size={size} color={color} strokeWidth={2} />;
    case 'birds':
      return <Bird size={size} color={color} strokeWidth={2} />;
    case 'vinyl':
    case 'asmr_vinyl_crackle':
      return <Disc3 size={size} color={color} strokeWidth={2} />;
    case 'ocean_waves':
    case 'waterfall':
      return <Waves size={size} color={color} strokeWidth={2} />;
    case 'forest_stream':
    case 'asmr_bubbles':
    case 'asmr_water_pour':
    case 'asmr_wet_mouth':
      return <Droplets size={size} color={color} strokeWidth={2} />;
    case 'crickets':
    case 'frogs':
    case 'asmr_bamboo':
      return <Trees size={size} color={color} strokeWidth={2} />;
    case 'snowstorm':
    case 'asmr_ice_clink':
      return <Snowflake size={size} color={color} strokeWidth={2} />;
    case 'train':
      return <Compass size={size} color={color} strokeWidth={2} />;
    case 'airplane':
      return <Plane size={size} color={color} strokeWidth={2} />;
    case 'car_ride':
      return <Car size={size} color={color} strokeWidth={2} />;
    case 'fan':
      return <Fan size={size} color={color} strokeWidth={2} />;
    case 'singing_bowl':
    case 'wind_chimes':
      return <Bell size={size} color={color} strokeWidth={2} />;
    case 'heartbeat':
    case 'asmr_kisses':
    case 'asmr_wet_kisses':
    case 'asmr_cheek_kisses':
      return <Heart size={size} color={color} strokeWidth={2} />;
    case 'asmr_keyboard':
    case 'asmr_typewriter':
      return <Keyboard size={size} color={color} strokeWidth={2} />;
    case 'asmr_pencil':
    case 'asmr_chalk':
      return <Pencil size={size} color={color} strokeWidth={2} />;
    case 'asmr_purr':
      return <Cat size={size} color={color} strokeWidth={2} />;
    case 'asmr_tapping':
    case 'asmr_glass_tapping':
      return <Hand size={size} color={color} strokeWidth={2} />;
    case 'asmr_page_turn':
    case 'asmr_crinkle':
      return <BookOpen size={size} color={color} strokeWidth={2} />;
    case 'asmr_brushing':
    case 'asmr_fabric_rub':
      return <Feather size={size} color={color} strokeWidth={2} />;
    case 'asmr_scissors':
      return <Scissors size={size} color={color} strokeWidth={2} />;
    case 'asmr_clock_tick':
      return <Clock size={size} color={color} strokeWidth={2} />;
    case 'asmr_sand':
    case 'asmr_tongue_click':
    case 'asmr_lip_smack':
      return <Sparkles size={size} color={color} strokeWidth={2} />;
    case 'asmr_ear_massage':
    case 'asmr_ear_licking':
    case 'asmr_slow_licking':
    case 'asmr_mouth_sounds':
    case 'asmr_inaudible_whisper':
      return <Headphones size={size} color={color} strokeWidth={2} />;
    default:
      return <Volume2 size={size} color={color} strokeWidth={2} />;
  }
}