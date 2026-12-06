import { Tabs } from 'expo-router';

import { AlertsConsentPrompt } from '@/components/ai/alerts-consent-prompt';
import { BillReminderSync } from '@/components/budget/bill-reminder-sync';
import { EveningSync } from '@/components/habit/evening-sync';
import { CustomiseDrawer } from '@/components/home/customise-drawer';
import { TabBar, TABS } from '@/components/nav/tab-bar';
import { SheetHost } from '@/components/ui/sheet/sheet-host';

export default function TabLayout() {
  return (
    <>
      <Tabs
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          transitionSpec: {
            animation: 'timing',
            config: { duration: 150 },
          },
        }}
      >
        {TABS.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{ title: tab.title }}
          />
        ))}
      </Tabs>
      <CustomiseDrawer />
      <SheetHost layer="tabs" />
      <BillReminderSync />
      <EveningSync />
      <AlertsConsentPrompt />
    </>
  );
}
