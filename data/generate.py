#!/usr/bin/env python3
"""Generate the PaceLLM mock data.

Python 3 standard library only. Run from the repo root:  python3 data/generate.py
Every file in data/ except README.md and this script is overwritten.
Never edit the JSON by hand: change this script and rerun it.

The rules applied here (which budget applies to a person, what counts against what,
when requests are blocked) follow the budget logic decided outside this repo.
data/README.md explains each file and the rules in plain words.
"""
import datetime as dt
import json
import math
import os
import random

OUT = os.path.dirname(os.path.abspath(__file__))
SEED = 7

TODAY = dt.date(2026, 11, 30)          # Monday after Thanksgiving
MONTH_START = dt.date(2026, 11, 1)
DAYS = [MONTH_START + dt.timedelta(n) for n in range(29)]  # Nov 1 to Nov 29, complete days
PAST_MONTHS = ["2026-08", "2026-09", "2026-10"]
VACATION = {MONTH_START + dt.timedelta(n) for n in range(22, 29)}  # Nov 23 to 29
THANKSGIVING = {dt.date(2026, 11, 26), dt.date(2026, 11, 27)}
OVERSHOOT = 1.03  # requests already running when a Block limit is hit still finish

def iso(d):
    return d.isoformat()

def money(x):
    return round(x + 1e-9, 2)

# ---------------------------------------------------------------------------
# Org, providers, models, tools
# ---------------------------------------------------------------------------
ORG = {
    "name": "Spotify",
    "note": "Fictional demo data. People, emails and numbers are invented.",
    "unit": "USD",
    "estimate_unit": "tokens",
    "time_zone": "America/New_York",
    "today": iso(TODAY),
    "current_month": "2026-11",
    "resets_on": "2026-12-01",
    "admins": ["p_alex"],
    "slack": {"connected": True, "workspace": "spotify-demo", "admin_alert_channel": "#ai-budget-alerts"},
    "admin_alerts_go_to": "slack",
    "end_user_alerts_go_to": "slack_dm",
}

PROVIDERS = [
    {"id": "openai", "name": "OpenAI", "gateway_key": "sk-...a41f", "key_status": "active"},
    {"id": "anthropic", "name": "Anthropic", "gateway_key": "sk-ant-...7c02", "key_status": "active"},
    {"id": "google", "name": "Google (Gemini)", "gateway_key": "AIza...9d3e", "key_status": "active"},
    {"id": "mistral", "name": "Mistral", "gateway_key": "ms-...e118", "key_status": "active"},
]

# Prices are illustrative, in USD per million tokens.
MODELS = [
    {"id": "gpt-5", "name": "GPT-5", "provider": "openai", "price_per_million": {"input": 1.25, "cached_input": 0.125, "output": 10.0}},
    {"id": "gpt-5-mini", "name": "GPT-5 mini", "provider": "openai", "price_per_million": {"input": 0.25, "cached_input": 0.025, "output": 2.0}},
    {"id": "claude-sonnet-5-5", "name": "Claude Sonnet 5.5", "provider": "anthropic", "price_per_million": {"input": 3.0, "cached_input": 0.3, "output": 15.0}},
    {"id": "claude-opus-5-5", "name": "Claude Opus 5.5", "provider": "anthropic", "price_per_million": {"input": 4.0, "cached_input": 0.4, "output": 20.0}},
    {"id": "claude-haiku-5-5", "name": "Claude Haiku 5.5", "provider": "anthropic", "price_per_million": {"input": 1.0, "cached_input": 0.1, "output": 5.0}},
    {"id": "gemini-2-5-pro", "name": "Gemini 2.5 Pro", "provider": "google", "price_per_million": {"input": 1.25, "cached_input": 0.31, "output": 10.0}},
    {"id": "gemini-2-5-flash", "name": "Gemini 2.5 Flash", "provider": "google", "price_per_million": {"input": 0.3, "cached_input": 0.075, "output": 2.5}},
    {"id": "mistral-medium-3", "name": "Mistral Medium 3", "provider": "mistral", "price_per_million": {"input": 0.4, "cached_input": 0.04, "output": 2.0}},
    {"id": "mistral-small-3", "name": "Mistral Small 3", "provider": "mistral", "price_per_million": {"input": 0.1, "cached_input": 0.01, "output": 0.3}},
]
MODEL = {m["id"]: m for m in MODELS}
# Average cost of one request, used to turn dollars into request counts.
COST_PER_REQUEST = {"gpt-5": 0.03, "gpt-5-mini": 0.006, "claude-sonnet-5-5": 0.05, "claude-opus-5-5": 0.0667, "claude-haiku-5-5": 0.015,
                    "gemini-2-5-pro": 0.03, "gemini-2-5-flash": 0.006, "mistral-medium-3": 0.008, "mistral-small-3": 0.002}

# Sources: everything a usage record can come from. Tools are used by people through their login.
# Agents and API keys have an owner (a person, a group or the org), and their usage counts there.
SOURCES = [
    {"id": "chatgpt", "name": "ChatGPT Enterprise", "type": "chatbot", "models": ["gpt-5", "gpt-5-mini"]},
    {"id": "claude", "name": "Claude", "type": "chatbot", "models": ["claude-sonnet-5-5", "claude-haiku-5-5"]},
    {"id": "gemini", "name": "Gemini", "type": "chatbot", "models": ["gemini-2-5-pro", "gemini-2-5-flash"]},
    {"id": "cursor", "name": "Cursor", "type": "copilot", "models": ["claude-sonnet-5-5", "gpt-5"]},
    {"id": "claude_code", "name": "Claude Code", "type": "copilot", "models": ["claude-sonnet-5-5", "claude-opus-5-5"]},
    {"id": "copilot", "name": "GitHub Copilot", "type": "copilot", "models": ["gpt-5-mini", "claude-haiku-5-5"]},
    {"id": "a_log_summarizer", "name": "Log summarizer agent", "type": "agent", "owner": {"group": "g_platform"}, "models": ["claude-sonnet-5-5"]},
    {"id": "a_code_review", "name": "Code review agent", "type": "agent", "owner": {"person": "p_ava"}, "models": ["claude-sonnet-5-5"]},
    {"id": "a_meeting_notes", "name": "Meeting notes agent", "type": "agent", "owner": {"group": "g_product"}, "models": ["claude-haiku-5-5"]},
    {"id": "a_ticket_triage", "name": "Ticket triage agent", "type": "agent", "owner": {"group": "g_support"}, "models": ["gpt-5-mini"]},
    {"id": "a_campaign", "name": "Campaign agent", "type": "agent", "owner": {"person": "p_jill"}, "models": ["gpt-5"]},
    # Created in the last days of November, with no usage yet. New budget suggests a budget for each.
    {"id": "a_release_notes", "name": "Release notes agent", "type": "agent", "owner": {"person": "p_sam"}, "models": ["claude-sonnet-5-5"], "created_at": "2026-11-26"},
    {"id": "a_lead_scoring", "name": "Lead scoring agent", "type": "agent", "owner": {"group": "g_revops"}, "models": ["gpt-5"], "created_at": "2026-11-28"},
    {"id": "k_notebook", "name": "Notebook key", "type": "api_key", "owner": {"group": "g_datasci"}, "models": ["claude-sonnet-5-5", "gpt-5"]},
    {"id": "k_ci", "name": "CI test runner", "type": "api_key", "owner": {"group": "g_platform"}, "models": ["gpt-5-mini"]},
    {"id": "k_newsletter", "name": "Newsletter generator", "type": "api_key", "owner": {"group": "g_salesmkt"}, "models": ["gemini-2-5-flash"]},
    {"id": "k_eval", "name": "Eval script", "type": "api_key", "owner": {"person": "p_jonas"}, "models": ["claude-sonnet-5-5"]},
]
for _s in SOURCES:
    _s.setdefault("created_at", "2026-06-01")
SOURCE = {s["id"]: s for s in SOURCES}

# The Opus story (Dave, 2026-12-02): nobody set a company default model for Claude Code, so each person got
# the tool's own default. Its Nov 24 update made that default Opus 5.5 instead of Sonnet 5.5. The same work
# now costs a third more per request ($4 vs $3 per million input tokens), and no model rule saw it coming.
# Based on the real Claude Code 2.1.280 update (Sep 23, 2026), moved to Nov 24 for this story.
TOOL_SWITCH = {"source": "claude_code", "from_model": "claude-sonnet-5-5", "to_model": "claude-opus-5-5",
               "since": dt.date(2026, 11, 24), "people": 140}
CLAUDE_CODE_USERS = set()   # filled in main(): 140 engineers who code with Claude Code every day


def tool_model(src_id, day):
    """Claude Code's own default: Sonnet until the update, Opus after it."""
    if src_id != TOOL_SWITCH["source"]:
        return None
    return TOOL_SWITCH["to_model"] if day >= TOOL_SWITCH["since"] else TOOL_SWITCH["from_model"]


def tool_uplift(src_id, day):
    """The same work costs more on the new default model."""
    m = tool_model(src_id, day)
    return COST_PER_REQUEST[m] / COST_PER_REQUEST[TOOL_SWITCH["from_model"]] if m else 1.0


DEPT_SOURCES = {
    "Engineering": [("cursor", 0.6), ("claude", 0.4)],
    "Data science": [("claude", 0.6), ("chatgpt", 0.4)],
    "Design": [("chatgpt", 0.6), ("gemini", 0.4)],
    "Product": [("chatgpt", 0.5), ("claude", 0.5)],
    "Customer support": [("chatgpt", 0.8), ("gemini", 0.2)],
    "Sales and marketing": [("chatgpt", 0.6), ("gemini", 0.4)],
    "Operations": [("chatgpt", 0.7), ("claude", 0.3)],
}

AGENT_POLICY = {
    "description": "What the budget agent may decide alone. Everything else goes to Needs review. Alex can edit every value.",
    "personal_request": {"approve_alone": True, "requires": "manager_ok", "max_extra_percent": 25, "ends": "next_reset", "never_when": "person is under a hard cap"},
    "transfer": {"approve_alone": True, "started_by": "giver", "max_amount": "giver's unused budget this month", "ends": "next_reset", "never_when": "receiver is under a hard cap"},
    "group_request": {"approve_alone": True, "requires": "group_owner_ok", "never_when": "the group's budget is a hard cap"},
    "incidents": {"action": "alert_admin_and_suggest", "acts_alone": False, "channel": "slack"},
}
BUDGET_AGENT = {"id": "budget_agent", "name": "Budget agent", "is_member": False, "consumes_budget": False}

# ---------------------------------------------------------------------------
# Groups and people
# ---------------------------------------------------------------------------
GROUPS = [
    {"id": "g_everyone", "name": "Everyone", "built_in": True, "kind_note": "built-in: every person"},
    {"id": "g_engineering", "name": "Engineering", "kind_note": "department"},
    {"id": "g_design", "name": "Design", "kind_note": "department"},
    {"id": "g_product", "name": "Product", "kind_note": "department"},
    {"id": "g_datasci", "name": "Data science", "kind_note": "department"},
    {"id": "g_support", "name": "Customer support", "kind_note": "department"},
    {"id": "g_salesmkt", "name": "Sales and marketing", "kind_note": "department"},
    {"id": "g_platform", "name": "Platform squad", "kind_note": "cross-team project"},
    {"id": "g_dataguild", "name": "Data guild", "kind_note": "community"},
    {"id": "g_contractors", "name": "Contractors", "kind_note": "employment type"},
    {"id": "g_aipilot", "name": "AI pilot", "kind_note": "project (empty)", "created_at": "2026-11-25"},
    {"id": "g_revops", "name": "Revenue ops", "kind_note": "new team (created Nov 27, no budget yet)", "created_at": "2026-11-27"},
    {"id": "g_hackathon", "name": "Hackathon", "kind_note": "project (deleted Nov 18)", "created_at": "2026-10-05", "deleted_at": "2026-11-18"},
]
for _g in GROUPS:
    _g.setdefault("created_at", "2026-03-02")
DEPT_GROUP = {"Engineering": "g_engineering", "Design": "g_design", "Product": "g_product", "Data science": "g_datasci",
              "Customer support": "g_support", "Sales and marketing": "g_salesmkt", "Operations": None}
DEPT_SIZE = {"Engineering": 480, "Design": 40, "Product": 60, "Data science": 80,
             "Customer support": 150, "Sales and marketing": 210, "Operations": 180}

