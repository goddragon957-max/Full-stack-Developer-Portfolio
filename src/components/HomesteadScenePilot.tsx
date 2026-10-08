import { useCallback, useEffect, useMemo, useState } from 'react';
import { PhaserGameHost } from './game/PhaserGameHost';
import { TouchControls } from './game/TouchControls';
import type { PhaserInputIntent, PhaserWorldSnapshot } from '../game/phaser/bridge';
import { INTERIOR_INFO } from '../game/interiorWorld';
import {
  HOMESTEAD_INTERIOR_ENTRY, HOMESTEAD_SIZE, createHomesteadPlayer,
  getHomesteadInteraction, moveInHomestead, type HomesteadLocation,
} from '../game/homesteadPilot';
import art from '../../public/assets/homestead-scene-v1/manifest.json';
import '../homestead-scene.css';

const playerAsset = (facing: string, frame: number) => `/assets/art-remaster-v2/runtime/player/${facing}-${frame}.png`;
const noCameraChange = () => undefined;

export function HomesteadScenePilot() {
  const [location, setLocation] = useState<HomesteadLocation>('yard');
  const [player, setPlayer] = useState(createHomesteadPlayer);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [dialogue, setDialogue] = useState(false);
  const [touch, setTouch] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  const interaction = getHomesteadInteraction(player, location);
  const enabled = ready && !dialogue && !error;
  const stop = useCallback(() => setPlayer(current => current.walking ? { ...current, walking: false } : current), []);
  const interact = useCallback(() => {
    if (dialogue) { setDialogue(false); return; }
    if (!ready || error) return;
    stop();
    if (interaction === 'mailbox') { setDialogue(true); return; }
    if (interaction === 'door' || interaction === 'exit') {
      setReady(false);
      setPlayer(interaction === 'door'
        ? { ...HOMESTEAD_INTERIOR_ENTRY, walking: false }
        : { x: 16, y: 8, facing: 'down', walking: false });
      setLocation(interaction === 'door' ? 'interior' : 'yard');
    }
  }, [dialogue, error, interaction, ready, stop]);
  const input = useCallback((intent: PhaserInputIntent) => {
    if (intent.type === 'stop-moving') { stop(); return; }
    if (!enabled) return;
    if (intent.type === 'move') setPlayer(current => moveInHomestead(current, intent.direction, location));
    if (intent.type === 'interact') interact();
  }, [enabled, interact, location, stop]);

  useEffect(() => {
    const resize = () => { setTouch(window.matchMedia('(pointer: coarse)').matches); stop(); };
    window.addEventListener('resize', resize);
    window.addEventListener('blur', stop);
    window.addEventListener('pagehide', stop);
    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('blur', stop);
      window.removeEventListener('pagehide', stop);
    };
  }, [stop]);
  useEffect(() => {
    if (!dialogue) return;
    const close = (event: KeyboardEvent) => {
      if ((event.code === 'KeyE' || event.code === 'Escape') && !event.repeat) {
        event.preventDefault(); setDialogue(false);
      }
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [dialogue]);

  const snapshot = useMemo<PhaserWorldSnapshot>(() => {
    const footX = (player.x + .5) * 32;
    const footY = (player.y + .5) * 32;
    return {
      revision: `homestead:${location}:${player.x}:${player.y}:${player.facing}:${enabled}`,
      groundedMovement: true,
      region: 'farm-village',
      worldWidth: location === 'yard' ? HOMESTEAD_SIZE.width : 24 * 32,
      worldHeight: location === 'yard' ? HOMESTEAD_SIZE.height : 16 * 32,
      // Existing fit-center camera keeps the whole illustration in view.
      compactViewport: false,
      mapAsset: location === 'yard' ? art.background : INTERIOR_INFO.farmhouse.mapAsset,
      environment: { time: { mode: 'day', phase: 'day', clock: '09:00' }, season: { year: 1, id: 'spring', day: 1 }, weather: 'sunny' },
      inputEnabled: enabled, transition: null,
      entities: [], fences: [], plots: [], animals: [],
      effects: location === 'yard' ? [{
        id: 'homestead-oak-foreground', asset: art.tree.asset,
        x: art.tree.x, y: art.tree.y, width: art.tree.width, height: art.tree.height,
        depth: 10 + art.tree.footY * 10 / 32,
      }] : [],
      player: {
        id: 'player', asset: playerAsset(player.facing, 1),
        x: footX - 24, y: footY - 62, width: 48, height: 64,
        depth: 10 + footY * 10 / 32 + .01,
        footInset: 2, walkStridePx: 12,
        idleAsset: playerAsset(player.facing, 1),
        frames: [0, 1, 2].map(frame => playerAsset(player.facing, frame)),
      },
      hints: interaction && !dialogue ? [{ id: 'homestead-action', x: footX + 26, y: footY - 32, width: 20, height: 20, depth: 1000, tone: 'nearby', label: 'E' }] : [],
    };
  }, [dialogue, enabled, interaction, location, player]);
  const actionLabel = dialogue ? '닫기' : interaction === 'door' ? '들어가기' : interaction === 'exit' ? '나가기' : interaction === 'mailbox' ? '편지 읽기' : '살펴보기';

  return (
    <section className="homestead-pilot" data-homestead-pilot="image-first-v1"
      data-location={location} data-player-x={player.x} data-player-y={player.y}
      data-facing={player.facing} data-ready={ready ? 'true' : 'false'}
      data-dialogue-open={dialogue ? 'true' : 'false'} data-nearby={interaction ?? ''}
      data-layout={touch ? 'touch' : 'keyboard'} data-storage="isolated-memory-only">
      <PhaserGameHost key={`${location}:${retry}`} snapshot={snapshot} onInputIntent={input}
        onReady={() => { setReady(true); setError(null); }} onError={setError} onCameraChange={noCameraChange} />
      <header className="homestead-plaque"><span>MOSSBELL</span><strong>{location === 'yard' ? '작은 농가' : '농가 안'}</strong></header>
      <a className="homestead-return" href="?village=expanded">기존 마을</a>
      {!ready && !error && <div className="homestead-loading" role="status">장면을 불러오는 중…</div>}
      {error && <div className="homestead-loading" role="alert"><p>장면을 불러오지 못했어요.</p><button onClick={() => { setError(null); setReady(false); setRetry(n => n + 1); }}>다시 시도</button><a href="?village=expanded">기존 마을로 돌아가기</a></div>}
      {!touch && ready && <div className="homestead-key-guide"><kbd>WASD</kbd><span>걷기</span><kbd>E</kbd><span>{actionLabel}</span></div>}
      {touch && <TouchControls disabled={!enabled} actionDisabled={(!enabled && !dialogue) || (!interaction && !dialogue)} actionLabel={actionLabel}
        onMove={direction => input({ type: 'move', direction })} onStop={stop} onInteract={interact} />}
      {dialogue && <div className="homestead-letter" role="status" aria-live="polite"><span>우편함</span><p>새 농가에 오신 걸 환영해요. 오늘은 마당을 천천히 둘러보세요.</p><button onClick={() => setDialogue(false)}>E · 닫기</button></div>}
      {touch && <p className="homestead-orientation">가로로 돌리면 마당이 더 넓게 보여요.</p>}
    </section>
  );
}
