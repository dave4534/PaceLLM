'use client';

// Every chip (Astryx Token) with an icon uses this, so the icon fits the chip.
// Chips use 14 px text (Dave, 2026-12-01), so the icon is 16 px: its drawn shape is about 13 px,
// close to the 10 px capitals, the usual pairing for 14 px text.
import type {ComponentType, SVGProps} from 'react';
import {Icon} from '@astryxdesign/core/Icon';

export function ChipIcon({icon}: {icon: ComponentType<SVGProps<SVGSVGElement>>}) {
  return <Icon icon={icon} size="sm" />;
}
