import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function closeTo(actual, expected, message) {
  assert(Math.abs(actual - expected) < 0.001, `${message}: expected ${expected}, got ${actual}`);
}

const source = readFileSync('src/game/audioSystem.ts', 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
  fileName: 'audioSystem.ts',
}).outputText;

let now = 0;
let nextTimerId = 1;
const timers = new Map();
const storage = new Map();

class FakeAudio {
  static instances = [];
  static failingPath = null;

  constructor(src) {
    this.src = src;
    this.dataset = {};
    this.loop = false;
    this.volume = 1;
    this.playCount = 0;
    this.paused = true;
    this.sourceCleared = false;
    FakeAudio.instances.push(this);
  }

  play() {
    this.playCount += 1;
    if (this.src === FakeAudio.failingPath) return Promise.reject(new Error('Missing audio file'));
    this.paused = false;
    return Promise.resolve();
  }

  pause() {
    this.paused = true;
  }

  removeAttribute(name) {
    if (name === 'src') this.sourceCleared = true;
  }
}

globalThis.Audio = FakeAudio;
globalThis.window = {
  localStorage: {
    getItem(key) {
      return storage.get(key) ?? null;
    },
    setItem(key, value) {
      storage.set(key, value);
    },
  },
  setInterval(callback) {
    const id = nextTimerId;
    nextTimerId += 1;
    timers.set(id, callback);
    return id;
  },
  clearInterval(id) {
    timers.delete(id);
  },
};
Object.defineProperty(globalThis, 'performance', {
  configurable: true,
  value: { now: () => now },
});

function advance(milliseconds) {
  now += milliseconds;
  for (const callback of [...timers.values()]) callback();
}

const moduleUrl = `data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`;
const audio = await import(moduleUrl);

assert(audio.AUDIO_CROSSFADE_MS === 1000, 'Crossfade must remain 1000ms');
assert(audio.AUDIO_INTERIOR_GAIN > 0 && audio.AUDIO_INTERIOR_GAIN < 1, 'Interior music must keep playing at a reduced gain');
assert(Object.values(audio.AUDIO_TRACKS).every((track) => track.available), 'All tracks must be available');
assert.equal(audio.getAudioTrack('farm-village', false, 1), 'orchard');
assert.equal(audio.getAudioTrack('farm-village', false, 2), 'village-day');
assert.equal(audio.getAudioTrack('farm-village', false, 3), 'orchard');
assert.equal(audio.getAudioTrack('whisper-forest', false, 1), 'forest-day');
assert.equal(audio.getAudioTrack('river-coast', false, 1), 'coast-day');
assert.equal(audio.getAudioTrack('mine-foothill', false, 1), 'mine-day');
assert.equal(audio.getAudioTrack('farm-village', true, 1), 'night');

const sunny = { musicMultiplier: 1, ambience: 'none', ambienceVolume: 0 };
const rain = { musicMultiplier: 0.72, ambience: 'rain', ambienceVolume: 0.3 };
assert.equal(audio.getAmbience('farm-village', false, sunny, false), 'meadow');
assert.equal(audio.getAmbience('whisper-forest', true, sunny, false), 'dusk');
assert.equal(audio.getAmbience('farm-village', true, rain, false), 'rain');
assert.equal(audio.getAmbience('farm-village', false, sunny, true), 'wind');
assert.equal(audio.getAmbience('mossbell-sea', false, sunny, false), 'wind');
assert.equal(audio.getAmbience('mossbell-cavern', true, rain, true), null);

const settings = { muted: false, volume: 0.42, music: 1, ambience: 1, effects: 1 };
assert.deepEqual(audio.loadAudioSettings(), settings);
storage.set(audio.AUDIO_STORAGE_KEY, JSON.stringify({ muted: true, volume: 0.25 }));
assert.deepEqual(audio.loadAudioSettings(), { ...settings, muted: true, volume: 0.25 }, 'Legacy saves retain master gain and mute');
storage.set(audio.AUDIO_STORAGE_KEY, JSON.stringify({ volume: 2, music: -1, ambience: 'bad', effects: 3 }));
assert.deepEqual(audio.loadAudioSettings(), { ...settings, volume: 1, music: 0 });
const mix = { ...settings, volume: 0.25, music: 0.8, ambience: 0.6, effects: 0.4 };
audio.persistAudioSettings(mix);
assert.deepEqual(audio.loadAudioSettings(), mix);
assert(audio.parseAudioVolumePercent('70') === 0.7, 'Volume slider percentages must convert to a normalized gain');
assert(audio.parseAudioVolumePercent('250') === 1, 'Volume slider input must clamp above 100 percent');
assert(audio.parseAudioVolumePercent('invalid') === 0, 'Invalid volume slider input must fail silently to zero');

