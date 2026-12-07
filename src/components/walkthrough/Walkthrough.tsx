'use client';

// The designer's walkthrough: Dave's face, bottom left, opens a step-by-step guide to the deck.
// Behaviour from the Deck Walkthrough Kit (Melio prototype), rebuilt with Astryx parts.
// Astryx has no floating, draggable guide, so the frame (position, drag, the ring and the step
// dashes) is a composed part, listed in docs/composed-parts.md. Its CSS is in globals.css (.pace-wt-*).
import {Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Icon} from '@astryxdesign/core/Icon';
import {Button} from '@astryxdesign/core/Button';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Token} from '@astryxdesign/core/Token';
import {Lightbox} from '@astryxdesign/core/Lightbox';
import {ArrowCounterClockwise, ArrowUpRight, X} from '@phosphor-icons/react';
import {regular} from '@/components/icons';
import type {WalkthroughBlock, WalkthroughStep} from './types';

const CloseIcon = regular(X);
const OpenIcon = regular(ArrowUpRight);
const RestartIcon = regular(ArrowCounterClockwise);

const MARGIN = 8; // keeps the face off the window edge
const GAP = 16; // between the face and the card
const CARD_WIDTH = 384; // 360 plus 24 px for the scrollbar beside the text
const START_GAP = 32; // between the face and the element it starts above
const FACE = 58; // 40 px face, 8 px around it, 1 px ring
const DEFAULT_BADGE_AFTER_MS = 45_000;

type Point = {x: number; y: number};
type Saved = {seen: boolean; pos: Point | null};

export type WalkthroughProps<P extends string> = {
  steps: WalkthroughStep<P>[];
  // Keeps whether it was opened and where the face was dragged.
  storageKey: string;
  // Opens a place in the app. Chips are hidden without it.
  onShowPlace?: (id: P) => void;
  avatarSrc: string;
  // The face shows on landing; a "Product tour" chip appears beside it this long after. 0 shows it straight away.
  badgeAfterMs?: number;
  // Finds the element the face starts above (Settings in the side menu): left-aligned with it, 32 px above it.
  startAbove?: () => Element | null | undefined;
};

function load(key: string): Saved {
  try {
    const saved = JSON.parse(window.localStorage.getItem(key) ?? 'null') as Partial<Saved> | null;
    const pos = saved?.pos && typeof saved.pos.x === 'number' && typeof saved.pos.y === 'number' ? saved.pos : null;
    return {seen: saved?.seen === true, pos};
  } catch {
    return {seen: false, pos: null};
  }
}

function save(key: string, value: Saved) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Without storage the guide still works; it just won't remember.
  }
}

const timeOfDay = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
};

// Plain text with [label](url) links. A link starting with image: opens the lightbox.
function RichText({text, onImage}: {text: string; onImage: (src: string) => void}) {
  const parts: Array<string | {label: string; href: string}> = [];
  const source = text.replace('{timeOfDay}', timeOfDay());
  let last = 0;
  for (const m of source.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)) {
    parts.push(source.slice(last, m.index), {label: m[1].trim(), href: m[2]});
    last = (m.index ?? 0) + m[0].length;
  }
  parts.push(source.slice(last));
  return (
    <>
      {parts.map((p, i) => {
        if (typeof p === 'string') return <Fragment key={i}>{p}</Fragment>;
        if (p.href.startsWith('image:')) {
          const src = p.href.slice('image:'.length);
          return (
            <Link key={i} hasUnderline onClick={() => onImage(src)}>
              {p.label}
            </Link>
          );
        }
        return (
          <Link key={i} href={p.href} hasUnderline isExternalLink>
            {p.label}
          </Link>
        );
      })}
    </>
  );
}

function Blocks({blocks, onImage}: {blocks: WalkthroughBlock[]; onImage: (src: string) => void}) {
  return (
    <VStack gap={3}>
      {blocks.map((b, i) => {
        if (typeof b === 'string')
          return (
            <Text key={i} as="p" display="block">
              <RichText text={b} onImage={onImage} />
            </Text>
          );
        if ('photo' in b) return <Avatar key={i} src={b.photo} alt={b.alt} size={96} tooltip={false} />;
        // Astryx has no plain image; listed in docs/composed-parts.md.
        if ('gif' in b)
          return (
            <Text key={i} as="p" display="block">
              <RichText text={b.text} onImage={onImage} />
              <img className="pace-wt-gif" src={b.gif} alt={b.alt} />
            </Text>
          );
        return (
          <HStack key={i} gap={2} vAlign="start">
            <span className="pace-wt-bullet-icon">
              <Icon icon={b.icon} size="sm" color="secondary" />
            </span>
            <Text display="block">
              <RichText text={b.text} onImage={onImage} />
            </Text>
          </HStack>
        );
      })}
    </VStack>
  );
}

