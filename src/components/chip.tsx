'use client';

// Every chip (Astryx Token) with an icon uses this, so the icon fits the chip.
// Astryx draws a Token's icon at 20 px by default, as tall as a small chip. 12 px matches its 12 px text.
import type {ComponentType, SVGProps} from 'react';
import {Icon} from '@astryxdesign/core/Icon';

export function ChipIcon({icon}: {icon: ComponentType<SVGProps<SVGSVGElement>>}) {
  return <Icon icon={icon} size="xsm" />;
}