# Named people carry the edge cases. "nov" is their planned spend for November (before any block).
NAMED = [
    {"id": "p_alex", "name": "Alex Rivera", "dept": "Engineering", "title": "Platform engineer, AI gateway admin", "role": "admin",
     "extra": ["g_platform"], "nov": 120},
    {"id": "p_maya", "name": "Maya Cohen", "dept": "Engineering", "title": "Software engineer", "extra": ["g_platform", "g_dataguild"], "nov": 200},
    {"id": "p_daniel", "name": "Daniel Levi", "dept": "Data science", "title": "Data scientist", "extra": ["g_platform"], "nov": 300},
    {"id": "p_noa", "name": "Noa Peretz", "dept": "Product", "title": "Product manager", "nov": 20},
    {"id": "p_lior", "name": "Lior Ben-David", "dept": "Design", "title": "Product designer", "nov": 44},
    {"id": "p_tamar", "name": "Tamar Weiss", "dept": "Design", "title": "Design lead", "extra": ["g_dataguild"], "nov": 90},
    {"id": "p_omri", "name": "Omri Shapiro", "dept": "Engineering", "title": "Contract engineer", "contractor": True, "nov": 21},
    {"id": "p_priya", "name": "Priya Nair", "dept": "Data science", "title": "Contract data scientist", "contractor": True, "nov": 110},
    {"id": "p_jonas", "name": "Jonas Berg", "dept": "Data science", "title": "ML engineer", "nov": 250},
    {"id": "p_sofia", "name": "Sofia Lind", "dept": "Engineering", "title": "Software engineer", "nov": 110},
    {"id": "p_erik", "name": "Erik Holm", "dept": "Engineering", "title": "Analytics engineer", "nov": 120},
    {"id": "p_ava", "name": "Ava Kim", "dept": "Engineering", "title": "Staff engineer", "nov": 58},
    {"id": "p_ben", "name": "Ben Carter", "dept": "Operations", "title": "Finance analyst", "nov": 60},
    {"id": "p_lea", "name": "Lea Novak", "dept": "Sales and marketing", "title": "Marketing associate", "nov": 4},
    {"id": "p_noah", "name": "Noah Fischer", "dept": "Engineering", "title": "Software engineer", "nov": 45},
    {"id": "p_jill", "name": "Jill Turner", "dept": "Sales and marketing", "title": "Campaign manager", "nov": 70},
    {"id": "p_sam", "name": "Sam Ortiz", "dept": "Engineering", "title": "Software engineer", "nov": 72},
]
NAMED_IDS = {p["id"] for p in NAMED}
ON_VACATION_NAMED = {"p_jill", "p_noa", "p_lior", "p_lea", "p_ben"}

FIRST = ["Aaron", "Abby", "Adam", "Adele", "Ahmed", "Aisha", "Alan", "Alice", "Amir", "Ana", "Andre", "Anika", "Ari", "Asha", "Ben", "Bianca",
         "Bruno", "Carla", "Carlos", "Chen", "Chloe", "Chris", "Dalia", "Dana", "David", "Dev", "Diego", "Elena", "Eli", "Emma", "Erin", "Ethan",
         "Fatima", "Felix", "Gabe", "Grace", "Hana", "Hugo", "Ian", "Ines", "Isaac", "Jade", "Jamal", "Jin", "Joel", "Julia", "Kai", "Kara",
         "Kenji", "Lara", "Leo", "Lina", "Luis", "Mara", "Marco", "Mei", "Mia", "Nadia", "Nate", "Nina", "Omar", "Oren", "Paula", "Raj",
         "Rina", "Rosa", "Ruth", "Sara", "Sean", "Shira", "Tom", "Uma", "Vera", "Yara", "Yusuf", "Zoe"]
LAST = ["Abbott", "Adler", "Alvarez", "Amsel", "Banks", "Becker", "Bose", "Brooks", "Cruz", "Dahl", "Diaz", "Eriksson", "Evans", "Farah",
        "Ford", "Garcia", "Gold", "Gupta", "Hale", "Hansen", "Hayes", "Ito", "Jensen", "Kaur", "Klein", "Kumar", "Lam", "Larsen", "Lopez",
        "Mendes", "Meyer", "Mori", "Nakamura", "Nash", "Novak", "Okafor", "Olsen", "Park", "Patel", "Quinn", "Reyes", "Rossi", "Sato",
        "Schmidt", "Sharma", "Silva", "Stone", "Suzuki", "Tan", "Torres", "Vance", "Wang", "Weber", "Wolf", "Young", "Zhang"]


def slug(name):
    return name.lower().replace(" ", ".").replace("-", "")


