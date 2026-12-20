import { Image, Platform } from 'react-native';
import { Asset } from 'expo-asset';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioSource,
} from 'expo-audio';

const isExpoGo =
  Constants.appOwnership === 'expo' ||
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export type TrackCategory = 'ambient' | 'asmr';

export type TrackId =
  // 8 Original Ambient
  | 'rain'
  | 'thunder'
  | 'cafe'
  | 'brown'
  | 'fireplace'
  | 'wind'
  | 'birds'
  | 'vinyl'
  // 22 New Ambient
  | 'white'
  | 'pink'
  | 'green'
  | 'black'
  | 'heavy_rain'
  | 'rain_tent'
  | 'rain_roof'
  | 'ocean_waves'
  | 'forest_stream'
  | 'waterfall'
  | 'crickets'
  | 'frogs'
  | 'campfire'
  | 'snowstorm'
  | 'train'
  | 'airplane'
  | 'car_ride'
  | 'fan'
  | 'space_drone'
  | 'singing_bowl'
  | 'wind_chimes'
  | 'heartbeat'
  // 34 Supporter ASMR (22 Original + 12 Mouth/Kiss/Licking)
  | 'asmr_keyboard'
  | 'asmr_pencil'
  | 'asmr_purr'
  | 'asmr_tapping'
  | 'asmr_glass_tapping'
  | 'asmr_page_turn'
  | 'asmr_brushing'
  | 'asmr_rain_glass'
  | 'asmr_bubbles'
  | 'asmr_water_pour'
  | 'asmr_scissors'
  | 'asmr_crinkle'
  | 'asmr_clock_tick'
  | 'asmr_vinyl_crackle'
  | 'asmr_ice_clink'
  | 'asmr_chalk'
  | 'asmr_fabric_rub'
  | 'asmr_whisper_wind'
  | 'asmr_typewriter'
  | 'asmr_sand'
  | 'asmr_bamboo'
  | 'asmr_ear_massage'
  | 'asmr_mouth_sounds'
  | 'asmr_ear_licking'
  | 'asmr_kisses'
  | 'asmr_tongue_click'
  | 'asmr_lip_smack'
  | 'asmr_ear_blowing'
  | 'asmr_slow_licking'
  | 'asmr_wet_kisses'
  | 'asmr_cheek_kisses'
  | 'asmr_inaudible_whisper'
  | 'asmr_wet_mouth'
  | 'asmr_soft_breathing'
  // User-uploaded custom audio tracks
  | `custom_${string}`;

export interface TrackMeta {
  id: TrackId;
  name: string;
  subtitle: string;
  accent: string;
  category: TrackCategory;
  supporterOnly?: boolean;
  isCustom?: boolean;
  source: AudioSource;
}

