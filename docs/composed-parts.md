# Composed parts

Parts Astryx has no ready-made component for, built only from Astryx pieces. For Dave to review.

| Part | Where | Built from | Note |
|---|---|---|---|
| Consumed cell | Budgets table | `ProgressBar` + `Text` | A per-user budget shows the person closest to their limit ("Highest: 81% consumed"), since a group total would hide who is about to be blocked. The status word sits beside the number, so status never relies on the bar colour alone. |
| Status filters | Budgets page | clickable `Token`s | "17 Blocked", "2 Exceeded", "10 Near limit". Press to filter, press again to clear. |
| Approve button | Theme | `Button variant="approve"` | A custom variant in the Pace theme: green 65 with near-black text. |
| Suggested action card | Budgets page | `Card` + `Icon` + `Heading` + `Text` + `Button`s | Written from the mock data for now. Pace Assistant will write them from live usage. |
| Search results by section | Budgets page | `Card` + `List` + `Item` | People, Groups, Budgets. Shown in place of the table, not as a floating menu like the wireframe. |
| Priority chain | Person panel | `Token`s with a chevron `Icon` between | "1 Override > 2 Hard cap > 3 Group > 4 Org default". The level that applies is blue and says so to screen readers. |
| Own limit / Shared budgets tables | Person panel | `Table` + `Token` + `ProgressBar` | "Applies" and "Replaced" are words, not just colours. |
| Forecast tiles | Budget panel | `Card` + `Grid` + `Text` | Three numbers. The wireframe's line chart is missing: Astryx's chart package is not released yet. |
| Top consumers | Budget panel | `Avatar` + `Button` (ghost) + `ProgressBar` | The name opens that person's panel. |
| Request card | Needs review | `Card` + `Avatar` + `Heading` + `Token` + `Button`s + `MoreMenu` | Approve uses the green approve button. |
| Get started cards | Empty state (`/budgets/empty`) | `Card` + `Heading` + `Text` + `Button`s | |
