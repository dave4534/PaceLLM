# Glossary

The words this project uses. One meaning per word, 30 words at most. Add a term when it is settled. Longer research notes on terms: `Terminology.md` in the Cato folder.

- **Token:** Unit of text an AI model reads or writes. Budgets are counted in tokens.
- **Gateway:** The single checkpoint all company AI requests pass through. It counts tokens and applies budgets.
- **Budget (rule):** A saved limit an admin creates: who it covers, how many tokens a month, and what happens when it is passed.
- **Individual budget:** Each covered person gets their own amount. Can target named people, or each member of a group.
- **Collective budget:** One shared pot for a group's combined use. When it runs out, every member is affected.
- **Org default:** The budget for anyone no other rule covers.
- **Monitor:** Going over is logged; requests still go through.
- **Block:** Going over stops further requests until the month resets.
- **Effective budget:** The budget that really applies to a person once overlaps are settled.
- **Conflict rule:** The logic that decides the effective budget when several rules cover one person. Not yet decided: see `docs/decisions/`.
- **Impact preview:** Showing who a new or edited rule will change, before it is saved.
- **Alert:** A warning to a person when they reach a set share of their own budget, for example 80%.