export const TRACKS: TrackMeta[] = [
  // 30 Free Ambient Tracks
  {
    id: 'rain',
    name: 'Soft Rain',
    subtitle: 'Steady rainfall on glass',
    accent: '#38bdf8',
    category: 'ambient',
    source: require('../../assets/sounds/rain.m4a'),
  },
  {
    id: 'thunder',
    name: 'Distant Thunder',
    subtitle: 'Low rolling storm rumble',
    accent: '#a78bfa',
    category: 'ambient',
    source: require('../../assets/sounds/thunder.m4a'),
  },
  {
    id: 'cafe',
    name: 'Café Chatter',
    subtitle: 'Distant warm room hum',
    accent: '#34d399',
    category: 'ambient',
    source: require('../../assets/sounds/cafe.m4a'),
  },
  {
    id: 'brown',
    name: 'Brown Noise',
    subtitle: 'Deep low-end focus rumble',
    accent: '#f59e0b',
    category: 'ambient',
    source: require('../../assets/sounds/brown.m4a'),
  },
  {
    id: 'white',
    name: 'White Noise',
    subtitle: 'Crisp full-spectrum mask',
    accent: '#e4e4e7',
    category: 'ambient',
    source: require('../../assets/sounds/white.m4a'),
  },
  {
    id: 'pink',
    name: 'Pink Noise',
    subtitle: 'Balanced warm acoustic bed',
    accent: '#f472b6',
    category: 'ambient',
    source: require('../../assets/sounds/pink.m4a'),
  },
  {
    id: 'green',
    name: 'Green Noise',
    subtitle: 'Mid-range nature frequency',
    accent: '#4ade80',
    category: 'ambient',
    source: require('../../assets/sounds/green.m4a'),
  },
  {
    id: 'black',
    name: 'Black Noise',
    subtitle: 'Ultra-deep abyssal void hum',
    accent: '#818cf8',
    category: 'ambient',
    source: require('../../assets/sounds/black.m4a'),
  },
  {
    id: 'fireplace',
    name: 'Fireplace',
    subtitle: 'Warm hearth & soft crackle',
    accent: '#fb7185',
    category: 'ambient',
    source: require('../../assets/sounds/fireplace.m4a'),
  },
  {
    id: 'wind',
    name: 'Night Wind',
    subtitle: 'Slow-breathing cool breeze',
    accent: '#2dd4bf',
    category: 'ambient',
    source: require('../../assets/sounds/wind.m4a'),
  },
  {
    id: 'birds',
    name: 'Forest Birds',
    subtitle: 'Quiet morning canopy chirps',
    accent: '#a3e635',
    category: 'ambient',
    source: require('../../assets/sounds/birds.m4a'),
  },
  {
    id: 'vinyl',
    name: 'Lo-Fi Vinyl',
    subtitle: 'Warm analog hiss & crackle',
    accent: '#fb923c',
    category: 'ambient',
    source: require('../../assets/sounds/vinyl.m4a'),
  },
  {
    id: 'heavy_rain',
    name: 'Heavy Downpour',
    subtitle: 'Dense pouring rainstorm',
    accent: '#0ea5e9',
    category: 'ambient',
    source: require('../../assets/sounds/heavy_rain.m4a'),
  },
  {
    id: 'rain_tent',
    name: 'Rain on Tent',
    subtitle: 'Cozy drops on taut canvas',
    accent: '#38bdf8',
    category: 'ambient',
    source: require('../../assets/sounds/rain_tent.m4a'),
  },
  {
    id: 'rain_roof',
    name: 'Rain on Roof',
    subtitle: 'Muffled attic rain patter',
    accent: '#60a5fa',
    category: 'ambient',
    source: require('../../assets/sounds/rain_roof.m4a'),
  },
  {
    id: 'ocean_waves',
    name: 'Ocean Waves',
    subtitle: 'Rolling coastal surf',
    accent: '#22d3ee',
    category: 'ambient',
    source: require('../../assets/sounds/ocean_waves.m4a'),
  },
  {
    id: 'forest_stream',
    name: 'Forest Stream',
    subtitle: 'Babbling woodland creek',
    accent: '#2dd4bf',
    category: 'ambient',
    source: require('../../assets/sounds/forest_stream.m4a'),
  },
  {
    id: 'waterfall',
    name: 'Waterfall',
    subtitle: 'Steady rushing cascade',
    accent: '#06b6d4',
    category: 'ambient',
    source: require('../../assets/sounds/waterfall.m4a'),
  },
  {
    id: 'crickets',
    name: 'Night Crickets',
    subtitle: 'Warm summer dusk chorus',
    accent: '#84cc16',
    category: 'ambient',
    source: require('../../assets/sounds/crickets.m4a'),
  },
  {
    id: 'frogs',
    name: 'Pond Frogs',
    subtitle: 'Distant evening wetlands',
    accent: '#22c55e',
    category: 'ambient',
    source: require('../../assets/sounds/frogs.m4a'),
  },
  {
    id: 'campfire',
    name: 'Campfire',
    subtitle: 'Outdoor wood fire & pops',
    accent: '#f97316',
    category: 'ambient',
    source: require('../../assets/sounds/campfire.m4a'),
  },
  {
    id: 'snowstorm',
    name: 'Arctic Blizzard',
    subtitle: 'Howling winter snow wind',
    accent: '#bae6fd',
    category: 'ambient',
    source: require('../../assets/sounds/snowstorm.m4a'),
  },
  {
    id: 'train',
    name: 'Night Train',
    subtitle: 'Rhythmic rail cabin hum',
    accent: '#f59e0b',
    category: 'ambient',
    source: require('../../assets/sounds/train.m4a'),
  },
  {
    id: 'airplane',
    name: 'Airplane Cabin',
    subtitle: 'Smooth cruising jet drone',
    accent: '#94a3b8',
    category: 'ambient',
    source: require('../../assets/sounds/airplane.m4a'),
  },
  {
    id: 'car_ride',
    name: 'Midnight Drive',
    subtitle: 'Low highway engine purr',
    accent: '#6366f1',
    category: 'ambient',
    source: require('../../assets/sounds/car_ride.m4a'),
  },
  {
    id: 'fan',
    name: 'Box Fan',
    subtitle: 'Steady bedroom airflow',
    accent: '#cbd5e1',
    category: 'ambient',
    source: require('../../assets/sounds/fan.m4a'),
  },
  {
    id: 'space_drone',
    name: 'Deep Space',
    subtitle: 'Ethereal cosmic ambient pad',
    accent: '#c084fc',
    category: 'ambient',
    source: require('../../assets/sounds/space_drone.m4a'),
  },
  {
    id: 'singing_bowl',
    name: 'Singing Bowl',
    subtitle: 'Resonant Tibetan meditation',
    accent: '#facc15',
    category: 'ambient',
    source: require('../../assets/sounds/singing_bowl.m4a'),
  },
  {
    id: 'wind_chimes',
    name: 'Wind Chimes',
    subtitle: 'Delicate porch chime notes',
    accent: '#67e8f9',
    category: 'ambient',
    source: require('../../assets/sounds/wind_chimes.m4a'),
  },
  {
    id: 'heartbeat',
    name: 'Calm Heartbeat',
    subtitle: 'Grounding 60 BPM pulse',
    accent: '#fb7185',
    category: 'ambient',
    source: require('../../assets/sounds/heartbeat.m4a'),
  },

  // 34 Supporter-Only ASMR Tracks
  {
    id: 'asmr_keyboard',
    name: 'Creamy Keys',
    subtitle: 'Soft mechanical keystrokes',
    accent: '#f472b6',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_keyboard.m4a'),
  },
  {
    id: 'asmr_pencil',
    name: 'Pencil & Paper',
    subtitle: 'Gentle graphite writing',
    accent: '#facc15',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_pencil.m4a'),
  },
  {
    id: 'asmr_purr',
    name: 'Cat Purring',
    subtitle: 'Warm low-frequency rumble',
    accent: '#c084fc',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_purr.m4a'),
  },
  {
    id: 'asmr_tapping',
    name: 'Wood Tapping',
    subtitle: 'Calm rhythmic wood taps',
    accent: '#22d3ee',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_tapping.m4a'),
  },
  {
    id: 'asmr_glass_tapping',
    name: 'Glass Tapping',
    subtitle: 'Delicate crystal finger taps',
    accent: '#67e8f9',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_glass_tapping.m4a'),
  },
  {
    id: 'asmr_page_turn',
    name: 'Page Turning',
    subtitle: 'Slow crisp book pages',
    accent: '#fde047',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_page_turn.m4a'),
  },
  {
    id: 'asmr_brushing',
    name: 'Mic Brushing',
    subtitle: 'Soft sweeping bristle waves',
    accent: '#f9a8d4',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_brushing.m4a'),
  },
  {
    id: 'asmr_rain_glass',
    name: 'Close Raindrops',
    subtitle: 'Intimate drops on window',
    accent: '#38bdf8',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_rain_glass.m4a'),
  },
  {
    id: 'asmr_bubbles',
    name: 'Fizz Bubbles',
    subtitle: 'Tiny effervescent pops',
    accent: '#2dd4bf',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_bubbles.m4a'),
  },
  {
    id: 'asmr_water_pour',
    name: 'Water Pouring',
    subtitle: 'Gentle glass pouring flow',
    accent: '#0ea5e9',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_water_pour.m4a'),
  },
  {
    id: 'asmr_scissors',
    name: 'Soft Scissors',
    subtitle: 'Calm rhythmic air snips',
    accent: '#cbd5e1',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_scissors.m4a'),
  },
  {
    id: 'asmr_crinkle',
    name: 'Paper Crinkle',
    subtitle: 'Tactile parchment rustle',
    accent: '#fbbf24',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_crinkle.m4a'),
  },
  {
    id: 'asmr_clock_tick',
    name: 'Watch Tick',
    subtitle: 'Precise mechanical tick-tock',
    accent: '#f59e0b',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_clock_tick.m4a'),
  },
  {
    id: 'asmr_vinyl_crackle',
    name: 'Close Crackle',
    subtitle: 'Pure intimate dust pops',
    accent: '#fb923c',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_vinyl_crackle.m4a'),
  },
  {
    id: 'asmr_ice_clink',
    name: 'Ice Clinking',
    subtitle: 'Chilled glass cube chimes',
    accent: '#7dd3fc',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_ice_clink.m4a'),
  },
  {
    id: 'asmr_chalk',
    name: 'Chalk Writing',
    subtitle: 'Textured slate strokes',
    accent: '#e2e8f0',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_chalk.m4a'),
  },
  {
    id: 'asmr_fabric_rub',
    name: 'Linen Rub',
    subtitle: 'Warm soft fabric texture',
    accent: '#d8b4fe',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_fabric_rub.m4a'),
  },
  {
    id: 'asmr_whisper_wind',
    name: 'Whisper Air',
    subtitle: 'Soft breathy airflow swells',
    accent: '#99f6e4',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_whisper_wind.m4a'),
  },
  {
    id: 'asmr_typewriter',
    name: 'Typewriter',
    subtitle: 'Vintage keys & bell ding',
    accent: '#a78bfa',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_typewriter.m4a'),
  },
  {
    id: 'asmr_sand',
    name: 'Kinetic Sand',
    subtitle: 'Silky pouring sand grains',
    accent: '#fcd34d',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_sand.m4a'),
  },
  {
    id: 'asmr_bamboo',
    name: 'Bamboo Hollow',
    subtitle: 'Zen wooden knock cadence',
    accent: '#86efac',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_bamboo.m4a'),
  },
  {
    id: 'asmr_ear_massage',
    name: 'Velvet Rumble',
    subtitle: 'Deep comforting ear massage',
    accent: '#f43f5e',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_ear_massage.m4a'),
  },
  {
    id: 'asmr_mouth_sounds',
    name: 'Mouth Sounds',
    subtitle: 'Gentle close-mic mouth triggers',
    accent: '#fb7185',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_mouth_sounds.m4a'),
  },
  {
    id: 'asmr_ear_licking',
    name: 'Ear Licking',
    subtitle: 'Soft close-ear licking tingles',
    accent: '#f472b6',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_ear_licking.m4a'),
  },
  {
    id: 'asmr_kisses',
    name: 'Soft Kisses',
    subtitle: 'Warm gentle kiss triggers',
    accent: '#ec4899',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_kisses.m4a'),
  },
  {
    id: 'asmr_tongue_click',
    name: 'Tongue Clicks',
    subtitle: 'Crisp rhythmic tongue clicks',
    accent: '#e879f9',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_tongue_click.m4a'),
  },
  {
    id: 'asmr_lip_smack',
    name: 'Lip Smacks',
    subtitle: 'Delicate wet lip & pop triggers',
    accent: '#fda4af',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_lip_smack.m4a'),
  },
  {
    id: 'asmr_ear_blowing',
    name: 'Ear Blowing',
    subtitle: 'Warm close-mic breath & air',
    accent: '#c084fc',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_ear_blowing.m4a'),
  },
  {
    id: 'asmr_slow_licking',
    name: 'Slow Licking',
    subtitle: 'Slow gentle close-ear licking',
    accent: '#f43f5e',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_slow_licking.m4a'),
  },
  {
    id: 'asmr_wet_kisses',
    name: 'Wet Kisses',
    subtitle: 'Soft close-mic wet kisses',
    accent: '#db2777',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_wet_kisses.m4a'),
  },
  {
    id: 'asmr_cheek_kisses',
    name: 'Gentle Pecks',
    subtitle: 'Light affectionate kiss rhythm',
    accent: '#f472b6',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_cheek_kisses.m4a'),
  },
  {
    id: 'asmr_inaudible_whisper',
    name: 'Soft Whispers',
    subtitle: 'Close-ear inaudible whispering',
    accent: '#a855f7',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_inaudible_whisper.m4a'),
  },
  {
    id: 'asmr_wet_mouth',
    name: 'Wet Mouth',
    subtitle: 'Slow glossy close-mic tingles',
    accent: '#fb7185',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_wet_mouth.m4a'),
  },
  {
    id: 'asmr_soft_breathing',
    name: 'Close Breath',
    subtitle: 'Warm slow binaural breathing',
    accent: '#c084fc',
    category: 'asmr',
    supporterOnly: true,
    source: require('../../assets/sounds/asmr_soft_breathing.m4a'),
  },
];

