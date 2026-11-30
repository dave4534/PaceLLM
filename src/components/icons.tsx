'use client';

// Phosphor icons, shaped so Astryx's Icon can size and colour them.
// Regular weight everywhere (Dave, 2026-11-30). The menu uses the fill version on the selected item.
import type {ComponentType, SVGProps} from 'react';
import type {Icon as PhosphorIcon} from '@phosphor-icons/react';
import {
  ChartPieSlice,
  Wallet,
  Cube,
  Plugs,
  ListMagnifyingGlass,
  UsersThree,
  Key,
  GearSix,
  MagnifyingGlass,
  Plus,
  Sparkle,
  Buildings,
  User,
  Robot,
  DotsThreeVertical,
  Info,
  ArrowsClockwise,
  TrendDown,
  Warning,
  CaretRight,
  Gauge,
  CalendarBlank,
  Bell,
  ClockCounterClockwise,
  ShieldWarning,
  Copy,
  Check,
  ArrowCounterClockwise,
  Microphone,
  MicrophoneSlash,
  UserSound,
  Stop,
  X,
  Flag,
  Binoculars,
  PencilSimple,
  ArrowSquareRight,
  SquaresFour,
} from '@phosphor-icons/react';

function fill(Glyph: PhosphorIcon): ComponentType<SVGProps<SVGSVGElement>> {
  const Filled = (props: SVGProps<SVGSVGElement>) => (
    <Glyph weight="fill" {...(props as object)} />
  );
  Filled.displayName = `Fill(${Glyph.displayName ?? 'Icon'})`;
  return Filled;
}

function regular(Glyph: PhosphorIcon): ComponentType<SVGProps<SVGSVGElement>> {
  const Regular = (props: SVGProps<SVGSVGElement>) => (
    <Glyph weight="regular" {...(props as object)} />
  );
  Regular.displayName = `Regular(${Glyph.displayName ?? 'Icon'})`;
  return Regular;
}

// Menu icons: regular, and fill when selected.
export const nav = {
  overview: {icon: regular(ChartPieSlice), selected: fill(ChartPieSlice)},
  budgets: {icon: regular(Wallet), selected: fill(Wallet)},
  models: {icon: regular(Cube), selected: fill(Cube)},
  providers: {icon: regular(Plugs), selected: fill(Plugs)},
  logs: {icon: regular(ListMagnifyingGlass), selected: fill(ListMagnifyingGlass)},
  people: {icon: regular(UsersThree), selected: fill(UsersThree)},
  keys: {icon: regular(Key), selected: fill(Key)},
  settings: {icon: regular(GearSix), selected: fill(GearSix)},
};

export const OverviewIcon = regular(ChartPieSlice);
export const BudgetsIcon = regular(Wallet);
export const ModelsIcon = regular(Cube);
export const ProvidersIcon = regular(Plugs);
export const LogsIcon = regular(ListMagnifyingGlass);
export const PeopleIcon = regular(UsersThree);
export const KeyIcon = regular(Key);
export const SettingsIcon = regular(GearSix);
export const SearchIcon = regular(MagnifyingGlass);
export const PlusIcon = regular(Plus);
export const SparkleIcon = regular(Sparkle);
export const OrgIcon = regular(Buildings);
export const PersonIcon = regular(User);
export const AgentIcon = regular(Robot);
// Row and card menus: three dots stacked vertically.
export const MoreIcon = regular(DotsThreeVertical);
export const InfoIcon = regular(Info);
export const RepeatIcon = regular(ArrowsClockwise);
export const TrendDownIcon = regular(TrendDown);
export const WarningIcon = regular(Warning);
export const ChevronIcon = regular(CaretRight);
export const GaugeIcon = regular(Gauge);
export const CalendarIcon = regular(CalendarBlank);
export const BellIcon = regular(Bell);
export const HistoryIcon = regular(ClockCounterClockwise);
export const ShieldIcon = regular(ShieldWarning);
export const CopyIcon = regular(Copy);
export const CheckIcon = regular(Check);
export const RetryIcon = regular(ArrowCounterClockwise);
export const MicIcon = regular(Microphone);
export const MicOffIcon = regular(MicrophoneSlash);
export const WaveIcon = regular(UserSound);
export const StopIcon = regular(Stop);
export const CloseIcon = regular(X);
export const FlagIcon = regular(Flag);
export const EditIcon = regular(PencilSimple);
// The one solid icon outside the menu: the empty Budget impact panel (Dave, 2026-11-30).
export const TelescopeFillIcon = fill(Binoculars);

// The real Slack mark, drawn in one colour as a duotone: two pieces solid, two at 40%.
export function SlackIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 122.8 122.8" fill="currentColor" aria-hidden="true" {...props}>
      <path
        opacity="0.4"
        d="M25.8 77.6c0 7.1-5.8 12.9-12.9 12.9S0 84.7 0 77.6s5.8-12.9 12.9-12.9h12.9v12.9zm6.5 0c0-7.1 5.8-12.9 12.9-12.9s12.9 5.8 12.9 12.9v32.3c0 7.1-5.8 12.9-12.9 12.9s-12.9-5.8-12.9-12.9V77.6z"
      />
      <path d="M45.2 25.8c-7.1 0-12.9-5.8-12.9-12.9S38.1 0 45.2 0s12.9 5.8 12.9 12.9v12.9H45.2zm0 6.5c7.1 0 12.9 5.8 12.9 12.9s-5.8 12.9-12.9 12.9H12.9C5.8 58.1 0 52.3 0 45.2s5.8-12.9 12.9-12.9h32.3z" />
      <path
        opacity="0.4"
        d="M97 45.2c0-7.1 5.8-12.9 12.9-12.9s12.9 5.8 12.9 12.9-5.8 12.9-12.9 12.9H97V45.2zm-6.5 0c0 7.1-5.8 12.9-12.9 12.9s-12.9-5.8-12.9-12.9V12.9C64.7 5.8 70.5 0 77.6 0s12.9 5.8 12.9 12.9v32.3z"
      />
      <path d="M77.6 97c7.1 0 12.9 5.8 12.9 12.9s-5.8 12.9-12.9 12.9-12.9-5.8-12.9-12.9V97h12.9zm0-6.5c-7.1 0-12.9-5.8-12.9-12.9s5.8-12.9 12.9-12.9h32.3c7.1 0 12.9 5.8 12.9 12.9s-5.8 12.9-12.9 12.9H77.6z" />
    </svg>
  );
}
// "Click to view": a solid arrow in a square.
export const OpenIcon = fill(ArrowSquareRight);
// Customize the Overview: a grid of tiles, so it doesn't read as Settings.
export const CustomizeIcon = regular(SquaresFour);
