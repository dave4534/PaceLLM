'use client';

import type {ReactNode} from 'react';
import {LayoutHeader} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Breadcrumbs, BreadcrumbItem} from '@astryxdesign/core/Breadcrumbs';

// A budget's or a person's details open in place of the list, so Pace Assistant stays in view
// and usable beside them (an overlay panel would cover it).
export function DetailHeader({
  title,
  subtitle,
  startContent,
  onClose,
}: {
  title: string;
  subtitle: string;
  startContent: ReactNode;
  onClose: () => void;
}) {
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
