'use client';

import type {ReactNode} from 'react';
import {LayoutHeader} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Icon} from '@astryxdesign/core/Icon';
import {BackIcon, CloseIcon} from '../icons';
import {useUi} from '@/lib/ui';
import {Breadcrumbs, BreadcrumbItem} from '@astryxdesign/core/Breadcrumbs';

// A budget's or a person's details open in a side panel over the list ("panel"), with a close
// button. The "page" form, with breadcrumbs, is kept for a full-page view.
export function DetailHeader({
  title,
  subtitle,
  startContent,
  onClose,
  action,
  variant = 'page',
}: {
  title: string;
  subtitle: string;
  startContent: ReactNode;
  // A button on the right, 32 px left of the close button (Dave, 2026-12-01).
  action?: ReactNode;
  onClose: () => void;
  variant?: 'page' | 'panel';
}) {
  const ui = useUi();
  if (variant === 'panel') {
    // Back, when this panel was opened from another one (Dave, 2026-12-01): left of View profile on a
    // person, left of the close button on a budget.
    const back = ui.canGoBack ? <Button label="Back" icon={<Icon icon={BackIcon} />} onClick={ui.goBack} /> : null;
    return (
      <LayoutHeader padding={5} paddingBlockEnd={4} hasDivider>
        <HStack hAlign="between" vAlign="start" gap={4}>
          <HStack gap={3} vAlign="center">
            {startContent}
            <VStack gap={1}>
              <Heading level={1}>{title}</Heading>
              <Text color="secondary">{subtitle}</Text>
            </VStack>
          </HStack>
          <HStack gap={8} vAlign="center">
            {(back || action) && (
              <HStack gap={2} vAlign="center">
                {back}
                {action}
              </HStack>
            )}
            <IconButton label="Close" variant="ghost" icon={<Icon icon={CloseIcon} />} onClick={onClose} />
          </HStack>
        </HStack>
      </LayoutHeader>
    );
  }
  return (
    <LayoutHeader padding={6} paddingBlockEnd={4} hasDivider>
      <VStack gap={3}>
        <Breadcrumbs>
          <BreadcrumbItem onClick={onClose}>Budgets</BreadcrumbItem>
          <BreadcrumbItem isCurrent>{title}</BreadcrumbItem>
        </Breadcrumbs>
        <HStack hAlign="between" vAlign="center" gap={4} wrap="wrap">
          <HStack gap={3} vAlign="center">
            {startContent}
            <VStack gap={1}>
              <Heading level={1}>{title}</Heading>
              <Text color="secondary">{subtitle}</Text>
            </VStack>
          </HStack>
          <Button label="Back to budgets" onClick={onClose} />
        </HStack>
      </VStack>
    </LayoutHeader>
  );
}
