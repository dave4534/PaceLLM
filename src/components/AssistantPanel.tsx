'use client';

import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {SparkleIcon} from './icons';

// Frame only for now. The live chat (AI Chat Kit behaviour, Astryx Chat parts) lands next.
export function AssistantPanel() {
  return (
    <VStack gap={4} padding={4} height="100%">
      <HStack gap={2} vAlign="center">
        <Icon icon={SparkleIcon} color="accent" />
        <Heading level={2}>Pace Assistant</Heading>
      </HStack>
      <EmptyState
        isCompact
        title="Chat is being connected"
        description="Soon you can ask about budgets and people here, and Pace Assistant will work the screen for you."
      />
    </VStack>
  );
}
