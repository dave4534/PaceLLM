'use client';

import Link from 'next/link';
import type {ReactNode} from 'react';
import {Theme} from '@astryxdesign/core/theme';
import {LinkProvider} from '@astryxdesign/core/Link';
import '@/astryx-themes';
// Spot test branch (Dave, 2026-12-04): the Radix Slate Dark preset. main keeps the light Pace theme.
import {slateDarkTheme} from '../../themes/slate-dark/slate-dark.theme';
import {BudgetStore} from '@/lib/store';
import {UiStore} from '@/lib/ui';
import {AgentRulesStore} from '@/lib/agent-rules';

export function Providers({children}: {children: ReactNode}) {
  return (
    <Theme theme={slateDarkTheme} mode="dark">
      <LinkProvider component={Link}>
        <BudgetStore>
          <AgentRulesStore>
            <UiStore>{children}</UiStore>
          </AgentRulesStore>
        </BudgetStore>
      </LinkProvider>
    </Theme>
  );
}