def build_people(rng):
    people, used = [], set(p["name"] for p in NAMED)
    for p in NAMED:
        people.append({"id": p["id"], "name": p["name"], "email": slug(p["name"]) + "@example.com", "department": p["dept"],
                       "title": p["title"], "role": p.get("role", "member"),
                       "employment": "contractor" if p.get("contractor") else "employee", "status": "active", "manager": None})
    counter = 0
    for dept, size in DEPT_SIZE.items():
        have = sum(1 for p in people if p["department"] == dept)
        for _ in range(size - have):
            while True:
                name = rng.choice(FIRST) + " " + rng.choice(LAST)
                if name not in used:
                    used.add(name)
                    break
            counter += 1
            people.append({"id": "p_%04d" % counter, "name": name, "email": slug(name) + "@example.com", "department": dept,
                           "title": None, "role": "member", "employment": "employee", "status": "active", "manager": None})
    # Contractors: 60 in total, spread over four departments.
    want = {"Engineering": 39, "Design": 5, "Data science": 4, "Customer support": 10}  # plus Omri (Eng) and Priya (DS)
    for dept, n in want.items():
        pool = [p for p in people if p["department"] == dept and p["id"] not in NAMED_IDS]
        for p in rng.sample(pool, n):
            p["employment"] = "contractor"
    # Managers: about one per 8 people inside each department.
    for dept in DEPT_SIZE:
        members = [p for p in people if p["department"] == dept]
        leads = [p for p in members if p["id"] not in NAMED_IDS and p["employment"] == "employee"][: max(1, len(members) // 8)]
        for lead in leads:
            lead["title"] = "Manager, " + dept
        for p in members:
            if p in leads:
                continue
            p["manager"] = rng.choice(leads)["id"]
    titles = {"Engineering": "Software engineer", "Design": "Product designer", "Product": "Product manager", "Data science": "Data scientist",
              "Customer support": "Support specialist", "Sales and marketing": "Marketing specialist", "Operations": "Operations specialist"}
    for p in people:
        if not p["title"]:
            p["title"] = ("Contract " if p["employment"] == "contractor" else "") + titles[p["department"]].lower() if p["employment"] == "contractor" else titles[p["department"]]
            if p["employment"] == "contractor":
                p["title"] = "Contract " + titles[p["department"]].lower()
    return people


def build_memberships(people, rng):
    by = {p["id"]: p for p in people}
    ms = []

    def add(pid, gid, joined="2026-03-02", left=None):
        ms.append({"person": pid, "group": gid, "joined": joined, "left": left})

    for p in people:
        joined = "2026-11-25" if p["id"] == "p_lea" else "2026-03-02"
        left = "2026-11-20" if p["id"] == "p_ben" else None
        add(p["id"], "g_everyone", joined, left)
        g = DEPT_GROUP[p["department"]]
        if p["id"] == "p_erik":
            add("p_erik", "g_datasci", "2026-03-02", "2026-11-12")
            add("p_erik", "g_engineering", "2026-11-12", None)
        elif g:
            add(p["id"], g, joined, left)
        if p["employment"] == "contractor":
            add(p["id"], "g_contractors", joined, left)
    for n in NAMED:
        for g in n.get("extra", []):
            add(n["id"], g, "2026-11-15" if n["id"] == "p_sofia" and g == "g_platform" else "2026-03-02")
    add("p_sofia", "g_platform", "2026-11-15")
    # Platform squad: 35 people across engineering, product, design and data science.
    gen = lambda dept, k: rng.sample([p["id"] for p in people if p["department"] == dept and p["id"] not in NAMED_IDS
                                      and by[p["id"]]["employment"] == "employee"], k)
    for pid in gen("Engineering", 23) + gen("Product", 3) + gen("Design", 3) + gen("Data science", 2):
        add(pid, "g_platform")
    # Data guild: 150 people who care about data, across four departments.
    for pid in gen("Engineering", 68) + gen("Data science", 50) + gen("Design", 12) + gen("Product", 18):
        add(pid, "g_dataguild")
    # Hackathon: 24 people until the group was deleted on Nov 18.
    add("p_lior", "g_hackathon", "2026-10-05", "2026-11-18")
    for pid in gen("Engineering", 15) + gen("Design", 4) + gen("Product", 4):
        add(pid, "g_hackathon", "2026-10-05", "2026-11-18")
    # Revenue ops: a new team created on Nov 27 from 8 Sales and marketing people. No budget of its own yet.
    for pid in sorted(p["id"] for p in people if p["department"] == "Sales and marketing" and p["id"] not in NAMED_IDS
                      and p["employment"] == "employee" and not (p["title"] or "").startswith("Manager"))[:8]:
        add(pid, "g_revops", "2026-11-27")
    # Remove accidental duplicates (a person sampled twice into one group).
    seen, out = set(), []
    for m in ms:
        key = (m["person"], m["group"], m["joined"])
        if key not in seen:
            seen.add(key)
            out.append(m)
    return out


# ---------------------------------------------------------------------------
# Budgets
# ---------------------------------------------------------------------------
def budget(bid, name, btype, source, targets, limit, action, alerts, created, hard_cap=False, deleted=None,
           expires=None, from_request=None, created_by="p_alex", note=None):
    # A one-person budget says it is an override, like "Engineering · Per user" says its type (Eyal and Dave, 2026-12-07).
    if source == "override" and not name.endswith(" · Override"):
        name = name + " · Override"
    return {"id": bid, "name": name, "type": btype, "source": source, "targets": targets, "limit_usd": limit,
            "action": action, "hard_cap": hard_cap, "alerts": alerts, "created_at": created, "created_by": created_by,
            "deleted_at": deleted, "expires_at": expires, "from_request": from_request, "note": note}

PERSON_ALERT = [{"at_percent": 80, "to": "the person"}]

BASE_BUDGETS = [
    budget("b_org_default", "Org default", "per_user", "default", {"groups": ["g_everyone"]}, 50, "block", PERSON_ALERT, "2026-06-01",
           note="Each person's own monthly baseline. Built in: can be edited, never deleted."),
    budget("b_everyone_shared", "Everyone · Shared pool", "shared", "group", {"groups": ["g_everyone"]}, 40000, "monitor",
           [{"at_percent": 80, "to": "admins"}], "2026-06-01", note="One pool the whole company draws from."),
    budget("b_eng_pu", "Engineering · Per user", "per_user", "group", {"groups": ["g_engineering"]}, 150, "block", PERSON_ALERT, "2026-06-01"),
    budget("b_design_pu", "Design · Per user", "per_user", "group", {"groups": ["g_design"]}, 80, "block", PERSON_ALERT, "2026-06-01"),
    budget("b_ds_pu", "Data science · Per user", "per_user", "group", {"groups": ["g_datasci"]}, 250, "block", PERSON_ALERT, "2026-06-01"),
    budget("b_ds_shared", "Data science · Shared pool", "shared", "group", {"groups": ["g_datasci"]}, 15000, "block",
           [{"at_percent": 90, "to": "every member"}], "2026-06-01"),
    budget("b_sales_pu", "Sales and marketing · Per user", "per_user", "group", {"groups": ["g_salesmkt"]}, 30, "monitor", PERSON_ALERT, "2026-06-01"),
    budget("b_sales_shared", "Sales and marketing · Shared pool", "shared", "group", {"groups": ["g_salesmkt"]}, 2000, "monitor",
           [{"at_percent": 80, "to": "admins"}], "2026-11-20", note="Added mid-month; usage since Nov 1 counts."),
    budget("b_platform_pu", "Platform squad · Per user", "per_user", "group", {"groups": ["g_platform"]}, 200, "block", PERSON_ALERT, "2026-06-01"),
    budget("b_platform_shared", "Platform squad · Shared pool", "shared", "group", {"groups": ["g_platform"]}, 4000, "block",
           [{"at_percent": 90, "to": "every member"}], "2026-06-01"),
    budget("b_dataguild_pu", "Data guild · Per user", "per_user", "group", {"groups": ["g_dataguild"]}, 80, "monitor", PERSON_ALERT, "2026-06-01"),
    budget("b_contractors_pu", "Contractors · Per user", "per_user", "group", {"groups": ["g_contractors"]}, 30, "block", PERSON_ALERT,
           "2026-06-01", hard_cap=True, note="Hard cap: no group budget can raise this. Only an override can."),
    budget("b_aipilot_pu", "AI pilot · Per user", "per_user", "group", {"groups": ["g_aipilot"]}, 100, "block", PERSON_ALERT, "2026-11-25"),
    budget("b_hackathon_pu", "Hackathon · Per user", "per_user", "group", {"groups": ["g_hackathon"]}, 120, "block", PERSON_ALERT,
           "2026-10-05", deleted="2026-11-18", note="Deleted with its group on Nov 18."),
    # Overrides (budgets set on people by name)
    budget("b_ov_jonas_300", "Jonas Berg", "per_user", "override", {"people": ["p_jonas"]}, 300, "block", PERSON_ALERT, "2026-10-15"),
    budget("b_ov_jonas_400", "Jonas Berg", "per_user", "override", {"people": ["p_jonas"]}, 400, "block", PERSON_ALERT, "2026-11-03"),
    budget("b_ov_priya", "Priya Nair", "per_user", "override", {"people": ["p_priya"]}, 120, "block", PERSON_ALERT, "2026-11-24",
           expires="2026-12-05", from_request="r_priya", note="Lifts Priya above the Contractors hard cap until Dec 5."),
    budget("b_ov_ben", "Ben Carter", "per_user", "override", {"people": ["p_ben"]}, 150, "block", PERSON_ALERT, "2026-09-01",
           note="Ben left the company on Nov 20, so this applies to no one."),
    budget("b_ov_noah", "Noah Fischer", "per_user", "override", {"people": ["p_noah"]}, 60, "block", PERSON_ALERT, "2026-11-10",
           note="Holds Noah below Engineering's $150 after a cost spike in October."),
    budget("b_ov_jill", "Jill Turner", "per_user", "override", {"people": ["p_jill"]}, 150, "block", PERSON_ALERT, "2026-10-02",
           note="Jill runs a campaign agent, so she has her own Block limit."),
]


def active(b, day):
    """Is budget b in force on this day?"""
    if b["created_at"] > iso(day) and b["id"] != "b_sales_shared":
        return False
    if b["id"] == "b_sales_shared" and iso(day) < "2026-11-20":
        return False
    if b["deleted_at"] and iso(day) >= b["deleted_at"]:
        return False
    if b["expires_at"] and iso(day) >= b["expires_at"]:
        return False
    return True


class World:
    def __init__(self, people, memberships, budgets):
        self.people = {p["id"]: p for p in people}
        self.ms = memberships
        self.budgets = budgets
        self.by_id = {b["id"]: b for b in budgets}
        self.groups_of = {}
        for m in memberships:
            self.groups_of.setdefault(m["person"], []).append(m)
        self.members_of = {}
        for m in memberships:
            self.members_of.setdefault(m["group"], []).append(m)
        self.group = {g["id"]: g for g in GROUPS}
        self._groups = {}
        self._eff = {}
        self._shared = {}

    def reset(self, budgets):
        self.budgets = budgets
        self.by_id = {b["id"]: b for b in budgets}
        self._eff = {}
        self._shared = {}

    def member(self, pid, gid, day):
        for m in self.groups_of.get(pid, []):
            if m["group"] == gid and m["joined"] <= iso(day) and (m["left"] is None or iso(day) < m["left"]):
                g = self.group[gid]
                if g.get("deleted_at") and iso(day) >= g["deleted_at"]:
                    return False
                return True
        return False

    def groups_on(self, pid, day):
        key = (pid, day)
        if key not in self._groups:
            self._groups[key] = [m["group"] for m in self.groups_of.get(pid, []) if self.member(pid, m["group"], day)]
        return self._groups[key]

    def effective(self, pid, day):
        """The Policy logic order: Override > Hard cap > highest group (Monitor wins a tie) > Org default."""
        key = (pid, day)
        if key not in self._eff:
            self._eff[key] = self._effective(pid, day)
        return self._eff[key]

    def _effective(self, pid, day):
        gs = set(self.groups_on(pid, day))
        if not gs:
            return None, [], None
        overrides = [b for b in self.budgets if b["source"] == "override" and pid in b["targets"].get("people", []) and active(b, day)]
        group_pu = [b for b in self.budgets if b["source"] == "group" and b["type"] == "per_user" and active(b, day)
                    and set(b["targets"].get("groups", [])) & gs]
        default = self.by_id["b_org_default"]
        caps = [b for b in group_pu if b["hard_cap"]]
        plain = [b for b in group_pu if not b["hard_cap"]]
        if overrides:
            win = sorted(overrides, key=lambda b: (-b["limit_usd"], b["action"] != "monitor"))[0]
            step = "override"
        elif caps:
            win = sorted(caps, key=lambda b: b["limit_usd"])[0]
            step = "hard_cap"
        elif plain:
            win = sorted(plain, key=lambda b: (-b["limit_usd"], b["action"] != "monitor"))[0]
            step = "highest_group"
        else:
            win = default
            step = "org_default"
        replaced = [b for b in overrides + caps + plain + [default] if b["id"] != win["id"]]
        return win, replaced, step

    def action(self, b):
        return "block" if b["hard_cap"] else b["action"]

    def shared_for_person(self, pid, day):
        gs = set(self.groups_on(pid, day))
        return [b for b in self.budgets if b["type"] == "shared" and active(b, day) and set(b["targets"]["groups"]) & gs]

    def shared_counting_person(self, pid, day):
        """Pools that count this person's usage on this day (pools count members only while members)."""
        key = (pid, day)
        if key not in self._shared:
            gs = set(self.groups_on(pid, day))
            self._shared[key] = [b for b in self.budgets if b["type"] == "shared" and set(b["targets"]["groups"]) & gs
                                 and not (b["deleted_at"] and iso(day) >= b["deleted_at"])]
        return self._shared[key]


# ---------------------------------------------------------------------------
# Spending plans
# ---------------------------------------------------------------------------
def weekday_weight(day, pid, vacationers):
    if pid in vacationers and day in VACATION:
        return 0.02
    w = 1.0 if day.weekday() < 5 else 0.25
    if day in THANKSGIVING:
        w *= 0.3
    return w


def spread(total, pid, vacationers, days=DAYS, start=None, end=None):
    """Split a planned monthly amount across days, following the working-week pattern."""
    ws = []
    for d in DAYS:
        on = (start is None or d >= start) and (end is None or d < end)
        ws.append(weekday_weight(d, pid, vacationers) if on else 0.0)
    base = [weekday_weight(d, "-", set()) for d in DAYS]  # normal month pattern, no vacation
    norm = sum(base)
    return [total * w / norm for w in ws]


def named_plan(pid, vacationers):
    """Daily plans for the named people, tuned so their stories come out right."""
    p = {n["id"]: n for n in NAMED}[pid]
    plan = spread(p["nov"], pid, vacationers)
    if pid == "p_maya":       # $172 by Nov 25, then keeps working and gets blocked by the Platform pool
        plan = spread(1, pid, vacationers)
        tot = sum(plan[:25])
        plan = [x * 172 / tot if i < 25 else 9.0 for i, x in enumerate(plan)]
    if pid == "p_daniel":     # runs past his own $250 on Nov 24
        plan = spread(1, pid, vacationers)
        tot = sum(plan[:24])
        plan = [x * 252 / tot if i < 24 else 12.0 for i, x in enumerate(plan)]
    if pid == "p_priya":      # blocked by the hard cap around Nov 17, then an override from Nov 24
        plan = [3.2 if d.weekday() < 5 else 0.8 for d in DAYS]
        for i, d in enumerate(DAYS):
            if d >= dt.date(2026, 11, 24):
                plan[i] = 12.0 if d.weekday() < 5 else 7.0
    if pid == "p_erik":       # $120 in the month: 80% of Engineering's $150 after his move on Nov 12
        plan = spread(1, pid, vacationers)
        tot = sum(plan)
        plan = [x * 121 / tot for x in plan]
    if pid == "p_ben":        # left the company on Nov 20
        plan = spread(60, pid, vacationers, end=dt.date(2026, 11, 20))
        tot = sum(plan)
        plan = [x * 60 / tot for x in plan]
    if pid == "p_lea":        # joined on Nov 25
        plan = [0.0 if d < dt.date(2026, 11, 25) else 1.0 for d in DAYS]
    if pid == "p_noah":       # $40 in the first nine days, then careful under his $60 override
        plan = [4.6 if d < dt.date(2026, 11, 10) and d.weekday() < 5 else (0.3 if d < dt.date(2026, 11, 10) else 0.4) for d in DAYS]
    if pid == "p_jill":       # her own use, until she leaves for vacation on Nov 23
        plan = spread(1, pid, vacationers, end=dt.date(2026, 11, 23))
        tot = sum(plan)
        plan = [x * 70 / tot for x in plan]
    if pid == "p_tamar":
        tot = sum(plan)
        plan = [x * 90 / tot for x in plan]
    return plan


def source_split(pid, dept, rng):
    if pid == "p_ava":
        return [("cursor", 0.35), ("claude", 0.25)]  # plus her code review agent, planned separately
    if pid == "p_jonas":
        return [("claude", 0.6), ("chatgpt", 0.4)]
    if pid in CLAUDE_CODE_USERS:
        return [("claude_code", 0.75), ("cursor", 0.15), ("claude", 0.1)]
    return DEPT_SOURCES[dept]


def source_plans(rng, vacationers):
    """Agents and keys: daily planned spend per source."""
    plans = {}
    plans["a_log_summarizer"] = [4.0 if d.weekday() < 5 else 2.0 for d in DAYS]
    plans["a_log_summarizer"][25] = 1500.0          # Nov 26: loops on a failing log stream
    plans["a_log_summarizer"][26] = 600.0           # keeps retrying, blocked
    plans["a_log_summarizer"][27] = 300.0
    plans["a_log_summarizer"][28] = 150.0
    plans["a_code_review"] = [2.0 if d.weekday() < 5 else 0.0 for d in DAYS]
    plans["a_ticket_triage"] = [26.0 if d.weekday() < 5 else 14.0 for d in DAYS]
    plans["a_ticket_triage"][19] = 160.0            # Nov 20: a burst nobody's budget stops
    plans["a_meeting_notes"] = [11.0 if d.weekday() < 5 else 0.0 for d in DAYS]   # steady: summarizes Product's meetings
    plans["a_campaign"] = [1.6 if d.weekday() < 5 else 0.4 for d in DAYS]
    plans["a_campaign"][26] = 300.0                 # Nov 27: loops unattended while Jill is away
    plans["a_campaign"][27] = 160.0
    plans["a_campaign"][28] = 90.0
    plans["k_notebook"] = [72.0 if d.weekday() < 5 else 20.0 for d in DAYS]
    plans["k_ci"] = [16.0 if d.weekday() < 5 else 6.0 for d in DAYS]
    plans["k_newsletter"] = [26.0 if d.weekday() < 5 else 4.0 for d in DAYS]
    plans["k_eval"] = [3.0 if d.weekday() < 5 else 1.0 for d in DAYS]
    return plans


# ---------------------------------------------------------------------------
# Simulation
# ---------------------------------------------------------------------------
def blocked_count(blocked_usd, cpr, src_id, days=1):
    """Refused requests. A blocked person tries a few times and stops; an agent or key retries with a backoff.
    (Dave, 2026-11-30: counting every request the blocked spend would have paid for gave 93,976, far too many.)"""
    wanted = int(round(blocked_usd / cpr))
    per_day = 120 if src_id.startswith(("a_", "k_")) else 6
    return min(wanted, per_day * days)


def tokens_for(cost, model_id):
    pr = MODEL[model_id]["price_per_million"]
    per_token = (0.55 * pr["input"] + 0.20 * pr["cached_input"] + 0.25 * pr["output"]) / 1e6
    total = cost / per_token if per_token else 0
    return int(total * 0.55), int(total * 0.20), int(total * 0.25)


def simulate(world, people, vacationers, plans_people, plans_sources, extra_budgets, rng_seed):
    rng = random.Random(rng_seed)
    world.reset(BASE_BUDGETS + extra_budgets)
    mtd = {p["id"]: 0.0 for p in people}               # each person's own usage since Nov 1 (incl. person-owned agents and keys)
    pool = {b["id"]: 0.0 for b in world.budgets if b["type"] == "shared"}
    pool_ran_out = {}
    person_blocked_on = {}
    records, alerts = [], []
    fired = set()
    fired_pool = set()
    blocked_people_by_day = []

    def model_for(src_id, key):
        ms = SOURCE[src_id]["models"]
        r = random.Random(key).random()
        return ms[0] if (len(ms) == 1 or r < 0.7) else ms[1]

    def apply(day, owner, src_id, planned):
        """Spend `planned` dollars, stopping at Block limits."""
        if planned < 0.08:  # skip tiny amounts so the daily file stays small
            return
        if "person" in owner:
            pid = owner["person"]
            if not world.groups_on(pid, day):
                return
            eff, _, _ = world.effective(pid, day)
            caps = []
            if world.action(eff) == "block":
                caps.append(("ind", eff["limit_usd"], mtd[pid]))
            pools = world.shared_counting_person(pid, day)
        else:
            gid = owner.get("group")
            pools = [b for b in world.budgets if b["type"] == "shared" and gid and gid in b["targets"]["groups"]
                     and not (b["deleted_at"] and iso(day) >= b["deleted_at"])]
            pools += [world.by_id["b_everyone_shared"]] if world.by_id["b_everyone_shared"] not in pools else []
            caps = []
        for b in pools:
            if b["action"] == "block" and active(b, day):
                caps.append((b["id"], b["limit_usd"], pool[b["id"]]))
        allowed = planned
        for _, lim, used in caps:
            head = lim * OVERSHOOT - used if used < lim else 0.0
            allowed = min(allowed, max(0.0, head))
        blocked = planned - allowed
        if "person" in owner:
            mtd[owner["person"]] += allowed
        for b in pools:
            pool[b["id"]] += allowed
            if b["action"] == "block" and active(b, day) and pool[b["id"]] >= b["limit_usd"] and b["id"] not in pool_ran_out:
                pool_ran_out[b["id"]] = iso(day)
        model = tool_model(src_id, day) or model_for(src_id, "%s|%s|%s" % (owner, src_id, iso(day)))
        cpr = COST_PER_REQUEST[model]
        tin, tcache, tout = tokens_for(allowed, model)
        rec = {"date": iso(day), "owner": owner, "source": src_id, "model": model,
               "input_tokens": tin, "cached_input_tokens": tcache, "output_tokens": tout,
               "cost_usd": money(allowed), "requests": int(round(allowed / cpr)), "blocked_requests": blocked_count(blocked, cpr, src_id)}
        if rec["cost_usd"] > 0 or rec["blocked_requests"] > 0:
            records.append(rec)
        # Alerts on the person's own budget
        if "person" in owner:
            pid = owner["person"]
            eff, _, _ = world.effective(pid, day)
            pct = 100 * mtd[pid] / eff["limit_usd"]
            for a in eff["alerts"]:
                k = (pid, a["at_percent"])
                if pct < a["at_percent"] and k in fired:
                    fired.discard(k)  # a raised limit drops them below: the alert can fire again
                if pct >= a["at_percent"] and k not in fired:
                    fired.add(k)
                    alerts.append({"date": iso(day), "budget": eff["id"], "recipient": {"person": pid}, "channel": "slack_dm",
                                   "at_percent": a["at_percent"], "consumed_usd": money(mtd[pid]), "limit_usd": eff["limit_usd"]})
        for b in pools:
            if not active(b, day):
                continue
            for a in b["alerts"]:
                k = (b["id"], a["at_percent"])
                if k not in fired_pool and 100 * pool[b["id"]] / b["limit_usd"] >= a["at_percent"]:
                    fired_pool.add(k)
                    to = {"members_of": b["targets"]["groups"][0]} if a["to"] == "every member" else {"admins": True}
                    alerts.append({"date": iso(day), "budget": b["id"], "recipient": to,
                                   "channel": "slack_dm" if "members_of" in to else "slack_channel",
                                   "at_percent": a["at_percent"], "consumed_usd": money(pool[b["id"]]), "limit_usd": b["limit_usd"]})

    for i, day in enumerate(DAYS):
        # agents and keys first, so an agent loop is what tips a pool over
        for sid, plan in plans_sources.items():
            apply(day, SOURCE[sid]["owner"], sid, plan[i])
        order = list(plans_people.keys())
        rng.shuffle(order)
        for pid in order:
            for src_id, amount in plans_people[pid][i]:
                apply(day, {"person": pid}, src_id, amount)
        # who is blocked at the end of the day
        blocked_today = 0
        for p in people:
            pid = p["id"]
            if not world.groups_on(pid, day):
                continue
            eff, _, _ = world.effective(pid, day)
            stop = world.action(eff) == "block" and mtd[pid] >= eff["limit_usd"]
            for b in world.shared_counting_person(pid, day):
                if b["action"] == "block" and active(b, day) and pool[b["id"]] >= b["limit_usd"]:
                    stop = True
            if stop:
                blocked_today += 1
                person_blocked_on.setdefault(pid, iso(day))
        blocked_people_by_day.append({"date": iso(day), "people_blocked": blocked_today})
    return {"records": records, "alerts": alerts, "mtd": mtd, "pool": pool, "pool_ran_out": pool_ran_out,
            "blocked_people_by_day": blocked_people_by_day, "person_blocked_on": person_blocked_on}


# ---------------------------------------------------------------------------
# Main build
# ---------------------------------------------------------------------------
def main():
    rng = random.Random(SEED)
    people = build_people(rng)
    memberships = build_memberships(people, rng)
    world = World(people, memberships, BASE_BUDGETS)
    gen_ids = [p["id"] for p in people if p["id"] not in NAMED_IDS]
    vac_gen = set(rng.sample(gen_ids, int(0.4 * len(people)) - len(ON_VACATION_NAMED)))
    vacationers = vac_gen | ON_VACATION_NAMED

    # Owners for groups (a named owner per group approves group requests)
    owners = {"g_everyone": "p_alex", "g_platform": None, "g_dataguild": None, "g_contractors": "p_alex", "g_aipilot": "p_alex", "g_hackathon": "p_alex"}
    for g in GROUPS:
        gid = g["id"]
        if owners.get(gid):
            g["owner"] = owners[gid]
            continue
        members = [m["person"] for m in memberships if m["group"] == gid and m["person"] not in NAMED_IDS]
        managers = [pid for pid in members if (world.people[pid]["title"] or "").startswith("Manager")]
        g["owner"] = (managers or members or ["p_alex"])[0]

    # Platform squad's owner is on vacation, so Maya's request to raise the pool waits.
    vacationers.add([g for g in GROUPS if g["id"] == "g_platform"][0]["owner"])

    # Planned share of their budget each generated person will use this month.
    f_of = {}
    for pid in gen_ids:
        p = world.people[pid]
        r = rng.random()
        if p["department"] == "Customer support":
            f = rng.uniform(0.12, 0.35)            # repeatedly unused
        elif p["employment"] == "contractor":
            f = rng.uniform(0.45, 1.15)
        elif r < 0.06:
            f = rng.uniform(0.02, 0.1)
        elif r < 0.78:
            f = rng.uniform(0.15, 0.7)
        elif r < 0.92:
            f = rng.uniform(0.8, 0.98)
        else:
            f = rng.uniform(1.0, 1.3)
        f_of[pid] = f

    # 14 more people left the company in November, like Ben. HR switched off their accounts, but nobody removed
    # them from their groups, so their per-user limits still sit there (the "Clean up after people leave" suggestion).
    lrng = random.Random(SEED + 7)
    pool = [pid for pid in gen_ids if world.people[pid]["employment"] == "employee" and world.groups_on(pid, DAYS[0])
            and not world.member(pid, "g_platform", DAYS[0]) and world.people[pid]["department"] != "Data science"]
    leave_days = [3, 5, 6, 9, 10, 12, 13, 16, 17, 19, 23, 24, 26, 27]
    LEAVERS = {pid: dt.date(2026, 11, d) for pid, d in zip(sorted(lrng.sample(pool, len(leave_days))), leave_days)}

    # 140 engineers code with Claude Code every day: people who work all month, outside the shared pools.
    crng = random.Random(SEED + 11)
    cc_pool = sorted(pid for pid in gen_ids if world.people[pid]["department"] == "Engineering"
                     and world.people[pid]["employment"] == "employee" and pid not in LEAVERS and pid not in vacationers
                     and world.groups_on(pid, DAYS[0]) and not world.member(pid, "g_platform", DAYS[0]))
    CLAUDE_CODE_USERS.update(crng.sample(cc_pool, TOOL_SWITCH["people"]))
    # They code with it all day, so they use most of their $150 (about $4 a working day on Claude Code before the update).
    for pid in sorted(CLAUDE_CODE_USERS):
        f_of[pid] = crng.uniform(0.5, 0.7)

    # Requests approved by the agent become expiring overrides (decided before the run from planned spend).
    def build_plans(scale):
        plans = {}
        for pid in [p["id"] for p in people]:
            p = world.people[pid]
            split = source_split(pid, p["department"], rng)
            if pid in NAMED_IDS:
                daily = named_plan(pid, vacationers)
            else:
                eff, _, _ = world.effective(pid, DAYS[0])
                grp = "cc" if pid in CLAUDE_CODE_USERS else "ds" if world.member(pid, "g_datasci", DAYS[0]) else (
                    "platform" if world.member(pid, "g_platform", DAYS[0]) else (
                        "sales" if world.member(pid, "g_salesmkt", DAYS[0]) else "rest"))
                daily = spread(f_of[pid] * eff["limit_usd"] * scale[grp], pid, vacationers, end=LEAVERS.get(pid))
            plans[pid] = [[(s, amt * w * tool_uplift(s, DAYS[i])) for s, w in split] for i, amt in enumerate(daily)]
        # Ava's code review agent counts as hers; Jonas's eval key counts as his (planned with the sources).
        return plans

    scale = {"ds": 0.75, "platform": 0.55, "sales": 0.9, "rest": 0.55, "cc": 1.0}
    targets = {"ds": 0.96 * 15000, "platform_pre": 3250.0, "sales": 2900.0, "everyone": 47000.0}  # 118% of the $40,000 Everyone · Shared pool limit (raised from 111% for Claude Code's 140 heavy users, Dave 2026-12-02)
    world_people = people
    src_plans = source_plans(rng, vacationers)
    extra = []
    for it in range(10):
        plans = build_plans(scale)
        extra = agent_overrides(world, people, plans, vacationers)
        res = simulate(world, world_people, vacationers, plans, src_plans, extra, SEED)
        # Platform pool through Nov 25 (before the loop): recompute from records
        pre = sum(r["cost_usd"] for r in res["records"] if r["date"] <= "2026-11-25" and counts_in_pool(world, r, "g_platform"))
        got = {"ds": res["pool"]["b_ds_shared"], "platform_pre": pre, "sales": res["pool"]["b_sales_shared"],
               "everyone": res["pool"]["b_everyone_shared"]}
        scale["ds"] *= max(0.5, min(1.6, (targets["ds"] / max(got["ds"], 1)) ** 0.9))
        scale["platform"] *= max(0.5, min(1.6, (targets["platform_pre"] / max(got["platform_pre"], 1)) ** 0.9))
        scale["sales"] *= max(0.5, min(1.6, (targets["sales"] / max(got["sales"], 1)) ** 0.9))
        scale["rest"] *= max(0.5, min(1.6, (targets["everyone"] / max(got["everyone"], 1)) ** 0.9))
    plans = build_plans(scale)
    extra = agent_overrides(world, people, plans, vacationers)
    res = simulate(world, world_people, vacationers, plans, src_plans, extra, SEED)
    budgets = BASE_BUDGETS + extra
    world.reset(budgets)

    # Ben and 14 others leave the company. What their limits still hold is read before they are switched off.
    left = dict(LEAVERS, p_ben=dt.date(2026, 11, 20))
    world.leavers = []
    for pid, day in sorted(left.items(), key=lambda kv: kv[1]):
        eff, _, _ = world.effective(pid, day - dt.timedelta(1))  # the limit they had on their last day
        world.leavers.append({"person": pid, "left": iso(day), "limit_usd": eff["limit_usd"]})
        world.people[pid]["status"] = "deactivated"
        world.people[pid]["deactivated_at"] = iso(day)

    # counted_against, as of today: today's effective individual budget, plus every pool that counted the usage
    for r in res["records"]:
        r["counted_against"] = counted_against(world, r)

    past = past_months(world, people, plans, src_plans, vacationers, rng)
    requests, actions = requests_and_actions(world, people, extra, res, rng)
    change_log = build_change_log(world, extra, requests)
    summaries = build_summaries(world, people, res, past, budgets)
    write_all(people, memberships, budgets, res, past, requests, actions, change_log, summaries)
    checks = verify(world, people, res, summaries, budgets, requests)
    width = max(len(c[0]) for c in checks)
    for name, ok, detail in checks:
        print(("PASS " if ok else "FAIL ") + name.ljust(width) + "  " + detail)
    if not all(ok for _, ok, _ in checks):
        raise SystemExit("Some checks failed")


def counts_in_pool(world, r, gid):
    day = dt.date.fromisoformat(r["date"])
    o = r["owner"]
    if "group" in o:
        return o["group"] == gid
    return world.member(o["person"], gid, day)


def counted_against(world, r):
    day = dt.date.fromisoformat(r["date"])
    o = r["owner"]
    out = []
    if "person" in o:
        eff, _, _ = world.effective(o["person"], TODAY) if world.groups_on(o["person"], TODAY) else world.effective(o["person"], day)
        if eff:
            out.append(eff["id"])
        for b in world.shared_counting_person(o["person"], day):
            out.append(b["id"])
    else:
        for b in world.budgets:
            if b["type"] == "shared" and o["group"] in b["targets"]["groups"]:
                out.append(b["id"])
        if "b_everyone_shared" not in out:
            out.append("b_everyone_shared")
    seen = []
    for x in out:
        if x not in seen:
            seen.append(x)
    return seen


def agent_overrides(world, people, plans, vacationers):
    """Generated people heading past a Block budget ask in Slack; the agent approves up to +25% with the manager's OK."""
    extra = []
    count = 0
    order = list(people)
    random.Random(SEED + 1).shuffle(order)
    for p in order:
        pid = p["id"]
        if pid in NAMED_IDS or count >= 33:
            continue
        eff, _, _ = world.effective(pid, DAYS[0])
        if not eff or world.action(eff) != "block" or eff["hard_cap"] or eff["source"] == "override":
            continue
        if world.member(pid, "g_contractors", DAYS[0]) or world.member(pid, "g_platform", DAYS[0]):
            continue
        cum = 0.0
        for i, day in enumerate(DAYS):
            cum += sum(a for _, a in plans[pid][i])
            if cum >= 0.85 * eff["limit_usd"]:
                if day >= dt.date(2026, 11, 24):
                    break
                approve = DAYS[min(i + 1, len(DAYS) - 1)]
                amount = int(math.ceil(eff["limit_usd"] * 1.2 / 5.0) * 5)
                count += 1
                extra.append(budget("b_ov_req_%02d" % count, p["name"] + "", "per_user", "override", {"people": [pid]},
                                    amount, "block", PERSON_ALERT, iso(approve), expires="2026-12-01",
                                    from_request="r_auto_%02d" % count, created_by="budget_agent",
                                    note="Approved by the budget agent: +20%% with the manager's OK, ends Dec 1."))
                break
    return extra


def past_months(world, people, plans, src_plans, vacationers, rng):
    """Monthly totals for Aug to Oct, per person or owner and source."""
    factors = {"2026-08": 0.84, "2026-09": 0.9, "2026-10": 0.97}
    out = []
    pool_targets = {"g_datasci": {"2026-08": 0.85 * 15000, "2026-09": 0.94 * 15000, "2026-10": 0.98 * 15000},
                    "g_platform": {"2026-08": 0.70 * 4000, "2026-09": 0.74 * 4000, "2026-10": 0.79 * 4000}}
    base = {}
    normal_days = [weekday_weight(d, "-", set()) for d in DAYS]
    nsum = sum(normal_days)
    for p in people:
        pid = p["id"]
        if pid == "p_lea":
            continue
        # a normal month's plan: undo the holiday dip by using the person's planned weekday pace
        daily = [sum(a for _, a in plans[pid][i]) for i in range(len(DAYS))]
        work = [daily[i] / normal_days[i] for i in range(len(DAYS)) if normal_days[i] > 0 and DAYS[i] < dt.date(2026, 11, 23) and daily[i] > 0]
        pace = sorted(work)[len(work) // 2] if work else 0.0
        base[pid] = pace * nsum
    base["p_sam"] = 40.0
    base["p_noah"] = 70.0
    base["p_jill"] = 95.0
    base["p_maya"] = 160.0
    base["p_daniel"] = 210.0
    for month in PAST_MONTHS:
        f = factors[month]
        rows = {}
        for p in people:
            pid = p["id"]
            if pid not in base or pid == "p_lea":
                continue
            amt = base[pid] * f * rng.uniform(0.85, 1.12)
            if pid == "p_noah" and month == "2026-10":
                amt = 210.0  # the October spike
            if pid == "p_sam":
                amt = 40.0 * rng.uniform(0.92, 1.08)
            rows[pid] = amt
        # scale pool members to hit the pool history
        for gid, tg in pool_targets.items():
            day = dt.date(2026, 10, 15)
            mem = [pid for pid in rows if world.member(pid, gid, day) and pid not in NAMED_IDS]
            keys = {"g_datasci": ["k_notebook"], "g_platform": ["k_ci", "a_log_summarizer"]}[gid]
            key_total = sum(sum(src_plans[k][:22]) / 22 * 30 * f for k in keys)
            named_total = sum(rows[pid] for pid in rows if pid in NAMED_IDS and world.member(pid, gid, day))
            cur = sum(rows[pid] for pid in mem)
            want = tg[month] - key_total - named_total
            if cur > 0 and want > 0:
                for pid in mem:
                    rows[pid] *= want / cur
        for pid, amt in rows.items():
            eff, _, _ = world.effective(pid, dt.date(2026, 10, 15)) if world.groups_on(pid, dt.date(2026, 10, 15)) else (None, None, None)
            if not eff:
                continue
            blocked = 0.0
            if world.action(eff) == "block" and amt > eff["limit_usd"]:
                blocked = amt - eff["limit_usd"]
                amt = eff["limit_usd"]
            split = source_split(pid, world.people[pid]["department"], rng)
            for s, w in split:
                model = SOURCE[s]["models"][0]
                cpr = COST_PER_REQUEST[model]
                tin, tc, tout = tokens_for(amt * w, model)
                out.append({"month": month, "owner": {"person": pid}, "source": s, "model": model, "input_tokens": tin,
                            "cached_input_tokens": tc, "output_tokens": tout, "cost_usd": money(amt * w),
                            "requests": int(round(amt * w / cpr)), "blocked_requests": blocked_count(blocked * w, cpr, s, days=4)})
        for sid, plan in src_plans.items():
            normal = [x for i, x in enumerate(plan) if i < 22]
            amt = sum(normal) / 22 * 30 * f
            model = SOURCE[sid]["models"][0]
            cpr = COST_PER_REQUEST[model]
            tin, tc, tout = tokens_for(amt, model)
            out.append({"month": month, "owner": SOURCE[sid]["owner"], "source": sid, "model": model, "input_tokens": tin,
                        "cached_input_tokens": tc, "output_tokens": tout, "cost_usd": money(amt),
                        "requests": int(round(amt / cpr)), "blocked_requests": 0})
    return out


def requests_and_actions(world, people, extra, res, rng):
    reqs, acts = [], []
    by = world.people
    def mgr(pid):
        return by[pid]["manager"] or "p_alex"
    # Requests the agent approved (each became an expiring override)
    for b in extra:
        pid = b["targets"]["people"][0]
        rid = b["from_request"]
        before, _, _ = world.effective(pid, dt.date.fromisoformat(b["created_at"]) - dt.timedelta(1))
        reqs.append({"id": rid, "created_at": b["created_at"], "source": "slack", "requester": pid, "type": "more_for_person",
                     "amount_usd": b["limit_usd"] - before["limit_usd"], "reason": rng.choice([
                         "Deadline this week, running long evals.", "Migrating a service, heavy Cursor use.",
                         "Customer pilot needs extra analysis.", "Writing launch docs.", "Prototyping a new feature."]),
                     "duration": "until Dec 1", "approver": mgr(pid), "approver_ok": True,
                     "status": "approved_by_agent", "decided_at": b["created_at"], "result_budget": b["id"]})
        acts.append({"id": "act_" + rid, "date": b["created_at"], "type": "Exception", "about": {"person": pid},
                     "what_happened": "%s asked for $%d more this month. Their manager approved." % (by[pid]["name"], b["limit_usd"] - before["limit_usd"]),
                     "what_the_agent_did": "Approved: override of $%d until Dec 1." % b["limit_usd"],
                     "status": "Approved", "basis": "Under 25%", "request": rid, "undone": False})
    # Priya: hard cap, so Alex decided
    reqs.append({"id": "r_priya", "created_at": "2026-11-20", "source": "slack", "requester": "p_priya", "type": "more_for_person",
                 "amount_usd": 90, "reason": "Contract extended for the churn model; needs the same tools as the team.",
                 "duration": "until Dec 5", "approver": mgr("p_priya"), "approver_ok": True, "status": "approved_by_admin",
                 "decided_at": "2026-11-24", "result_budget": "b_ov_priya"})
    acts.append({"id": "act_r_priya", "date": "2026-11-20", "type": "Exception", "about": {"person": "p_priya"},
                 "what_happened": "Priya asked for $90 more. She is under the Contractors hard cap.",
                 "what_the_agent_did": "Sent to Needs review. Alex approved on Nov 24.", "status": "Escalated", "basis": "Hard cap",
                 "request": "r_priya", "undone": False})
    # A transfer the giver started (vision example)
    givers, receivers = [], []
    for p in people:
        pid = p["id"]
        if pid in NAMED_IDS or p["employment"] == "contractor" or not world.groups_on(pid, TODAY):
            continue
        if any(pid in b["targets"]["people"] for b in extra) or world.member(pid, "g_platform", TODAY):
            continue
        eff, _, _ = world.effective(pid, TODAY)
        if eff["source"] != "group" or world.action(eff) != "block":
            continue
        used = res["mtd"][pid] / eff["limit_usd"]
        if used < 0.3:
            givers.append((p["department"], pid))
        elif 0.6 <= used < 0.97:
            receivers.append((p["department"], pid))
    receiver = receivers[0][1]
    giver = [g for d, g in givers if d == receivers[0][0]][0]
    reqs.append({"id": "r_transfer", "created_at": "2026-11-21", "source": "slack", "requester": giver, "type": "transfer",
                 "to": receiver, "amount_usd": 30, "reason": "Out next week, %s needs it more." % by[receiver]["name"].split()[0],
                 "duration": "until Dec 1", "approver": None, "approver_ok": None, "status": "approved_by_agent",
                 "decided_at": "2026-11-21", "result_budget": None, "vision_example": True})
    acts.append({"id": "act_r_transfer", "date": "2026-11-21", "type": "Transfer", "about": {"person": receiver},
                 "what_happened": "%s gave $30 of unused budget to %s." % (by[giver]["name"], by[receiver]["name"]),
                 "what_the_agent_did": "Approved: two linked overrides until Dec 1 (vision example; not applied to the numbers).",
                 "status": "Approved", "basis": "Giver started", "request": "r_transfer", "undone": False})
    # Needs your decision (4)
    contractors = [p["id"] for p in people if p["employment"] == "contractor" and p["id"] not in NAMED_IDS]
    sales = [p["id"] for p in people if p["department"] == "Sales and marketing" and p["id"] not in NAMED_IDS]
    pending = [
        ("r_omri", "p_omri", "more_for_person", 20, "Finishing the billing migration before my contract ends.", "Hard cap", None),
        ("r_daniel", "p_daniel", "more_for_person", 100, "Model retraining for the Wrapped launch.", "Over 25%", None),
        ("r_transfer_cap", "p_ava", "transfer", 20, "Pairing with a contractor on the review tool.", "Receiver hard cap", contractors[0]),
        ("r_sales", sales[3], "more_for_person", 20, "Holiday campaign copy.", "Over 25%", None),
    ]
    for rid, pid, typ, amt, why, basis, to in pending:
        reqs.append({"id": rid, "created_at": "2026-11-29" if rid != "r_daniel" else "2026-11-25", "source": "slack", "requester": pid,
                     "type": typ, "to": to, "amount_usd": amt, "reason": why, "duration": "until Dec 1",
                     "approver": mgr(pid), "approver_ok": True, "status": "needs_your_decision", "decided_at": None, "result_budget": None})
        acts.append({"id": "act_" + rid, "date": "2026-11-29" if rid != "r_daniel" else "2026-11-25",
                     "type": "Exception" if typ != "transfer" else "Transfer", "about": {"person": to or pid},
                     "what_happened": "%s asked for $%d%s." % (by[pid]["name"], amt, " for " + by[to]["name"] if to else " more"),
                     "what_the_agent_did": "Sent to Needs review.", "status": "Escalated", "basis": basis, "request": rid, "undone": False})
    # Waiting for a group owner: Maya asks to raise the Platform pool while its owner is on vacation
    owner = [g for g in GROUPS if g["id"] == "g_platform"][0]["owner"]
    reqs.append({"id": "r_platform_pool", "created_at": "2026-11-27", "source": "slack", "requester": "p_maya", "type": "more_for_group",
                 "group": "g_platform", "budget": "b_platform_shared", "amount_usd": 1000, "reason": "The log summarizer drained our pool; the squad is blocked.",
                 "duration": "until Dec 1", "approver": owner, "approver_ok": None, "status": "waiting_for_owner", "decided_at": None, "result_budget": None})
    # Bigger requests than one person's (Dave, 2026-11-30): a lasting raise for a group's shared pool,
    # and a new budget for a team that has none. The agent never decides either alone.
    ds_owner = [g for g in GROUPS if g["id"] == "g_datasci"][0]["owner"]
    support_owner = [g for g in GROUPS if g["id"] == "g_support"][0]["owner"]
    bigger = [
        ("r_ds_raise", "2026-11-28", ds_owner, "raise_budget", "g_datasci", "b_ds_shared", 3000,
         "Year-end forecasts for every team. Our pool passed 90% again this month.", "every month from Dec 1", "Lasting change"),
        ("r_support_new", "2026-11-23", support_owner, "new_budget", "g_support", None, 1500,
         "Our ticket triage agent has no budget. It spent $160 in one day.", "every month from Dec 1", "New budget"),
    ]
    for rid, day, pid, typ, grp, bud, amt, why, dur, basis in bigger:
        reqs.append({"id": rid, "created_at": day, "source": "slack", "requester": pid, "type": typ, "group": grp, "budget": bud,
                     "amount_usd": amt, "reason": why, "duration": dur, "approver": "p_alex", "approver_ok": None,
                     "status": "needs_your_decision", "decided_at": None, "result_budget": None})
        acts.append({"id": "act_" + rid, "date": day, "type": "Budget change" if typ == "raise_budget" else "New budget",
                     "about": {"budget": bud} if bud else {"group": grp},
                     "what_happened": "%s asked for %s." % (by[pid]["name"], "$%d more every month for Data science · Shared pool" % amt
                                                         if typ == "raise_budget" else "a $%d monthly budget for Customer support" % amt),
                     "what_the_agent_did": "Sent to Needs review.", "status": "Escalated", "basis": basis, "request": rid, "undone": False})
    # Repeated exceptions: one data scientist got one every month
    ds = [p["id"] for p in people if p["department"] == "Data science" and p["id"] not in NAMED_IDS and p["employment"] == "employee"]
    rep = ds[5]
    for i, d in enumerate(["2026-09-18", "2026-10-20"]):
        rid = "r_repeat_%d" % (i + 1)
        reqs.append({"id": rid, "created_at": d, "source": "slack", "requester": rep, "type": "more_for_person", "amount_usd": 50,
                     "reason": "Quarterly forecasting run.", "duration": "until month end", "approver": mgr(rep), "approver_ok": True,
                     "status": "approved_by_agent", "decided_at": d, "result_budget": None, "expired_override": True})
    reqs.append({"id": "r_repeat_3", "created_at": "2026-11-17", "source": "slack", "requester": rep, "type": "more_for_person", "amount_usd": 50,
                 "reason": "Quarterly forecasting run.", "duration": "until Dec 1", "approver": mgr(rep), "approver_ok": True,
                 "status": "declined", "decided_at": "2026-11-18", "decided_by": "p_alex",
                 "decision_note": "Third month in a row: raise Data science's budget instead of repeating exceptions.", "result_budget": None})
    # Small asks Alex approved by hand: 8 Data science requests under $50 in September and October. Each came to
    # Alex because the manager hadn't answered (the agent needs a manager's OK). The "Auto-approve" suggestion.
    small = [("2026-09-04", 30), ("2026-09-11", 40), ("2026-09-22", 25), ("2026-09-29", 45),
             ("2026-10-06", 30), ("2026-10-14", 35), ("2026-10-21", 40), ("2026-10-28", 20)]
    for i, (d, amt) in enumerate(small):
        pid = ds[10 + i]
        reqs.append({"id": "r_small_%d" % (i + 1), "created_at": d, "source": "slack", "requester": pid, "type": "more_for_person",
                     "amount_usd": amt, "reason": rng.choice(["Model evals before a review.", "Cleaning a large dataset.",
                                                               "Notebook experiments for a new feature."]),
                     "duration": "until month end", "approver": mgr(pid), "approver_ok": None, "status": "approved_by_admin",
                     "decided_at": d, "decided_by": "p_alex", "result_budget": None, "expired_override": True})
    # Declined and expired
    reqs.append({"id": "r_declined_1", "created_at": "2026-11-09", "source": "slack", "requester": contractors[1], "type": "more_for_person",
                 "amount_usd": 50, "reason": "Trying a new agent framework.", "duration": "until Dec 1", "approver": mgr(contractors[1]),
                 "approver_ok": True, "status": "declined", "decided_at": "2026-11-10", "decided_by": "p_alex", "result_budget": None})
    for i, pid in enumerate(sales[10:12]):
        reqs.append({"id": "r_expired_%d" % (i + 1), "created_at": "2026-10-27", "source": "slack", "requester": pid, "type": "more_for_person",
                     "amount_usd": 10, "reason": "Event recap writing.", "duration": "until Nov 1", "approver": mgr(pid), "approver_ok": None,
                     "status": "expired", "decided_at": "2026-11-01", "result_budget": None})
    # Incidents: the agent alerts Alex and suggests a fix; it never acts alone
    ds90 = [a["date"] for a in res["alerts"] if a["budget"] == "b_ds_shared"][0]
    incidents = [
        ("2026-11-20", "Spike", {"source": "a_ticket_triage"}, "Ticket triage agent spent $160 today, 6 times its usual. No budget blocks it.",
         "Alerted Alex in Slack. Suggested: add a Customer support · Shared pool.", "Alerted", "No Block budget"),
        ("2026-11-24", "Spike", {"person": "p_sam"}, "Sam Ortiz is consuming 80% more than his August to October average.",
         "Alerted Alex in Slack. Suggested: check with Sam.", "Alerted", "Usage spike"),
        (ds90, "Pool running out", {"budget": "b_ds_shared"}, "Data science · Shared pool passed 90%.",
         "Alerted Alex in Slack. Suggested: raise the pool for the last week.", "Alerted", "Pool at 90%"),
        ("2026-11-26", "Runaway agent", {"source": "a_log_summarizer"}, "Log summarizer agent looped on a failing log stream and used up Platform squad · Shared pool.",
         "Alerted Alex in Slack. Suggested: pause the agent and raise the pool for Platform squad.", "Alerted", "Runaway agent"),
        ("2026-11-27", "Runaway agent", {"source": "a_campaign"}, "Jill's campaign agent looped while she is away. Her $150 override blocked it.",
         "Alerted Alex and Jill in Slack. Suggested: pause the agent until Jill is back.", "Alerted", "Runaway agent"),
        ("2026-11-28", "Expiring exceptions", {"group": "g_everyone"}, "%d exceptions end on Dec 1." % len(extra),
         "Alerted Alex in Slack. Suggested: review the people who asked twice.", "Alerted", "Ends Dec 1"),
    ]
    for i, (d, typ, about, what, did, status, basis) in enumerate(incidents):
        acts.append({"id": "act_incident_%d" % (i + 1), "date": d, "type": typ, "about": about, "what_happened": what,
                     "what_the_agent_did": did, "status": status, "basis": basis, "request": None, "undone": False})
    # A six-word-or-less version of what the agent did, for the Resolved by agent table.
    for a in acts:
        did = a["what_the_agent_did"]
        if did.startswith("Approved: override of"):
            a["agent_did_short"] = "Approved $%s override until Dec 1" % did.split("$")[1].split()[0]
        elif did.startswith("Approved: two linked"):
            a["agent_did_short"] = "Approved two linked overrides"
        elif "Alex approved on" in did:
            a["agent_did_short"] = "Sent to you, approved " + did.split("approved on ")[1].rstrip(".")
        elif did.startswith("Sent to Needs review"):
            a["agent_did_short"] = "Sent to Needs review"
        elif did.startswith("Alerted Alex and Jill"):
            a["agent_did_short"] = "Alerted Alex and Jill in Slack"
        elif did.startswith("Alerted Alex"):
            a["agent_did_short"] = "Alerted Alex in Slack"
        else:
            a["agent_did_short"] = " ".join(did.split()[:6])
        assert len(a["agent_did_short"].split()) <= 6, a["agent_did_short"]
    acts.sort(key=lambda a: a["date"])
    reqs.sort(key=lambda r: r["created_at"])
    return reqs, acts


def build_change_log(world, extra, requests):
    log = [
        {"date": "2026-10-02", "who": "p_alex", "what": "budget_created", "budget": "b_ov_jill", "new": {"limit_usd": 150, "action": "block"}},
        {"date": "2026-10-05", "who": "p_alex", "what": "budget_created", "budget": "b_hackathon_pu", "new": {"limit_usd": 120}},
        {"date": "2026-10-15", "who": "p_alex", "what": "budget_created", "budget": "b_ov_jonas_300", "new": {"limit_usd": 300}},
        {"date": "2026-11-03", "who": "p_alex", "what": "budget_created", "budget": "b_ov_jonas_400", "new": {"limit_usd": 400},
         "note": "Jonas now has two overrides; the higher one, $400, applies."},
        {"date": "2026-11-10", "who": "p_alex", "what": "budget_created", "budget": "b_ov_noah", "new": {"limit_usd": 60},
         "note": "Holds Noah below Engineering's $150 after October's spike."},
        {"date": "2026-11-12", "who": "p_alex", "what": "membership_changed", "person": "p_erik",
         "old": {"groups": ["g_datasci"]}, "new": {"groups": ["g_engineering"]},
         "note": "Erik's effective budget went from Data science's $250 to Engineering's $150. His usage before Nov 12 stays in Data science · Shared pool."},
        {"date": "2026-11-15", "who": "p_alex", "what": "membership_added", "person": "p_sofia", "group": "g_platform",
         "note": "Sofia's effective budget went from Engineering's $150 to Platform squad's $200. The Platform pool counts her usage from today."},
        {"date": "2026-11-18", "who": "p_alex", "what": "group_deleted", "group": "g_hackathon", "budget": "b_hackathon_pu",
         "note": "24 people moved to their next budget. Lior went from Hackathon's $120 to Design's $80. Past usage stays in reports."},
        {"date": "2026-11-20", "who": "p_alex", "what": "budget_created", "budget": "b_sales_shared", "new": {"limit_usd": 2000, "action": "monitor"},
         "note": "Usage since Nov 1 counts, so it was already over its limit when added."},
        {"date": "2026-11-20", "who": "p_alex", "what": "person_deactivated", "person": "p_ben",
         "note": "Ben left the company. His history stays; his override now applies to no one."},
        {"date": "2026-11-24", "who": "p_alex", "what": "budget_created", "budget": "b_ov_priya", "new": {"limit_usd": 120, "expires_at": "2026-12-05"},
         "note": "Approved from a request. Lifts Priya above the Contractors hard cap."},
        {"date": "2026-11-25", "who": "p_alex", "what": "budget_created", "budget": "b_aipilot_pu", "new": {"limit_usd": 100},
         "note": "AI pilot has no members yet."},
        {"date": "2026-11-25", "who": "p_alex", "what": "person_added", "person": "p_lea", "note": "Lea joined Sales and marketing. Full $30 for November."},
        {"date": "2026-11-26", "who": "p_sam", "what": "agent_created", "source": "a_release_notes", "note": "Sam's new agent. No budget of its own yet; its usage would count as Sam's."},
        {"date": "2026-11-27", "who": "p_alex", "what": "group_created", "group": "g_revops", "note": "8 people from Sales and marketing. No budget of its own yet."},
        {"date": "2026-11-28", "who": "p_alex", "what": "agent_created", "source": "a_lead_scoring", "note": "Owned by Revenue ops. No budget of its own yet."},
    ]
    for b in extra:
        log.append({"date": b["created_at"], "who": "budget_agent", "what": "budget_created", "budget": b["id"],
                    "new": {"limit_usd": b["limit_usd"], "expires_at": b["expires_at"]}, "request": b["from_request"]})
    for x in world.leavers:
        if x["person"] != "p_ben":
            log.append({"date": x["left"], "who": "p_alex", "what": "person_deactivated", "person": x["person"],
                        "note": "Left the company. Still in their groups, so their $%d limit stays." % x["limit_usd"]})
    log.sort(key=lambda e: e["date"])
    return log


def own_status(b, person_row):
    """A person's status against one per-user budget's own limit, the same bands as every bar."""
    pct = person_row["consumed_percent"]
    if pct >= 100:
        return "Blocked" if b["action"] == "block" else "Exceeded"
    if pct >= 80:
        return "Near limit"
    return "Within budget"


def tool_switch_summary(recs):
    t = TOOL_SWITCH
    since = iso(t["since"])
    moved = sorted({r["owner"]["person"] for r in recs if r["source"] == t["source"] and r["model"] == t["to_model"]
                    and r["date"] >= since and r["cost_usd"] > 0 and "person" in r["owner"]})
    after = [r for r in recs if r["source"] == t["source"] and r["date"] >= since]
    # Claude Code's cost on a normal working day before the update (no Thanksgiving), for the forecast.
    normal = [d for d in DAYS if d.weekday() < 5 and d < t["since"] and d not in THANKSGIVING]
    before = sum(r["cost_usd"] for r in recs if r["source"] == t["source"] and dt.date.fromisoformat(r["date"]) in normal)
    return {"source": t["source"], "from_model": t["from_model"], "to_model": t["to_model"], "since": since,
            "people": len(moved),
            "cost_per_request_change_percent": int(100 * (COST_PER_REQUEST[t["to_model"]] / COST_PER_REQUEST[t["from_model"]] - 1)),
            "weekday_usd_before": money(before / len(normal)),
            "extra_usd_since": money(sum(r["cost_usd"] for r in after) * (1 - COST_PER_REQUEST[t["from_model"]] / COST_PER_REQUEST[t["to_model"]]))}


def build_summaries(world, people, res, past, budgets):
    mtd = res["mtd"]
    recs = res["records"]
    pool = res["pool"]
    # people
    s_people = []
    hit_limit = set()
    for r in res["alerts"]:
        pass
    blocked_on = res["person_blocked_on"]
    # each person's own usage per day, for the side panel's consumption chart
    person_day = {}
    for r in recs:
        if "person" in r["owner"]:
            k = (r["owner"]["person"], r["date"])
            person_day[k] = person_day.get(k, 0.0) + r["cost_usd"]
    def person_series(pid):
        out, cum = [], 0.0
        for d in DAYS:
            cum += person_day.get((pid, iso(d)), 0.0)
            out.append(money(cum))
        return out
    # each person's own usage last month (October), for the Users table's "Last month" column
    oct_person = {}
    for r in past:
        if r["month"] == "2026-10" and "person" in r["owner"]:
            oct_person[r["owner"]["person"]] = oct_person.get(r["owner"]["person"], 0.0) + r["cost_usd"]
    for p in people:
        pid = p["id"]
        row = {"person": pid, "status": None, "consumed_last_month_usd": money(oct_person.get(pid, 0.0))}
        if p["status"] == "deactivated" or not world.groups_on(pid, TODAY):
            row.update({"status": "Deactivated", "consumed_usd": money(mtd[pid])})
            s_people.append(row)
            continue
        eff, replaced, step = world.effective(pid, TODAY)
        shared = world.shared_for_person(pid, TODAY)
        pct = math.floor(100 * money(mtd[pid]) / eff["limit_usd"] + 1e-9)  # floored, so a bar never shows 80% before it is at 80%
        blocking = []
        if world.action(eff) == "block" and mtd[pid] >= eff["limit_usd"]:
            blocking.append(eff["id"])
        ran = res["pool_ran_out"]
        for b in sorted([b for b in shared if b["action"] == "block" and pool[b["id"]] >= b["limit_usd"]], key=lambda b: ran.get(b["id"], "9")):
            blocking.append(b["id"])
        if blocking:
            status = "Blocked"
        elif world.action(eff) == "monitor" and pct > 100:
            status = "Exceeded"
        elif pct >= 80:
            status = "Near limit"
        else:
            status = "Within budget"
        if status in ("Blocked", "Exceeded") or pid in blocked_on:
            hit_limit.add(pid)
        # blocks first: the Block budget that will stop them soonest
        cands = []
        if world.action(eff) == "block":
            cands.append((eff["id"], max(0.0, eff["limit_usd"] - mtd[pid]) / max(0.01, mtd[pid] / 29)))
        for b in shared:
            if b["action"] == "block":
                cands.append((b["id"], max(0.0, b["limit_usd"] - pool[b["id"]]) / max(0.01, pool[b["id"]] / 29)))
        blocks_first = blocking[0] if blocking else (sorted(cands, key=lambda c: c[1])[0][0] if cands else None)
        row.update({"status": status, "effective_budget": eff["id"], "effective_limit_usd": eff["limit_usd"],
                    "effective_action": world.action(eff), "why": step,
                    "source_tag": {"override": "Override", "hard_cap": "Group", "highest_group": "Group", "org_default": "Default"}[step],
                    "replaced": [{"budget": b["id"], "limit_usd": b["limit_usd"]} for b in replaced],
                    "shared_budgets": [b["id"] for b in shared], "consumed_usd": money(mtd[pid]), "consumed_percent": pct,
                    "blocking_budgets": blocking, "blocks_first": blocks_first,
                    "lifts_hard_cap": step == "override" and any(b["hard_cap"] for b in replaced),
                    "daily_cumulative_usd": person_series(pid)})
        s_people.append(row)
    # budgets
    per_day = {}
    for r in recs:
        for bid in r["counted_against"]:
            per_day[(bid, r["date"])] = per_day.get((bid, r["date"]), 0.0) + r["cost_usd"]
    s_budgets = []
    for b in budgets:
        row = {"budget": b["id"], "name": b["name"], "type": b["type"]}
        if b["type"] == "shared":
            c = pool[b["id"]]
            pct = math.floor(100 * money(c) / b["limit_usd"] + 1e-9)
            if b["action"] == "block" and c >= b["limit_usd"]:
                st = "Blocked"
            elif pct > 100:
                st = "Exceeded"
            elif pct >= 80:
                st = "Near limit"
            else:
                st = "Within budget"
            members = [m["person"] for m in world.ms if m["group"] == b["targets"]["groups"][0] and world.member(m["person"], m["group"], TODAY)]
            row.update({"applies_to_people": len(set(members)), "consumed_usd": money(c), "consumed_percent": pct, "status": st,
                        "ran_out_on": res["pool_ran_out"].get(b["id"]), "active": active(b, TODAY)})
        else:
            covered = [r for r in s_people if r.get("effective_budget") == b["id"]]
            row.update({"applies_to_people": len(covered),
                        "consumed_usd": money(sum(r["consumed_usd"] for r in covered)),
                        "allowance_usd": b["limit_usd"] * len(covered),
                        "highest_person_percent": max([r["consumed_percent"] for r in covered], default=0),
                        # Each person counted against this budget's own limit (Dave, 2026-12-01): someone stopped by a
                        # shared pool is not "Blocked" here unless they also reached this limit.
                        "people_by_status": {s: sum(1 for r in covered if own_status(b, r) == s) for s in ("Blocked", "Exceeded", "Near limit", "Within budget")},
                        "active": active(b, TODAY) and not (b["deleted_at"])})
            hp = row["highest_person_percent"]
            row["status"] = ("Blocked" if row["people_by_status"]["Blocked"] else "Exceeded" if row["people_by_status"]["Exceeded"]
                             else "Near limit" if row["people_by_status"]["Near limit"] else "Within budget") if covered else "Applies to no one"
        # cumulative daily series
        series, cum = [], 0.0
        for d in DAYS:
            cum += per_day.get((b["id"], iso(d)), 0.0)
            series.append(money(cum))
        row["daily_cumulative_usd"] = series
        s_budgets.append(row)
    # groups: true monthly usage (every request counts against every group it belongs to)
    s_groups = []
    for g in GROUPS:
        gid = g["id"]
        nov = sum(r["cost_usd"] for r in recs if counts_in_pool(world, r, gid) or (gid == "g_everyone"))
        months = {}
        for m in PAST_MONTHS:
            months[m] = money(sum(r["cost_usd"] for r in past if r["month"] == m and (
                gid == "g_everyone" or ("group" in r["owner"] and r["owner"]["group"] == gid) or
                ("person" in r["owner"] and world.member(r["owner"]["person"], gid, dt.date(int(m[:4]), int(m[5:]), 15))))))
        months["2026-11"] = money(nov)
        s_groups.append({"group": gid, "name": g["name"], "consumed_usd_by_month": months})
    # KPIs
    total = sum(r["cost_usd"] for r in recs)
    oct_total = sum(r["cost_usd"] for r in past if r["month"] == "2026-10")
    by_model, by_provider, by_source = {}, {}, {}
    oct_by_model, oct_by_source = {}, {}
    for r in past:
        if r["month"] == "2026-10":
            oct_by_model[r["model"]] = oct_by_model.get(r["model"], 0) + r["cost_usd"]
            oct_by_source[r["source"]] = oct_by_source.get(r["source"], 0) + r["cost_usd"]
    for r in recs:
        by_source[r["source"]] = by_source.get(r["source"], 0) + r["cost_usd"]
        by_model[r["model"]] = by_model.get(r["model"], 0) + r["cost_usd"]
        pv = MODEL[r["model"]]["provider"]
        by_provider[pv] = by_provider.get(pv, 0) + r["cost_usd"]
    active_people = [r for r in s_people if r["status"] != "Deactivated"]
    unused = sum(max(0.0, r["effective_limit_usd"] - r["consumed_usd"]) for r in active_people)
    exceeded = sum(max(0.0, r["consumed_usd"] - r["effective_limit_usd"]) for r in active_people)
    # October, for the "vs Oct" change on each Overview stat. Limits are taken as they stand today.
    oct_person = {}
    for r in past:
        if r["month"] == "2026-10" and "person" in r["owner"]:
            oct_person[r["owner"]["person"]] = oct_person.get(r["owner"]["person"], 0) + r["cost_usd"]
    oct_unused = sum(max(0.0, r["effective_limit_usd"] - oct_person.get(r["person"], 0)) for r in active_people)
    oct_over = sum(max(0.0, oct_person.get(r["person"], 0) - r["effective_limit_usd"]) for r in active_people)
    # Idle budgets (Dave, 2026-12-01): what's left of the budgets people barely touched, under 10% consumed.
    # This is the Overview's "Unused spend": money an admin could move elsewhere.
    def idle(consumed_of):
        rows = [r for r in active_people if r["effective_limit_usd"] and consumed_of(r) < 0.1 * r["effective_limit_usd"]]
        return rows, sum(r["effective_limit_usd"] - consumed_of(r) for r in rows)
    idle_rows, idle_usd = idle(lambda r: r["consumed_usd"])
    _, oct_idle_usd = idle(lambda r: oct_person.get(r["person"], 0))
    oct_group = {g["group"]: g["consumed_usd_by_month"].get("2026-10", 0) for g in s_groups}
    for b in budgets:
        if b["type"] == "shared" and not b["deleted_at"] and b["created_at"] < "2026-11-01":
            oct_over += max(0.0, oct_group.get(b["targets"]["groups"][0], 0) - b["limit_usd"])
    kpis = {
        "october_blocked_requests": sum(r["blocked_requests"] for r in past if r["month"] == "2026-10"),
        "october_unused_individual_allowance_usd": money(oct_unused),
        "october_exceeded_usd": money(oct_over),
        "october_idle_unused_usd": money(oct_idle_usd),
        "month": "2026-11", "as_of": iso(TODAY),
        "consumed_this_month_usd": money(total),
        "consumed_vs_last_month_percent": round(100 * (total - oct_total) / oct_total) if oct_total else None,
        "consumed_by_model_usd": {k: money(v) for k, v in sorted(by_model.items(), key=lambda kv: -kv[1])},
        "consumed_by_provider_usd": {k: money(v) for k, v in sorted(by_provider.items(), key=lambda kv: -kv[1])},
        "consumed_by_source_usd": {k: money(v) for k, v in sorted(by_source.items(), key=lambda kv: -kv[1])},
        "october_by_model_usd": {k: money(v) for k, v in sorted(oct_by_model.items(), key=lambda kv: -kv[1])},
        "october_by_source_usd": {k: money(v) for k, v in sorted(oct_by_source.items(), key=lambda kv: -kv[1])},
        "tokens_this_month": sum(r["input_tokens"] + r["cached_input_tokens"] + r["output_tokens"] for r in recs),
        "blocked_requests": sum(r["blocked_requests"] for r in recs),
        "people_who_hit_a_limit": len(hit_limit), "people_active": len(active_people),
        "hit_a_limit_percent": round(100 * len(hit_limit) / len(active_people), 1),
        "unused_individual_allowance_usd": money(unused), "over_individual_limits_usd": money(exceeded),
        "idle_unused_usd": money(idle_usd), "idle_people": len(idle_rows),
        "budgets_by_status": {s: sum(1 for b in s_budgets if b.get("status") == s) for s in ("Blocked", "Exceeded", "Near limit", "Within budget", "Applies to no one")},
        "people_blocked_by_day": res["blocked_people_by_day"],
        "consumed_by_day_usd": [{"date": iso(d), "usd": money(sum(r["cost_usd"] for r in recs if r["date"] == iso(d)))} for d in DAYS],
        # People who left this month: each one's monthly limit at the time, still held because they stay in groups.
        # Claude Code's default moved to Opus on Nov 24: who it moved, and what each request costs now.
        "tool_default_switch": tool_switch_summary(recs),
        "left_company": {"people": world.leavers, "count": len(world.leavers),
                         "limits_usd": money(sum(x["limit_usd"] for x in world.leavers))},
    }
    return {"people": s_people, "budgets": s_budgets, "groups": s_groups, "kpis": kpis}


def write_json(name, obj, one_per_line=False):
    path = os.path.join(OUT, name)
    with open(path, "w", encoding="utf-8") as f:
        if one_per_line and isinstance(obj, list):
            f.write("[\n")
            for i, row in enumerate(obj):
                f.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + (",\n" if i < len(obj) - 1 else "\n"))
            f.write("]\n")
        else:
            json.dump(obj, f, ensure_ascii=False, indent=2)
            f.write("\n")


def write_all(people, memberships, budgets, res, past, requests, actions, change_log, summaries):
    write_json("org.json", {"org": ORG, "providers": PROVIDERS, "models": MODELS, "sources": SOURCES,
                            "budget_agent": BUDGET_AGENT, "agent_policy": AGENT_POLICY})
    write_json("people.json", people, one_per_line=True)
    write_json("groups.json", GROUPS)
    write_json("memberships.json", memberships, one_per_line=True)
    write_json("budgets.json", budgets)
    # Usage files store the owner as a plain id: "p_..." is a person, "g_..." is a group.
    flat = lambda r: dict(r, owner=list(r["owner"].values())[0])
    daily = sorted((flat(r) for r in res["records"]), key=lambda r: (r["date"], r["owner"], r["source"]))
    for name, lo, hi in [("usage_daily_2026-11-01_to_07.json", "2026-11-01", "2026-11-07"),
                         ("usage_daily_2026-11-08_to_14.json", "2026-11-08", "2026-11-14"),
                         ("usage_daily_2026-11-15_to_21.json", "2026-11-15", "2026-11-21"),
                         ("usage_daily_2026-11-22_to_29.json", "2026-11-22", "2026-11-29")]:
        write_json(name, [r for r in daily if lo <= r["date"] <= hi], one_per_line=True)
    write_json("usage_monthly_2026-08_to_10.json", [flat(r) for r in past], one_per_line=True)
    write_json("alerts_sent.json", sorted(res["alerts"], key=lambda a: a["date"]), one_per_line=True)
    write_json("requests.json", requests)
    write_json("agent_actions.json", actions)
    write_json("change_log.json", change_log)
    write_json("summary_people.json", summaries["people"], one_per_line=True)
    write_json("summary_budgets.json", summaries["budgets"])
    write_json("summary_groups.json", summaries["groups"])
    write_json("summary_kpis.json", summaries["kpis"])
    write_json("new_org.json", {"org": dict(ORG, note="Empty-state demo: same people and groups as the main data, no budgets yet."),
                                "budgets": [], "requests": [], "agent_actions": []})


def verify(world, people, res, summaries, budgets, requests):
    sp = {r["person"]: r for r in summaries["people"]}
    sb = {r["budget"]: r for r in summaries["budgets"]}
    recs = res["records"]
    alerts = res["alerts"]
    ids = lambda pid: [x["budget"] for x in sp[pid].get("replaced", [])]
    def alerted(pid):
        return any(a["recipient"].get("person") == pid for a in alerts)
    c = []
    c.append(("1 Only the org default (Noa)", sp["p_noa"]["effective_budget"] == "b_org_default", "%s %s%%" % (sp["p_noa"]["effective_budget"], sp["p_noa"]["consumed_percent"])))
    c.append(("2 Group budget replaces default (Lior; Lea at $30)", sp["p_lior"]["effective_budget"] == "b_design_pu" and sp["p_lea"]["effective_budget"] == "b_sales_pu", ""))
    c.append(("3 Override above group (Jonas)", sp["p_jonas"]["effective_budget"] == "b_ov_jonas_400", "$400 vs Data science $250"))
    c.append(("3b Override below group (Noah)", sp["p_noah"]["effective_budget"] == "b_ov_noah", "$60 vs Engineering $150, %s%%" % sp["p_noah"]["consumed_percent"]))
    c.append(("4 Two groups, highest wins (Maya)", sp["p_maya"]["effective_budget"] == "b_platform_pu" and {"b_eng_pu", "b_dataguild_pu"} <= set(ids("p_maya")), ""))
    c.append(("5 Hard cap beats richer group (Omri)", sp["p_omri"]["effective_budget"] == "b_contractors_pu" and "b_eng_pu" in ids("p_omri"), "%s%%" % sp["p_omri"]["consumed_percent"]))
    c.append(("6 Override over hard cap (Priya)", sp["p_priya"]["effective_budget"] == "b_ov_priya" and sp["p_priya"]["lifts_hard_cap"], "%s%%" % sp["p_priya"]["consumed_percent"]))
    c.append(("7 Monitor wins a tie (Tamar)", sp["p_tamar"]["effective_budget"] == "b_dataguild_pu" and "b_design_pu" in ids("p_tamar"), ""))
    c.append(("8 Pool blocks with own room left (Maya)", sp["p_maya"]["status"] == "Blocked" and sp["p_maya"]["consumed_percent"] < 100
              and sp["p_maya"]["blocking_budgets"] == ["b_platform_shared"], "own %s%%" % sp["p_maya"]["consumed_percent"]))
    c.append(("9 One request, two pools (Daniel)", any(r["owner"].get("person") == "p_daniel" and {"b_platform_shared", "b_ds_shared"} <= set(r["counted_against"]) for r in recs), ""))
    sofia_before = [r for r in recs if r["owner"].get("person") == "p_sofia" and r["date"] < "2026-11-15"]
    c.append(("10 Joined mid-month (Sofia)", sofia_before and not any("b_platform_shared" in r["counted_against"] for r in sofia_before)
              and any("b_platform_shared" in r["counted_against"] for r in recs if r["owner"].get("person") == "p_sofia"), ""))
    erik_after = [r for r in recs if r["owner"].get("person") == "p_erik" and r["date"] >= "2026-11-12"]
    erik_before = [r for r in recs if r["owner"].get("person") == "p_erik" and r["date"] < "2026-11-12"]
    c.append(("11 Left a group mid-month (Erik)", erik_before and all("b_ds_shared" in r["counted_against"] for r in erik_before)
              and not any("b_ds_shared" in r["counted_against"] for r in erik_after), "%s%%" % sp["p_erik"]["consumed_percent"]))
    c.append(("12 Alerts sent (Maya, Erik)", alerted("p_maya") and alerted("p_erik"), ""))
    c.append(("13 Monitor past 100% (Tamar)", sp["p_tamar"]["status"] == "Exceeded" and sp["p_tamar"]["consumed_percent"] >= 105, "%s%%" % sp["p_tamar"]["consumed_percent"]))
    c.append(("14 Blocked by two budgets (Daniel)", len(sp["p_daniel"]["blocking_budgets"]) == 2, str(sp["p_daniel"]["blocking_budgets"])))
    pp = sb["b_platform_shared"]
    c.append(("15 Runaway agent drains Platform pool", pp["status"] == "Blocked" and 100 <= pp["consumed_percent"] <= 106 and pp["ran_out_on"] == "2026-11-26",
              "%s%% ran out %s" % (pp["consumed_percent"], pp["ran_out_on"])))
    c.append(("16 Applies to no one (Ben's override, AI pilot)", sb["b_ov_ben"]["applies_to_people"] == 0 and sb["b_aipilot_pu"]["applies_to_people"] == 0, ""))
    c.append(("17 Two overrides, highest wins (Jonas)", "b_ov_jonas_300" in ids("p_jonas"), ""))
    sales_by_19 = sum(r["cost_usd"] for r in recs if r["date"] <= "2026-11-19" and counts_in_pool(world, r, "g_salesmkt"))
    c.append(("18 Shared pool added below usage (Sales)", sales_by_19 > 2000 and sb["b_sales_shared"]["status"] == "Exceeded",
              "$%d by Nov 19, %s%% now" % (sales_by_19, sb["b_sales_shared"]["consumed_percent"])))
    c.append(("19 Empty group (AI pilot)", not any(m["group"] == "g_aipilot" for m in world.ms), ""))
    c.append(("20 Deleted group (Hackathon)", sp["p_lior"]["effective_budget"] == "b_design_pu" and any(
        r["owner"].get("person") == "p_lior" for r in recs if r["date"] < "2026-11-18"), ""))
    c.append(("21 Everyone · Shared pool", sb["b_everyone_shared"]["status"] == "Exceeded", "%s%%" % sb["b_everyone_shared"]["consumed_percent"]))
    c.append(("22 Person- and group-owned agents", SOURCE["a_code_review"]["owner"] == {"person": "p_ava"} and SOURCE["a_log_summarizer"]["owner"] == {"group": "g_platform"}, ""))
    c.append(("23 Agent no budget blocks (Ticket triage)", all(b["action"] != "block" for b in budgets if b["type"] == "shared" and
              ("g_support" in b["targets"]["groups"] or "g_everyone" in b["targets"]["groups"])), ""))
    c.append(("24 Left the company (Ben)", sp["p_ben"]["status"] == "Deactivated", ""))
    c.append(("25 Joined mid-month, full allowance (Lea)", sp["p_lea"]["effective_limit_usd"] == 30, "%s%%" % sp["p_lea"]["consumed_percent"]))
    jill = sp["p_jill"]
    c.append(("Story: Jill's agent stopped by her override", jill["status"] == "Blocked" and jill["blocking_budgets"] == ["b_ov_jill"]
              and 100 <= jill["consumed_percent"] <= 106, "%s%%" % jill["consumed_percent"]))
    ds = sb["b_ds_shared"]
    c.append(("Data science pool near limit", ds["status"] == "Near limit", "%s%%" % ds["consumed_percent"]))
    c.append(("Needs your decision = 6", sum(1 for r in requests if r["status"] == "needs_your_decision") == 6, ""))
    k = summaries["kpis"]
    ts = k["tool_default_switch"]
    c.append(("Story: Claude Code moved 140 people to Opus on Nov 24", ts["people"] == TOOL_SWITCH["people"]
              and ts["cost_per_request_change_percent"] == 33, "%s people, +%s%% a request, +$%d since" % (ts["people"], ts["cost_per_request_change_percent"], ts["extra_usd_since"])))
    c.append(("KPIs", k["blocked_requests"] > 0, "$%d this month, %s%% vs Oct, %s blocked requests, %s%% hit a limit"
              % (k["consumed_this_month_usd"], k["consumed_vs_last_month_percent"], k["blocked_requests"], k["hit_a_limit_percent"])))
    return c


if __name__ == "__main__":
    main()
