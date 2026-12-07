'use client';

import {type MouseEvent, type ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import {AppShell} from '@astryxdesign/core/AppShell';
import {
  SideNav,
  SideNavItem,
  SideNavSection,
} from '@astryxdesign/core/SideNav';
import {Layout, LayoutPanel} from '@astryxdesign/core/Layout';
import {HStack} from '@astryxdesign/core/HStack';
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {Link} from '@astryxdesign/core/Link';
import {PaceLogo} from './PaceLogo';
import {HeaderSearch} from './budgets/HeaderSearch';
import {AssistantPanel} from './AssistantPanel';
import {AssistantProvider} from '@/assistant/store';
import {IconButton} from '@astryxdesign/core/IconButton';
import {useUi} from '@/lib/ui';
import {Badge} from '@astryxdesign/core/Badge';
import {openRequests} from '@/lib/data';
import {ResizeHandle, useResizable} from '@astryxdesign/core/Resizable';
import {nav, AssistantIcon} from './icons';
import {AssistantDock, useAssistantDock} from '@/lib/assistant-dock';
import {useScrollbarsWhileScrolling} from '@/lib/scrollbars';
import {EntityAvatar} from '@/components/EntityAvatar';
import {WalkthroughHost} from '@/components/walkthrough/WalkthroughHost';

// Menu names follow the wireframes. Overview, Budgets, Requests and Users & groups open (Requests and
// Users & groups added 2026-12-06, from Eyal K's feedback); the rest show a hover state and do nothing (Dave's call).
const noop = () => {};

// The logo reloads the whole site on the Overview (Dave, 2026-12-02), like a browser refresh, so every page
// starts fresh and the logo intro plays. Cmd or Ctrl click still opens it in a new tab.
function reloadHome(e: MouseEvent) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault();
  window.location.assign('/');
}

export function Shell({children}: {children: ReactNode}) {
  return (
    <AssistantDock>
      <ShellFrame>{children}</ShellFrame>
    </AssistantDock>
  );
}

function ShellFrame({children}: {children: ReactNode}) {
  const path = usePathname();
  const ui = useUi();
  const onBudgets = path.startsWith('/budgets');
  const onRequests = path.startsWith('/requests');
  const onPeople = path.startsWith('/people');
  const onOverview = path === '/';
  // Requests still waiting for Alex, the same count as the Needs review tab and the Overview card.
  const waiting = openRequests.filter(r => !ui.decided.includes(r.id)).length;
  const dock = useAssistantDock();
  useScrollbarsWhileScrolling();
  const assistantSize = useResizable({defaultSize: 340, minSize: 300, maxSize: 560, autoSaveId: 'pace-assistant'});
  // The end-user view is another tool's screen: no admin menu and no assistant.
  if (path.startsWith('/blocked')) return <>{children}</>;

  return (
    <AssistantProvider>
    <AppShell
      variant="wash"
      sideNav={
        <SideNav
          header={
            // The full logo (Dave, 2026-12-01), 22 px tall (80% of the first 28); its top lines up with the top of the page header buttons (24 px down), linking to the Overview.
            // Search sits under the logo (Dave, 2026-12-07): 20 px below it and 16 px above the first section.
            // The nav adds 20 px of its own above the first section label; pulling up 4 px leaves the 16 px Dave asked for.
            <VStack gap={5} paddingBlockStart={4} style={{marginBlockEnd: 'calc(-1 * var(--spacing-1))'}}>
              <HStack paddingInline={2} vAlign="center">
                <Link href="/" label="PaceLLM, reload on Overview" color="primary" onClick={reloadHome}>
                  <PaceLogo height={22} width={113} />
                </Link>
              </HStack>
              <HeaderSearch />
            </VStack>
          }
          footer={
            <VStack gap={2}>
              <SideNavItem label="Settings" icon={<Icon icon={nav.settings.icon} />} selectedIcon={<Icon icon={nav.settings.selected} />} onClick={noop} />
              <HStack gap={2} vAlign="center" paddingInline={2}>
                <EntityAvatar id="p_alex" name="Alex Rivera" />
                <VStack gap={0}>
                  <Text type="label">Alex Rivera</Text>
                  <Text type="supporting" color="secondary">
                    Admin
                  </Text>
                </VStack>
              </HStack>
            </VStack>
          }>
          {/* Grouped by what the admin does there (Dave, 2026-12-07): spend, then the gateway's own setup. */}
          <SideNavSection title="Spend">
            <SideNavItem label="Overview" href="/" isSelected={onOverview} onClick={ui.closePanels} icon={<Icon icon={nav.overview.icon} />} selectedIcon={<Icon icon={nav.overview.selected} />} />
            <SideNavItem label="Budgets" href="/budgets" isSelected={onBudgets} icon={<Icon icon={nav.budgets.icon} />} selectedIcon={<Icon icon={nav.budgets.selected} />} onClick={ui.closePanels} />
            <SideNavItem
              label="Requests"
              href="/requests"
              isSelected={onRequests}
              icon={<Icon icon={nav.requests.icon} />}
              selectedIcon={<Icon icon={nav.requests.selected} />}
              endContent={waiting > 0 ? <Badge label={waiting} /> : undefined}
              onClick={ui.closePanels}
            />
            <SideNavItem label="Users & groups" href="/people" isSelected={onPeople} icon={<Icon icon={nav.people.icon} />} selectedIcon={<Icon icon={nav.people.selected} />} onClick={ui.closePanels} />
          </SideNavSection>
          <SideNavSection title="Configure">
            <SideNavItem label="Models" icon={<Icon icon={nav.models.icon} />} selectedIcon={<Icon icon={nav.models.selected} />} onClick={noop} />
            <SideNavItem label="Providers" icon={<Icon icon={nav.providers.icon} />} selectedIcon={<Icon icon={nav.providers.selected} />} onClick={noop} />
            <SideNavItem label="Logs" icon={<Icon icon={nav.logs.icon} />} selectedIcon={<Icon icon={nav.logs.selected} />} onClick={noop} />
            <SideNavItem label="API keys" icon={<Icon icon={nav.keys.icon} />} selectedIcon={<Icon icon={nav.keys.selected} />} onClick={noop} />
          </SideNavSection>
        </SideNav>
      }>
      <Layout
        content={children}
        // The complementary role also tells the assistant's screen tools to leave its own panel alone.
        end={
          dock.isOpen ? (
            <>
              {/* Drag the line to the left of the panel to resize it (Dave, 2026-12-01). The handle draws the divider. */}
              <ResizeHandle resizable={assistantSize} isReversed hasDivider isAlwaysVisible={false} label="Resize Pace Assistant" />
              <LayoutPanel
                label="Pace Assistant"
                role="complementary"
                resizable={assistantSize}
                padding={0}
                isScrollable={false}>
                <AssistantPanel onClose={dock.close} />
              </LayoutPanel>
            </>
          ) : (
            <LayoutPanel label="Pace Assistant" role="complementary" width={56} hasDivider padding={2} isScrollable={false}>
              <IconButton
                variant="ghost"
                label="Open Pace Assistant"
                tooltip="Open Pace Assistant"
                icon={<Icon icon={AssistantIcon} color="accent" />}
                onClick={dock.open}
              />
            </LayoutPanel>
          )
        }
      />
    </AppShell>
    <WalkthroughHost openAssistant={dock.open} />
    </AssistantProvider>
  );
}
