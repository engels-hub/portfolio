'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { isJumpStep } from '@/lib/map/cube';
import { loadCubeFaces, type FaceTexture } from '@/lib/map/glbCube';
import type { PrefabType } from '@/lib/map/prefabs';
import { createRenderer, type View } from '@/lib/map/render';
import { generateWorld } from '@/lib/map/world';

export interface JourneyStop {
  id: string;
  name: string;
  prefab: PrefabType;
}

interface Props {
  stops: JourneyStop[];
  cubeModel?: string | null;
}

const STEP = 100;
const ACTIVE_RANGE = 2.4;
const DEFAULT_SEED = 4127;
const SMOOTH = 0.2;
const MIN_SPEED = 2.2;
const JUMP_SLOW = 0.5;
const INTRO_MS = 900;

export default function MapJourney({ stops, cubeModel }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const facesRef = useRef<(FaceTexture | null)[]>(undefined);
  const redrawRef = useRef<() => void>(undefined);
  const progress = useRef(0);
  const [mapOn, setMapOn] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [active, setActive] = useState(-1);
  const [started, setStarted] = useState(false);
  const [showFps] = useState(() => new URLSearchParams(window.location.search).has('fps'));
  const [frameMs, setFrameMs] = useState<number>();
  const [workMs, setWorkMs] = useState(0);
  const [cloudMode] = useState((): 'auto' | 'gl' | '2d' => {
    const mode = new URLSearchParams(window.location.search).get('clouds');
    return mode === '2d' || mode === 'gl' ? mode : 'auto';
  });
  const [clouds, setClouds] = useState('');
  const [controlsSlot] = useState(() => document.getElementById('controls'));
  const [seedSlot] = useState(() => document.getElementById('seed'));

  const world = useMemo(() => generateWorld(seed, stops.length), [seed, stops.length]);

  useEffect(() => {
    if (!cubeModel) return;
    let cancelled = false;
    loadCubeFaces(cubeModel)
      .then((loaded) => {
        if (cancelled) return;
        facesRef.current = loaded;
        redrawRef.current?.();
      })
      .catch((err) => console.warn('Cube model not loaded, using drawn faces.', err));
    return () => {
      cancelled = true;
    };
  }, [cubeModel]);

  useEffect(() => {
    const root = document.documentElement;
    const journey = document.getElementById('journey');
    const host = hostRef.current;
    root.classList.toggle('map', mapOn);
    if (!mapOn || !journey || !host) return;

    const renderer = createRenderer(host, { clouds: cloudMode });
    const view: View = {
      p: 0,
      maxP: 0,
      intro: 0,
      active: -1,
      stops,
      w: 0,
      h: 0,
      dpr: 1,
      scale: 1,
      focusY: 0.4,
      labelFont: getComputedStyle(root).getPropertyValue('--font-label').trim() || 'sans-serif',
    };
    const last = world.path.length - 1;
    const introStart = performance.now();
    let raf = 0;
    let lastFrame = 0;
    let first = true;
    let sampled = 0;
    let sampledMs = 0;
    let sampledWork = 0;
    let shownActive = -2;
    let shownStarted: boolean | null = null;

    function frame(now = performance.now()) {
      raf = 0;
      const target = Math.round(Math.max(0, Math.min(last, (window.scrollY - journey!.offsetTop) / STEP)));
      const dt = (lastFrame ? Math.min(64, now - lastFrame) : 16) / 1000;
      if (showFps && lastFrame) {
        sampledMs += now - lastFrame;
        if (++sampled === 30) {
          setFrameMs(sampledMs / sampled);
          setWorkMs(sampledWork / sampled);
          setClouds(renderer.clouds());
          sampled = sampledMs = sampledWork = 0;
        }
      }
      lastFrame = now;
      const gap = Math.abs(target - view.p);
      if (first) {
        view.p = target;
      } else if (gap > 0) {
        let speed = Math.max(MIN_SPEED, gap / SMOOTH);
        if (gap <= 1.5 && isJumpStep(world, Math.floor(view.p))) speed *= JUMP_SLOW;
        view.p += Math.sign(target - view.p) * Math.min(gap, speed * dt);
      }
      first = false;
      view.maxP = Math.max(view.maxP, view.p);
      const opening = Math.min(1, (now - introStart) / INTRO_MS);
      view.intro = 1 - (1 - opening) ** 3;
      progress.current = view.p;

      let nearest = -1;
      let bestD = ACTIVE_RANGE;
      world.anchorIdx.forEach((idx, i) => {
        const d = Math.abs(view.p - idx);
        if (d < bestD) {
          bestD = d;
          nearest = i;
        }
      });
      view.active = nearest;
      if (nearest !== shownActive) setActive((shownActive = nearest));
      if (view.p >= 1 !== shownStarted) setStarted((shownStarted = view.p >= 1));
      view.faces = facesRef.current;
      const began = performance.now();
      renderer.draw(world, view);
      sampledWork += performance.now() - began;

      if (view.p !== target || opening < 1) request();
      else lastFrame = 0;
    }
    function request() {
      if (!raf) raf = requestAnimationFrame(frame);
    }
    function layout() {
      view.w = window.innerWidth;
      view.h = window.innerHeight;
      view.dpr = Math.min(2, window.devicePixelRatio || 1);
      view.scale = Math.max(0.85, Math.min(1.7, view.w / 430));
      view.focusY = view.h < 620 ? 0.34 : 0.4;
      renderer.resize(view);
      journey!.style.height = `${last * STEP + view.h}px`;
      frame();
    }

    layout();
    redrawRef.current = request;
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', layout);
    document.fonts?.ready.then(request);

    return () => {
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', layout);
      if (raf) cancelAnimationFrame(raf);
      redrawRef.current = undefined;
      renderer.destroy();
      root.classList.remove('map');
      journey.style.height = '';
    };
  }, [world, mapOn, stops, showFps, cloudMode]);

  useEffect(() => {
    stops.forEach((stop, i) => {
      document.getElementById(stop.id)?.classList.toggle('active', mapOn && i === active);
    });
  }, [stops, active, mapOn]);

  function nextStop() {
    const target = world.anchorIdx.find((idx) => idx > progress.current + 0.5) ?? world.anchorIdx[0];
    const top = (document.getElementById('journey')?.offsetTop ?? 0) + target * STEP;
    window.scrollTo({ top, behavior: 'smooth' });
  }

  function newMap() {
    window.scrollTo(0, 0);
    setSeed(1000 + Math.floor(Math.random() * 9000));
  }

  function toggleMode() {
    window.scrollTo(0, 0);
    setMapOn((on) => !on);
  }

  return (
    <>
      <div className="map-layer" ref={hostRef} aria-hidden="true" />

      {mapOn && active < 0 && (
        <p id="hint">
          <span>{started ? 'Keep rolling' : 'Scroll to roll the cube'}</span>
        </p>
      )}

      {seedSlot && mapOn && createPortal(
          `Seed ${seed} / ${world.path.length - 1} rolls${frameMs ? ` / ${frameMs.toFixed(1)} ms (${workMs.toFixed(1)} work) / clouds ${clouds}` : ''}`,
          seedSlot,
        )}

      {controlsSlot &&
        createPortal(
          <>
            {mapOn && (
              <>
                <button className="btn primary" type="button" onClick={nextStop}>
                  Next stop
                </button>
                <button className="btn" type="button" onClick={newMap}>
                  New map
                </button>
              </>
            )}
            <button className="btn" type="button" onClick={toggleMode}>
              {mapOn ? 'Read version' : 'Map version'}
            </button>
          </>,
          controlsSlot,
        )}
    </>
  );
}
