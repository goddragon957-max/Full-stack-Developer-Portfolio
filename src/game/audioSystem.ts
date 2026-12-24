import type { RegionId } from './openWorld';
import type { WeatherAudioMix } from './weatherSystem';

export type AudioTrackId = 'orchard' | 'village-day' | 'forest-day' | 'coast-day' | 'mine-day' | 'night';
export type MusicStatus = AudioTrackId | 'silent' | 'unavailable';
export type AudioSettings = { muted: boolean; volume: number; music: number; ambience: number; effects: number };
type Ambience = 'meadow' | 'dusk' | 'wind' | 'rain';
type ActionSound = 'till' | 'plant' | 'water' | 'harvest' | 'fence-place' | 'menu';

export const AUDIO_STORAGE_KEY = 'portfolio-audio-v1';
export const AUDIO_CROSSFADE_MS = 1000;
export const AUDIO_INTERIOR_GAIN = 0.55;

export function parseAudioVolumePercent(value: unknown) {
  const percent = Number(value);
  if (!Number.isFinite(percent)) return 0;
  return Math.max(0, Math.min(100, percent)) / 100;
}

const TRACK_BY_REGION: Record<RegionId, AudioTrackId> = {
  'farm-village': 'village-day',
  'whisper-forest': 'forest-day',
  'river-coast': 'coast-day',
  'mine-foothill': 'mine-day',
  'mossbell-sea': 'coast-day',
  'mossbell-cavern': 'mine-day',
};

export const AUDIO_TRACKS: Record<AudioTrackId, { path: string; available: boolean }> = {
  orchard: { path: '/assets/audio/orchard.mp3', available: true },
  'village-day': { path: '/assets/audio/village-day.mp3', available: true },
  'forest-day': { path: '/assets/audio/forest-day.mp3', available: true },
  'coast-day': { path: '/assets/audio/coast-day.mp3', available: true },
  'mine-day': { path: '/assets/audio/mine-day.mp3', available: true },
  night: { path: '/assets/audio/night.mp3', available: true },
};

export function loadAudioSettings(): AudioSettings {
  const defaults = { muted: false, volume: 0.42, music: 1, ambience: 1, effects: 1 };
  if (typeof window === 'undefined') return defaults;
  try {
    const value = JSON.parse(window.localStorage.getItem(AUDIO_STORAGE_KEY) ?? '{}') as Partial<AudioSettings>;
    const gain = (key: Exclude<keyof AudioSettings, 'muted'>) => {
      const saved = value[key];
      return typeof saved === 'number' && Number.isFinite(saved) ? Math.max(0, Math.min(1, saved)) : defaults[key];
    };
    return { muted: Boolean(value.muted), volume: gain('volume'), music: gain('music'), ambience: gain('ambience'), effects: gain('effects') };
  } catch {
    return defaults;
  }
}

export function persistAudioSettings(settings: AudioSettings) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Audio preferences are optional and never block play.
  }
}

export function getAudioTrack(region: RegionId, isNight: boolean, day: number): AudioTrackId {
  if (isNight) return 'night';
  return region === 'farm-village' && day % 2 === 1 ? 'orchard' : TRACK_BY_REGION[region];
}

export function getAmbience(region: RegionId, night: boolean, weather: WeatherAudioMix, winter: boolean): Ambience | null {
  if (region === 'mossbell-cavern') return null;
  if (weather.ambience === 'rain') return 'rain';
  if (weather.ambience !== 'none' || winter || region === 'mossbell-sea') return 'wind';
  return night ? 'dusk' : 'meadow';
}

function release(sound: HTMLAudioElement | null) {
  sound?.pause();
  sound?.removeAttribute('src');
}

// Each layer owns both sides of its fade, including when a second transition interrupts it.
class LoopPlayer {
  private current: HTMLAudioElement | null = null;
  private previous: HTMLAudioElement | null = null;
  private timer: number | null = null;
  private started = 0;
  private gain = 0;
  private previousGain = 0;

