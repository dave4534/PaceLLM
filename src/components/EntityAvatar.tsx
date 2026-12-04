'use client';

// The one avatar for everything in a row: a person, a group, the whole org, an agent or a model.
// Every avatar in the product comes from here, so size and shape change in one place.
// People get a photo. Everything else (groups, the org, agents, keys, one person's own limit) is grayscale
// (Dave, 2026-12-03, to calm the colour): a white circle with the same light gray ring as the model avatars
// (neutral 90) and a regular-weight Phosphor glyph inside (neutral 30). Only the glyph tells them apart.
import {Avatar} from '@astryxdesign/core/Avatar';
import type {ComponentProps} from 'react';
import {glyphs} from './avatar-glyphs';
import {modelMarks} from './model-marks';

export type AvatarSize = NonNullable<ComponentProps<typeof Avatar>['size']>;
// One size for every list row in the product. Change it here and every row follows.
export const ROW_AVATAR: AvatarSize = 32;

const PHOTOS = 50;

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

// 'limit' is one person's own limit (an override): the person glyph in a circle, not their photo.
export type EntityKind = 'person' | 'group' | 'org' | 'agent' | 'model' | 'limit';

// Ids say what something is: p_ a person, g_ a group, a_ an agent, k_ an API key.
export function kindOfId(id: string): EntityKind {
  if (id === 'g_everyone' || id === 'org') return 'org';
  if (id.startsWith('p_')) return 'person';
  if (id.startsWith('g_')) return 'group';
  if (id.startsWith('a_') || id.startsWith('k_')) return 'agent';
  return 'model';
}

const glyphOf: Record<Exclude<EntityKind, 'person'>, readonly string[]> = {
  group: glyphs.UsersThree,
  org: glyphs.Buildings,
  agent: glyphs.Sparkle,
  model: glyphs.Cube,
  limit: glyphs.User,
};

export function photoOf(personId: string): string {
  const n = (hash(personId) % PHOTOS) + 1;
  return `/avatars/avatar-${String(n).padStart(3, '0')}.jpg`;
}

// A circle with the glyph inside, drawn as an image so Astryx's Avatar crops and sizes it like a photo.
// The glyph sits in the middle half of the circle, leaving room around it.
// The ring is as thick as the model avatar's (2 of 48), scaled to this 256 box.
// Spot test branch (Dave, 2026-12-04): avatars sit on Radix slate dark, not white.
const dark = {circle: '#212225', ring: '#363A3F', glyph: '#B0B4BA', mark: '#EDEEF0'};
function glyphImage(kind: Exclude<EntityKind, 'person'>): string {
  const paths = glyphOf[kind].map(d => `<path d="${d}"/>`).join('');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">` +
    `<circle cx="128" cy="128" r="122.67" fill="${dark.circle}" stroke="${dark.ring}" stroke-width="10.67"/>` +
    `<g transform="translate(64 64) scale(0.5)" fill="${dark.glyph}">${paths}</g>` +
    `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// A model shows its family's logo mark on a white circle with the lightest gray ring (Dave, 2026-11-30).
function markOf(id: string): keyof typeof modelMarks | null {
  if (id.startsWith('claude')) return 'claude';
  if (id.startsWith('gpt') || id.startsWith('o')) return 'openai';
  if (id.startsWith('gemini')) return 'gemini';
  return null;
}
function logoImage(mark: keyof typeof modelMarks): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" color="${dark.mark}">` +
    `<circle cx="24" cy="24" r="23" fill="${dark.circle}" stroke="${dark.ring}" stroke-width="2"/>` +
    `<g transform="translate(12 12)" fill="${dark.mark}">${modelMarks[mark]}</g>` +
    `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function EntityAvatar({
  id,
  name,
  size = ROW_AVATAR,
  kind,
}: {
  id: string;
  name: string;
  size?: AvatarSize;
  kind?: EntityKind;
}) {
  const k = kind ?? kindOfId(id);
  const mark = k === 'model' ? markOf(id) : null;
  const src = k === 'person' ? photoOf(id) : mark ? logoImage(mark) : glyphImage(k);
  return <Avatar src={src} name={name} size={size} shape="circle" tooltip={false} />;
}
