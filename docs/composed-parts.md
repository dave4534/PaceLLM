# Composed parts

Parts Astryx has no ready-made component for, built only from Astryx pieces. For Dave to review.

| Part | Where | Built from | Note |
|---|---|---|---|
| Consumed cell | Budgets table | `ProgressBar` + `Text` | A per-user budget shows the person closest to their limit ("Highest: 81% consumed"), since a group total would hide who is about to be blocked. |
| Status cell | Budgets table | `StatusDot` + `Text` | Dot plus word, so status never relies on colour alone. |
| Status filters | Budgets page | clickable `Token`s | "17 Blocked", "2 Exceeded", "10 Near limit". Press to filter, press again to clear. |
| Approve button | Theme | `Button variant="approve"` | A custom variant in the Pace theme: green 65 with near-black text. |
