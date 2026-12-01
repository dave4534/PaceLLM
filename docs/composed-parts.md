# Composed parts

Parts Astryx has no ready-made component for, built only from Astryx pieces. For Dave to review.

| Part | Where | Built from | Note |
|---|---|---|---|
| Consumed cell | Budgets table | `ProgressBar` + `Text` | A per-user budget shows the person closest to their limit ("Highest: 81% consumed"), since a group total would hide who is about to be blocked. The status word sits beside the number, so status never relies on the bar colour alone. |
| Status filters | Budgets page | clickable `Token`s | "17 Blocked", "2 Exceeded", "10 Near limit". Press to filter, press again to clear. |
| Approve button | Theme | `Button variant="approve"` | A custom variant in the Pace theme: green 45 with white text (green 65 with white text would fail contrast). |
| Suggested action card (`SuggestionCard`) | Budgets page | `Card` + `Token` chip + `Heading` + `Text` + `Button`s | One parent for all, four at most, in one row. A solid chip with an icon and a word: Info (gray), Warning (orange), Critical (red, flag). The bold line is a call to action, 35 characters at most; the supporting line 65 at most. When the page scrolls, the chip and supporting line fold away. Written from the mock data for now. |
| Search results by section | Budgets page | `Card` + `List` + `Item` | People, Groups, Budgets. Shown in place of the table, not as a floating menu like the wireframe. |
| Priority chain | Person panel | `Token`s with a chevron `Icon` between | "1 Override > 2 Hard cap > 3 Group > 4 Org default". The level that applies is blue and says so to screen readers. |
| Own limit / Shared budgets tables | Person panel | `Table` + `Token` + `ProgressBar` | "Applies" and "Replaced" are words, not just colours. |
| Forecast | Budget details | `Card` + Recharts line chart + `Grid` + `Text` | The month so far against the limit, with the blocked stretch shaded, then three numbers. |
| Top consumers | Budget panel | `Avatar` + `Button` (ghost) + `ProgressBar` | The name opens that person's panel. |
| Request card | Needs review | `Card` + `Avatar` + `Heading` + `Token` + `Button`s + `MoreMenu` | Approve uses the green approve button. |
| Get started cards | Empty state (`/budgets/empty`) | `Card` + `Heading` + `Text` + `Button`s | |
| Budget impact panel | New and edit budget, right of the form | `LayoutPanel` + `FormSection` + `EmptyState` + `Icon` + `Text` + `Divider` + `Button`s | Stays in place while the form scrolls. Empty state centred in the card (solid binoculars, "Budget impact") until there is a target and a limit. Then one fact per item: What it does, When it applies, warnings, Alerts. Icon beside a label and supporting text of 10 words at most, any action as a secondary button on a third row. |
| Required asterisk | Every form | CSS on Astryx's field label class | Astryx writes the word "Required"; this shows a red asterisk instead and keeps the word for screen readers. |
| Who's affected list | New and edit budget | `Dialog` + `Table` | Each person's effective budget now and after saving. |
| Limit presets | New budget | `SelectableCard`s in a `Grid` | Light, Standard, Heavy, worked out from what the group's members consumed this month. |
| Alert message preview | New and edit budget | `Card` + `EntityAvatar` + `Text` + `Button`s + `SegmentedControl` | The message as a person gets it in Slack: app name, subject, body, "Ask for more" and "View my usage". Says Standard or Custom message. With more than one alert, a switch picks which to preview. |
| Alert rows | New and edit budget | `Item` + `Icon` + `IconButton`s + `Divider` | One row per alert: "Alert at 80%", how it is sent, Standard or Custom message, Edit and Remove. |
| Form section (`FormSection`) | Every form | `Card` + `Heading` + `Text` | Title, one line on what the part is for, an optional action at the far right, then the fields. |
| "From your brief" notes | New budget | `Icon` + `Text` | Pace Assistant's one-line reason under each field it filled. |
| Version history | Edit budget | `DropdownMenu` + `EntityAvatar` + `Text` | Current version with its number, then a group of autosave versions: date, who, limit and action, number. Picking one loads it into the form. The three earlier versions are made up from the budget, since the mock data has no edit history. |
| Autosave status | Edit budget, left of Cancel | `Spinner` or `Icon` + `Text` | "Saving draft", then "Draft saved". The draft is kept in memory and comes back if the admin returns. |
| Pace Assistant panel | Every page | Astryx `ChatLayout`, `ChatMessageList`, `ChatMessage`, `ChatMessageBubble`, `ChatToolCalls`, `ChatComposer`, `ChatDictationButton`, `Markdown` | Behaviour from the AI Chat Kit's SPEC.md. Steps fold to "Checked N things". Copy and Try again sit under each answer. |
| Working line | Pace Assistant | `Spinner` + `Text` | The current step and a seconds counter. |
| Forecast cards (`ForecastCard`) | Pace Assistant | `Card` + `Text` + `ProgressBar` + `Divider` + `Button` + the Overview's bullet chart and a Recharts line | December forecasts drawn in the chat: people or budgets against their limits (bullet bars), one shared budget's December line with the day it runs out, the company total, and a suggested limit with a Draft button. The assistant picks the view and names; the app fills in the numbers. |
| Chat cards | Pace Assistant | `Card` + `Avatar` + `Text` + the Budgets table's own Consumed bar | A person's effective budget, or a budget. Shown only when asked. |
| App note with Undo | Pace Assistant | `Card` + `Text` + `Button` | Posted by the app when the assistant changes data. |
| Stat tile (`StatTile`) | Overview | `Card` + `Text` | One shared part for all four stats: label, value (bold), up to three words right under it, then the change vs Oct (bold percentage: red worse, green better, black when it barely moved; `negative` and `positive` are custom Text colours in the Pace theme). Consumed this month adds a split bar by provider (Recharts). |
| Ranked list (`RankList`) | Overview: Top groups, Top models, Top agents | `Card` + `Heading` + `EntityAvatar` + `Text` | Rank, name, owner or provider, amount. Models show their family's logo mark on a white circle; agents show a single sparkle (both drawn by `EntityAvatar`). |
| Bar row (`BarRow`) | Overview: Budgets at risk, Top users | `EntityAvatar` + `Text` + `ProgressBar` + `Button` | Label on the left, bar, then a View button. No hover-to-button names. |
| Chart legend (`Legend`) | Overview charts | small swatch + `Text` | Up to three words per item. |
| Forecast note | Overview: Overall consumption | `Card` (orange when the forecast passes the limit, muted when it doesn't) + `Icon` + `Text` + `Button` | The warning colours match the Warning chip. One line, with a Top spenders action that scrolls to the Top lists. |
| Card title (`CardTitle`, `ViewAll`) | Every Overview card | `Heading` + `Text` + ghost `Button` | Title, optional small line, optional action on the far side, 8 px of extra room below. View all does nothing yet. |
| Date range | Overview top bar | `Selector` + `Skeleton` | Only This month has mock data. Other ranges show a loading state in the view, then the same numbers. |
| Consumed against budget, Unused vs past the limit | Overview | Recharts bullet and diverging bars inside `Card`s | From wireframe A. Press a bullet bar to open the budget. |
| Consumption and blocked-people charts | Overview | Recharts, coloured with Astryx data tokens, inside Astryx `Card`s | Not an Astryx component. Astryx's chart package is unreleased, so this follows Astryx's own dashboard template. Each chart has a text summary for screen readers. |
| Budgets at risk, Top users | Overview | `Card` + `Button` (ghost) + `ProgressBar` + `Avatar` | Names open the budget or person panel. |
| Voice bar | Pace Assistant, voice mode | `Card` + `StatusDot` (pulsing) + `Text` + `IconButton` + `Button` | Takes the message box's place. Logic is the AI Chat Kit's voice bar, unchanged. The kit's animated two-bar glyph is replaced by Astryx's pulsing status dot. |
| Blocked message | End-user view (`/blocked/[person]`) | `Banner` (error) + `Text` + `Button` + Astryx `ChatMessageBubble` | What a person sees inside an AI tool: which budget stopped them, when access resumes, where to ask. A "Seen by" picker shows the other cases, including not blocked. |
| Details view | Budgets page | `Layout` + `Breadcrumbs` + `Heading` + `Button` | A budget's details open in place of the list. |
| Side panel (`SidePanel`) | A person's details | plain positioned layer + Astryx `Layout` inside | Covers 60% of the middle pane from the right, over a dimmed page. Astryx's `Drawer` is fixed to the window's edge and would cover Pace Assistant, so this one sits inside the pane. Escape or a click on the dimmed page closes it. |
| Assistant panel controls | Every page | `LayoutPanel` with Astryx `useResizable`, `IconButton` | Drag its edge to resize (300 to 560 px), or close it to a slim strip with a button to reopen. |
| Avatar (`EntityAvatar`) | Every row with a person, group, org, agent or model | Astryx `Avatar` with a photo, or a drawn circle image | One part for all. People: a photo from `public/avatars`, picked by id. Others: a circle in a light colour (tone 90) with a ring (tone 80) and a regular Phosphor glyph, the colour picked by id. |
| Chip icon (`ChipIcon`) | Chips with an icon | Astryx `Icon` at `xsm` | Astryx draws a chip's icon at 20 px, as tall as a small chip. |
| Slack mark | Slack buttons | inline SVG through Astryx `Icon` | The real Slack logo in one colour, two pieces solid and two at 40%. |
| Key-value row | Needs review cards | Astryx `Grid` (3 equal columns, 24 px gap) of one-item `MetadataList`s, label on top | Reason, Needs you because, and Agent suggests (sparkle icon, 10 words at most, from `src/lib/recommend.ts`). Bold 14 px keys come from the theme's `metadata-list-item` rule. Astryx's horizontal `MetadataList` wraps its items, so one list per column keeps them on one row. |