// Every image link in a step, in order, so the lightbox can move between them.
function imagesIn(blocks: WalkthroughBlock[]): string[] {
  const texts = blocks.map(b => (typeof b === 'string' ? b : 'text' in b ? b.text : ''));
  return texts.flatMap(t => [...t.matchAll(/\[[^\]]+\]\(image:([^)\s]+)\)/g)].map(m => m[1]));
}

const imageLabel = (blocks: WalkthroughBlock[], src: string) => {
  for (const b of blocks) {
    const t = typeof b === 'string' ? b : 'text' in b ? b.text : '';
    const m = [...t.matchAll(/\[([^\]]+)\]\(image:([^)\s]+)\)/g)].find(x => x[2] === src);
    if (m) return m[1];
  }
  return 'Image';
};

function clampToWindow({x, y}: Point): Point {
  return {
    x: Math.min(Math.max(x, MARGIN), Math.max(MARGIN, window.innerWidth - FACE - MARGIN)),
    y: Math.min(Math.max(y, MARGIN), Math.max(MARGIN, window.innerHeight - FACE - MARGIN)),
  };
}

export function Walkthrough<P extends string>({
  steps,
  storageKey,
  onShowPlace,
  avatarSrc,
  badgeAfterMs = DEFAULT_BADGE_AFTER_MS,
  startAbove,
}: WalkthroughProps<P>) {
  const [initial] = useState(() => load(storageKey));
  const [seen, setSeen] = useState(initial.seen);
  // Every page load starts on step 1.
  const [step, setStep] = useState(0);
  // A dragged position lasts for this visit only: every page load starts above Settings again.
  const [pos, setPos] = useState<Point | null>(null);
  const [lightbox, setLightbox] = useState<{images: string[]; index: number} | null>(null);
  const [open, setOpen] = useState(false);
  const [layout, setLayout] = useState({below: false, alignRight: false, maxHeight: 480});
  const [start, setStart] = useState<Point | null>(null);

  useLayoutEffect(() => {
    if (!startAbove) return;
    const measure = () => {
      const r = startAbove()?.getBoundingClientRect();
      if (r) setStart({x: Math.round(r.left), y: Math.round(r.top) - START_GAP - FACE});
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [startAbove]);

  // Every visit, a "Product tour" chip appears beside the face after a while, unless the visitor has
  // already opened the guide. Its x hides the chip only; the face stays.
  const touched = useRef(false);
  const [badge, setBadge] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!touched.current) setBadge(true);
    }, Math.max(0, badgeAfterMs));
    return () => window.clearTimeout(timer);
  }, [badgeAfterMs]);

  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const faceRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{startX: number; startY: number; originX: number; originY: number; moved: boolean} | null>(null);
  const justDragged = useRef(false);

  useEffect(() => save(storageKey, {seen, pos}), [storageKey, seen, pos]);

  // A smaller window can leave the face out of view; pull it back in.
  useEffect(() => {
    const onResize = () => setPos(p => (p ? clampToWindow(p) : p));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // The card sits on whichever side of the face has more room, and fits its height to it.
  const place = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    const r = root.getBoundingClientRect();
    const above = r.top - GAP - MARGIN;
    const below = window.innerHeight - r.bottom - GAP - MARGIN;
    const isBelow = below > above;
    setLayout({
      below: isBelow,
      alignRight: r.left + CARD_WIDTH > window.innerWidth - MARGIN,
      maxHeight: Math.max(220, Math.min(isBelow ? below : above, 640)),
    });
  }, []);
  useLayoutEffect(() => {
    if (open) place();
  }, [open, pos, start, place]);
  useEffect(() => {
    if (!open) return;
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open, place]);

  const close = useCallback(() => {
    setOpen(false);
    faceRef.current?.focus();
  }, []);

  const last = steps.length - 1;
  const goTo = useCallback((i: number) => setStep(Math.min(Math.max(i, 0), last)), [last]);

  useEffect(() => {
    if (!open || lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      // Keys belong to any other dialog or menu that is open, such as the cheat sheet.
      const otherOpen = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], dialog[open]')].some(
        el => el.getClientRects().length > 0 && !el.closest('.pace-wt'),
      );
      if (otherOpen) return;
      if (e.key === 'Escape') close();
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'ArrowRight') goTo(step + 1);
      if (e.key === 'ArrowLeft') goTo(step - 1);
    };
    // Capture, so the check runs before another dialog's own Escape closes it.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, lightbox, close, goTo, step]);

  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [step]);

  // Dragging the face moves the card with it. A small movement still counts as a click.
  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || !rootRef.current) return;
    const rect = rootRef.current.getBoundingClientRect();
    drag.current = {startX: e.clientX, startY: e.clientY, originX: rect.left, originY: rect.top, moved: false};
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true;
    setPos(clampToWindow({x: d.originX + dx, y: d.originY + dy}));
  };
  const onPointerUp = () => {
    if (drag.current?.moved) justDragged.current = true;
    drag.current = null;
  };
  const openGuide = () => {
    touched.current = true;
    setBadge(false);
    setOpen(true);
    setSeen(true);
  };
  const onFaceClick = () => {
    touched.current = true;
    if (justDragged.current) {
      justDragged.current = false;
      return;
    }
    if (open) close();
    else openGuide();
  };

  const current = steps[step];

  const openImage = (src: string) => {
    const found = imagesIn(current.body);
    const images = found.includes(src) ? found : [...found, src];
    setLightbox({images, index: images.indexOf(src)});
  };

  return (
    <div className="pace-wt" ref={rootRef} style={(p => (p ? {left: p.x, top: p.y, bottom: 'auto'} : undefined))(pos ?? start)}>
      {open && (
        <div
          className="pace-wt-panel"
          role="dialog"
          aria-label="Designer’s walkthrough"
          data-below={layout.below}
          data-align={layout.alignRight ? 'right' : 'left'}
          style={{maxHeight: layout.maxHeight}}>
          <Card elevation="high" padding={6}>
            <VStack gap={4}>
              <HStack gap={2} vAlign="center">
                <ol className="pace-wt-steps" aria-label="Steps">
                  {steps.map((s, i) => (
                    <li key={s.title}>
                      <button
                        type="button"
                        className="pace-wt-dash"
                        data-active={i === step}
                        aria-label={`Step ${i + 1}: ${s.title}`}
                        aria-current={i === step ? 'step' : undefined}
                        onClick={() => goTo(i)}
                      />
                    </li>
                  ))}
                </ol>
                <IconButton variant="ghost" size="sm" label="Close walkthrough" icon={<Icon icon={CloseIcon} />} onClick={close} />
              </HStack>

              <Heading level={2}>{current.title}</Heading>

              <div className="pace-wt-scroll" ref={scrollRef} aria-live="polite">
                <VStack gap={6}>
                  <Blocks blocks={current.body} onImage={openImage} />
                  {current.places && onShowPlace && (
                    <VStack gap={2}>
                      <Text type="supporting" color="secondary">
                        Where to see it
                      </Text>
                      <HStack gap={2} wrap="wrap">
                        {current.places.map(p => (
                          <Button
                            key={p.id}
                            size="sm"
                            label={p.label}
                            endContent={<Icon icon={OpenIcon} />}
                            onClick={() => onShowPlace(p.id)}
                          />
                        ))}
                      </HStack>
                    </VStack>
                  )}
                </VStack>
              </div>

              <HStack gap={2} hAlign="between" vAlign="center">
                <Button variant="ghost" label="Back" isDisabled={step === 0} onClick={() => goTo(step - 1)} />
                <Button
                  variant="primary"
                  label={step === last ? 'Start over' : 'Next'}
                  endContent={step === last ? <Icon icon={RestartIcon} /> : undefined}
                  onClick={() => goTo(step === last ? 0 : step + 1)}
                />
              </HStack>
            </VStack>
          </Card>
        </div>
      )}

      {lightbox && (
        <Lightbox
          isOpen
          onOpenChange={isOpen => !isOpen && setLightbox(null)}
          media={lightbox.images.map(src => ({src: src.split('?')[0], alt: imageLabel(current.body, src), caption: imageLabel(current.body, src)}))}
          index={lightbox.index}
          onIndexChange={index => setLightbox(l => (l ? {...l, index} : l))}
          hasZoom
        />
      )}

      <HStack gap={3} vAlign="center">
        <button
          type="button"
          ref={faceRef}
          className="pace-wt-face"
          aria-label={open ? 'Close the designer’s walkthrough' : 'Open the designer’s walkthrough'}
          aria-expanded={open}
          title="Drag to move"
          data-attention={!open}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onClick={onFaceClick}>
          <Avatar src={avatarSrc} alt="" size={40} tooltip={false} />
        </button>
        {badge && !open && (
          <Token
            label="Product tour"
            color="gray"
            description="Opens the designer’s walkthrough"
            onClick={openGuide}
            onRemove={() => setBadge(false)}
          />
        )}
      </HStack>
    </div>
  );
}
