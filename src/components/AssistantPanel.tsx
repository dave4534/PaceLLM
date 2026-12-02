'use client';

// Pace Assistant's chat panel. The look and behaviour follow the AI Chat Kit's SPEC.md (modelled on
// Claude's own chat), built only from Astryx Chat components.
import {useEffect, useState, useSyncExternalStore} from 'react';
import {
  ChatComposer,
  ChatDictationButton,
  ChatSendButton,
  ChatLayout,
  ChatMessage,
  ChatMessageBubble,
  ChatMessageList,
  ChatMessageMetadata,
  ChatToolCalls,
  useChatDictation,
} from '@astryxdesign/core/Chat';
import {Layout, LayoutHeader, LayoutContent, StackItem} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {justifyStyles} from '@astryxdesign/core/Text/text.stylex';
import {Button} from '@astryxdesign/core/Button';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Icon} from '@astryxdesign/core/Icon';
import {Token} from '@astryxdesign/core/Token';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Markdown} from '@astryxdesign/core/Markdown';
import {personName} from '@/lib/data';
import {viewPerson} from '@/lib/engine';
import {explain} from '@/lib/explain';
import {usd} from '@/lib/format';
import {useBudgets} from '@/lib/store';
import {useUi} from '@/lib/ui';
import {useAssistant, type Card as ChatCard, type Item} from '@/assistant/store';
import {stepLabels} from '@/assistant/tools';
import {Consumed, KindMark, usageCaption} from './budgets/parts';
import {AssistantIcon, BudgetsIcon, CheckIcon, CloseIcon, CopyIcon, FlagIcon, PersonIcon, RetryIcon, VoiceIcon} from './icons';
import {VoiceBar} from './VoiceBar';
import {AssistantFlower} from './AssistantFlower';
import {ForecastCard} from './ForecastCard';
import {getRecognitionCtor} from '@/assistant/speech/speech';
import {EntityAvatar} from '@/components/EntityAvatar';

const noSubscription = () => () => {};
// Starter questions, shown as bordered rows with an icon (after Cloudflare's AI panel, Dave 2026-12-01).
const starters = [
  {label: 'Why is Maya Cohen blocked?', icon: PersonIcon},
  {label: 'Which shared budgets are over their limit?', icon: BudgetsIcon},
  {label: 'What needs my decision today?', icon: FlagIcon},
];

function Seconds({since}: {since: number}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <>{Math.max(0, Math.round((now - since) / 1000))}s</>;
}

