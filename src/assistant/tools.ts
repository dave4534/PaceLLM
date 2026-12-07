// Every tool Pace Assistant has. The model calls them; the browser runs them (the data and the
// screen both live in the browser), and the result goes back so the model can finish its reply.
// Rule from the AI Chat Kit: everything the admin can click, type or open, the assistant can do.

export type ToolDef = {
  name: string;
  description: string;
  input_schema: {type: 'object'; properties: Record<string, unknown>; required?: string[]; additionalProperties: false};
};

const str = (description: string) => ({type: 'string', description});
const obj = (properties: Record<string, unknown>, required: string[] = []): ToolDef['input_schema'] => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
});

export const tools: ToolDef[] = [
  // ---- Reading the data ----
  {
    name: 'findBudgets',
    description:
      'List budgets, optionally filtered. Returns name, type (Per user or Shared), who it applies to, limit, consumed, status and action for each. Use for questions like "which budgets are blocked" or "who burned the most".',
    input_schema: obj({
      status: {type: 'string', enum: ['Blocked', 'Exceeded', 'Near limit', 'Within budget']},
      type: {type: 'string', enum: ['Per user', 'Shared pool']},
      search: str('Part of a budget, group or person name'),
    }),
  },
  {
    name: 'getBudget',
    description:
      'Everything about one budget: limit, consumed, status, action, alerts, a forecast for shared pools (when it ran out, where the month ends, the limit that would cover the month) and its top consumers.',
    input_schema: obj({budget: str('The budget name, for example "Platform squad · Shared pool"')}, ['budget']),
  },
  {
    name: 'getPerson',
    description:
      "One person's effective budget and the reason it applies: which budget wins, which ones it replaced, every shared pool they count against, what blocks them now and what will block them first.",
    input_schema: obj({person: str('The person\'s name')}, ['person']),
  },
  {
    name: 'listRequests',
    description: 'Requests for more budget that are waiting for the admin, with who asked, how much, why, and why the budget agent could not decide alone, and what the agent suggests. When asked what to do about a request, follow agentSuggests unless the data says otherwise.',
    input_schema: obj({}),
  },
  {
    name: 'previewChange',
    description:
      'What would happen if a budget\'s limit or action changed, without saving anything: how many people go up, down or stay the same, who would be blocked right away, the extra monthly spend, and whether finance sign-off is needed.',
    input_schema: obj(
      {
        budget: str('The budget name'),
        limitUsd: {type: 'number', description: 'The new monthly limit in dollars'},
        action: {type: 'string', enum: ['Monitor', 'Block']},
      },
      ['budget'],
    ),
  },

  {
    name: 'getOverview',
    description:
      'The month so far for the whole company: consumed and the change vs last month, the projection to Dec 1, the December forecast, blocked requests, how many people hit a limit, budget counts by status, consumption by provider and model, the top users, top groups and top agents, consumption past limits (exceeded), unused spend (idle budgets under 10% consumed) and total unused allowance.',
    input_schema: obj({}),
  },

  // ---- Working the screen ----
  {
    name: 'goTo',
    description: 'Open a page or a tab: Overview, Budgets, Requests (its Needs review or Decided tab), Users & groups (its Users or Groups tab), or New budget.',
    input_schema: obj({place: {type: 'string', enum: ['overview', 'budgets', 'needs review', 'decided', 'users', 'groups', 'new budget']}}, ['place']),
  },
  {
    name: 'openPerson',
    description: "Open a person's details, which show their effective budget and why. They open over the page Alex is on.",
    input_schema: obj({person: str("The person's name")}, ['person']),
  },
  {
    name: 'openBudget',
    description: "Open a budget's details. They open over the page Alex is on.",
    input_schema: obj({budget: str('The budget name')}, ['budget']),
  },
  {name: 'closePanel', description: 'Close the open details and go back to the list.', input_schema: obj({})},
  {
    name: 'openCheatSheet',
    description:
      "Open the Cheat sheet on the Budgets page: Glossary (every budget term in one line) or Limit breakdown (how to read a person's details: effective budget, per-user limit where only one applies, shared pools that all apply at once). Pass tab \"closed\" to close it.",
    input_schema: obj({tab: {type: 'string', enum: ['glossary', 'limit breakdown', 'closed']}}, ['tab']),
  },
  {
    name: 'filterBudgets',
    description: 'Filter or search the list of budgets on the Budgets page. Pass "All" or an empty search to clear a filter.',
    input_schema: obj({
      status: {type: 'string', enum: ['All', 'Blocked', 'Exceeded', 'Near limit']},
      kind: {type: 'string', enum: ['All', 'Org-wide', 'Group', 'Person', 'Agent']},
      search: str('Text for the search box'),
    }),
  },
  {
    name: 'sortList',
    description:
      'Change the order of a list with its Sort selector, top right: budgets (Budgets page), users or groups (Users & groups page), requests (Needs review) or decided (Decided) on Requests. Budgets, users and groups open on "over" (most over first), requests on "impact", decided on "newest".',
    input_schema: obj(
      {
        list: {type: 'string', enum: ['budgets', 'users', 'groups', 'requests', 'decided']},
        by: {
          type: 'string',
          enum: ['over', 'consumed', 'limit', 'thisMonth', 'lastMonth', 'members', 'impact', 'waiting', 'amount', 'newest', 'oldest', 'name'],
          description: 'budgets: over, consumed, limit, name. users: over, thisMonth, lastMonth, name. groups: over, members, name. requests: impact, waiting, amount, name. decided: newest, oldest, name.',
        },
      },
      ['list', 'by'],
    ),
  },
  {
    name: 'draftBudget',
    description:
      'Open the New budget form filled in from a request, the same way the Brief box on New budget does. Nothing is saved: the admin checks the Budget impact and presses "Create budget" or "Set override" (or asks you to press it).',
    input_schema: obj(
      {
        request: str(
          "What Alex wants, as one self-contained sentence in Alex's own words where possible, with any details from earlier in the chat: who it is for (a group, or a person for an override), the monthly amount in dollars, per user or shared pool, Monitor or Block at the limit, alert percents, hard cap. Example: \"Marketing gets $2,000 a month each, warn at 80%, block at the limit.\"",
        ),
        alsoAppliesTo: {type: 'array', items: {type: 'string'}, description: 'When one budget is for several people or groups: the names of all but the first (the first goes in the request). Example: request "Maya Cohen and Daniel Levi share $500", alsoAppliesTo ["Daniel Levi"].'},
        alertRecipients: {type: 'array', items: {type: 'string'}, description: 'Names of the people or groups who get the alerts, when Alex names them (e.g. "Alex Rivera" for alerts to Alex). Leave out for the usual recipients.'},
      },
      ['request'],
    ),
  },
  {
    name: 'draftEdit',
    description:
      'Open the Edit budget form for an existing budget with changes filled in. Nothing is saved until "Save changes" (or "Submit request" when finance sign-off is needed) is pressed.',
    input_schema: obj(
      {
        budget: str('The budget name'),
        limitUsd: {type: 'number'},
        action: {type: 'string', enum: ['Monitor', 'Block']},
        alertPercents: {type: 'array', items: {type: 'number'}},
      },
      ['budget'],
    ),
  },
  {
    name: 'decideRequest',
    description: 'Approve or decline a waiting request for more budget. This changes data, and the app posts a note with Undo.',
    input_schema: obj({person: str('Who asked'), decision: {type: 'string', enum: ['approve', 'decline']}}, ['person', 'decision']),
  },
  {
    name: 'callForDecisions',
    description:
      "Have the budget agent phone Alex and go through every request waiting for a decision in one call; Alex approves or declines each by voice. This places a real phone call, so use it only when Alex asks for a call and gives the number. When the call ends, the app posts a note with Undo for each decision.",
    input_schema: obj({phone: str('The Israeli phone number to call, as Alex said it')}, ['phone']),
  },
  {name: 'undoLast', description: 'Undo the most recent change made through this chat.', input_schema: obj({})},

  // ---- General hands: anything visible that has no tool of its own ----
  {
    name: 'lookAtScreen',
    description: 'Read the text of an open dialog and list every visible control.',
    input_schema: obj({}),
  },
  {
    name: 'pressControl',
    description:
      'Press any visible button, menu item, tab, checkbox, radio, option or link by its exact label. When a menu or dialog is open, only its controls count. The result lists what is visible afterwards.',
    input_schema: obj({label: str('The exact visible label')}, ['label']),
  },
  {
    name: 'typeInField',
    description: 'Type into any visible field by its label or placeholder. It replaces what is there.',
    input_schema: obj({label: str('The field label or placeholder'), text: str('What to type')}, ['label', 'text']),
  },

  // ---- In the chat ----
  {
    name: 'suggestNext',
    description:
      'Put a "take me there" button under your answer. Pressing it opens the place where Alex can act on or see what you talked about, without asking you again. Call it twice (two buttons) only when Alex has a real choice between two ways forward. Label: a short action, verb first, 30 characters at most, for example "Review 7 requests", "See 16 blocked budgets", "Open Maya\'s details", "Open Platform squad · Shared pool".',
    input_schema: obj(
      {
        label: str('The button text'),
        go: {type: 'string', enum: ['overview', 'budgets', 'needs review', 'decided', 'users', 'groups', 'new budget', 'person', 'budget', 'edit budget', 'draft new budget', 'filtered budgets']},
        request: str('For go "draft new budget": what the new budget should be, in plain words, for example "a shared pool of $100 a month for Design"'),
        person: str('For go "person": the person\'s name'),
        budget: str('For go "budget" or "edit budget": the budget name'),
        status: {type: 'string', enum: ['Blocked', 'Exceeded', 'Near limit'], description: 'For go "filtered budgets"'},
      },
      ['label', 'go'],
    ),
  },
  {
    name: 'suggestAction',
    description: 'Put a button under your message that presses one visible control. Use when your answer recommends one specific action on what is open.',
    input_schema: obj({label: str('The exact label of the visible control')}, ['label']),
  },
  {
    name: 'showForecast',
    description:
      'Draw a December forecast chart in the chat. The app fills in every number, so pass only which view and which names. Views: "people" = where each person lands in December against their own limit, one bar each (pass names, or top: N for the top N by consumption this month, 10 at most, 6 when no number was asked); "budgets" = where shared pools land against their limits (pass names, or none for every shared pool that will pass or come near its limit); "budget" = one shared pool\'s December as a line against its limit, with the day it runs out (one name); "company" = the whole company\'s December against the Everyone · Shared pool limit; "limit" = what to set one budget to for December: the limit now, the forecast and a suggested limit (one name). Returns the numbers so you can write the one-sentence answer.',
    input_schema: obj(
      {
        view: {type: 'string', enum: ['people', 'budgets', 'budget', 'company', 'limit']},
        names: {type: 'array', items: {type: 'string'}, description: 'People or budget names, as the admin said them'},
        top: {type: 'number', description: 'For "people" with no names: how many top consumers, up to 10'},
      },
      ['view'],
    ),
  },
  {
    name: 'showPersonCard',
    description: "Show a person's effective budget as a card in the chat: their limit, what they consumed, status and why. Use it whenever the answer is about one person, without being asked.",
    input_schema: obj({person: str("The person's name")}, ['person']),
  },
  {
    name: 'showBudgetCard',
    description: 'Show a budget as a card in the chat: limit, consumed, status. Use it whenever the answer is about one budget, without being asked.',
    input_schema: obj({budget: str('The budget name')}, ['budget']),
  },
];

