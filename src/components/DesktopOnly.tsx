'use client';

// Shown instead of the app on phones and tablets (Dave, 2026-12-25): any screen under 1200 px wide.
// CSS (globals.css, .pace-desktop-only) swaps the two, so there is no flash before React loads, and
// widening the window brings the app back exactly as it was.
import {Center} from '@astryxdesign/core/Center';
import {VStack} from '@astryxdesign/core/VStack';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {useIsTooSmall} from '@/lib/narrow';
import {AssistantFlower} from './AssistantFlower';
import {PaceLogo} from './PaceLogo';
import {BackIcon} from './icons';

const PORTFOLIO_URL = 'https://daveorian.com';

export function DesktopOnly() {
  // The flower is animated, so it only exists while this screen shows.
  const isShown = useIsTooSmall();
  return (
    <VStack className="pace-desktop-only" role="main">
      <Center axis="horizontal" paddingBlockStart={8}>
        <PaceLogo height={22} width={113} />
      </Center>
      <Center padding={6} style={{flex: 1}}>
        <EmptyState
          headingLevel={1}
          icon={
            isShown ? (
              <VStack className="pace-desktop-only-flower">
                <AssistantFlower width={200} />
              </VStack>
            ) : undefined
          }
          title="PaceLLM is optimized for desktop"
          description="To try it, open it on a computer."
          actions={<Button size="lg" variant="primary" label="Back to portfolio" icon={<Icon icon={BackIcon} />} href={PORTFOLIO_URL} />}
        />
      </Center>
    </VStack>
  );
}
