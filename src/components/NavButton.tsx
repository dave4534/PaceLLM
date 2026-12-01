'use client';

// A button that opens another page (Dave, 2026-12-01). Opening Edit budget can take a moment, so while the
// page loads a small spinner fades in to the button's right. Same props as Astryx's Button, plus `href`.
import {useTransition, type ComponentProps} from 'react';
import {useRouter} from 'next/navigation';
import {Button} from '@astryxdesign/core/Button';
import {HStack} from '@astryxdesign/core/HStack';
import {Spinner} from '@astryxdesign/core/Spinner';

export function NavButton({href, ...button}: Omit<ComponentProps<typeof Button>, 'onClick'> & {href: string}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  return (
    <HStack gap={2} vAlign="center">
      <Button {...button} onClick={() => !isPending && startTransition(() => router.push(href))} />
      {isPending && (
        <HStack className="pace-spin-in" vAlign="center">
          <Spinner size="md" aria-label={`Opening ${String(button.label)}`} />
        </HStack>
      )}
    </HStack>
  );
}
