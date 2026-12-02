# Mock data

Fictional demo data for the PaceLLM prototype. Alex, a platform engineer, runs a 1,200-person company's AI gateway and manages monthly AI budgets for people and groups. Every person, email and number here is invented.

Regenerate everything with `python3 data/generate.py` (Python 3, no packages). Never edit the JSON by hand: change the script and rerun it. The script ends with 30 checks that confirm every edge case below still shows up.

## The story the data tells

Many employees belong to several groups, like their department and a cross-team project, each with its own budget, and FinOps needs every group's true monthly usage. Thanksgiving week, 40% of the company is out and limits go unused, while Jill's campaign agent loops unattended until her own budget blocks it. Meanwhile, nobody ever set a company default model for Claude Code, so its Nov 24 update quietly moved 140 engineers from Sonnet 5.5 to Opus 5.5: the same work, 33% more per request, and no budget or model rule notices (based on the real Claude Code 2.1.280 update of Sep 23, 2026). Back on Monday, Alex must explain to FinOps why Jill was stopped and others weren't, which groups ran hot or cold, and set December's limits without surprising anyone.

## Today

- **Today is Monday Nov 30, 2026**, New York time. November usage is complete through Nov 29. Budgets reset on Dec 1.
- **Money is the unit (USD).** Token counts are stored on every usage record, so the UI can show the other unit as an estimate.
- **History:** daily usage for November, monthly totals for August to October.

## Files

| File | What it holds |
|---|---|
| `org.json` | Org settings (unit, time zone, today, Slack), the 4 providers, 8 models with prices, every source (tools, agents, API keys), the budget agent and its policy |
| `people.json` | 1,200 people: name, email, department, title, employment (employee or contractor), status, manager |
| `groups.json` | 12 groups, each with an owner. Everyone is built in. Hackathon was deleted on Nov 18 |
| `memberships.json` | Who is in which group, with joined and left dates |
| `budgets.json` | Every budget: type (`per_user` or `shared`), source tag (`default`, `group`, `override`), targets, limit, action, hard cap, alerts, dates |
| `usage_daily_2026-11-*.json` | One record per owner, per source, per day in November (four weekly files). Tokens split into input, cached input and output; cost; requests; blocked requests; the budgets it counted against |
| `usage_monthly_2026-08_to_10.json` | The same, as monthly totals for August to October |
| `alerts_sent.json` | Every alert: budget, recipient, channel, threshold, date |
| `requests.json` | Requests for more budget, made in Slack: who asked, how much, why, the approver, and the status |
| `agent_actions.json` | What the budget agent did: approved, sent to Alex, or alerted Alex, with a short basis |
| `change_log.json` | Dated changes: budgets added or deleted, group moves, a deleted group, a person who left |
| `summary_people.json` | Per person, as of today: effective budget and why, replaced budgets, shared budgets, consumed, status, blocking budgets, the budget that blocks first |
| `summary_budgets.json` | Per budget: people it applies to, consumed, status, and a cumulative daily series for charts |
| `summary_groups.json` | Each group's true usage per month, August to November |
| `summary_kpis.json` | Dashboard numbers: consumed this month (by model and provider), change vs October, blocked requests, share of people who hit a limit, unused allowance, people blocked per day |
| `new_org.json` | Empty-state demo: the same org with no budgets yet |

Ids tell you what something is: `p_` a person, `g_` a group, `b_` a budget, `a_` an agent, `k_` an API key, `r_` a request. In usage files, `owner` is a person or group id.

## How the numbers are worked out

1. **Which individual budget applies to a person** (their effective budget), in this order:
   1. An override set on them by name. With several, the highest wins.
   2. A hard cap from any of their groups. With several, the lowest wins.
   3. The highest per-user budget among their groups. With equal amounts, Monitor wins.
   4. The org default.

   Every other individual budget that covers them shows as replaced.
2. **Every request counts against several budgets at once:** the person's effective budget, the shared budget of every group they belong to, and Everyone · Shared.
3. **Agents and API keys have an owner.** A person-owned agent counts like that person's own usage. A group-owned one counts against that group's shared budget and Everyone · Shared only.
4. **Block vs Monitor.** When a Block budget reaches its limit, new requests are refused, but requests already running finish, so usage can end a few percent over. Monitor only logs and never stops anyone.
5. **Mid-month changes.** A budget added or changed mid-month counts all usage since the 1st. A shared budget counts a new member's usage only from the day they join, and past usage stays in a group they left.
6. **Alerts.** Per-user budgets alert the person at 80% (Slack DM). Shared Block budgets alert every member at 90%. Shared Monitor budgets alert admins (Slack channel).
7. **`counted_against` is as of today.** It holds the person's effective budget today, plus every shared budget that counted the usage on the day it happened.

## Named people and what they show