export const EMPTY_MIX: Record<TrackId, number> = TRACKS.reduce(
  (acc, t) => {
    acc[t.id] = 0;
    return acc;
  },
  {} as Record<TrackId, number>
);

const TRACK_MAP = new Map<TrackId, TrackMeta>(TRACKS.map((t) => [t.id, t]));
const ACTIVE_THRESHOLD = 0.005;

function resolveWebAudioUrl(source: AudioSource): string | null {
  if (typeof source === 'string') return source;
  if (source && typeof source === 'object') {
    const obj = source as Record<string, unknown>;
    if (typeof obj.uri === 'string') return obj.uri;
    if (typeof obj.default === 'string') return obj.default;
  }
  return null;
}

class MixerEngine {
  // Native expo-audio state (lazy-instantiated only for audible tracks)
  private players = new Map<TrackId, AudioPlayer>();
  private anchorTrackId: TrackId | null = null;
  private externalPauseTimer: ReturnType<typeof setTimeout> | null = null;
  private lockScreenTimer: ReturnType<typeof setTimeout> | null = null;

  // Web Audio API state (lazy-decoded & started only for audible tracks)
  private webCtx: AudioContext | null = null;
  private webMasterGain: GainNode | null = null;
  private webTrackGains = new Map<TrackId, GainNode>();
  private webSources = new Map<TrackId, AudioBufferSourceNode>();
  private webBuffers = new Map<TrackId, AudioBuffer>();
  private webLoading = new Set<TrackId>();
  private usingWebAudio = false;

