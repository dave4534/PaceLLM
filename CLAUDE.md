# PaceLLM

A clickable prototype for a design assignment about monthly AI budgets. Mock data only, no backend. Runs on Dave's laptop.

## Where things live

- **The brief, research and every design decision** sit outside this repo, in `/Users/dave/Documents/daves-workspace/Work/Design Job Search/Interview Processes/Cato/`. This is company material: keep it out of git. The files to read:
  - `Data model.md`: every decision behind the mock data.
  - `Policy logic.md`: the budget rules and how conflicts between budgets resolve.
  - `language guidelines.md`: every word in the UI.
  - `PRD context.md`: the screens.
- **Mock data:** `data/`. Read `data/README.md` first. Regenerate with `python3 data/generate.py`; never edit the JSON by hand.

## Working rules

- After each change, commit and push to GitHub. This repo is public, so nothing from the Cato folder goes in.