const scene = { track: 'village-day', ambience: 'meadow', weather: sunny, interior: false, settings };
const controller = new audio.RegionAudioController();
assert(controller.transition(scene) === false, 'Audio must stay locked before user input');
controller.playActionSound('harvest');
assert(FakeAudio.instances.length === 0, 'Locked audio must not create a media element');

controller.unlock();
assert(controller.transition(scene) === true, 'Unlocked village track must start');
const [village, meadow] = FakeAudio.instances;
assert(village.src === '/assets/audio/village-day.mp3' && village.loop && !village.paused, 'Village MP3 must loop');
assert(meadow.src === '/assets/audio/meadow.mp3' && meadow.loop && !meadow.paused, 'Outdoor ambience must loop');
closeTo(village.volume, 0, 'Village track must fade in from silence');
advance(500);
closeTo(village.volume, 0.21, 'Village track midpoint volume');
advance(500);
closeTo(village.volume, 0.42, 'Village track final volume');
assert(timers.size === 0, 'Completed fade timer must be cleared');

const forestScene = { ...scene, track: 'forest-day' };
assert(controller.transition(forestScene) === true, 'Forest transition must start');
const forest = FakeAudio.instances.at(-1);
assert(forest.src === '/assets/audio/forest-day.mp3' && meadow.playCount === 1 && !meadow.paused, 'Keep common ambience across regions');
advance(500);
closeTo(village.volume, 0.21, 'Previous track midpoint volume');
closeTo(forest.volume, 0.21, 'Next track midpoint volume');
advance(500);
assert(village.paused && village.sourceCleared, 'Previous track must be released after crossfade');
closeTo(forest.volume, 0.42, 'Forest track final volume');

controller.transition({ ...forestScene, interior: true });
assert(meadow.paused && meadow.sourceCleared, 'Indoor scenes must release outdoor ambience');
closeTo(forest.volume, 0.42 * audio.AUDIO_INTERIOR_GAIN, 'The current regional track must continue quietly indoors');

const quieter = { ...forestScene, settings: { ...settings, volume: 0.25 } };
controller.transition({ ...quieter, interior: true });
closeTo(forest.volume, 0.25 * audio.AUDIO_INTERIOR_GAIN, 'Volume setting must respect interior attenuation');
controller.transition(quieter);
closeTo(forest.volume, 0.25, 'Leaving a building must restore outdoor gain');
advance(1000);
const outdoors = FakeAudio.instances.at(-1);
const rainy = { ...quieter, weather: rain, ambience: 'rain' };
controller.transition(rainy);
const drops = FakeAudio.instances.at(-1);
closeTo(forest.volume, 0.25 * 0.72, 'Rain must attenuate the current regional track');
advance(500);
assert(drops.src === '/assets/audio/rain.mp3' && outdoors.volume > 0, 'Rain must crossfade from the outdoor ambience');
closeTo(drops.volume, 0.25 * 0.3 / 2, 'Rain midpoint volume');
advance(500);
assert(outdoors.sourceCleared && forest.playCount === 1, 'Changing weather must release old ambience without restarting music');
controller.transition({ ...rainy, interior: true });
closeTo(forest.volume, 0.25 * 0.72 * audio.AUDIO_INTERIOR_GAIN, 'Weather and interior gain must compose');
controller.transition(quieter);
closeTo(forest.volume, 0.25, 'Clearing weather must restore the outdoor mix');
const countBeforeMute = FakeAudio.instances.length;
const coastScene = { ...quieter, track: 'coast-day', ambience: 'wind' };
assert(!controller.transition({ ...coastScene, settings: { ...settings, muted: true } }), 'Muted transition must stay silent');
assert.equal(FakeAudio.instances.length, countBeforeMute, 'Muted transition must not create another media element');
closeTo(forest.volume, 0, 'Mute must silence the active track');

