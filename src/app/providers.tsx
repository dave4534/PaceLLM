'use client';

import Link from 'next/link';
import type {ReactNode} from 'react';
import {Theme} from '@astryxdesign/core/theme';
import {LinkProvider} from '@astryxdesign/core/Link';
import {themes, defaultThemeSlug} from '@/astryx-themes';
import {BudgetStore} from '@/lib/store';
import {UiStore} from '@/lib/ui';
import {AgentRulesStore} from '@/lib/agent-rules';

export function Providers({children}: {children: ReactNode}) {
  return (
    <Theme theme={themes[defaultThemeSlug]} mode="light">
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