| Person | Groups | Effective budget | Today | Shows |
|---|---|---|---|---|
| Alex Rivera (admin) | Engineering, Platform squad | Platform squad $200 | Blocked by Platform squad · Shared | The admin is a member too |
| Maya Cohen | Engineering, Platform squad, Data guild | Platform squad $200 (Engineering $150 and Data guild $80 replaced) | Blocked by the shared pool, with 86% of her own used | Highest group wins; a pool blocks with personal room left; 80% alert |
| Daniel Levi | Data science, Platform squad | Data science $250 | Blocked by his own budget and the Platform pool | One request counts against two pools; blocked by two budgets |
| Noa Peretz | Product | Org default $50 | 32% | Only the default applies |
| Lior Ben-David | Design (Hackathon until Nov 18) | Design $80 (was Hackathon's $120) | 44% | A group budget replaces the default; a deleted group |
| Tamar Weiss | Design, Data guild | Data guild $80 Monitor (Design $80 Block replaced) | Exceeded, 112%, still working | Monitor wins a tie |
| Omri Shapiro | Engineering, Contractors | Contractors hard cap $30 | 70%; request waiting for Alex | A hard cap beats a richer group |
| Priya Nair | Data science, Contractors | Override $120 until Dec 5 | 77% | An override above a hard cap (was blocked at $30 before it) |
| Jonas Berg | Data science | Override $400 (his $300 override and Data science $250 replaced) | 80% | Two overrides, the highest wins; a person-owned API key |
| Sofia Lind | Engineering, Platform squad (from Nov 15) | Platform squad $200 | Blocked by the pool | Joined a group mid-month |
| Erik Holm | Engineering (moved from Data science on Nov 12) | Engineering $150 | 81%, alert sent | Left a group mid-month |
| Ava Kim | Engineering | Engineering $150 | 50% | Her own code review agent counts against her |
| Ben Carter | Left on Nov 20 | none | Deactivated | His override now applies to no one |
| Lea Novak | Sales and marketing (joined Nov 25) | Sales and marketing $30 | 17% | Joined mid-month with the full allowance |
| Noah Fischer | Engineering | Override $60 (below Engineering's $150) | 61% | An override can also hold someone back |
| Jill Turner | Sales and marketing | Override $150 | Blocked, 103% | Her campaign agent looped while she was away |
| Sam Ortiz | Engineering | Engineering $150 | 48% | Usage spike: 80% above his usual |

## Budgets at a glance

- **Everyone:** Org default $50 per person (Block). Everyone · Shared $40,000 (Monitor), Exceeded at 118%. It went over on Nov 23, and December is forecast to go over around Dec 16 (Claude Code on Opus included).
- **Engineering:** $150 per person.
- **Design:** $80 per person.
- **Data science:** $250 per person, plus a $15,000 shared pool (Block), Near limit at 96%.
- **Sales and marketing:** $30 per person (Monitor), plus a $2,000 shared pool (Monitor) added on Nov 20 that was already over: 145%.
- **Platform squad:** $200 per person, plus a $4,000 shared pool (Block). It ran out on Nov 26 when the Log summarizer agent looped: 103%.
- **Data guild:** $80 per person (Monitor).
- **Contractors:** $30 per person, hard cap.
- **AI pilot:** $100 per person, but the group has no members.
- **Revenue ops:** a new group created Nov 27 from 8 Sales and marketing people, with no budget yet. New budget suggests one.
- **Product, Customer support:** no budget of their own, so the org default applies. Customer support owns the Ticket triage agent, which no Block budget can stop. Product owns the Meeting notes agent, a steady $11 a weekday.
- **Overrides:** a budget for one person is named after the person alone, with no "Override" in the name (Dave, 2026-12-01). 18 short exceptions the budget agent approved (+20%, ending Dec 1), plus the named people's overrides above.

## New this week

New budget's "Suggested budgets" cards read these: Revenue ops (group, Nov 27), Lea Novak (joined Nov 25), and two agents with no usage yet: Release notes agent (Sam Ortiz, Nov 26) and Lead scoring agent (Revenue ops, Nov 28). Groups and sources carry a `created_at` date.

## Budget agent

The budget agent triages requests that people send in Slack. Its policy is in `org.json`:
- **Personal requests:** it approves alone when the manager agreed, the extra is up to 25%, and it ends on the 1st. Never for someone under a hard cap.
- **Transfers:** approved alone when the giver starts them.
- **Group requests:** need the group owner's OK.
- **Incidents** (spikes, runaway agents, pools running out): it only alerts Alex and suggests a fix.

Patterns behind the Suggested actions (Dave, 2026-12-02):
- **Small asks:** 8 Data science requests under $50 in September and October reached Alex because no manager answered. Alex approved every one by hand.
- **People who left:** Ben and 14 others left in November. HR switched off their accounts, but they stay in their groups, so their limits still sit there (`summary_kpis.json` `left_company`).

Four requests need Alex's decision now. One group request is waiting for Platform squad's owner, who is on vacation.

## Notes

- Model prices are illustrative.
- August to October totals use the budgets as they stood in mid-October.
- The transfer example is shown in requests and agent actions, but not applied to the numbers.
- Amounts under $0.08 a day are skipped, to keep the files small.
