'use client';

// "Ask about this" in every row menu (Dave, 2026-12-07): opens Pace Assistant and asks it about that row.
import {Icon} from '@astryxdesign/core/Icon';
import {useAssistant} from './store';
import {useAssistantDock} from '@/lib/assistant-dock';
import {SparkleIcon} from '@/components/icons';

export const ASK_LABEL = 'Ask about this';

export function useAskAbout() {
  const {send} = useAssistant();
  const dock = useAssistantDock();
  return (question: string) => {
    dock.open();
    send(question);
  };
}

// The first item of a row menu, with a divider under it.
export function askItems(ask: (q: string) => void, question: string) {
  return [
    {label: ASK_LABEL, icon: <Icon icon={SparkleIcon} />, onClick: () => ask(question)},
    {type: 'divider' as const},
  ];
}
