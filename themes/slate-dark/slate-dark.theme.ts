// Spot test (Dave, 2026-12-04): the Radix Slate Dark preset from the Pace Theme Lab, on this branch only.
// It extends the Pace theme and runs it in dark mode, then sets Radix's slate grays and soft indigo accent.
// Radix Colors: https://www.radix-ui.com/colors (slate dark 1, 2, 6, 11, 12 and indigo dark 11).
import {defineTheme} from '@astryxdesign/core/theme';
import {paceTheme} from '../pace/pace.theme';

const page = '#111113'; // slate 1
const card = '#18191B'; // slate 2
const raised = '#212225'; // slate 3: secondary buttons, hover, selected menu item
const border = '#363A3F'; // slate 6
const text = '#EDEEF0'; // slate 12, 15.2:1 on the card
const text2 = '#B0B4BA'; // slate 11, 8.5:1 on the card
const accent = '#9EB1FF'; // indigo 11, the main button; page-coloured text on it is 9.2:1
const red = '#FF9592'; // red 11 dark, 7.4:1 on the card
const green = '#71D083'; // grass 11 dark

export const slateDarkTheme = defineTheme({
  extends: paceTheme,
  name: 'pace-slate-dark',
  tokens: {
    '--color-background-body': page,
    '--color-background-surface': card,
    '--color-background-popover': card,
    '--color-background-card': card,
    '--color-background-muted': raised,
    '--color-text-primary': text,
    '--color-text-secondary': text2,
    '--color-text-gray': text,
    '--color-text-accent': text,
    '--color-icon-primary': text,
    '--color-icon-secondary': text2,
    '--color-icon-accent': text,
    '--color-accent': accent,
    '--color-border': border,
    '--color-border-emphasized': border,
    '--color-border-gray': border,
    '--color-neutral': raised,
    '--color-overlay-hover': '#ffffff14',
    '--color-overlay-pressed': '#ffffff24',
    '--color-text-error': red,
    '--color-icon-error': red,
    '--color-text-success': green,
    '--color-data-neutral': text2,
    '--color-skeleton': border,
    // The main chart line takes the accent; red stays for over the limit.
    '--color-data-categorical-blue': accent,
  },
  components: {
    button: {
      'variant:primary': {backgroundColor: accent, color: page},
      'variant:secondary': {backgroundColor: raised, color: text},
      'variant:tertiary': {backgroundColor: text, color: page},
    },
    // The empty part of every usage bar: one step above the card.
    'progress-bar-track': {base: {backgroundColor: '#2B2D31'}},
  },
});
