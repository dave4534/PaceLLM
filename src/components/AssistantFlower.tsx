'use client';

// Pace Assistant's start-screen picture (Dave, 2026-12-01, direction C1 "Bloom and drift"): his flower with two chat
// bubbles, a note and two sparkles, drawn as black lines on white. The parts pop out of the flower, float gently, and
// every 4 s drift clockwise to the next of Dave's three states. The flower itself never breathes. Still on state 1 for
// people who ask for reduced motion. Drawn as an inline SVG, like the Slack mark and the logo.
import {useEffect, useRef} from 'react';
import {FLOWER_ORDER, FLOWER_PARTS} from './intro/assistant-flower-data';

type Key = (typeof FLOWER_ORDER)[number];
const ITEMS: Key[] = ['card', 'note', 'bubble', 'spark1', 'spark2'];
const F = FLOWER_PARTS.flower.c;
const INTRO = 1.6;
const HOLD = 2.2;
const MOVE = 1.8;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const back = (t: number) => 1 + 2.5 * Math.pow(t - 1, 3) + 1.5 * Math.pow(t - 1, 2);
const elastic = (t: number) =>
  t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -9 * t) * Math.sin(((t * 10 - 0.75) * 2 * Math.PI) / 3) + 1;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const state = (k: Key, i: number) => FLOWER_PARTS[k].s[i % 3];

function turn(k: Key, i: number, t: number) {
  const a = state(k, i)[2];
  let d = state(k, i + 1)[2] - a;
  if (k === 'flower') {
    if (d <= 0) d += 360; // the flower always turns clockwise
  } else {
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
  }
  return a + d * t;
}

// Moves a part around the flower's centre, clockwise, unless its next spot is only a little behind it.
function orbit(k: Key, i: number, t: number): [number, number] {
  const a = state(k, i);
  const b = state(k, i + 1);
  const pa = Math.atan2(a[1] - F[1], a[0] - F[0]);
  const pb = Math.atan2(b[1] - F[1], b[0] - F[0]);
  let d = pb - pa;
  if (d <= 0) d += Math.PI * 2;
  if (d > Math.PI * 1.5) d -= Math.PI * 2;
  const r = lerp(Math.hypot(a[0] - F[0], a[1] - F[1]), Math.hypot(b[0] - F[0], b[1] - F[1]), t);
  const ang = pa + d * t;
  return [F[0] + Math.cos(ang) * r, F[1] + Math.sin(ang) * r];
}

const transform = (k: Key, x: number, y: number, r: number, s: number) => {
  const c = FLOWER_PARTS[k].c;
  return `translate(${x} ${y}) rotate(${r}) scale(${s}) translate(${-c[0]} ${-c[1]})`;
};

function frame(T: number): Record<Key, string> {
  const L = Math.max(0, T - INTRO);
  const i = Math.floor(L / (HOLD + MOVE));
  const u = L % (HOLD + MOVE);
  const t = T < INTRO || u < HOLD ? 0 : ease((u - HOLD) / MOVE);
  const out = {} as Record<Key, string>;
  ITEMS.forEach((k, j) => {
    let [x, y] = orbit(k, i, t);
    let s = 1;
    if (T < INTRO) {
      const e = elastic(clamp((T - 0.35 - j * 0.13) / 0.9));
      x = lerp(F[0], x, e);
      y = lerp(F[1], y, e);
      s = Math.max(0.001, e);
    }
    out[k] = transform(k, x, y + Math.sin(T * 1.6 + j * 1.3) * 10, turn(k, i, t) + Math.sin(T * 1.1 + j) * 3, s);
  });
  let fr = turn('flower', i, t);
  let fs = 1;
  if (T < INTRO) {
    const p = back(clamp(T / 0.9));
    fr += -120 * (1 - p);
    fs = Math.max(0.001, p);
  }
  out.flower = transform(
    'flower',
    lerp(state('flower', i)[0], state('flower', i + 1)[0], t),
    lerp(state('flower', i)[1], state('flower', i + 1)[1], t),
    fr,
    fs,
  );
  return out;
}

export function AssistantFlower({width = 168}: {width?: number}) {
  const refs = useRef<Partial<Record<Key, SVGGElement | null>>>({});
  useEffect(() => {
    const paint = (T: number) => {
      const f = frame(T);
      for (const k of FLOWER_ORDER) refs.current[k]?.setAttribute('transform', f[k]);
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      paint(INTRO);
      return;
    }
    let raf = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      paint((now - start) / 1000);
      raf = requestAnimationFrame(tick);
    };
    paint(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const initial = frame(0);
  return (
    <svg viewBox="0 100 1160 960" width={width} height={(width * 960) / 1160} overflow="visible" aria-hidden>
      {FLOWER_ORDER.map(k => (
        <g key={k} ref={el => void (refs.current[k] = el)} transform={initial[k]}>
          {FLOWER_PARTS[k].p.map(([d, kind], n) => (
            <path key={n} d={d} fill={kind === 'ink' ? 'var(--color-text-primary)' : 'var(--color-background-surface)'} />
          ))}
        </g>
      ))}
    </svg>
  );
}
