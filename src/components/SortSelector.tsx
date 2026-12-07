'use client';

import {Selector} from '@astryxdesign/core/Selector';
import {Icon} from '@astryxdesign/core/Icon';
import {sortOptions, type SortList} from '@/lib/sorts';
import {useUi} from '@/lib/ui';
import {SortIcon} from './icons';

// The sort control at the top right of the Budgets, Users and Groups lists (Dave, 2026-12-06).
// An Astryx Selector with a sort icon; the order lives in the UI store so Pace Assistant can change it too.
export function SortSelector({list}: {list: SortList}) {
  const {sorts, setSort} = useUi();
  return (
    <Selector
      label="Sort by"
      isLabelHidden
      variant="secondary"
      width="max-content"
      startIcon={<Icon icon={SortIcon} />}
      renderValue={o => o.label}
      options={sortOptions[list]}
      value={sorts[list]}
      onChange={v => v && setSort(list, v)}
    />
  );
}
