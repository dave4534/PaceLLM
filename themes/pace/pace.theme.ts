// The pace theme. `astryx experimental theme editor` wrote this file once and never changes it again.
// The checked settings live in pace.settings.json and the generated pace.settings.ts;
// change them with `astryx experimental theme editor set pace ...`. Add your own changes below: they win over the settings.
import {defineTheme} from '@astryxdesign/core/theme';
import {neutralPalettes} from '@astryxdesign/theme-neutral';
import {paceSettings} from './pace.settings';

// Dave's two button colours, taken from the Neutral palette (light mode only).
// Primary = yellow 85 with near-black text. Approve = green with white text (Dave, 2026-11-30):
// green 45, the lightest green that keeps white text at 4.5:1 (green 65 gave only 2.6:1).
const yellow85 = neutralPalettes.yellow.light[85];
const green45 = neutralPalettes.green.light[45];
const ink = neutralPalettes.neutral.light[10];
const white = neutralPalettes.neutral.light[100];

// Every usage bar in the product (Dave, 2026-11-30): green within budget, mustard near the limit,
// a bright red over it. The Overview charts read the same three from src/lib/status-colors.ts.
const barWithin = neutralPalettes.green.light[55];
const barNear = neutralPalettes.yellow.light[70];
const barOver = neutralPalettes.red.light[60];

export const paceTheme = defineTheme({
  extends: paceSettings,
  name: 'pace',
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
    // Chips and badges (Dave, 2026-11-30): Figtree's lowercase sits low in its line, so the words looked
    // pushed down. Two pixels under the text lifts it one pixel, to the optical centre. Applies to every chip and badge.
    token: {base: {paddingBlockEnd: '2px'}},
    badge: {base: {paddingBlockEnd: '2px'}},
    text: {
      // The big number on an Overview stat: display-3 plus 4 px (33 px), bold.
      'type:stat': {fontSize: '2.0625rem', fontWeight: '700', lineHeight: '1.25'},
      'color:negative': {color: 'var(--color-text-error)'},
      'color:positive': {color: 'var(--color-text-success)'},
    },
    button: {
      'variant:primary': {backgroundColor: yellow85, color: ink},
      'variant:approve': {backgroundColor: green45, color: white},
    },
    'progress-bar-fill': {
      'variant:success': {backgroundColor: barWithin},
      'variant:warning': {backgroundColor: barNear},
      'variant:error': {backgroundColor: barOver},
    },
  },
});