  // Organic Breathe Mode state (independent sine-wave volume drift per track)
  private breatheEnabled = false;
  private breatheInterval: ReturnType<typeof setInterval> | null = null;
  private breatheStartTs = Date.now();
  private breatheParams = new Map<TrackId, { periodMs: number; phase: number }>();

  // Soft play ramp state (eliminates headphone pop)
  private rampMultiplier = 1;
  private rampInterval: ReturnType<typeof setInterval> | null = null;

  // Standalone 5-second locked track preview state
  private previewPlayer: AudioPlayer | null = null;
  private previewWebSource: AudioBufferSourceNode | null = null;
  private previewWebGain: GainNode | null = null;
  private previewTrackId: TrackId | null = null;
  private previewTimer: ReturnType<typeof setTimeout> | null = null;
  private onPreviewEnd?: () => void;

  // Shared state
  private initialized = false;
  private isPlaying = false;
  private isDucked = false;
  private masterVolume = 0.85;
  private fadeMultiplier = 1;
  private nowPlayingTitle = 'Nebula Soundscape';
  private artworkUrl: string | undefined = undefined;
  private fadeInterval: ReturnType<typeof setInterval> | null = null;
  private fadeTimeout: ReturnType<typeof setTimeout> | null = null;
  private crossfadeInterval: ReturnType<typeof setInterval> | null = null;
  private suppressAnchorSyncUntil = 0;
  private onExternalStateChange?: (playing: boolean) => void;

  private trackVolumes: Partial<Record<TrackId, number>> = {
    ...EMPTY_MIX,
    rain: 0.6,
    brown: 0.3,
  };

  async init(onExternalStateChange?: (playing: boolean) => void) {
    this.onExternalStateChange = onExternalStateChange;
    if (this.initialized) return;
    this.initialized = true;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const canResolveSample = resolveWebAudioUrl(TRACKS[0].source) !== null;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

      if (canResolveSample && AudioCtx) {
        this.usingWebAudio = true;
        return;
      }
    }

