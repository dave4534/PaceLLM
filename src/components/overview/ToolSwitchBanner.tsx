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
import {useToast} from '@astryxdesign/core/Toast';
import {usd} from '@/lib/format';
import {modelName, toolSwitch} from '@/lib/overview';
import {useAssistantDock} from '@/lib/assistant-dock';
import {useAssistant} from '@/assistant/store';
import {ChipIcon} from '@/components/chip';
import {CheckCircleIcon, FlagIcon, SparkleIcon} from '@/components/icons';

const short = (id: string) => modelName(id).replace(/^Claude /, '').replace(/ [\d.]+$/, '');
const dayOf = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});

// Supporting text for someone who has never heard of this: 30 words at most (Dave, 2026-12-02).
export const BANNER_MAX_WORDS = 30;
export function bannerText(crossingLabel: string | null, limitUsd: number): string {
  const head = `Claude Code had no company default, so its ${dayOf(toolSwitch.since)} update moved ${toolSwitch.people} engineers to ${short(toolSwitch.to_model)}. Same work, ${toolSwitch.cost_per_request_change_percent}% more per request`;
  return crossingLabel ? `${head}: December passes the ${usd(limitUsd)} limit on ${crossingLabel}.` : `${head}.`;
}

export const SWITCH_LABEL = `Switch to ${short(toolSwitch.from_model)}`;

export function ToolSwitchBanner({crossingLabel, limitUsd, isSwitched, onSwitch}: {
  crossingLabel: string | null;
  limitUsd: number;
  isSwitched: boolean;
  onSwitch: (on: boolean) => void;
}) {
  const toast = useToast();
  const dock = useAssistantDock();
  const assistant = useAssistant();
  const to = short(toolSwitch.to_model);

  const ask = () => {
    dock.open();
    assistant.send(`Claude Code switched ${toolSwitch.people} people to ${to}. What happened, and what should I do?`);
  };
  // Dave, 2026-12-02: the banner goes away and a success toast says what changed, with Undo.
  const switchBack = () => {
    onSwitch(true);
    toast({
      body: (
        <HStack gap={2} vAlign="center">
          <Icon icon={CheckCircleIcon} color="success" />
          <Text>Claude Code now uses {modelName(toolSwitch.from_model)} for everyone.</Text>
        </HStack>
      ),
      endContent: <Button size="sm" variant="tertiary" label="Undo" onClick={() => onSwitch(false)} />,
    });
  };

  if (isSwitched) return null;

  return (
    <Card>
      <VStack gap={0}>
        <HStack paddingBlockEnd={2}>
          <Token size="sm" color="red" icon={<ChipIcon icon={FlagIcon} />} label="Critical" />
        </HStack>
        <Heading level={2}>
          Claude Code switched {toolSwitch.people} people to {to}
        </Heading>
        {/* About 60% of the card's width, so the lines stay short enough to read (Dave, 2026-12-02). */}
        <VStack paddingBlockStart={1} maxWidth="60%">
          <Text color="secondary">{bannerText(crossingLabel, limitUsd)}</Text>
        </VStack>
        <HStack gap={2} wrap="wrap" paddingBlockStart={4}>
          <Button variant="primary" size="sm" label={SWITCH_LABEL} onClick={switchBack} />
          <Button size="sm" label="Ask Pace Assistant" icon={<Icon icon={SparkleIcon} />} onClick={ask} />
        </HStack>
      </VStack>
    </Card>
  );
}
