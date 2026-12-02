'use client';

// "What the agent does alone" and the Agent rules dialog (Dave, 2026-12-01): Alex sees what the
// budget agent decides without them, and changes it. Sits at the top of Resolved by agent.
import {useState} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {Grid} from '@astryxdesign/core/Grid';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {Button} from '@astryxdesign/core/Button';
import {Switch} from '@astryxdesign/core/Switch';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {Selector} from '@astryxdesign/core/Selector';
import {Divider} from '@astryxdesign/core/Divider';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {useToast} from '@astryxdesign/core/Toast';
import {ruleLines, runawayLabels, useAgentRules, type AgentRules, type RunawayAction} from '@/lib/agent-rules';
import {usd} from '@/lib/format';
import {SIGN_OFF_ABOVE} from '@/lib/recommend';
import {AgentIcon, EditIcon, LockIcon, PeopleIcon, PersonIcon, TransferIcon} from '../icons';

const icons = {personal: PersonIcon, transfer: TransferIcon, group: PeopleIcon, runaway: AgentIcon};

export function AgentRulesCard() {
  const {rules, setRules} = useAgentRules();
  const toast = useToast();
  const [isOpen, setIsOpen] = useState(false);
  // A new key each time it opens, so the dialog always starts from the saved rules.
  const [openCount, setOpenCount] = useState(0);

  const save = (next: AgentRules) => {
    const before = rules;
    setRules(next);
    toast({
      body: 'Rules saved. The agent uses them from the next request.',
      endContent: <Button size="sm" label="Undo" onClick={() => setRules(before)} />,
    });
  };

  return (
    <Card>
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
          <VStack gap={1}>
            {/* The agent is on (Dave, 2026-12-01): a pulsing green dot beside a short line. The dot never stands alone. */}
            <HStack gap={2} vAlign="center">
              <StatusDot variant="success" label="Active" isPulsing />
              <Text color="secondary">The budget agent is active</Text>
            </HStack>
            <Heading level={2}>What the agent does alone</Heading>
          </VStack>
          <Button
            label="Edit rules"
            icon={<Icon icon={EditIcon} />}
            onClick={() => {
              setOpenCount(n => n + 1);
              setIsOpen(true);
            }}
          />
        </HStack>
        <Grid columns={{minWidth: 160, max: 4, repeat: 'fit'}} gap={6}>
          {ruleLines(rules).map(r => (
            // The icon sits beside the bold name, centred on its line; the line under it starts where the name starts.
            <HStack key={r.key} gap={2} vAlign="start">
              <Icon icon={icons[r.key]} />
              <VStack gap={1}>
                <Text weight="semibold">{r.title}</Text>
                <Text color="secondary">{r.text}</Text>
              </VStack>
            </HStack>
          ))}
        </Grid>
      </VStack>
      <AgentRulesDialog key={openCount} isOpen={isOpen} onClose={() => setIsOpen(false)} rules={rules} onSave={save} />
    </Card>
  );
}

function AgentRulesDialog({
  isOpen,
  onClose,
  rules,
  onSave,
}: {
  isOpen: boolean;
  onClose: () => void;
  rules: AgentRules;
  onSave: (r: AgentRules) => void;
}) {
  const [draft, setDraft] = useState<AgentRules>(rules);
  const set = (patch: Partial<AgentRules>) => setDraft(d => ({...d, ...patch}));
  const percentError = draft.personalOn && !(draft.maxPercent >= 1 && draft.maxPercent <= 100) ? 'Enter a number from 1 to 100.' : null;
  const unchanged = JSON.stringify(draft) === JSON.stringify(rules);

  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={560} purpose="form">
      <Layout
        header={<DialogHeader title="Agent rules" onOpenChange={() => onClose()} />}
        content={
          <LayoutContent>
            <VStack gap={5}>
              <Text color="secondary">What the budget agent may decide without you. Everything else comes to Needs review.</Text>

              <VStack gap={3}>
                <Switch
                  label="Approve personal requests"
                  description="Extra budget until Dec 1."
                  value={draft.personalOn}
                  onChange={v => set({personalOn: v})}
                  labelPosition="start"
                  labelSpacing="spread"
                  width="100%"
                />
                {draft.personalOn && (
                  <VStack gap={3}>
                    <NumberInput
                      label="Up to"
                      value={draft.maxPercent}
                      onChange={v => set({maxPercent: v})}
                      units="% extra"
                      min={1}
                      max={100}
                      isIntegerOnly
                      width={200}
                      status={percentError ? {type: 'error', message: percentError} : undefined}
                    />
                    <Switch
                      label="Only if the manager agreed"
                      value={draft.managerOk}
                      onChange={v => set({managerOk: v})}
                      labelPosition="start"
                      labelSpacing="spread"
                      width="100%"
                    />
                  </VStack>
                )}
              </VStack>
              <Divider />
              <Switch
                label="Approve transfers"
                description="When the giver starts it."
                value={draft.transferOn}
                onChange={v => set({transferOn: v})}
                labelPosition="start"
                labelSpacing="spread"
                width="100%"
              />
              <Divider />
              <Switch
                label="Approve group requests"
                description="Once the group owner agreed."
                value={draft.groupOn}
                onChange={v => set({groupOn: v})}
                labelPosition="start"
                labelSpacing="spread"
                width="100%"
              />
              <Divider />
              <Selector
                label="When an agent runs away"
                description="Far more than its usual use."
                value={draft.runaway}
                onChange={v => set({runaway: (v as RunawayAction) ?? 'alert'})}
                options={(Object.keys(runawayLabels) as RunawayAction[]).map(k => ({value: k, label: runawayLabels[k]}))}
              />
              <Card variant="muted" padding={3}>
                <HStack gap={2} vAlign="center">
                  <Icon icon={LockIcon} />
                  <Text>Always comes to you: anyone under a hard cap, new budgets, lasting changes, and raises over {usd(SIGN_OFF_ABOVE)} a month.</Text>
                </HStack>
              </Card>
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack hAlign="end" gap={2}>
              <Button label="Cancel" onClick={onClose} />
              <Button
                variant="primary"
                label="Save rules"
                isDisabled={Boolean(percentError) || unchanged}
                tooltip={percentError ? 'Fix the percent first.' : unchanged ? 'Change a rule first.' : undefined}
                onClick={() => {
                  if (percentError) return;
                  onSave(draft);
                  onClose();
                }}
              />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}
