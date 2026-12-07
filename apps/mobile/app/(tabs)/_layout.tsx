import { Tabs } from 'expo-router';
import { View } from 'react-native';

import { AlertsConsentPrompt } from '@/components/ai/alerts-consent-prompt';
import { BillReminderSync } from '@/components/budget/bill-reminder-sync';
import { EveningSync } from '@/components/habit/evening-sync';
import { TabBar, TABS } from '@/components/nav/tab-bar';
import { TabGuideBar } from '@/components/onboarding/guide-bar';
import { SheetHost } from '@/components/ui/sheet/sheet-host';
import { touchedWhileMoment } from '@/lib/onboarding/guide-moment';

export default function TabLayout() {
  return (
    <View
      className="flex-1"
      onTouchEnd={touchedWhileMoment}
    >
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
      <TabGuideBar />
      <SheetHost layer="tabs" />
      <BillReminderSync />
      <EveningSync />
      <AlertsConsentPrompt />
    </View>
  );
}
