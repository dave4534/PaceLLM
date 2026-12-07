'use client';

import {useCallback, useState} from 'react';
import {HStack} from '@astryxdesign/core/HStack';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {FieldLabel} from '@astryxdesign/core/Field';

// A checkbox whose label has an info button 12 px after it (Dave, 2026-12-07). The info button is Astryx's own
// label tooltip, the same one every field's `labelTooltip` shows, so all info icons in the product match.
// Keep `info` to two lines (about 80 characters). Clicking the label still ticks the box.
export function CheckboxWithInfo({
  label,
  description,
  info,
  value,
  onChange,
}: {
  label: string;
  description?: string;
  info: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const [inputID, setInputID] = useState('');
  const ref = useCallback((el: HTMLInputElement | null) => setInputID(el?.id ?? ''), []);
  return (
    <HStack gap={2} vAlign="start">
      <CheckboxInput ref={ref} label={label} isLabelHidden value={value} onChange={v => onChange(v)} />
      {inputID && <FieldLabel label={label} inputID={inputID} labelTooltip={info} description={description} />}
    </HStack>
  );
}
