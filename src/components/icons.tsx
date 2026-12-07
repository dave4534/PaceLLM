'use client';

// Phosphor icons, shaped so Astryx's Icon can size and colour them.
// Regular weight everywhere (Dave, 2026-11-30). The menu uses the fill version on the selected item.
import type {ComponentType, SVGProps} from 'react';
import type {Icon as PhosphorIcon} from '@phosphor-icons/react';
import {
  LockSimple,
  UserMinus,
  SealCheck,
  ArrowsLeftRight,
  ArrowLeft,
  ArrowRight,
  ChartPieSlice,
  Wallet,
  Cube,
  Plugs,
  ListMagnifyingGlass,
  UsersThree,
  Tray,
  Key,
  GearSix,
  MagnifyingGlass,
  Plus,
  Sparkle,
  StarFour,
  Lightbulb,
  Buildings,
  User,
  Robot,
  DotsThreeVertical,
  Info,
  ArrowsClockwise,
  TrendDown,
  Warning,
  CaretRight,
  CaretDown,
  Gauge,
  CalendarBlank,
  Bell,
  ClockCounterClockwise,
  ShieldWarning,
  Copy,
  Check,
  CheckCircle,
  ArrowCounterClockwise,
  Microphone,
  Phone,
  MicrophoneSlash,
  UserSound,
  Waveform,
  Stop,
  X,
  Flag,
  Binoculars,
  PencilSimple,
  ArrowSquareRight,
  SquaresFour,
  Eye,
  Trash,
  LinkSimple,
  ArrowUUpLeft,
  CurrencyDollar,
  ClockCountdown,
  XCircle,
  CopySimple,
  ListChecks,
  BookOpen,
  Target,
  ListNumbers,
  UserFocus,
  Lock,
  UserList,
  ArrowFatLinesUp,
  HandPalm,
  Prohibit,
  ArrowsDownUp,
  Scales,
} from '@phosphor-icons/react';

function fill(Glyph: PhosphorIcon): ComponentType<SVGProps<SVGSVGElement>> {
  const Filled = (props: SVGProps<SVGSVGElement>) => (
    <Glyph weight="fill" {...(props as object)} />
  );
  Filled.displayName = `Fill(${Glyph.displayName ?? 'Icon'})`;
  return Filled;
}

export function regular(Glyph: PhosphorIcon): ComponentType<SVGProps<SVGSVGElement>> {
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
  requests: {icon: regular(Tray), selected: fill(Tray)},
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
// One solid four-point sparkle, for the why-note on a suggested budget (Dave, 2026-12-01).
// Why a budget is suggested, on the Suggested budgets cards (Dave, 2026-12-01).
export const SuggestedIcon = regular(Lightbulb);
// Pace Assistant's own mark: one four-point sparkle, regular weight (Dave, 2026-12-01).
export const AssistantIcon = regular(StarFour);
export const SparkleSoloFillIcon = fill(StarFour);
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
export const BackIcon = regular(ArrowLeft);
export const ArrowRightIcon = regular(ArrowRight);
export const ChevronDownIcon = regular(CaretDown);
export const GaugeIcon = regular(Gauge);
export const CalendarIcon = regular(CalendarBlank);
export const BellIcon = regular(Bell);
export const HistoryIcon = regular(ClockCounterClockwise);
export const ShieldIcon = regular(ShieldWarning);
export const CopyIcon = regular(Copy);
export const CheckIcon = regular(Check);
export const CheckCircleIcon = regular(CheckCircle);
export const RetryIcon = regular(ArrowCounterClockwise);
export const MicIcon = regular(Microphone);
export const PhoneIcon = regular(Phone);
export const MicOffIcon = regular(MicrophoneSlash);
export const WaveIcon = regular(UserSound);
// Voice chat, as in Claude's message box: a waveform (Dave, 2026-12-01).
export const VoiceIcon = regular(Waveform);
export const StopIcon = regular(Stop);
export const CloseIcon = regular(X);
export const FlagIcon = regular(Flag);
export const EditIcon = regular(PencilSimple);
// The one solid icon outside the menu: the empty Budget impact panel (Dave, 2026-11-30).
export const TelescopeFillIcon = fill(Binoculars);

// The Slack mark in one colour, so it takes the text colour of the button it sits in.
// The same mark as the Submit request button in Dave's appcharge prototype (Dave, 2026-12-01).
export function SlackIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312zM15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z" />
    </svg>
  );
}
// "Click to view": a solid arrow in a square.
export const OpenIcon = fill(ArrowSquareRight);
// Customize the Overview: a grid of tiles, so it doesn't read as Settings.
export const CustomizeIcon = regular(SquaresFour);

// Overflow menu items (Dave, 2026-12-01): every item in every row menu has a regular icon on its left.
export const ViewIcon = regular(Eye);
export const SortIcon = regular(ArrowsDownUp);
// What the budget agent suggests comes from its rules, not AI (Eyal K, 2026-12-06), so no sparkle (Dave, 2026-12-07).
export const RuleIcon = regular(Scales);
export const DeleteIcon = regular(Trash);
export const LinkIcon = regular(LinkSimple);
export const UndoIcon = regular(ArrowUUpLeft);
export const LockIcon = regular(LockSimple);
export const TransferIcon = regular(ArrowsLeftRight);
export const AmountIcon = regular(CurrencyDollar);
export const SnoozeIcon = regular(ClockCountdown);
export const DeclineIcon = regular(XCircle);
export const DuplicateIcon = regular(CopySimple);
export const ReviewAllIcon = regular(ListChecks);

// Cheat sheet (Dave, 2026-12-01): the open book on its button, and one icon per glossary term.
export const CheatSheetIcon = regular(BookOpen);
export const EffectiveIcon = regular(Target);
export const OrderIcon = regular(ListNumbers);
export const OverrideIcon = regular(UserFocus);
export const HardCapIcon = regular(Lock);
export const PerUserIcon = regular(UserList);
export const HighestIcon = regular(ArrowFatLinesUp);
export const ActionIcon = regular(HandPalm);
export const BlocksFirstIcon = regular(Prohibit);
export const LeaverIcon = regular(UserMinus);
export const SmallAskIcon = regular(SealCheck);
