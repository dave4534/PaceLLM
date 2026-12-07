// The walkthrough's words, from Dave's deck outline (Cato Deck.md), and where each chip goes.
// - A plain string is a paragraph; an {icon, text} entry is a bullet.
// - [text](url) opens a new tab. [text](image:/path.png) opens the image in a lightbox.
// The images are the Claude design artboards the outline links to, captured into public/walkthrough/cato,
// because reviewers can't open Dave's private artifacts.
import {
  Binoculars,
  ChartLineUp,
  ChatCircleDots,
  Compass,
  Flag,
  Gauge,
  Lightbulb,
  MapTrifold,
  MagnifyingGlass,
  Phone,
  Scales,
  Siren,
  Sparkle,
  Stack,
  Target,
  UsersThree,
  Clock,
  Coins,
  IdentificationCard,
  ArrowsSplit,
  ListNumbers,
  Microphone,
  ChartBar,
  Warning,
} from '@phosphor-icons/react';
import {regular, SlackIcon} from '@/components/icons';
import type {WalkthroughStep} from './types';
import type {PlaceId} from './places';

const img = (name: string) => `image:/walkthrough/cato/${name}.png`;

export const walkthroughSteps: WalkthroughStep<PlaceId>[] = [
  {
    title: 'Hi there!',
    body: [
      'Welcome to my prototype. I had a lot of fun working on it. I hope this guide finds you well and is useful for showing you context-specific key decisions I made according to the [assignment](https://drive.google.com/file/d/1786IGtVo7YPMaiamkrP21jPRF2fuD8e1/view?usp=sharing). You’ll see little text chips in some steps, these are my way of showing you examples of what I’m talking about.',
    ],
  },
  {
    title: 'The story',
    body: [
      {
        icon: regular(UsersThree),
        text: 'Alex, a platform engineer, runs Spotify’s AI gateway. Many employees belong to several groups, like their department and a cross-team project, each with its own budget, and FinOps needs every group’s true monthly usage.',
      },
      {
        icon: regular(Clock),
        text: 'Thanksgiving week, 40% of the company is out and limits go unused, while Jill’s campaign agent loops unattended until her own budget blocks it. Back on Monday, Alex must explain to FinOps why Jill was stopped and others weren’t, which groups ran hot or cold, and set December’s limits without surprising anyone.',
      },
    ],
  },
  {
    title: 'How I understood the problem',
    body: [
      {icon: regular(Target), text: '6Qs: Problem, Data, Hypothesis, Impact, Who it’s for and how success will be measured.'},
      {icon: regular(MapTrifold), text: `[Journey map](${img('journey-map')}) based on user, market and competitive research.`},
      {
        icon: regular(MagnifyingGlass),
        text: 'ChatGPT scanned over 100 sources, including discussions and large scale research, to build a user profile with context, pains and general user sentiment.',
      },
      {
        icon: regular(ChartLineUp),
        text: '2 in 5 (about 40%) users surpass their usage ([source](https://www.atlassian.com/blog/ai-at-work/the-smartest-way-to-cut-ai-costs-isnt-to-use-less-ai)). Over 90% of companies surpassed their budgets in 2026, by 24% on average.',
      },
      {icon: regular(Clock), text: '79% of companies need a day of work to trace the source of a cost spike.'},
      {icon: regular(Warning), text: 'Admins struggle to diagnose, understand, predict and warn.'},
    ],
  },
  {
    title: 'Research',
    body: [
      {
        icon: regular(Binoculars),
        text: 'User research (Deep Research), market and competitive research (a skill), and pattern research (Mobbin).',
      },
      {icon: regular(Stack), text: 'Open source options, for example LiteLLM.'},
      {icon: regular(Compass), text: 'I audited each product to find out how it helps the user diagnose, understand, predict and warn.'},
    ],
  },
  {
    title: 'End to end experience',
    body: [
      {
        icon: regular(Siren),
        text: 'The admin learns there is an urgent gap via Slack, by phone (via the agent) or by landing on the dashboard.',
      },
      {
        icon: SlackIcon,
        text: `The product meets users where the work happens, for example Slack. [Dashboard functionality is available in Slack](${img('slack-dashboard')}), while almost all of the end [users’ experience](${img('slack-end-user')}) is in Slack.`,
      },
    ],
    places: [
      {id: 'brief-mode', label: 'Budget brief mode'},
      {id: 'manual-mode', label: 'Manual mode'},
    ],
  },
  {
    title: 'Triaging urgent usage and requests',
    body: [
      {
        icon: regular(Flag),
        text: 'Suggested actions are prioritized for the admin, with different urgency levels, to help them triage relevant events.',
      },
      {
        icon: regular(ArrowsSplit),
        text: `I explored suggestions at the [dashboard](${img('dashboard-suggestions')}) level, but since the scope is about budgets, it made sense to keep them within Budgets.`,
      },
    ],
    places: [
      {id: 'suggestions', label: 'Budgets view suggestions'},
      {id: 'blocked-filter', label: 'Blocked filter in Budgets'},
      {id: 'needs-review', label: 'Needs review'},
      {id: 'resolved', label: 'Decided requests'},
    ],
  },
  {
    title: 'Predicting usage',
    body: [
      {
        icon: regular(ChartBar),
        text: 'Forecasts for overall usage, and per person or group, give users and admins more context to consider adjusting usage.',
      },
      {icon: regular(Gauge), text: 'Budget impact warns the admin when a budget could have harmful consequences.'},
      {
        icon: regular(Scales),
        text: `I explored placing Budget impact [below the form](${img('impact-below-form')}), but the admin could miss it below the fold, or have to scroll down each time to see it. Above the form it could be mistaken for validation, or push the form out of view.`,
      },
    ],
    places: [
      {id: 'forecast-overall', label: 'Forecasted usage: overall'},
      {id: 'forecast-budget', label: 'Forecasted usage: budget'},
      {id: 'budget-impact', label: 'Budget impact'},
    ],
  },
  {
    title: 'Conflict resolution model',
    body: [
      {
        icon: regular(Compass),
        text: 'I benchmarked the resolution logic, data model and copy decisions against every product in my audit (LiteLLM, Kong and others).',
      },
      {
        icon: regular(Gauge),
        text: 'Metered vs. wallet usage: metered, as it measures true usage. A wallet risks misattribution: the design team might pay while a designer does UX research work.',
      },
      {
        icon: regular(IdentificationCard),
        text: 'Identity vs. key based usage: keys risk misattributing usage, while identity makes usage person-specific.',
      },
      {
        icon: regular(Coins),
        text: 'Currency vs. tokens: finance plans and spends in money, and most products I audited use currency. Pace shows both.',
      },
      {icon: regular(Target), text: 'Personal budgets win, assuming specific people get specific budgets for a reason.'},
      {
        icon: regular(ChartLineUp),
        text: 'Higher group budgets win, assuming a person was put in a group with a higher budget because they need it to do their work.',
      },
      {
        icon: regular(UsersThree),
        text: 'A person’s usage counts toward all of their groups at once. This is the gateway norm, and it measures each group’s usage accurately.',
      },
      {
        icon: regular(ListNumbers),
        text: 'Priority is fixed by the governance approach that the admin’s managers (FinOps, finance) set once. In the prototype it’s personal > hard cap > group > default.',
      },
    ],
    places: [{id: 'cheat-sheet', label: 'Cheat sheet'}],
  },
  {
    title: 'AI decisions',
    body: [
      {icon: regular(Microphone), text: 'The AI chat can take the user by the hand and do any task, by voice too.'},
      {
        icon: regular(Sparkle),
        text: 'The AI brief could compete with the chat, but I kept it: it’s a feature-specific way to start a task and see quick results, without typing everything by hand or wondering how much context the chat needs first.',
      },
      {
        icon: regular(ChatCircleDots),
        text: 'The AI chat shows data visually when it can, so the user understands it more clearly and quickly.',
      },
      {
        icon: regular(Phone),
        text: 'The phone call assumes that soon, users will expect to triage their work decisions by phone.',
      },
    ],
    places: [
      {id: 'ai-chat', label: 'AI chat'},
      {id: 'phone-agent', label: 'Phone with agent'},
    ],
  },
  {
    title: 'What I’d do next',
    body: [
      {
        icon: regular(Lightbulb),
        text: 'Understand user needs around the conflict resolution model and the budget form more thoroughly. The form is very specific to each company, and could offer a much wider range of options than it does now.',
      },
      {
        icon: regular(MagnifyingGlass),
        text: 'Get a deeper view of the user’s biggest challenges with usage, and iterate on different ways to solve them at scale.',
      },
    ],
  },
  {
    title: 'Thank you',
    body: [
      {
        text: 'Thanks for joining me on this journey! I hope you have a great {timeOfDay}, and I really look forward to hearing any thoughts or feedback :)',
        gif: '/walkthrough/carlton.gif',
        alt: 'Carlton dancing',
      },
    ],
  },
];
