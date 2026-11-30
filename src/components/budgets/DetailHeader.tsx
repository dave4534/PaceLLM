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
import {CloseIcon} from '../icons';
import {Breadcrumbs, BreadcrumbItem} from '@astryxdesign/core/Breadcrumbs';

// A budget's details open in place of the list ("page"). A person's details open in a side panel
// over the list ("panel"), which gets a close button in place of the breadcrumbs.
export function DetailHeader({
  title,
  subtitle,
  startContent,
  onClose,
  variant = 'page',
}: {
  title: string;
  subtitle: string;
  startContent: ReactNode;
  onClose: () => void;
  variant?: 'page' | 'panel';
}) {
  if (variant === 'panel') {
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
          <IconButton label="Close" variant="ghost" icon={<Icon icon={CloseIcon} />} onClick={onClose} />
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