// What the step line says while a tool runs, and once it is done.
export const stepLabels: Record<string, [running: string, done: string]> = {
  findBudgets: ['Looking through budgets', 'Looked through budgets'],
  getBudget: ['Reading the budget', 'Read the budget'],
  getPerson: ['Working out the effective budget', 'Worked out the effective budget'],
  listRequests: ['Checking requests', 'Checked requests'],
  previewChange: ['Working out the impact', 'Worked out the impact'],
  getOverview: ['Reading this month\'s numbers', 'Read this month\'s numbers'],
  goTo: ['Opening the page', 'Opened the page'],
  openPerson: ['Opening the person', 'Opened the person'],
  openBudget: ['Opening the budget', 'Opened the budget'],
  closePanel: ['Closing the panel', 'Closed the panel'],
  openCheatSheet: ['Opening the cheat sheet', 'Opened the cheat sheet'],
  filterBudgets: ['Filtering budgets', 'Filtered budgets'],
  sortList: ['Sorting the list', 'Sorted the list'],
  draftBudget: ['Drafting the budget', 'Drafted the budget'],
  draftEdit: ['Drafting the change', 'Drafted the change'],
  decideRequest: ['Deciding the request', 'Decided the request'],
  callForDecisions: ['Starting the call', 'Started the call'],
  undoLast: ['Undoing', 'Undone'],
  lookAtScreen: ['Looking at the screen', 'Looked at the screen'],
  pressControl: ['Pressing', 'Pressed'],
  typeInField: ['Typing', 'Typed'],
  suggestAction: ['Suggesting an action', 'Suggested an action'],
  suggestNext: ['Adding a shortcut', 'Added a shortcut'],
  showForecast: ['Drawing the forecast', 'Drew the forecast'],
  showPersonCard: ['Preparing the card', 'Showed the card'],
  showBudgetCard: ['Preparing the card', 'Showed the card'],
};
