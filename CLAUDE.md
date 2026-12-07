# PaceLLM

A clickable prototype for a design assignment about monthly AI budgets. Product name: **PaceLLM**. The AI helper is **Pace Assistant**.

@AGENTS.md

## How to talk to Dave

Dave is a designer, new to AI gateways. Use very simple everyday words, short sentences, and a tiny example with names and numbers before any term.

## Hard rules

- **Astryx only.** Every piece of UI is an Astryx component (`@astryxdesign/core`, `@astryxdesign/charts`), in the Pace theme (Neutral, light mode). Under no circumstances create a component out of thin air unless Dave explicitly says to.
- **One exception: charts.** The Overview charts use Recharts with Astryx data colour tokens, as Astryx's own dashboard template does, because `@astryxdesign/charts` is not released. Swap to it when it is.
- **When Astryx has no ready-made part:** compose it only from Astryx components and tokens, with no custom styling, and list it in `docs/composed-parts.md` for Dave to review.
- **Buttons.** `variant="primary"` is yellow 85: the main action on a screen. `variant="approve"` is green 45 with white text: saying yes to something proposed (approve, apply). `variant="tertiary"` is white with near-black text: a button on a coloured banner. `destructive` is red. Colours live in `themes/pace/pace.theme.ts`; after editing run `npx astryx experimental theme compile themes/pace/pace.theme.ts`.
- **Icons.** Phosphor (`@phosphor-icons/react`), passed through Astryx's `Icon`. Regular weight everywhere; the left menu uses the fill version on the selected item only. One more solid icon: the binoculars on the empty Budget impact panel (Phosphor has no telescope). Row menus use three vertical dots, and every item in an overflow menu has a regular icon on its left. Slack buttons use the Slack mark in one colour (`SlackIcon`, the same as appcharge's). An icon inside a chip (`Token`) goes through `ChipIcon` (16 px).
- **Avatars.** Every avatar is `EntityAvatar` (`src/components/EntityAvatar.tsx`): people get a photo from `public/avatars`, groups, the org, agents and models are grayscale: a white circle with a neutral 90 ring and a glyph (or the model's logo); only the glyph differs. One row size, `ROW_AVATAR`.
- **Usage colours.** Every bar and chart: gray within budget, yellow from 80%, red from 100% (`src/lib/status-colors.ts` and the ProgressBar in the theme). A bar's colour comes only from its own consumed against its own limit, through `usageVariant()` or `colorForPercent()`. Every horizontal usage bar is the shared `UsageBar` (`src/components/UsageBar.tsx`, levels default, warning, critical, 6 px thick); all three colours sit at one tone (`USAGE_TONE`, 60: the lightest that keeps 3:1 on white). A status like "Blocked by a shared pool" is said in words beside the bar, never by recolouring it. Percentages are floored everywhere, in the app and in `data/generate.py`.
- **Everything ties together.** `npm run check` (`scripts/check-consistency.ts`) runs before every build, so a deploy stops if a bar, a status, a count, a chart or a forecast disagrees with another screen or with `data/`. When a screen shows a new number, colour or status that must agree with another, add a rule there. "Near limit" for a person means an alert was really sent.
- **Side panels are evaluated.** `npm run eval:panels` (`scripts/eval-panels.ts`, with `npm run dev` running) opens every budget panel and a sample of person panels at 1512 and 1280 px, checks layout, wording and numbers against the data, and writes `eval-report/index.html` with screenshots. Run it after any side panel change, and add a rule there for each new panel part.
- **Forms.** Every form is split into `FormSection`s (`src/components/editor/FormSection.tsx`): a white card with a title, one line on what it is for, then its fields. The main button is disabled until every required field is valid; its tooltip says what is missing. A field shows its error only after the admin has typed in it or left it. Required fields show a red asterisk (`globals.css`), with "Fields marked * are required" under the page title. Rows inside a section sit 32 px apart.
- **Budget impact.** Sits to the right of the budget form in the same card style as the form sections. It stays in place while the form scrolls, with 24 px to its left, right and under it, the same as the gap between form sections. The form and the panel show no scrollbar. Empty until there is a target and a limit. Each item: icon beside a label and supporting text of 10 words at most, with any action as a secondary button on a third row.
- **Budgets page.** The whole page scrolls under the top bar. Suggested actions are patterns the system noticed over time that no single request shows (Dave, 2026-12-02: auto-approve small asks Alex kept approving, clean up after people leave, lower a mostly unused limit), never a one-off number like "at 95%"; a card that leads to an agent rule opens the Agent rules dialog with that rule on and marked Suggested. They are `SuggestionCard`s (four at most; chip Info, Warning or Critical; bold call to action up to 35 characters; supporting line up to 65) and scroll with the page, unchanged. They are white cards with no container, as wide as the budgets card, under a semibold title with a 16 px solid light blue sparkle; the earlier gray look shows at `/budgets?suggestions=card`. A budget's or a person's details open in `SidePanel` (60% of the middle pane, the rest dimmed), on Budgets and Overview alike (`DetailPanels`).
- **Search results.** Wherever a person or group shows up as a search or picker result, its `EntityAvatar` sits to the left of the name.
- **Pages start clean.** Next keeps a page's state after you leave (`cacheComponents`). Pages with a form use `useFreshOnReturn` (`src/lib/fresh.ts`) as a key so they reset on return. Edit budget autosaves a draft (`savedDrafts`) and brings it back.
- **Text size.** Nothing under 14 px, anywhere (Dave, 2026-12-01). The theme maps Astryx's small sizes and supporting text to 14 px; never pass a smaller fontSize. `npm run audit:text` (with `npm run dev` running) checks every page, a panel and a menu.
- **Chips.** 14 px text with the same 6 px of visible space on all four sides (theme `token`).
- **Tables.** Every column is left-aligned. A row's menu sits top right. Resolved by agent and Needs review centre each row's content (Needs review adds 4 px above and below).
- **Surfaces.** The page is the lightest gray (neutral 95); cards, the menu and Pace Assistant are white. Every card has 24 px of padding on all sides, set once in the theme. Scrollbars show only the thumb, only while scrolling (`globals.css`, `src/lib/scrollbars.ts`).
- **Overview layout.** Rows of 1, 2 or 3 equal columns across the middle pane. Every stat is the shared `StatTile` (label, value, change, supporting); every Top list is the shared `RankList` (`src/components/overview/parts.tsx`). Charts are data visualisations, not plain bar lists. Every legend is centred in its card and uses three words or fewer per item.
- **Accessibility.** Meet WCAG 2.2 AA at least, AAA where practical: text contrast 4.5:1 or better, full keyboard use, visible focus, labels on every control, status never shown by colour alone.
- **Words.** Every label and message follows `docs/language-guidelines.md`, which lives in this repo and is edited here (the copy in the Cato folder is old). Help text under a field label is 35 characters at most (decision 31). Layout and menu names follow the wireframes.
- **Menu.** Overview, Budgets, Requests and Users & groups open. Models, Providers, Logs, API keys and Settings show a hover state and do nothing.
- **Requests and Users & groups** (Dave, 2026-12-06, from Eyal K's feedback). Budgets shows only budgets, with no tabs. Requests (`/requests`) has Needs review and Decided tabs; the menu badge and Overview's "Waiting for you" card count the same waiting requests. Users & groups (`/people`) shows every person's effective budget after all rules, and every live group with its per-user limit and shared pool.
- **Narrow screens** (Dave, 2026-12-07; raised from 1280 to 1440, then to 1750 px the same day, so a 1512 px MacBook starts with the chat closed and a large monitor shows the chat plus the full Needs review row). Under 1750 px (`src/lib/narrow.ts`) Pace Assistant starts closed, and each Needs review row moves its Slack button into its row menu.
- **AI is real.** Pace Assistant (`src/assistant/`, `/api/chat`) and brief-to-budget (`/api/draft`) call Claude through the server with the official Anthropic SDK. The key is in `.env.local`, which is never committed. Behaviour follows the AI Chat Kit's `SPEC.md`, rebuilt with Astryx Chat components. Every tool runs in the browser, because the data and the screen live there.
- **Everything the admin can click, the assistant can do.** When a control is added, check the assistant can reach it: through a tool in `src/assistant/tools.ts` (definition, a case in `store.tsx`, a step label, a mention in `prompt.ts`) or by its visible label with `pressControl`.

## Where things live

- **The brief, research, wireframes and every design decision** sit outside this repo, in `/Users/dave/Documents/daves-workspace/Work/Design Job Search/Interview Processes/Cato/`. This is company material: keep it out of git. Read:
  - `Wireframes/`: the basis for every screen.
  - `PRD context.md`: the screens. `Policy logic.md`: budget rules and conflicts. `Data model.md`: the mock data decisions.
- **Mock data:** `data/`. Read `data/README.md` first. Regenerate with `python3 data/generate.py`; never edit the JSON by hand.

## Working rules

- Fetch current docs with context7 (and `npx astryx component <Name>`) before using a library API.
- After each change, commit and push to GitHub (`dave4534/PaceLLM`, public). Nothing from the Cato folder goes in, except the language guidelines, which Dave moved here.
- **Design review every pass.** Before calling a change done, look at it in the browser and check it against its neighbours: same container style, heights, spacing, alignment, wording and contrast. Fix what is off, and tell Dave what was found.
