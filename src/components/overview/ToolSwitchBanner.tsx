'use client';

// The Overview's white banner (Dave, 2026-12-02, after a Salesforce "Critical capacity gap" banner): one thing
// the system caught that no budget rule could. Nobody had set a company default model for Claude Code, so
// its Nov 24 update moved 140 people from Sonnet 5.5 to Opus 5.5. Same work, a third more per request.
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Token} from '@astryxdesign/core/Token';
import {Icon} from '@astryxdesign/core/Icon';
import {usd} from '@/lib/format';
import {modelName, switchWeekdayUsd, toolSwitch} from '@/lib/overview';
import {useAssistantDock} from '@/lib/assistant-dock';
import {useAssistant} from '@/assistant/store';
import {ChipIcon} from '@/components/chip';
import {CheckIcon, FlagIcon, SparkleIcon, UndoIcon} from '@/components/icons';

const short = (id: string) => modelName(id).replace(/^Claude /, '').replace(/ [\d.]+$/, '');
const dayOf = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});

export const SWITCH_LABEL = `Switch to ${short(toolSwitch.from_model)}`;

export function ToolSwitchBanner({crossingLabel, limitUsd, isSwitched, onSwitch}: {
  crossingLabel: string | null;
  limitUsd: number;
  isSwitched: boolean;
  onSwitch: (on: boolean) => void;
}) {
  const dock = useAssistantDock();
  const assistant = useAssistant();
  const to = short(toolSwitch.to_model);
  const from = short(toolSwitch.from_model);

  const ask = () => {
    dock.open();
    assistant.send(`Claude Code switched ${toolSwitch.people} people to ${to}. What happened, and what should I do?`);
  };
  // The card itself turns into the confirmation, so no toast on top of it.
  const switchBack = () => onSwitch(true);

  if (isSwitched) {
    return (
      <Card>
        <VStack gap={0}>
          <HStack paddingBlockEnd={2}>
            <Token size="sm" color="green" icon={<ChipIcon icon={CheckIcon} />} label="Resolved" />
          </HStack>
          <Heading level={2}>Claude Code now uses {from} for everyone</Heading>
          <VStack paddingBlockStart={1}>
            <Text color="secondary">
              Its requests go back to {modelName(toolSwitch.from_model)}, which saves about {usd(switchWeekdayUsd)} a working day.
            </Text>
          </VStack>
          <HStack gap={2} wrap="wrap" paddingBlockStart={4}>
            <Button size="sm" label="Undo" icon={<Icon icon={UndoIcon} />} onClick={() => onSwitch(false)} />
          </HStack>
        </VStack>
      </Card>
    );
  }

  return (
    <Card>
      <VStack gap={0}>
        <HStack paddingBlockEnd={2}>
          <Token size="sm" color="red" icon={<ChipIcon icon={FlagIcon} />} label="Critical" />
        </HStack>
        <Heading level={2}>
          Claude Code switched {toolSwitch.people} people to {to}
        </Heading>
        <VStack paddingBlockStart={1}>
          <Text color="secondary">
            After the {dayOf(toolSwitch.since)} update, each request costs {toolSwitch.cost_per_request_change_percent}% more
            {crossingLabel ? `, which would pass the ${usd(limitUsd)} limit on ${crossingLabel}.` : '.'}
          </Text>
        </VStack>
        <HStack gap={2} wrap="wrap" paddingBlockStart={4}>
          <Button variant="primary" size="sm" label={SWITCH_LABEL} onClick={switchBack} />
          <Button size="sm" label="Ask Pace Assistant" icon={<Icon icon={SparkleIcon} />} onClick={ask} />
        </HStack>
      </VStack>
    </Card>
  );
}
