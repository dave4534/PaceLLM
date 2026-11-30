'use client';

import {useEffect, useRef, type ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import {AppShell} from '@astryxdesign/core/AppShell';
import {
  SideNav,
  SideNavHeading,
  SideNavItem,
  SideNavSection,
} from '@astryxdesign/core/SideNav';
import {Layout, LayoutPanel} from '@astryxdesign/core/Layout';
import {Avatar} from '@astryxdesign/core/Avatar';
import {HStack} from '@astryxdesign/core/HStack';
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {AssistantPanel} from './AssistantPanel';
import {AssistantProvider} from '@/assistant/store';
import {
  OverviewIcon,
  BudgetsIcon,
  ModelsIcon,
  ProvidersIcon,
  LogsIcon,
  PeopleIcon,
  KeyIcon,
  SettingsIcon,
} from './icons';

// Menu names follow the wireframes. Only Overview and Budgets open;
// the rest show a hover state and do nothing (Dave's call).
const noop = () => {};

export function Shell({children}: {children: ReactNode}) {
  const path = usePathname();
  const onBudgets = path.startsWith('/budgets');
  // The assistant's own panel is marked so its screen tools never read or press it.
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.setAttribute('data-assistant-panel', '');
  }, []);

  return (
    <AssistantProvider>
    <AppShell
      variant="wash"
      sideNav={
        <SideNav
          header={<SideNavHeading heading="PaceLLM" />}
          footer={
            <VStack gap={2}>
              <SideNavItem label="Settings" icon={<Icon icon={SettingsIcon} />} onClick={noop} />
              <HStack gap={2} vAlign="center" paddingInline={2}>
                <Avatar name="Alex Rivera" size="sm" tooltip={false} />
                <VStack gap={0}>
                  <Text type="label">Alex Rivera</Text>
                  <Text type="supporting" color="secondary">
                    Admin
                  </Text>
                </VStack>
              </HStack>
            </VStack>
          }>
          <SideNavSection title="Gateway">
            <SideNavItem label="Overview" href="/" isSelected={!onBudgets} icon={<Icon icon={OverviewIcon} />} />
            <SideNavItem label="Budgets" href="/budgets" isSelected={onBudgets} icon={<Icon icon={BudgetsIcon} />} />
            <SideNavItem label="Models" icon={<Icon icon={ModelsIcon} />} onClick={noop} />
            <SideNavItem label="Providers" icon={<Icon icon={ProvidersIcon} />} onClick={noop} />
            <SideNavItem label="Logs" icon={<Icon icon={LogsIcon} />} onClick={noop} />
          </SideNavSection>
          <SideNavSection title="Access">
            <SideNavItem label="People & groups" icon={<Icon icon={PeopleIcon} />} onClick={noop} />
            <SideNavItem label="API keys" icon={<Icon icon={KeyIcon} />} onClick={noop} />
          </SideNavSection>
        </SideNav>
      }>
      <Layout
        content={children}
        end={
          <LayoutPanel ref={panel} label="Pace Assistant" role="complementary" width={380} hasDivider padding={0} isScrollable={false}>
            <AssistantPanel />
          </LayoutPanel>
        }
      />
    </AppShell>
    </AssistantProvider>
  );
}