    if (Platform.OS !== 'web') {
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'doNotMix',
        interruptionModeAndroid: 'doNotMix',
      });
      await this.resolveArtworkUrl();
    }
  }

  private async resolveArtworkUrl(): Promise<string | undefined> {
    if (this.artworkUrl) return this.artworkUrl;

    try {
      const asset = Asset.fromModule(require('../../assets/icon.png'));
      if (!asset.localUri) {
        await asset.downloadAsync();
      }
      const candidate = asset.localUri ?? asset.uri;
      if (candidate && /^(file|https?):\/\//i.test(candidate)) {
        this.artworkUrl = candidate;
        return this.artworkUrl;
      }
    } catch {
      const resolved = Image.resolveAssetSource(require('../../assets/icon.png'))?.uri;
      if (resolved && /^(file|https?):\/\//i.test(resolved)) {
        this.artworkUrl = resolved;
        return this.artworkUrl;
      }
    }

    return undefined;
  }

  private getActiveTrackIds(): TrackId[] {
    return (Object.keys(this.trackVolumes) as TrackId[]).filter(
      (id) => (this.trackVolumes[id] ?? 0) > ACTIVE_THRESHOLD
    );
  }

  // --- Custom Uploaded Tracks ---
  registerCustomTrack(meta: TrackMeta) {
    TRACK_MAP.set(meta.id, meta);
    if (this.trackVolumes[meta.id] === undefined) {
      this.trackVolumes[meta.id] = 0;
    }
  }

  unregisterCustomTrack(id: TrackId) {
    this.trackVolumes[id] = 0;
    if (this.usingWebAudio) {
      this.stopWebTrack(id);
      this.webBuffers.delete(id);
    } else {
      this.releaseNativePlayer(id);
    }
    delete this.trackVolumes[id];
    TRACK_MAP.delete(id);
  }

  // --- Organic Breathe Mode ---
  private getBreatheMultiplier(id: TrackId): number {
    if (!this.breatheEnabled) return 1;
    let params = this.breatheParams.get(id);
    if (!params) {
      let hash = 0;
      for (let i = 0; i < id.length; i++) {
        hash = (hash * 31 + id.charCodeAt(i)) | 0;
      }
      const abs = Math.abs(hash);
      params = {
        periodMs: 16000 + (abs % 20) * 1000, // 16s - 35s independent cycle
        phase: ((abs % 360) * Math.PI) / 180,
      };
      this.breatheParams.set(id, params);
    }
    const elapsed = Date.now() - this.breatheStartTs;
    const wave = 0.5 + 0.5 * Math.sin((elapsed / params.periodMs) * Math.PI * 2 + params.phase);
    return 0.76 + wave * 0.24; // Smoothly drifts between 76% and 100%
  }

  private syncBreatheLoop() {
    const shouldRun = this.breatheEnabled && this.isPlaying;
    if (shouldRun && !this.breatheInterval) {
      this.breatheInterval = setInterval(() => {
        if (!this.isPlaying || !this.breatheEnabled) return;
        this.applyAllVolumes();
      }, 160);
    } else if (!shouldRun && this.breatheInterval) {
      clearInterval(this.breatheInterval);
      this.breatheInterval = null;
    }
  }

  setBreatheMode(enabled: boolean) {
    if (this.breatheEnabled === enabled) return;
    this.breatheEnabled = enabled;
    if (enabled) this.breatheStartTs = Date.now();
    this.syncBreatheLoop();
    this.applyAllVolumes();
  }

  getBreatheMode(): boolean {
    return this.breatheEnabled;
  }

  // --- Soft Play Ramp ---
  private cancelRamp() {
    if (this.rampInterval) {
      clearInterval(this.rampInterval);
      this.rampInterval = null;
    }
    this.rampMultiplier = 1;
  }

  private startSoftRampIn(durationMs = 210) {
    this.cancelRamp();
    this.rampMultiplier = 0.05;
    this.applyAllVolumes();

    const steps = 7;
    const stepMs = Math.max(20, Math.floor(durationMs / steps));
    let step = 0;

    this.rampInterval = setInterval(() => {
      step += 1;
      this.rampMultiplier = Math.min(1, 0.05 + (step / steps) * 0.95);
      this.applyAllVolumes();

      if (step >= steps && this.rampInterval) {
        clearInterval(this.rampInterval);
        this.rampInterval = null;
        this.rampMultiplier = 1;
      }
    }, stepMs);
  }

  // --- 5-Second Standalone Track Preview (for locked Supporter ASMR tiles) ---
  async previewTrack(id: TrackId, durationMs = 5000, onEnd?: () => void) {
    await this.init(this.onExternalStateChange);
    this.stopPreview();

    const meta = TRACK_MAP.get(id);
    if (!meta) {
      onEnd?.();
      return;
    }

    this.previewTrackId = id;
    this.onPreviewEnd = onEnd;
    const previewVol = Math.max(0.25, Math.min(1, 0.72 * this.masterVolume));

    if (this.usingWebAudio) {
      try {
        const ctx = this.ensureWebContext();
        if (ctx.state === 'suspended') await ctx.resume();
        const buffer = await this.loadWebBuffer(meta);
        if (!buffer || this.previewTrackId !== id) {
          this.stopPreview();
          return;
        }
        const gain = ctx.createGain();
        const now = ctx.currentTime;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(previewVol, now + 0.18);
        gain.connect(ctx.destination);

        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        src.connect(gain);
        src.start(0);

        this.previewWebGain = gain;
        this.previewWebSource = src;
      } catch {
        this.stopPreview();
        return;
      }
    } else {
      try {
        const player = createAudioPlayer(meta.source);
        player.loop = true;
        player.volume = previewVol;
        player.play();
        this.previewPlayer = player;
      } catch {
        this.stopPreview();
        return;
      }
    }

    this.previewTimer = setTimeout(() => {
      this.stopPreview();
    }, durationMs);
  }

  stopPreview() {
    if (this.previewTimer) {
      clearTimeout(this.previewTimer);
      this.previewTimer = null;
    }

    if (this.previewWebSource) {
      try {
        this.previewWebSource.stop();
        this.previewWebSource.disconnect();
      } catch {
        // Ignore
      }
      this.previewWebSource = null;
    }

    if (this.previewWebGain) {
      try {
        this.previewWebGain.disconnect();
      } catch {
        // Ignore
      }
      this.previewWebGain = null;
    }

    if (this.previewPlayer) {
      try {
        this.previewPlayer.volume = 0;
        this.previewPlayer.pause();
        this.previewPlayer.release();
      } catch {
        // Ignore
      }
      this.previewPlayer = null;
    }

    const cb = this.onPreviewEnd;
    this.onPreviewEnd = undefined;
    this.previewTrackId = null;
    cb?.();
  }

  private ensureNativePlayer(id: TrackId): AudioPlayer | null {
    const existing = this.players.get(id);
    if (existing) return existing;

    const meta = TRACK_MAP.get(id);
    if (!meta) return null;

    const player = createAudioPlayer(meta.source);
    player.loop = true;
    player.volume = this.computeEffectiveVolume(id);
    this.players.set(id, player);

    player.addListener('playbackStatusUpdate', (status) => {
      if (!this.isPlaying) {
        if (
          id === this.anchorTrackId &&
          Platform.OS !== 'web' &&
          !isExpoGo &&
          status.isLoaded &&
          status.playing &&
          Date.now() >= this.suppressAnchorSyncUntil
        ) {
          this.resumeAllFromExternal();
        }
        return;
      }

      if (!player.loop) player.loop = true;

      if (status.didJustFinish) {
        this.suppressAnchorSyncUntil = Date.now() + 600;
        player.seekTo(0);
        player.play();
        return;
      }

      if (id !== this.anchorTrackId || Platform.OS === 'web') return;
      if (Date.now() < this.suppressAnchorSyncUntil) return;
      if (status.isBuffering || !status.isLoaded) return;

      const nearBoundary =
        status.duration > 0 &&
        (status.currentTime < 0.25 || status.currentTime > status.duration - 0.35);
      if (nearBoundary) return;

      if (!status.playing) {
        if (!this.externalPauseTimer) {
          this.externalPauseTimer = setTimeout(() => {
            this.externalPauseTimer = null;
            if (this.isPlaying && !player.playing) {
              this.pause(false);
              this.onExternalStateChange?.(false);
            }
          }, 350);
        }
      } else if (this.externalPauseTimer) {
        clearTimeout(this.externalPauseTimer);
        this.externalPauseTimer = null;
      }
    });

    return player;
  }

  private releaseNativePlayer(id: TrackId) {
    const player = this.players.get(id);
    if (!player) return;

    try {
      player.volume = 0;
      player.pause();
      if (id === this.anchorTrackId && Platform.OS !== 'web' && !isExpoGo) {
        player.clearLockScreenControls?.();
      }
      player.release();
    } catch {
      // Ignore already released players
    }
    this.players.delete(id);

    if (this.anchorTrackId === id) {
      if (this.lockScreenTimer) {
        clearTimeout(this.lockScreenTimer);
        this.lockScreenTimer = null;
      }
      const nextAnchor = this.players.keys().next().value ?? null;
      this.anchorTrackId = nextAnchor;
      if (nextAnchor && this.isPlaying) {
        this.bindLockScreenToAnchor();
      }
    }
  }

  private bindLockScreenToAnchor() {
    if (Platform.OS === 'web' || isExpoGo || !this.anchorTrackId) return;

    if (this.lockScreenTimer) {
      clearTimeout(this.lockScreenTimer);
      this.lockScreenTimer = null;
    }

    const targetId = this.anchorTrackId;
    this.lockScreenTimer = setTimeout(() => {
      this.lockScreenTimer = null;
      if (!this.isPlaying || this.anchorTrackId !== targetId) return;
      const anchor = this.players.get(targetId);
      if (!anchor) return;
      try {
        anchor.setActiveForLockScreen?.(
          true,
          {
            title: this.nowPlayingTitle,
            artist: 'Nebula',
            ...(this.artworkUrl ? { artworkUrl: this.artworkUrl } : {}),
          },
          { showSeekForward: false, showSeekBackward: false }
        );
      } catch {
        // Ignore if background service is unavailable
      }
    }, 300);
  }

  private resumeAllFromExternal() {
    this.cancelFade();
    this.fadeMultiplier = 1;
    this.isPlaying = true;
    this.suppressAnchorSyncUntil = Date.now() + 800;
    this.applyAllVolumes();
    this.syncBreatheLoop();

    this.players.forEach((p, id) => {
      p.loop = true;
      if (id !== this.anchorTrackId || !p.playing) {
        p.play();
      }
    });

    this.onExternalStateChange?.(true);
  }

  setNowPlayingTitle(title: string) {
    const nextTitle = title.trim() || 'Nebula Soundscape';
    if (this.nowPlayingTitle === nextTitle) return;
    this.nowPlayingTitle = nextTitle;

    if (this.usingWebAudio) {
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: this.nowPlayingTitle,
          artist: 'Nebula',
        });
      }
      return;
    }

    if (Platform.OS !== 'web' && !isExpoGo && this.isPlaying && this.anchorTrackId) {
      const anchor = this.players.get(this.anchorTrackId);
      try {
        anchor?.updateLockScreenMetadata?.({
          title: this.nowPlayingTitle,
          artist: 'Nebula',
          ...(this.artworkUrl ? { artworkUrl: this.artworkUrl } : {}),
        });
      } catch {
        // Ignore
      }
    }
  }

  private getEffectiveMaster(): number {
    return this.masterVolume * (this.isDucked ? 0.25 : 1);
  }

  private ensureWebContext(): AudioContext {
    if (this.webCtx) return this.webCtx;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    this.webCtx = new AudioCtx();
    this.webMasterGain = this.webCtx.createGain();
    this.webMasterGain.gain.value = this.getEffectiveMaster();
    this.webMasterGain.connect(this.webCtx.destination);
    return this.webCtx;
  }

  private async loadWebBuffer(track: TrackMeta): Promise<AudioBuffer | null> {
    const cached = this.webBuffers.get(track.id);
    if (cached) return cached;

    const url = resolveWebAudioUrl(track.source);
    if (!url) return null;

    const ctx = this.ensureWebContext();
    const res = await fetch(url);
    const decoded = await ctx.decodeAudioData(await res.arrayBuffer());
    this.webBuffers.set(track.id, decoded);
    return decoded;
  }

  private async startWebTrack(id: TrackId) {
    if (!this.isPlaying || this.webSources.has(id) || this.webLoading.has(id)) return;
    const track = TRACK_MAP.get(id);
    if (!track) return;

    this.webLoading.add(id);
    try {
      const buffer = await this.loadWebBuffer(track);
      if (!buffer || !this.isPlaying || (this.trackVolumes[id] ?? 0) <= ACTIVE_THRESHOLD) {
        return;
      }

      const ctx = this.ensureWebContext();
      const gain = ctx.createGain();
      gain.gain.value = (this.trackVolumes[id] ?? 0) * this.getBreatheMultiplier(id);
      gain.connect(this.webMasterGain!);

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(gain);
      src.start(0);

      this.webTrackGains.set(id, gain);
      this.webSources.set(id, src);
    } finally {
      this.webLoading.delete(id);
    }
  }

  private stopWebTrack(id: TrackId) {
    const src = this.webSources.get(id);
    if (src) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore stopped nodes
      }
      this.webSources.delete(id);
    }
    this.webTrackGains.delete(id);
  }

  private computeEffectiveVolume(id: TrackId): number {
    const vol = this.trackVolumes[id] ?? 0;
    const mod = this.getBreatheMultiplier(id);
    return Math.max(
      0,
      Math.min(1, vol * mod * this.getEffectiveMaster() * this.fadeMultiplier * this.rampMultiplier)
    );
  }

  private applyAllVolumes() {
    if (this.usingWebAudio && this.webCtx && this.webMasterGain) {
      const now = this.webCtx.currentTime;
      this.webMasterGain.gain.setTargetAtTime(
        this.getEffectiveMaster() * this.fadeMultiplier,
        now,
        0.04
      );
      this.webTrackGains.forEach((gain, id) => {
        const target = (this.trackVolumes[id] ?? 0) * this.getBreatheMultiplier(id);
        gain.gain.setTargetAtTime(target, now, 0.08);
      });
      return;
    }

    this.players.forEach((player, id) => {
      player.volume = this.computeEffectiveVolume(id);
    });
  }

  setDucked(ducked: boolean) {
    if (this.isDucked === ducked) return;
    this.isDucked = ducked;
    this.applyAllVolumes();
  }

  async setMixWithOthers(mixWithOthers: boolean) {
    if (Platform.OS === 'web') return;
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: mixWithOthers ? 'mixWithOthers' : 'doNotMix',
      interruptionModeAndroid: mixWithOthers ? 'mixWithOthers' : 'doNotMix',
    });
  }

  /** Smoothly crossfade active tracks (including custom uploads) to a new scene over 400ms */
  transitionToMix(target: Partial<Record<TrackId, number>>, durationMs = 400) {
    if (this.crossfadeInterval) {
      clearInterval(this.crossfadeInterval);
      this.crossfadeInterval = null;
    }

    const allIds = Array.from(
      new Set([
        ...(Object.keys(this.trackVolumes) as TrackId[]),
        ...(Object.keys(target) as TrackId[]),
      ])
    );

    if (!this.isPlaying) {
      allIds.forEach((id) => {
        const nextVol = target[id] ?? 0;
        this.trackVolumes[id] = nextVol;
        if (!this.usingWebAudio && nextVol <= ACTIVE_THRESHOLD) {
          this.releaseNativePlayer(id);
        }
      });
      this.applyAllVolumes();
      return;
    }

    if (this.usingWebAudio) {
      allIds.forEach((id) => {
        const nextVol = target[id] ?? 0;
        this.trackVolumes[id] = nextVol;
        if (nextVol > ACTIVE_THRESHOLD) {
          this.startWebTrack(id);
        } else {
          this.stopWebTrack(id);
        }
      });
      this.applyAllVolumes();
      return;
    }

    // Native crossfade: spin up newly active tracks first
    const start = { ...this.trackVolumes };
    const involvedIds = allIds.filter(
      (id) => (start[id] ?? 0) > ACTIVE_THRESHOLD || (target[id] ?? 0) > ACTIVE_THRESHOLD
    );

    for (const id of involvedIds) {
      if ((target[id] ?? 0) > ACTIVE_THRESHOLD) {
        const player = this.ensureNativePlayer(id);
        if (player && !player.playing) {
          player.loop = true;
          player.volume = this.computeEffectiveVolume(id);
          player.play();
        }
      }
    }

    if (!this.anchorTrackId && this.players.size > 0) {
      this.anchorTrackId = this.players.keys().next().value ?? null;
      this.bindLockScreenToAnchor();
    }

    const steps = 16;
    const stepMs = Math.max(16, Math.floor(durationMs / steps));
    let step = 0;

    this.crossfadeInterval = setInterval(() => {
      step += 1;
      const t = step / steps;
      for (const id of involvedIds) {
        const from = start[id] ?? 0;
        const to = target[id] ?? 0;
        this.trackVolumes[id] = from + (to - from) * t;
      }
      this.applyAllVolumes();

      if (step >= steps && this.crossfadeInterval) {
        clearInterval(this.crossfadeInterval);
        this.crossfadeInterval = null;
        for (const id of involvedIds) {
          if ((target[id] ?? 0) <= ACTIVE_THRESHOLD) {
            this.releaseNativePlayer(id);
          }
        }
      }
    }, stepMs);
  }

  async play(updateLockScreen = true) {
    await this.init(this.onExternalStateChange);
    this.stopPreview();
    this.cancelFade();
    this.fadeMultiplier = 1;

    const activeIds = this.getActiveTrackIds();

    if (this.usingWebAudio) {
      const ctx = this.ensureWebContext();
      if (ctx.state === 'suspended') await ctx.resume();
      if (this.isPlaying) return;

      this.isPlaying = true;
      const now = ctx.currentTime;
      this.webMasterGain!.gain.cancelScheduledValues(now);
      this.webMasterGain!.gain.setValueAtTime(0.001, now);
      this.webMasterGain!.gain.linearRampToValueAtTime(this.getEffectiveMaster(), now + 0.25);

      await Promise.all(activeIds.map((id) => this.startWebTrack(id)));
      this.syncBreatheLoop();

      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: this.nowPlayingTitle,
          artist: 'Nebula',
        });
        navigator.mediaSession.playbackState = 'playing';
        navigator.mediaSession.setActionHandler('play', () => {
          this.play();
          this.onExternalStateChange?.(true);
        });
        navigator.mediaSession.setActionHandler('pause', () => {
          this.pause();
          this.onExternalStateChange?.(false);
        });
      }
      return;
    }

    // Native expo-audio path with soft 210ms ramp-in
    this.isPlaying = true;
    this.suppressAnchorSyncUntil = Date.now() + 800;
    this.rampMultiplier = 0.05;

    for (const id of activeIds) {
      const player = this.ensureNativePlayer(id);
      if (player) {
        player.loop = true;
        player.volume = this.computeEffectiveVolume(id);
        player.play();
      }
    }

    this.startSoftRampIn(210);
    this.syncBreatheLoop();

    if (activeIds.length > 0) {
      this.anchorTrackId = activeIds[0];
      if (updateLockScreen) {
        this.bindLockScreenToAnchor();
      }
    }
  }

  pause(clearLockScreen = false) {
    this.cancelFade();
    this.cancelRamp();
    if (this.crossfadeInterval) {
      clearInterval(this.crossfadeInterval);
      this.crossfadeInterval = null;
    }
    if (this.externalPauseTimer) {
      clearTimeout(this.externalPauseTimer);
      this.externalPauseTimer = null;
    }
    if (this.lockScreenTimer) {
      clearTimeout(this.lockScreenTimer);
      this.lockScreenTimer = null;
    }

    this.isPlaying = false;
    this.syncBreatheLoop();
    this.suppressAnchorSyncUntil = Date.now() + 800;

    if (this.usingWebAudio) {
      this.webSources.forEach((src) => {
        try {
          src.stop();
          src.disconnect();
        } catch {
          // Ignore
        }
      });
      this.webSources.clear();
      this.webTrackGains.clear();
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }
      return;
    }

    // Mute right before pause to avoid headphone click
    this.players.forEach((player) => {
      try {
        player.volume = 0;
        player.pause();
      } catch {
        // Ignore
      }
    });

    if (Platform.OS !== 'web' && !isExpoGo && clearLockScreen && this.anchorTrackId) {
      const anchor = this.players.get(this.anchorTrackId);
      try {
        if (anchor?.clearLockScreenControls) {
          anchor.clearLockScreenControls();
        } else {
          anchor?.setActiveForLockScreen?.(false);
        }
      } catch {
        // Ignore
      }
    }
  }

  setTrackVolume(id: TrackId, volume: number) {
    const safeVol = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0;
    this.trackVolumes[id] = safeVol;

    if (this.usingWebAudio) {
      if (this.isPlaying) {
        if (safeVol > ACTIVE_THRESHOLD) {
          const gain = this.webTrackGains.get(id);
          if (gain && this.webCtx) {
            gain.gain.setTargetAtTime(
              safeVol * this.getBreatheMultiplier(id),
              this.webCtx.currentTime,
              0.03
            );
          } else {
            this.startWebTrack(id);
          }
        } else {
          this.stopWebTrack(id);
        }
      }
      return;
    }

    if (safeVol <= ACTIVE_THRESHOLD) {
      this.releaseNativePlayer(id);
      return;
    }

    if (this.isPlaying) {
      const player = this.ensureNativePlayer(id);
      if (player) {
        player.volume = this.computeEffectiveVolume(id);
        if (!player.playing) {
          player.loop = true;
          player.play();
        }
        if (!this.anchorTrackId) {
          this.anchorTrackId = id;
          this.bindLockScreenToAnchor();
        }
      }
    } else {
      const player = this.players.get(id);
      if (player) {
        player.volume = this.computeEffectiveVolume(id);
      }
    }
  }

  setMasterVolume(volume: number) {
    this.masterVolume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0.85;
    this.applyAllVolumes();
  }

  fadeOutAndPause(durationMs: number, onComplete: () => void) {
    this.cancelFade();

    if (this.usingWebAudio && this.webCtx && this.webMasterGain && this.isPlaying) {
      const now = this.webCtx.currentTime;
      this.webMasterGain.gain.cancelScheduledValues(now);
      this.webMasterGain.gain.setValueAtTime(this.webMasterGain.gain.value, now);
      this.webMasterGain.gain.linearRampToValueAtTime(0.0001, now + durationMs / 1000);
      this.fadeTimeout = setTimeout(() => {
        this.pause(true);
        this.setMasterVolume(this.masterVolume);
        onComplete();
      }, durationMs);
      return;
    }

    const steps = 25;
    const stepTime = Math.max(50, Math.floor(durationMs / steps));
    let currentStep = 0;

    this.fadeInterval = setInterval(() => {
      currentStep += 1;
      this.fadeMultiplier = Math.max(0, 1 - currentStep / steps);
      this.applyAllVolumes();

      if (currentStep >= steps) {
        this.pause(true);
        this.fadeMultiplier = 1;
        this.applyAllVolumes();
        onComplete();
      }
    }, stepTime);
  }

  cancelFade() {
    if (this.fadeInterval) {
      clearInterval(this.fadeInterval);
      this.fadeInterval = null;
    }
    if (this.fadeTimeout) {
      clearTimeout(this.fadeTimeout);
      this.fadeTimeout = null;
    }
    this.fadeMultiplier = 1;
    if (this.usingWebAudio && this.webCtx && this.webMasterGain) {
      this.webMasterGain.gain.cancelScheduledValues(this.webCtx.currentTime);
    }
    this.applyAllVolumes();
  }

  release() {
    this.stopPreview();
    this.pause(true);
    if (this.usingWebAudio) {
      this.webCtx?.close();
      this.webCtx = null;
      this.webMasterGain = null;
      this.webBuffers.clear();
    } else {
      this.players.forEach((player) => player.release());
      this.players.clear();
      this.anchorTrackId = null;
    }
    this.initialized = false;
  }
}

export const mixerEngine = new MixerEngine();