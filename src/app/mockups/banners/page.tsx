'use client';

// Mockups for Dave (2026-12-02): the Overview's urgent banner, in every look Astryx offers,
// each in Warning and Critical. Not in the menu; open /mockups/banners.
import type {ReactNode} from 'react';
import {Layout, LayoutHeader, LayoutContent} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {Banner} from '@astryxdesign/core/Banner';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Token} from '@astryxdesign/core/Token';
import {Icon} from '@astryxdesign/core/Icon';
import {ChipIcon} from '@/components/chip';
import {FlagIcon, SparkleIcon, WarningIcon} from '@/components/icons';

const TITLE = 'Claude Code switched 140 people to Opus';
const TEXT =
  'Claude Code had no company default, so its Nov 24 update moved 140 engineers to Opus. Same work, 33% more per request: December passes the $40,000 limit on Dec 16.';

type Level = 'warning' | 'critical';
const status = (l: Level) => (l === 'warning' ? 'warning' : 'error');

const actions = (onColour = false) => (
  <HStack gap={2} wrap="wrap">
    {/* On a coloured banner every button is white (tertiary), as on the old forecast banner. */}
    <Button variant={onColour ? 'tertiary' : 'primary'} size="sm" label="Switch to Sonnet" onClick={() => {}} />
    <Button size="sm" variant={onColour ? 'tertiary' : 'secondary'} label="Ask Pace Assistant" icon={<Icon icon={SparkleIcon} />} onClick={() => {}} />
  </HStack>
);

function Option({n, name, note, children}: {n: string; name: string; note: string; children: (l: Level) => ReactNode}) {
  return (
    <VStack gap={3}>
      <VStack gap={1}>
        <Heading level={2}>
          {n}. {name}
        </Heading>
        <Text color="secondary">{note}</Text>
      </VStack>
      <VStack gap={4}>
        {(['warning', 'critical'] as Level[]).map(l => (
          <VStack key={l} gap={2}>
            <Text weight="medium">{l === 'warning' ? 'Warning' : 'Critical'}</Text>
            {children(l)}
          </VStack>
        ))}
      </VStack>
    </VStack>
  );
}

export default function BannerMockups() {
  return (
    <Layout
      header={
        <LayoutHeader padding={6} paddingBlockEnd={4}>
          <VStack gap={1}>
            <Heading level={1}>Banner options</Heading>
            <Text color="secondary">The Overview&apos;s urgent banner, in each look Astryx offers. Each one in Warning, then Critical, at the Overview's full width.</Text>
          </VStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={6}>
          <VStack gap={8}>
            <Option n="A" name="Banner, buttons on the right" note="Astryx Banner as it ships: coloured card, status icon, title and line, actions at the end.">
              {l => <Banner status={status(l)} title={TITLE} description={TEXT} endContent={actions(true)} />}
            </Option>

            <Option n="B" name="Banner with a white body" note="Astryx Banner with content below: the coloured header holds the title, the white body holds the explanation and the actions.">
              {l => (
                <Banner status={status(l)} title={TITLE} collapsible={false}>
                  <VStack gap={3}>
                    <Text color="secondary">{TEXT}</Text>
                    {actions()}
                  </VStack>
                </Banner>
              )}
            </Option>

            <Option n="C" name="Full-width page banner" note="Astryx Banner, section container: square corners, meant to sit across the top of the page above the header.">
              {l => <Banner status={status(l)} container="section" title={TITLE} description={TEXT} endContent={actions(true)} />}
            </Option>

            <Option n="D" name="Tinted card" note="Composed: an orange or red Astryx Card with an icon, title, text and buttons below, like Plausible and Wix.">
              {l => (
                <Card variant={l === 'warning' ? 'orange' : 'red'}>
                  <HStack gap={3} vAlign="start">
                    <Icon icon={l === 'warning' ? WarningIcon : FlagIcon} />
                    <VStack gap={1}>
                      <Heading level={3}>{TITLE}</Heading>
                      <Text>{TEXT}</Text>
                      <HStack paddingBlockStart={3}>{actions(true)}</HStack>
                    </VStack>
                  </HStack>
                </Card>
              )}
            </Option>

            <Option n="E" name="White card with a chip (live now)" note="What the Overview shows today, for comparison.">
              {l => (
                <Card>
                  <VStack gap={0}>
                    <HStack paddingBlockEnd={2}>
                      <Token
                        size="sm"
                        color={l === 'warning' ? 'orange' : 'red'}
                        icon={<ChipIcon icon={l === 'warning' ? WarningIcon : FlagIcon} />}
                        label={l === 'warning' ? 'Warning' : 'Critical'}
                      />
                    </HStack>
                    <Heading level={2}>{TITLE}</Heading>
                    <VStack paddingBlockStart={1}>
                      <Text color="secondary">{TEXT}</Text>
                    </VStack>
                    <HStack paddingBlockStart={4}>{actions()}</HStack>
                  </VStack>
                </Card>
              )}
            </Option>
          </VStack>
        </LayoutContent>
      }
    />
  );
}
