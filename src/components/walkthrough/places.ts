// The places a walkthrough chip can open. WalkthroughHost handles each one.
export type PlaceId =
  | 'brief-mode'
  | 'manual-mode'
  | 'suggestions'
  | 'blocked-filter'
  | 'needs-review'
  | 'resolved'
  | 'forecast-overall'
  | 'forecast-budget'
  | 'budget-impact'
  | 'cheat-sheet'
  | 'ai-chat'
  | 'phone-agent';
