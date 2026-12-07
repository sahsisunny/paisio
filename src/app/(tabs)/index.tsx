import React from 'react';
import { TabScreenShell } from '../../components/TabScreenShell';
import { useT } from '../../i18n/translations';
import { HomeScreen } from '../../screens/HomeScreen';
import { useAppStore } from '../../store/AppContext';

export default function HomeTab() {
  const { settings } = useAppStore();
  const t = useT(settings.language);
  return (
    <TabScreenShell title={t.appName}>
      <HomeScreen />
    </TabScreenShell>
  );
}

