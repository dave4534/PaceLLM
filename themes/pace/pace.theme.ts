// The pace theme. `astryx experimental theme editor` wrote this file once and never changes it again.
// The checked settings live in pace.settings.json and the generated pace.settings.ts;
// change them with `astryx experimental theme editor set pace ...`. Add your own changes below: they win over the settings.
import {defineTheme} from '@astryxdesign/core/theme';
import {neutralPalettes} from '@astryxdesign/theme-neutral';
import {paceSettings} from './pace.settings';

// Dave's two button colours, taken from the Neutral palette (light mode only).
// Primary = yellow 85. Approve = green 65. Both carry near-black text for contrast.
const yellow85 = neutralPalettes.yellow.light[85];
const green65 = neutralPalettes.green.light[65];
const ink = neutralPalettes.neutral.light[10];

export const paceTheme = defineTheme({
  extends: paceSettings,
  name: 'pace',
  components: {
    // Surfaces (Dave, 2026-11-30): the page is the lightest gray, so white cards stand out.
    // The menu and Pace Assistant sit on white.
    'app-shell-sidenav': {base: {backgroundColor: 'var(--color-background-surface)'}},
    'layout-panel': {base: {backgroundColor: 'var(--color-background-surface)'}},
    // Menu rows sized like Dave's reference (appcharge): 34 px rows, 10 px gap, 8 px corners.
    'side-nav': {base: {paddingInline: '8px'}},
    'side-nav-item': {
      base: {minHeight: '34px', gap: '10px', borderRadius: '8px', paddingInline: '8px', fontWeight: '400'},
      selected: {fontWeight: '600'},
    },
    button: {
      'variant:primary': {backgroundColor: yellow85, color: ink},
      'variant:approve': {backgroundColor: green65, color: ink},
    },
  },
});
