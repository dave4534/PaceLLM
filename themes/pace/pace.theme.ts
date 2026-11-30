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
    button: {
      'variant:primary': {backgroundColor: yellow85, color: ink},
      'variant:approve': {backgroundColor: green65, color: ink},
    },
  },
});
