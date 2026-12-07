import React from 'react';
import { TabScreenShell } from '../../components/TabScreenShell';
import { useT } from '../../i18n/translations';
import { InsightsScreen } from '../../screens/InsightsScreen';
import { useAppStore } from '../../store/AppContext';

export default function InsightsTab() {
  const { settings } = useAppStore();
  const t = useT(settings.language);
  return (
    <TabScreenShell title={t.insights.title}>
      <InsightsScreen />
    </TabScreenShell>
  );
}

