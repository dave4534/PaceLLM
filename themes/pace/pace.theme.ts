// The pace theme. `astryx experimental theme editor` wrote this file once and never changes it again.
// The checked settings live in pace.settings.json and the generated pace.settings.ts;
// change them with `astryx experimental theme editor set pace ...`. Add your own changes below: they win over the settings.
import {defineTheme} from '@astryxdesign/core/theme';
import {neutralPalettes} from '@astryxdesign/theme-neutral';
import {paceSettings} from './pace.settings';
import {statusColor, USAGE_BAR_PX} from '../../src/lib/status-colors';

// Dave's two button colours, taken from the Neutral palette (light mode only).
// Primary = yellow 85 with near-black text. Approve = green with white text (Dave, 2026-11-30):
// green 45, the lightest green that keeps white text at 4.5:1 (green 65 gave only 2.6:1).
const yellow85 = neutralPalettes.yellow.light[85];
const green45 = neutralPalettes.green.light[45];
const ink = neutralPalettes.neutral.light[10];
const white = neutralPalettes.neutral.light[100];
// Secondary = solid neutral 90 (Dave, 2026-12-01). Astryx's own is a 6% black tint, which looked faded
// on the red and orange banners. On the gray page the tint already came out as neutral 90.
const gray90 = neutralPalettes.neutral.light[90];

// Every usage bar in the product (Dave, 2026-11-30): green within budget, mustard near the limit,
// a bright red over it. The Overview charts read the same three from src/lib/status-colors.ts.
// One tone for all three, set in src/lib/status-colors.ts (quieter bars experiment, Dave, 2026-12-03).
const barWithin = statusColor.within;
const barNear = statusColor.near;
const barOver = statusColor.over;
// Every bar's empty track: the lightest gray (Dave, 2026-12-01).
const barTrack = neutralPalettes.neutral.light[95];
// A replaced limit in the cheat sheet: one step darker than the track, very subtle (Dave, 2026-12-01).
const barReplaced = neutralPalettes.neutral.light[90];

// Coloured chips (Dave, 2026-12-01): a lighter background so the text and icon stand out more.
// Astryx's default is step 85 of each colour; chips use step 90, one step lighter. The text stays
// step 25, which gives 8.5:1 or better on every colour (WCAG AAA). Step 95 was too close to the gray page.
export const CHIP_BACKGROUND_STEP = 90;
const chipColors = ['red', 'orange', 'yellow', 'green', 'teal', 'cyan', 'blue', 'purple', 'pink', 'gray'] as const;
const chipBackgrounds = Object.fromEntries(
  chipColors.map(c => [`color:${c}`, {backgroundColor: neutralPalettes[c === 'gray' ? 'neutral' : c].light[CHIP_BACKGROUND_STEP]}]),
);

export const paceTheme = defineTheme({
  extends: paceSettings,
  name: 'pace',
  // No text under 14 px anywhere (Dave, 2026-12-01). Astryx's small sizes (sm 12 px, xs 10 px) and the
  // supporting text style now all use the body size, 14 px. Larger sizes are unchanged.
  tokens: {
    '--font-size-xs': 'var(--font-size-base)',
    '--font-size-sm': 'var(--font-size-base)',
    '--text-supporting-size': 'var(--font-size-base)',
  },
  components: {
    // Surfaces (Dave, 2026-11-30): the page is the lightest gray, so white cards stand out.
    // The menu and Pace Assistant sit on white.
    'app-shell-sidenav': {base: {backgroundColor: 'var(--color-background-surface)'}},
    'layout-panel': {base: {backgroundColor: 'var(--color-background-surface)'}},
    // Room inside every card (Dave, 2026-11-30): 24 px on all four sides, up from 12.
    card: {base: {padding: 'var(--spacing-6)'}},
    // Menu rows sized like Dave's reference (appcharge): 34 px rows, 10 px gap, 8 px corners.
    'side-nav': {base: {paddingInline: '8px'}},
    'side-nav-item': {
      base: {minHeight: '34px', gap: '10px', borderRadius: '8px', paddingInline: '8px', fontWeight: '400'},
      selected: {fontWeight: '600'},
    },
    // The change on a stat, e.g. "+12%" (Dave, 2026-11-30): red for worse, green for better.
    // Chips (Dave, 2026-12-01): 14 px text, and the same 8 px of visible space on all four sides
    // (6 px at first, then 2 px more all round, Dave, 2026-12-01).
    // Figtree at 14 px: a 17 px line holds 3 px above the capitals and 4 px under the baseline,
    // and each letter carries 1 px of its own space at the sides. So the padding is 8 minus those.
    // Height 8 + 10 (capitals) + 8 = 26 px. Applies to every chip, with the lighter coloured backgrounds above.
    // Icon to text: 6 px, 2 px more than Astryx's 4 (Dave, 2026-12-07: too tight).
    token: {base: {fontSize: '14px', lineHeight: '17px', height: 'auto', padding: '5px 7px 4px 7px', gap: '6px'}, ...chipBackgrounds},
    // Tokenizer (Applies to, alert recipients): 4 px of space around every chip, to the field's edge and between
    // chips (Dave, 2026-12-07). With 26 px chips, a field holding chips is 36 px; empty, it keeps its 32 px minimum.
    tokenizer: {base: {paddingBlock: '4px', paddingInlineStart: '4px', columnGap: '4px', rowGap: '4px'}},
    // Key-value rows (Dave, 2026-12-01), as on Needs review: the key bold 14 px in the main text colour,
    // the value 14 px regular under it.
    'metadata-list-item': {base: {'--color-text-secondary': 'var(--color-text-primary)', '--font-weight-medium': 'var(--font-weight-bold)'}},
    // Pace Assistant's message box, like Claude's (Dave, 2026-12-01): 20 px corners instead of 28.
    // The thin border comes from elevation="none" on the composer.
    'chat-composer': {base: {'--radius-chat': '20px'}},
    // Badges (counts) keep their size. They hold digits, which are as tall as capitals, so no extra padding:
    // the digits sit in the middle (measured, Dave 2026-12-06: 2 px under the text had lifted them 2 px high).
    badge: {base: {paddingBlock: '0px'}},
    text: {
      // The big number on an Overview stat: display-3 plus 4 px (33 px), bold.
      'type:stat': {fontSize: '2.0625rem', fontWeight: '700', lineHeight: '1.25'},
      'color:negative': {color: 'var(--color-text-error)'},
      'color:positive': {color: 'var(--color-text-success)'},
    },
    button: {
      'variant:primary': {backgroundColor: yellow85, color: ink},
      'variant:approve': {backgroundColor: green45, color: white},
      'variant:secondary': {backgroundColor: gray90, color: ink},
      // Tertiary = white with near-black text (Dave, 2026-12-01): a button that sits on a coloured banner,
      // like Top spenders on the forecast warning, where gray looked muddy.
      'variant:tertiary': {backgroundColor: white, color: ink},
    },
    'progress-bar-track': {base: {backgroundColor: barTrack, height: `${USAGE_BAR_PX}px`}},
    'progress-bar-fill': {
      'variant:success': {backgroundColor: barWithin},
      'variant:warning': {backgroundColor: barNear},
      'variant:error': {backgroundColor: barOver},
      'variant:neutral': {backgroundColor: barReplaced},
    },
  },
});
