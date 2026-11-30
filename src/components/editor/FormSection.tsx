'use client';

import type {ComponentType, ReactNode, SVGProps} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';

// One part of a form: a white card with a title, one line on what it is for, then its fields.
// Every form in the product is built from these, so each part is easy to find when scanning.
export function FormSection({
  title,
  description,
  icon,
  action,
  height,
  children,
}: {
  title: string;
  description: string;
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  action?: ReactNode; // sits at the far right of the title
  height?: number | string;
  children: ReactNode;
}) {
  return (
    <Card height={height}>
      <VStack gap={5}>
        <HStack hAlign="between" vAlign="start" gap={3}>
          <VStack gap={0.5}>
            <HStack gap={2} vAlign="center">
              {icon && <Icon icon={icon} color="accent" />}
              <Heading level={2}>{title}</Heading>
            </HStack>
            <Text color="secondary">{description}</Text>
          </VStack>
          {action}
        </HStack>
        {/* Rows inside a section sit 32 px apart, so each control reads as its own row. */}
        <VStack gap={8}>{children}</VStack>
      </VStack>
    </Card>
  );
}
