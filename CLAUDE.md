# Cato AI token budgets: project guide

A clickable prototype for Cato's design assignment "AI token budgets". Admins set monthly token budgets for people and groups, and see which budget applies to a person and why. What we build and why: [README.md](README.md).

## How to talk to Dave

Dave is a designer, new to AI gateways and budgets. Write in very simple everyday words.

- Open with a tiny story with names and numbers: "Maya is in Design (100 tokens) and Research (50 tokens)."
- Short sentences, one idea each.
- Say a project term in plain words first, then name it once: "one shared pot for the whole team, a collective budget".
- Ask one question at a time, with a recommended answer and a one-line reason.

## Where things live

- **The brief and all research** sit outside this repo, in `/Users/dave/Documents/daves-workspace/Work/Design Job Search/Interview Processes/Cato/`. Read `Cato Design - AI Assignment.pdf` before any design or logic work. This is company material: keep it out of git.
- **Words:** [GLOSSARY.md](GLOSSARY.md). Use its terms exactly. Add a term the moment it is settled.
- **Decisions:** [docs/decisions/](docs/decisions/README.md). Every choice about rules, screens or edge cases gets a note there, with the options turned down and why. Check it before reopening a settled question.
- **What the prototype does:** [SPEC.md](SPEC.md).
- **What is left to do:** [PLAN.md](PLAN.md). Tick items off as they finish.

## Working rules

- Mock data only, no backend. Runs on Dave's laptop.
- Fetch current library docs with context7 before writing code that uses a library.
- After each change: commit, push to GitHub (public repo `dave4534/PaceLLM`, so the Cato brief PDF and research files stay out of it). Once the app exists, also deploy to Vercel and send Dave the live link.
