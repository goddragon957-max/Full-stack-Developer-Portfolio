import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ADVENTURER_CLASSES,
  KINGDOM_ATELIERS,
  KINGDOM_TRACKS,
  type AdventurerClass,
  type AtelierProject,
  type KingdomSeason,
  type KingdomTimeMode,
} from '../game/kingdom/portfolioData';
import { SEASON_PALETTES } from '../game/kingdom/palette';
import {
  createAmbientParticles,
  KingdomRenderer,
  type AmbientParticle,
  type PlayerState,
  type WarpEffect,
} from '../game/kingdom/renderer';
import { getCharacterPortraitUrl, type Direction } from '../game/kingdom/sprites';
import {
  findNearbyAtelier,
  getKingdomWorld,
  getZoneName,
  isBlocked,
  MAP_H,
  MAP_W,
  TILE_SIZE,
} from '../game/kingdom/worldMap';
import { TouchControls } from './game/TouchControls';
import '../kingdom-pilot.css';

const SEASON_LABELS: Record<KingdomSeason, string> = {
  spring: '봄',
  summer: '여름',
  autumn: '가을',
  winter: '겨울',
};

const SEASONS: readonly KingdomSeason[] = ['spring', 'summer', 'autumn', 'winter'];

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function KingdomPilot() {
  const world = useMemo(() => getKingdomWorld(), []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<KingdomRenderer | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Live simulation state kept in refs for smooth 60fps Canvas loop
  const playerRef = useRef<PlayerState>({
    tileX: 17.5,
    tileY: 19.6,
    facing: 'down',
    moving: false,
    walkPhase: 0,
  });
  const keysRef = useRef<Set<string>>(new Set());
  const touchDirection = useRef<Direction | null>(null);
  const pendingTap = useRef<Direction | null>(null);
  const warpRef = useRef<WarpEffect | null>(null);
  const particlesRef = useRef<AmbientParticle[]>(createAmbientParticles(46));

  // React UI state
  const [season, setSeason] = useState<KingdomSeason>('spring');
  const [timeMode, setTimeMode] = useState<KingdomTimeMode>('day');
  const [playerClass, setPlayerClass] = useState<AdventurerClass>('knight');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [touch, setTouch] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(touch);
  const [hidden, setHidden] = useState(document.hidden);
  const [zone, setZone] = useState(() => getZoneName(17.5, 22.8));
  const [nearbyAtelier, setNearbyAtelier] = useState<AtelierProject | null>(null);
  const [promptDismissedId, setPromptDismissedId] = useState<string | null>(null);
  const [openAtelier, setOpenAtelier] = useState<AtelierProject | null>(null);
  const [classPickerOpen, setClassPickerOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const controlsBlocked = hidden || Boolean(openAtelier || classPickerOpen || mapOpen) || (touch && !sidebarCollapsed);

  // Audio player state
  const [trackIndex, setTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.45);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Keep refs synced with React state for the rAF loop
  const seasonRef = useRef(season);
  const timeModeRef = useRef(timeMode);
  const classRef = useRef(playerClass);
  const reducedMotionRef = useRef(reducedMotion);
  const modalOpenRef = useRef(false);
  const nearbyRef = useRef<AtelierProject | null>(null);

  useEffect(() => {
    seasonRef.current = season;
  }, [season]);
  useEffect(() => {
    timeModeRef.current = timeMode;
  }, [timeMode]);
  useEffect(() => {
    classRef.current = playerClass;
  }, [playerClass]);
  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);
  const stopMovement = useCallback(() => {
    keysRef.current.clear();
    touchDirection.current = null;
    pendingTap.current = null;
  }, []);

  useEffect(() => {
    modalOpenRef.current = controlsBlocked;
    if (controlsBlocked) stopMovement();
  }, [controlsBlocked, stopMovement]);

  useEffect(() => {
    const pointer = window.matchMedia('(pointer: coarse)');
    const updatePointer = () => {
      stopMovement();
      setTouch(pointer.matches);
      setSidebarCollapsed(pointer.matches);
    };
    const onVisibility = () => {
      setHidden(document.hidden);
      if (document.hidden) {
        stopMovement();
        audioRef.current?.pause();
        setIsPlaying(false);
      }
    };
    pointer.addEventListener('change', updatePointer);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', stopMovement);
    window.addEventListener('pagehide', stopMovement);
    window.addEventListener('resize', stopMovement);
    return () => {
      pointer.removeEventListener('change', updatePointer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', stopMovement);
      window.removeEventListener('pagehide', stopMovement);
      window.removeEventListener('resize', stopMovement);
    };
  }, [stopMovement]);

  const portraitUrl = useMemo(() => getCharacterPortraitUrl(playerClass), [playerClass]);
  const classPortraits = useMemo(
    () => ({
      knight: getCharacterPortraitUrl('knight'),
      mage: getCharacterPortraitUrl('mage'),
      engineer: getCharacterPortraitUrl('engineer'),
    }),
    [],
  );

  const currentClassInfo = useMemo(
    () => ADVENTURER_CLASSES.find((c) => c.id === playerClass) ?? ADVENTURER_CLASSES[0],
    [playerClass],
  );

  const warpToAtelier = useCallback((atelier: AtelierProject) => {
    const p = playerRef.current;
    warpRef.current = {
      fromX: p.tileX,
      fromY: p.tileY,
      toX: atelier.spawnTileX,
      toY: atelier.spawnTileY,
      startedAt: performance.now(),
      durationMs: 560,
    };
    p.tileX = atelier.spawnTileX;
    p.tileY = atelier.spawnTileY;
    p.facing = 'up';
    p.moving = false;
    nearbyRef.current = atelier;
    setNearbyAtelier(atelier);
    setPromptDismissedId(null);
    setZone(getZoneName(p.tileX, p.tileY));
    if (touch) setSidebarCollapsed(true);
    setMapOpen(false);
    setOpenAtelier(null);
  }, [touch]);

  // Keyboard listener (WASD / Arrow movement + Enter/E interact + M minimap + Esc close)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (openAtelier) {
          setOpenAtelier(null);
          return;
        }
        if (classPickerOpen) {
          setClassPickerOpen(false);
          return;
        }
        if (mapOpen) {
          setMapOpen(false);
          return;
        }
        if (nearbyRef.current) {
          setPromptDismissedId(nearbyRef.current.id);
        }
        return;
      }

      if (e.code === 'KeyM' && !openAtelier && !classPickerOpen) {
        e.preventDefault();
        setMapOpen((prev) => !prev);
        return;
      }

      if ((e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Space') && !modalOpenRef.current) {
        if (nearbyRef.current) {
          e.preventDefault();
          setOpenAtelier(nearbyRef.current);
          return;
        }
      }

      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD'
      ) {
        if (!modalOpenRef.current) {
          e.preventDefault();
          keysRef.current.add(e.code);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [classPickerOpen, mapOpen, openAtelier]);

  // Main 60fps Simulation & Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (!rendererRef.current) {
      rendererRef.current = new KingdomRenderer();
    }
    const renderer = rendererRef.current;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastMs = performance.now();
    let lastZoneTitle = getZoneName(playerRef.current.tileX, playerRef.current.tileY).title;

    const tick = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const p = playerRef.current;
      const keys = keysRef.current;
      let dx = 0;
      let dy = 0;
      if (!modalOpenRef.current) {
        // A quick tap can begin and end between two animation frames.
        const held = touchDirection.current ?? pendingTap.current;
        pendingTap.current = null;
        if (held === 'left' || keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1;
        if (held === 'right' || keys.has('ArrowRight') || keys.has('KeyD')) dx += 1;
        if (held === 'up' || keys.has('ArrowUp') || keys.has('KeyW')) dy -= 1;
        if (held === 'down' || keys.has('ArrowDown') || keys.has('KeyS')) dy += 1;
      }

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        const speedTilesPerSec = 5.4;
        const stepX = (dx / len) * speedTilesPerSec * dt;
        const stepY = (dy / len) * speedTilesPerSec * dt;

        // Smooth facing update
        let facing: Direction = p.facing;
        if (Math.abs(dx) > Math.abs(dy)) {
          facing = dx < 0 ? 'left' : 'right';
        } else {
          facing = dy < 0 ? 'up' : 'down';
        }
        p.facing = facing;

        // Axis-separated sliding AABB collision so corners glide smoothly!
        const nextX = p.tileX + stepX;
        if (!isBlocked(world, nextX, p.tileY)) {
          p.tileX = nextX;
        }
        const nextY = p.tileY + stepY;
        if (!isBlocked(world, p.tileX, nextY)) {
          p.tileY = nextY;
        }

        p.moving = true;
        p.walkPhase += dt * 9.5;
      } else {
        p.moving = false;
        p.walkPhase = 0;
      }

      // Check zone & nearby atelier changes without unnecessary React re-renders
      const nextZone = getZoneName(p.tileX, p.tileY);
      if (nextZone.title !== lastZoneTitle) {
        lastZoneTitle = nextZone.title;
        setZone(nextZone);
      }

      const near = findNearbyAtelier(p.tileX, p.tileY);
      if (near?.id !== nearbyRef.current?.id) {
        nearbyRef.current = near;
        setNearbyAtelier(near);
        setPromptDismissedId(null);
      }

      // Expire completed portal warp effect
      if (warpRef.current && nowMs - warpRef.current.startedAt > warpRef.current.durationMs) {
        warpRef.current = null;
      }

      // Update drifting seasonal particles
      if (!reducedMotionRef.current) {
        const maxW = MAP_W * TILE_SIZE;
        const maxH = MAP_H * TILE_SIZE;
        const isWinter = seasonRef.current === 'winter';
        for (const pt of particlesRef.current) {
          const drift = Math.sin(nowMs * 0.002 + pt.phase) * (isWinter ? 6 : 10);
          pt.x += (pt.vx + drift) * dt;
          pt.y += pt.vy * (isWinter ? 1.35 : 0.85) * dt;
          if (pt.x < 0) pt.x += maxW;
          if (pt.x > maxW) pt.x -= maxW;
          if (pt.y > maxH) pt.y -= maxH;
        }
      }

      renderer.render({
        ctx,
        viewportW: canvas.width,
        viewportH: canvas.height,
        world,
        player: p,
        playerClass: classRef.current,
        season: seasonRef.current,
        timeMode: timeModeRef.current,
        reducedMotion: reducedMotionRef.current,
        nowMs,
        nearbyAtelier: nearbyRef.current,
        warp: warpRef.current,
        particles: particlesRef.current,
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [world]);

  // Draw Pixel Minimap whenever map modal is open
  useEffect(() => {
    if (!mapOpen) return;
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tilePx = 12;
    canvas.width = MAP_W * tilePx;
    canvas.height = MAP_H * tilePx;
    ctx.imageSmoothingEnabled = false;
    const pal = SEASON_PALETTES[season];

    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const t = world.tiles[y][x];
        ctx.fillStyle =
          t === 'water'
            ? pal.waterBase
            : t === 'road'
              ? pal.roadBase
              : t === 'cobble'
                ? pal.cobbleBase
                : t === 'bridge'
                  ? pal.woodLight
                  : t === 'wheat'
                    ? pal.wheatMid
                    : t === 'wall'
                      ? pal.stoneDark
                      : pal.grassBase;
        ctx.fillRect(x * tilePx, y * tilePx, tilePx, tilePx);
      }
    }

    // Draw Atelier footprints & accent roofs
    for (const a of KINGDOM_ATELIERS) {
      const w = a.kind === 'atelier' ? 4 * tilePx : 2 * tilePx;
      const h = a.kind === 'atelier' ? 4 * tilePx : 2 * tilePx;
      ctx.fillStyle = '#1b1d2e';
      ctx.fillRect(a.tileX * tilePx - 1, a.tileY * tilePx - 1, w + 2, h + 2);
      ctx.fillStyle = a.accent;
      ctx.fillRect(a.tileX * tilePx, a.tileY * tilePx, w, h);
    }

    // Draw Player position marker
    const px = Math.round(playerRef.current.tileX * tilePx);
    const py = Math.round(playerRef.current.tileY * tilePx);
    ctx.fillStyle = '#1b1d2e';
    ctx.fillRect(px - 6, py - 6, 12, 12);
    ctx.fillStyle = '#fff59d';
    ctx.fillRect(px - 4, py - 4, 8, 8);
  }, [mapOpen, season, world]);

  // Audio player lifecycle
  const currentTrack = KINGDOM_TRACKS[trackIndex] ?? KINGDOM_TRACKS[0];

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume;
  }, [isMuted, volume]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      void audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [isPlaying]);

  const selectTrack = useCallback(
    (delta: number) => {
      const next = (trackIndex + delta + KINGDOM_TRACKS.length) % KINGDOM_TRACKS.length;
      setTrackIndex(next);
      setCurrentTime(0);
      setTimeout(() => {
        const audio = audioRef.current;
        if (audio && isPlaying) {
          void audio.play().catch(() => setIsPlaying(false));
        }
      }, 40);
    },
    [isPlaying, trackIndex],
  );

  const showPrompt = nearbyAtelier && promptDismissedId !== nearbyAtelier.id && !openAtelier;

  return (
    <section
      className="kingdom-root"
      data-kingdom-pilot="castle-kingdom-v1"
      data-season={season}
      data-time={timeMode}
      data-class={playerClass}
    >
      <canvas ref={canvasRef} className="kingdom-canvas" />

      {/* Top RPG Navigation & Environment Bar */}
      <header className="kp-topbar">
        <div className="kp-brand">
          <span className="kp-brand-crest" aria-hidden="true">
            SY
          </span>
          <div className="kp-brand-text">
            <span className="kp-brand-title">SY&apos;s Dev Kingdom</span>
            <span className="kp-brand-sub">2D Pixel RPG Portfolio · Pilot</span>
          </div>
        </div>

        <div className="kp-controls">
          <button
            type="button"
            className="kp-icon-btn"
            data-active={mapOpen ? 'true' : 'false'}
            onClick={() => setMapOpen((prev) => !prev)}
            aria-label="왕국 지도"
          >
            🗺 지도{!touch && ' (M)'}
          </button>

          <div className="kp-pill-group" role="group" aria-label="시간대">
            <button
              type="button"
              className="kp-seg-btn"
              data-active={timeMode === 'day' ? 'true' : 'false'}
              onClick={() => setTimeMode('day')}
            >
              ☀ 낮
            </button>
            <button
              type="button"
              className="kp-seg-btn"
              data-active={timeMode === 'night' ? 'true' : 'false'}
              onClick={() => setTimeMode('night')}
            >
              🌙 밤
            </button>
          </div>

          <div className="kp-pill-group" role="group" aria-label="계절">
            {SEASONS.map((s) => (
              <button
                key={s}
                type="button"
                className="kp-seg-btn"
                data-active={season === s ? 'true' : 'false'}
                onClick={() => setSeason(s)}
              >
                {SEASON_LABELS[s]}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="kp-icon-btn"
            data-active={!reducedMotion ? 'true' : 'false'}
            onClick={() => setReducedMotion((prev) => !prev)}
          >
            모션
          </button>

          <a className="kp-back-link" href="/">
            기존 마을 ↗
          </a>
        </div>
      </header>

      {/* Top-Left Character Portrait & Zone Card */}
      <aside className="kp-status-card kp-frame" aria-label="현재 구역 및 모험가">
        <div className="kp-portrait-wrap">
          <img
            src={portraitUrl}
            alt={currentClassInfo.name}
            className="kp-portrait-img"
          />
        </div>
        <div className="kp-status-body">
          <h1 className="kp-zone-title">{zone.title}</h1>
          <p className="kp-zone-sub">{zone.subtitle}</p>
          <div className="kp-status-row">
            <span className="kp-class-tag">{currentClassInfo.name}</span>
            <button
              type="button"
              className="kp-mini-btn"
              onClick={() => setClassPickerOpen(true)}
            >
              바꾸기
            </button>
          </div>
        </div>
      </aside>

      {/* Right Collapsible Portfolio Warp Sidebar */}
      <div
        className="kp-sidebar-shell"
        data-collapsed={sidebarCollapsed ? 'true' : 'false'}
      >
        <button
          type="button"
          className="kp-sidebar-toggle"
          onClick={() => setSidebarCollapsed((prev) => !prev)}
          aria-expanded={!sidebarCollapsed}
          aria-label={sidebarCollapsed ? '포트폴리오 목록 펼치기' : '포트폴리오 목록 접기'}
        >
          {touch ? (sidebarCollapsed ? '목록' : '닫기') : (sidebarCollapsed ? '‹' : '›')}
        </button>

        <aside className="kp-sidebar kp-frame" aria-label="포트폴리오 프로젝트 목록">
          <div className="kp-sidebar-head">
            <span className="kp-sidebar-title">PORTFOLIO</span>
            <span className="kp-sidebar-count">{KINGDOM_ATELIERS.length}</span>
          </div>

          <div className="kp-sidebar-list">
            <p className="kp-sidebar-hint">
              항목을 누르면 포탈로 즉시 워프해 해당 아틀리에 앞으로 이동합니다.
            </p>

            <div>
              <div className="kp-group-label">성채 아틀리에 (4)</div>
              <ul className="kp-project-list">
                {KINGDOM_ATELIERS.filter((a) => a.kind === 'atelier').map((atelier) => {
                  const isHere = nearbyAtelier?.id === atelier.id;
                  return (
                    <li key={atelier.id}>
                      <button
                        type="button"
                        className="kp-project-btn"
                        data-active={isHere ? 'true' : 'false'}
                        onClick={() => warpToAtelier(atelier)}
                      >
                        <span className="kp-project-left">
                          <span className="kp-swatch" data-category={atelier.category} />
                          <span className="kp-project-name">{atelier.shortLabel}</span>
                        </span>
                        <span
                          className="kp-project-badge"
                          data-here={isHere ? 'true' : 'false'}
                        >
                          {isHere ? '여기' : atelier.badge}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div>
              <div className="kp-group-label">중앙 광장 (1)</div>
              <ul className="kp-project-list">
                {KINGDOM_ATELIERS.filter((a) => a.kind === 'monument').map((monument) => {
                  const isHere = nearbyAtelier?.id === monument.id;
                  return (
                    <li key={monument.id}>
                      <button
                        type="button"
                        className="kp-project-btn"
                        data-active={isHere ? 'true' : 'false'}
                        onClick={() => warpToAtelier(monument)}
                      >
                        <span className="kp-project-left">
                          <span className="kp-swatch" data-category={monument.category} />
                          <span className="kp-project-name">{monument.shortLabel}</span>
                        </span>
                        <span
                          className="kp-project-badge"
                          data-here={isHere ? 'true' : 'false'}
                        >
                          {isHere ? '여기' : monument.badge}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </aside>
      </div>

      {/* Bottom-Left Key Hint OR Nearby Atelier Prompt */}
      {touch ? (
        <TouchControls
          disabled={controlsBlocked}
          actionDisabled={controlsBlocked || !nearbyAtelier}
          actionLabel={nearbyAtelier ? `${nearbyAtelier.shortLabel} 열기` : '살펴보기'}
          onMove={(direction) => {
            if (!touchDirection.current) pendingTap.current = direction;
            touchDirection.current = direction;
          }}
          onStop={() => { touchDirection.current = null; }}
          onInteract={() => setOpenAtelier(nearbyAtelier)}
        />
      ) : !showPrompt ? (
        <div className="kp-keyguide kp-frame" aria-label="조작 안내">
          <span className="kp-key-pair">
            <kbd className="kp-kbd">←↑↓→</kbd>
            <kbd className="kp-kbd">WASD</kbd>
            <span>걷기</span>
          </span>
          <span className="kp-key-pair">
            <kbd className="kp-kbd">Enter</kbd>
            <span>들어가기 · 살펴보기</span>
          </span>
          <span className="kp-key-pair">
            <kbd className="kp-kbd">M</kbd>
            <span>지도</span>
          </span>
        </div>
      ) : (
        <div className="kp-prompt-card kp-frame" role="region" aria-label="아틀리에 입장 안내">
          <div className="kp-prompt-icon" data-category={nearbyAtelier.category}>
            {nearbyAtelier.kind === 'monument' ? '★' : '⌂'}
          </div>
          <div className="kp-prompt-body">
            <div className="kp-prompt-head">
              <h2 className="kp-prompt-title">{nearbyAtelier.name}</h2>
              <span className="kp-prompt-cat">{nearbyAtelier.categoryLabel}</span>
            </div>
            <p className="kp-prompt-tagline">“{nearbyAtelier.tagline}”</p>
            <div className="kp-prompt-actions">
              <button
                type="button"
                className="kp-btn-primary"
                onClick={() => setOpenAtelier(nearbyAtelier)}
              >
                ▶ {nearbyAtelier.kind === 'monument' ? '소개 읽어보기' : '아틀리에 들어가기'}
              </button>
              <kbd className="kp-kbd">Enter</kbd>
              <button
                type="button"
                className="kp-btn-secondary"
                onClick={() => setPromptDismissedId(nearbyAtelier.id)}
              >
                계속 걷기
              </button>
              <kbd className="kp-kbd">Esc</kbd>
            </div>
          </div>
        </div>
      )}

      {/* Bottom RPG OST Music Player */}
      <footer className="kp-audio-bar kp-frame" aria-label="배경 음악 플레이어">
        <audio
          ref={audioRef}
          preload="metadata"
          src={currentTrack.src}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
          onEnded={() => selectTrack(1)}
        />
        <div className="kp-track-info">
          <div className="kp-track-art" aria-hidden="true">
            ♪
          </div>
          <div className="kp-track-meta">
            <span className="kp-track-title">{currentTrack.title}</span>
            <span className="kp-track-sub">
              {trackIndex + 1} / {KINGDOM_TRACKS.length} · {currentTrack.subtitle}
            </span>
          </div>
        </div>

        <div className="kp-audio-controls">
          <button
            type="button"
            className="kp-audio-btn"
            onClick={() => selectTrack(-1)}
            aria-label="이전 곡"
          >
            ⏮
          </button>
          <button
            type="button"
            className="kp-audio-btn"
            data-primary="true"
            onClick={togglePlay}
            aria-label={isPlaying ? '일시정지' : '재생'}
          >
            {isPlaying ? '⏸' : '▶'}
          </button>
          <button
            type="button"
            className="kp-audio-btn"
            onClick={() => selectTrack(1)}
            aria-label="다음 곡"
          >
            ⏭
          </button>
        </div>

        <div className="kp-audio-progress">
          <span>{formatSeconds(currentTime)}</span>
          <input
            type="range"
            className="kp-slider"
            min={0}
            max={duration || 1}
            step={1}
            value={Math.min(currentTime, duration || 1)}
            aria-label="재생 위치"
            onChange={(e) => {
              const next = Number(e.target.value);
              if (audioRef.current) audioRef.current.currentTime = next;
              setCurrentTime(next);
            }}
          />
          <span>{formatSeconds(duration)}</span>
        </div>

        <div className="kp-audio-vol">
          <button
            type="button"
            className="kp-audio-btn"
            onClick={() => setIsMuted((prev) => !prev)}
            aria-label={isMuted ? '음소거 해제' : '음소거'}
          >
            {isMuted ? '✕' : '♪'}
          </button>
          <input
            type="range"
            className="kp-slider"
            min={0}
            max={1}
            step={0.05}
            value={isMuted ? 0 : volume}
            aria-label="음량"
            onChange={(e) => {
              const next = Number(e.target.value);
              setVolume(next);
              if (next > 0 && isMuted) setIsMuted(false);
            }}
          />
        </div>
      </footer>

      {/* Atelier Portfolio Detail Modal */}
      {openAtelier && (
        <div
          className="kp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={openAtelier.name}
          onClick={() => setOpenAtelier(null)}
        >
          <div className="kp-modal kp-frame" onClick={(e) => e.stopPropagation()}>
            <div className="kp-modal-head">
              <div className="kp-modal-title-wrap">
                <span className="kp-modal-eyebrow">{openAtelier.categoryLabel}</span>
                <h2 className="kp-modal-title">{openAtelier.name}</h2>
              </div>
              <button
                type="button"
                className="kp-close-btn"
                onClick={() => setOpenAtelier(null)}
                aria-label="닫기"
              >
                ✕
              </button>
            </div>

            <div className="kp-modal-body">
              <p className="kp-summary-text">{openAtelier.summary}</p>

              <div>
                <h3 className="kp-section-heading">핵심 수행 내용</h3>
                <ul className="kp-highlight-list">
                  {openAtelier.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="kp-section-heading">사용 기술 및 도구</h3>
                <div className="kp-stack-row">
                  {openAtelier.stack.map((tech) => (
                    <span key={tech} className="kp-stack-chip">
                      {tech}
                    </span>
                  ))}
                </div>
              </div>

              <div className="kp-judgment-box">
                <strong>개발 판단 기준:</strong> {openAtelier.judgmentNote}
              </div>
            </div>

            <div className="kp-modal-foot">
              <button
                type="button"
                className="kp-btn-secondary"
                onClick={() => {
                  const idx = KINGDOM_ATELIERS.findIndex((a) => a.id === openAtelier.id);
                  const next = KINGDOM_ATELIERS[(idx + 1) % KINGDOM_ATELIERS.length];
                  warpToAtelier(next);
                }}
              >
                다음 아틀리에로 워프 →
              </button>
              <button
                type="button"
                className="kp-btn-primary"
                onClick={() => setOpenAtelier(null)}
              >
                성채로 돌아가기 (Esc)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Adventurer Class Picker Modal */}
      {classPickerOpen && (
        <div
          className="kp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="모험가 선택"
          onClick={() => setClassPickerOpen(false)}
        >
          <div className="kp-modal kp-frame" onClick={(e) => e.stopPropagation()}>
            <div className="kp-modal-head">
              <div className="kp-modal-title-wrap">
                <span className="kp-modal-eyebrow">ADVENTURER</span>
                <h2 className="kp-modal-title">모험가 캐릭터를 선택하세요</h2>
              </div>
              <button
                type="button"
                className="kp-close-btn"
                onClick={() => setClassPickerOpen(false)}
                aria-label="닫기"
              >
                ✕
              </button>
            </div>

            <div className="kp-modal-body">
              <div className="kp-class-grid">
                {ADVENTURER_CLASSES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="kp-class-card"
                    data-selected={playerClass === item.id ? 'true' : 'false'}
                    onClick={() => {
                      setPlayerClass(item.id);
                      setClassPickerOpen(false);
                    }}
                  >
                    <img
                      src={classPortraits[item.id]}
                      alt={item.name}
                      className="kp-class-portrait"
                    />
                    <span className="kp-class-name">{item.name}</span>
                    <span className="kp-class-role">{item.role}</span>
                    <p className="kp-class-blurb">{item.blurb}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Kingdom Overview Minimap Modal */}
      {mapOpen && (
        <div
          className="kp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="왕국 지도"
          onClick={() => setMapOpen(false)}
        >
          <div className="kp-modal kp-frame" onClick={(e) => e.stopPropagation()}>
            <div className="kp-modal-head">
              <div className="kp-modal-title-wrap">
                <span className="kp-modal-eyebrow">WORLD MAP · PILOT DISTRICT</span>
                <h2 className="kp-modal-title">풀스택 성채 지도</h2>
              </div>
              <button
                type="button"
                className="kp-close-btn"
                onClick={() => setMapOpen(false)}
                aria-label="닫기"
              >
                ✕
              </button>
            </div>

            <div className="kp-modal-body">
              <div className="kp-map-wrap">
                <canvas
                  ref={minimapRef}
                  className="kp-minimap-canvas"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const tx = ((e.clientX - rect.left) / rect.width) * MAP_W;
                    const ty = ((e.clientY - rect.top) / rect.height) * MAP_H;
                    let closest: AtelierProject | null = null;
                    let best = Infinity;
                    for (const a of KINGDOM_ATELIERS) {
                      const d = Math.hypot(tx - (a.tileX + 2), ty - (a.tileY + 2));
                      if (d < best) {
                        best = d;
                        closest = a;
                      }
                    }
                    if (closest && best < 6) {
                      warpToAtelier(closest);
                    }
                  }}
                />
                <div className="kp-map-legend">
                  {KINGDOM_ATELIERS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      className="kp-mini-btn"
                      onClick={() => warpToAtelier(a)}
                    >
                      {a.shortLabel} 이동
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
