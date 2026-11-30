# Cato AI token budgets

A working prototype with mock data for Cato's designer assignment. Dave presents it from his laptop.

## The problem, in one story

Maya works at a big company. Everyone uses AI tools through one central gateway, and every request costs tokens, which cost money. Maya is in two teams. Design gives each person 100 tokens a month. Research gives 50. Which one is hers? If she goes over, is she blocked or just logged? The admin needs to answer that in seconds, and know what will happen before changing a rule.

## Facts from the brief

- Two kinds of budget. **Individual:** each person gets their own amount (one person, or each person in a group). **Collective:** one shared pot for a whole group.
- All budgets are monthly.
- A person can be in many groups. Groups sit side by side; none is above another.
- Going over a budget either **logs it** (monitor) or **stops further use** (block).

## What admins must be able to do

1. Set a default budget for the whole company.
2. Give a group a budget different from the default.
3. Give certain people a budget different from their group's.
4. See a person's real budget, which rule set it, and why, even when they are in several groups.
5. See the effect of a new rule before saving it.
6. Set warnings to people when they get close to their personal limit.
7. Bonus: a dashboard of budgets and spending.

Screens to design: the list of rules, creating and editing a rule, and one person's real budget.

## How it will be judged

- Is the rule for overlapping budgets clear, predictable and easy to explain?
- Does the screen make that rule visible?
- Odd cases and invalid setups are handled.
- Dave can explain the options he turned down. See [docs/decisions/](docs/decisions/README.md).
- Craft matters, thinking matters more.

## Status

See [PLAN.md](PLAN.md).