assert(controller.transition(coastScene), 'Unmuted coast transition must start');
advance(1000);
const [coast, wind] = FakeAudio.instances.slice(countBeforeMute);
closeTo(coast.volume, 0.25, 'Coast track final volume');
const windVolume = wind.volume;
controller.transition({ ...coastScene, settings: mix });
closeTo(coast.volume, 0.25 * mix.music, 'Music slider');
closeTo(wind.volume, windVolume * mix.ambience, 'Ambience slider');
assert(coast.playCount === 1 && wind.playCount === 1, 'Adjusting volume must not restart loops');
controller.transition({ ...coastScene, settings: { ...mix, music: 0 } });
assert(coast.paused && !wind.paused, 'Turning off music must leave ambience playing');
controller.transition({ ...coastScene, settings: { ...mix, ambience: 0 } });
assert(!coast.paused && wind.paused, 'Turning off ambience must leave music playing');

controller.transition(coastScene);
controller.playActionSound('menu');
const click = FakeAudio.instances.at(-1);
controller.setHidden(true);
assert(coast.paused && wind.paused && click.paused && timers.size === 0, 'Hiding must pause every layer and stop fades');
controller.setHidden(false);
advance(1000);
assert(!coast.paused && !wind.paused && click.paused, 'Returning must resume loops without replaying actions');
controller.transition(scene);
advance(300);
controller.transition({ ...scene, track: 'night', ambience: 'dusk' });
assert(coast.sourceCleared && wind.sourceCleared, 'Rapid transitions must release both interrupted fades');
controller.dispose();
assert(timers.size === 0 && FakeAudio.instances.every(sound => sound.paused && sound.sourceCleared), 'Dispose must release both sides of each fade');

const musicStatus = [];
const recovery = new audio.RegionAudioController(status => musicStatus.push(status));
recovery.unlock();
FakeAudio.failingPath = '/assets/audio/village-day.mp3';
recovery.transition(scene);
await Promise.resolve();
assert.equal(musicStatus.at(-1), 'unavailable', 'A failed music request must not appear to be playing');
const survivingAmbience = FakeAudio.instances.at(-1);
assert(!survivingAmbience.paused, 'Failed music must not stop ambience');
FakeAudio.failingPath = null;
recovery.setHidden(true);
recovery.transition(forestScene);
recovery.setHidden(false);
assert.equal(musicStatus.at(-1), 'forest-day', 'Returning to the tab must show the latest track');
recovery.dispose();

const effects = new audio.RegionAudioController();
const initialCount = FakeAudio.instances.length;
effects.unlock();
const cuesOnly = { ...mix, music: 0, ambience: 0 };
for (const override of [{ muted: true }, { volume: 0 }, { effects: 0 }]) {
  effects.transition({ ...scene, settings: { ...cuesOnly, ...override } });
  effects.playActionSound('fence-place');
  assert(FakeAudio.instances.length === initialCount, 'Muted and zero-volume actions must not start playback');
}

effects.transition({ ...scene, settings: cuesOnly });
for (const action of ['menu', 'till', 'plant', 'water', 'harvest', 'fence-place']) {
  effects.playActionSound(action);
  const sound = FakeAudio.instances.at(-1);
  assert(sound.src === `/assets/audio/${action}.wav` && sound.playCount === 1 && !sound.loop, `${action} must play once`);
  closeTo(sound.volume, mix.volume * mix.effects, `${action} must follow the selected volume`);
  const wav = readFileSync(`public${sound.src}`);
  assert(wav.toString('ascii', 0, 4) === 'RIFF' && wav.toString('ascii', 8, 12) === 'WAVE', `${action} must be packaged as a WAV`);
  const duration = wav.readUInt32LE(40) / wav.readUInt32LE(28);
  assert(duration > 0 && duration < (action === 'water' ? 0.5 : 0.3), `${action} must be a brief cue`);
}
const [harvest, fence] = FakeAudio.instances.slice(-2);
assert(harvest.paused && !fence.paused, 'A following action must interrupt the previous cue');
effects.transition({ ...scene, settings: { ...cuesOnly, muted: true } });
closeTo(fence.volume, 0, 'Muting must immediately silence a playing cue');
effects.dispose();
assert(fence.paused, 'Disposing the audio controller must stop a playing cue');

const gameSource = readFileSync('src/components/MossbellFarmGame.tsx', 'utf8');
assert(
  gameSource.includes('const volume = parseAudioVolumePercent(event.currentTarget.value);'),
  'The range event value must be captured synchronously before React clears currentTarget',
);
assert(
  !gameSource.includes('volume: Number(event.currentTarget.value) / 100'),
  'A deferred state updater must never read event.currentTarget',
);

console.log('audio system test passed: unlock, track rotation, crossfades, weather, mixer, saved settings, visibility and action cues');