  private finishFade() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    release(this.previous);
    this.previous = null;
  }

  private applyGain() {
    const progress = this.timer === null ? 1 : Math.min(1, (performance.now() - this.started) / AUDIO_CROSSFADE_MS);
    if (this.current) this.current.volume = this.gain * progress;
    if (this.previous) this.previous.volume = this.previousGain * (1 - progress);
    if (progress === 1) this.finishFade();
  }

  play(path: string, gain: number, onFailure?: () => void) {
    this.gain = gain;
    if (gain === 0) {
      this.finishFade();
      if (this.current) {
        this.current.volume = 0;
        this.current.pause();
      }
      return;
    }
    if (this.current?.dataset.path === path && !this.current.paused) {
      this.previousGain = Math.min(this.previousGain, gain);
      this.applyGain();
      return;
    }
    this.finishFade();
    if (this.current?.dataset.path !== path) {
      this.previous = this.current;
      this.previousGain = this.previous?.volume ?? 0;
      this.current = new Audio(path);
      this.current.dataset.path = path;
      this.current.loop = true;
    }
    const next = this.current;
    next.volume = 0;
    void next.play().catch((error: unknown) => {
      // A pause or a newer transition can cancel a pending play request.
      if (this.current !== next || !this.gain || (error instanceof DOMException && error.name === 'AbortError')) return;
      this.dispose();
      onFailure?.();
    });
    this.started = performance.now();
    this.timer = window.setInterval(() => this.applyGain(), 50);
  }

  dispose() {
    this.finishFade();
    release(this.current);
    this.current = null;
  }
}

type AudioScene = {
  track: AudioTrackId;
  ambience: Ambience | null;
  weather: WeatherAudioMix;
  interior: boolean;
  settings: AudioSettings;
};

export class RegionAudioController {
  private music = new LoopPlayer();
  private ambience = new LoopPlayer();
  private actionSound: HTMLAudioElement | null = null;
  private scene: AudioScene | null = null;
  private unlocked = false;
  private hidden = false;

  constructor(private readonly onMusicChange?: (status: MusicStatus) => void) {}

  unlock() {
    this.unlocked = true;
  }

  setHidden(hidden: boolean) {
    this.hidden = hidden;
    if (this.scene) this.transition(this.scene);
  }

  private get volume() {
    const settings = this.scene?.settings;
    return this.unlocked && !this.hidden && settings && !settings.muted ? settings.volume : 0;
  }

  playActionSound(action: ActionSound) {
    const volume = this.volume * (this.scene?.settings.effects ?? 0);
    if (volume === 0) return;
    release(this.actionSound);
    const sound = new Audio(`/assets/audio/${action}.wav`);
    sound.volume = volume;
    this.actionSound = sound;
    void sound.play().catch(() => undefined);
  }

  transition(scene: AudioScene) {
    this.scene = scene;
    const { track, ambience, weather, interior, settings } = scene;
    const music = AUDIO_TRACKS[track];
    const musicVolume = music.available ? this.volume * settings.music * weather.musicMultiplier * (interior ? AUDIO_INTERIOR_GAIN : 1) : 0;
    this.onMusicChange?.(musicVolume > 0 ? track : 'silent');
    this.music.play(music.path, musicVolume, () => this.onMusicChange?.('unavailable'));
    if (ambience && !interior) {
      const gain = weather.ambience === 'none' ? 0.32 : weather.ambienceVolume;
      this.ambience.play(`/assets/audio/${ambience}.mp3`, this.volume * settings.ambience * gain);
    } else {
      this.ambience.dispose();
    }
    if (this.actionSound) {
      this.actionSound.volume = this.volume * settings.effects;
      if (!this.actionSound.volume) this.actionSound.pause();
    }
    return musicVolume > 0;
  }

  dispose() {
    this.unlocked = false;
    this.scene = null;
    this.music.dispose();
    this.ambience.dispose();
    release(this.actionSound);
    this.actionSound = null;
  }
}

export const AUDIO_SYSTEM_MARKER = 'region-crossfade';