function CopyButton({text}: {text: string}) {
  const [copied, setCopied] = useState(false);
  return (
    <IconButton
      variant="ghost"
      size="sm"
      label={copied ? 'Copied' : 'Copy'}
      tooltip={copied ? 'Copied' : 'Copy'}
      icon={<Icon icon={copied ? CheckIcon : CopyIcon} />}
      onClick={() => {
        void navigator.clipboard?.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    />
  );
}

// Cards reuse the same parts as the screens they mirror, so they never drift from them.
function CardView({card}: {card: ChatCard}) {
  const {budgets, byId} = useBudgets();
  const ui = useUi();
  if (card.kind === 'forecast') return <ForecastCard view={card.view} ids={card.ids} />;
  if (card.kind === 'person') {
    const v = viewPerson(card.id, budgets);
    const name = personName(card.id);
    if (!v.budget) return null;
    return (
      <Card padding={3}>
        <VStack gap={2}>
          <HStack gap={2} vAlign="center">
            <EntityAvatar id={card.id} name={name} />
            <VStack gap={0}>
              <Text weight="semibold">{name}</Text>
              <Text type="supporting" color="secondary">
                Effective budget {usd(v.budget.limitUsd)} · {v.budget.action}
              </Text>
            </VStack>
          </HStack>
          <Consumed
            name={`${name}'s effective budget`}
            percent={v.consumedPercent}
            caption={usageCaption(v.status, v.consumedPercent)}
          />
          <Text>{explain(card.id, v, v.budget)}</Text>
          <HStack>
            <Button size="sm" label={`Open ${name.split(' ')[0]}'s details`} onClick={() => ui.openPerson(card.id)} />
          </HStack>
        </VStack>
      </Card>
    );
  }
  const b = byId.get(card.id);
  if (!b) return null;
  return (
    <Card padding={3}>
      <VStack gap={2}>
        <HStack gap={2} vAlign="center">
          <KindMark budget={b} />
          <VStack gap={0}>
            <Text weight="semibold">{b.name}</Text>
            <Text type="supporting" color="secondary">
              {b.type} · {usd(b.limitUsd)}
              {b.type === 'Per user' && b.people > 1 ? ' each' : ''} · {b.action} · {b.people.toLocaleString('en-US')} people
            </Text>
          </VStack>
        </HStack>
        <Consumed
          name={b.name}
          percent={b.consumedPercent}
          caption={usageCaption(b.status, b.consumedPercent, b.type === 'Per user' && b.people > 1)}
        />
        <HStack>
          <Button size="sm" label="Open the budget's details" onClick={() => ui.openBudget(b.id)} />
        </HStack>
      </VStack>
    </Card>
  );
}

function AssistantTurn({item, isLast}: {item: Extract<Item, {role: 'assistant'}>; isLast: boolean}) {
  const {activity, retry, runSuggestion, runNext} = useAssistant();
  const working = item.state === 'working';
  const failed = item.steps.filter(s => s.status === 'error').length;
  return (
    <ChatMessage
      sender="assistant"
      metadata={
        !working && item.text ? (
          <ChatMessageMetadata
            footer={
              <HStack gap={1} vAlign="center">
                <CopyButton text={item.text} />
                {isLast && (
                  <IconButton variant="ghost" size="sm" label="Try again" tooltip="Try again" icon={<Icon icon={RetryIcon} />} onClick={retry} />
                )}
                {item.offline && (
                  <Text type="supporting" color="secondary">
                    Offline reply
                  </Text>
                )}
                {item.state === 'stopped' && (
                  <Text type="supporting" color="secondary">
                    Stopped
                  </Text>
                )}
              </HStack>
            }
          />
        ) : undefined
      }>
      <VStack gap={2} width="100%">
        {item.steps.length > 0 && (
          <ChatToolCalls
            label={
              working
                ? `Working through ${item.steps.length} ${item.steps.length === 1 ? 'step' : 'steps'}`
                : `Checked ${item.steps.length} ${item.steps.length === 1 ? 'thing' : 'things'}${failed ? `, ${failed} failed` : ''}`
            }
            calls={item.steps.map(s => ({
              key: s.id,
              name: stepLabels[s.name]?.[s.status === 'running' ? 0 : 1] ?? s.name,
              target: s.target,
              status: s.status,
              errorMessage: s.error,
            }))}
          />
        )}
        {item.text && <Markdown density="compact" isStreaming={working} contentWidth="100%">{item.text}</Markdown>}
        {working && (
          <HStack gap={2} vAlign="center">
            <Spinner size="sm" aria-label="Pace Assistant is working" />
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {activity} · <Seconds since={item.startedAt} />
            </Text>
          </HStack>
        )}
        {item.cards.map(c => (
          <CardView key={`${c.kind}:${c.id}`} card={c} />
        ))}
        {!working && isLast && (item.suggestion || item.next?.length) && (
          <HStack gap={2} wrap="wrap">
            {item.suggestion && <Button size="sm" label={item.suggestion} onClick={() => runSuggestion(item.suggestion!)} />}
            {item.next?.map(n => <Button key={n.label} size="sm" label={n.label} onClick={() => runNext(n)} />)}
          </HStack>
        )}
      </VStack>
    </ChatMessage>
  );
}

export function AssistantPanel({onClose}: {onClose: () => void}) {
  const {items, isWorking, send, stop, undo, voiceOpen, setVoiceOpen} = useAssistant();
  // Voice needs the browser's speech recognition (Chrome, Edge, Safari). False on the server, so the server and the browser agree.
  const canVoice = useSyncExternalStore(noSubscription, () => getRecognitionCtor() !== null, () => false);
  const [value, setValue] = useState('');
  const dictation = useChatDictation({onResult: t => setValue(v => (v ? `${v} ${t}` : t))});
  const lastAssistant = [...items].reverse().find(i => i.role === 'assistant')?.id;

  const submit = (text: string) => {
    if (!text.trim() || isWorking) return;
    send(text);
    setValue('');
  };

  return (
    <Layout
      header={
        <LayoutHeader padding={4} hasDivider>
          <HStack hAlign="between" vAlign="center" gap={2}>
            <HStack gap={2} vAlign="center">
              <Icon icon={AssistantIcon} color="accent" />
              <Heading level={2}>Pace Assistant</Heading>
            </HStack>
            <IconButton
              variant="ghost"
              size="sm"
              label="Close Pace Assistant"
              tooltip="Close Pace Assistant"
              icon={<Icon icon={CloseIcon} />}
              onClick={() => {
                // Closing the panel ends voice chat, so the microphone never stays on out of sight.
                setVoiceOpen(false);
                onClose();
              }}
            />
          </HStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0}>
          {/* A full-height column, so the message box stays at the bottom. */}
          <VStack height="100%">
          <ChatLayout
            density="compact"
            emptyState={
              // Composed start screen (Dave, 2026-12-02): the flower and greeting centred in the space,
              // the starter questions at the bottom, just above the message box.
              <VStack width="100%" height="100%" gap={4} paddingInline={2}>
                <StackItem size="fill">
                  <VStack height="100%" hAlign="center" vAlign="center" gap={6}>
                    <AssistantFlower width={202} />
                    <Heading level={3} weight="semibold">Hi Alex, how can I help?</Heading>
                  </VStack>
                </StackItem>
                <VStack gap={2} width="100%">
                  {starters.map(s => (
                    <ClickableCard key={s.label} label={s.label} onClick={() => submit(s.label)} padding={3} width="100%">
                      <HStack gap={3} vAlign="start">
                        {/* One line tall, so the icon sits centred on the label's first line. */}
                        <HStack height="1lh" vAlign="center">
                          <Icon icon={s.icon} color="secondary" />
                        </HStack>
                        {/* A ClickableCard is a button, which centres a wrapped line; Text skips its own start style as the default. */}
                        <Text xstyle={justifyStyles.start}>{s.label}</Text>
                      </HStack>
                    </ClickableCard>
                  ))}
                </VStack>
              </VStack>
            }
            composer={
              voiceOpen ? (
                <VoiceBar busy={isWorking} onAsk={send} onStopAnswer={stop} onEnd={() => setVoiceOpen(false)} />
              ) : (
              <VStack gap={1}>
                <ChatComposer
                  elevation="none"
                  value={value}
                  onChange={setValue}
                  onSubmit={submit}
                  onStop={stop}
                  isStopShown={isWorking}
                  placeholder={dictation.isListening ? 'Listening' : 'Ask about budgets or people'}
                  // Like Claude's message box: the microphone types what you say; the round button on the
                  // right starts voice chat while the box is empty and becomes Send once there is text.
                  sendActions={<ChatDictationButton dictation={dictation} size="sm" />}
                  sendButton={
                    canVoice && !value.trim() && !isWorking ? (
                      <IconButton
                        variant="ghost"
                        label="Start voice chat"
                        tooltip="Start voice chat"
                        icon={<Icon icon={VoiceIcon} />}
                        onClick={() => {
                          dictation.stop();
                          setVoiceOpen(true);
                        }}
                      />
                    ) : (
                      <ChatSendButton />
                    )
                  }
                />
                <Text type="supporting" color="secondary" justify="center" display="block">
                  Uses Claude Opus 5.5
                </Text>
              </VStack>
              )
            }>
            {items.length > 0 && (
              <ChatMessageList isStreaming={isWorking} density="compact">
                {items.map(item =>
                  item.role === 'user' ? (
                    <ChatMessage key={item.id} sender="user">
                      <ChatMessageBubble>{item.text}</ChatMessageBubble>
                    </ChatMessage>
                  ) : item.role === 'note' ? (
                    <ChatMessage key={item.id} sender="assistant">
                      <Card variant="muted" padding={3}>
                        {/* Undo sits under the text, so a long note never squeezes the button. */}
                        <VStack gap={2} hAlign="start">
                          <Text>{item.text}</Text>
                          {item.undoId !== undefined &&
                            (item.undone ? (
                              <Token size="sm" label="Undone" />
                            ) : (
                              <Button size="sm" label="Undo" onClick={() => undo(item.undoId!)} />
                            ))}
                        </VStack>
                      </Card>
                    </ChatMessage>
                  ) : (
                    <AssistantTurn key={item.id} item={item} isLast={item.id === lastAssistant} />
                  ),
                )}
              </ChatMessageList>
            )}
          </ChatLayout>
          </VStack>
        </LayoutContent>
      }
    />
  );
}
