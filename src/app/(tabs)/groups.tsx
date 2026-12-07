import React from 'react';
import { TabScreenShell } from '../../components/TabScreenShell';
import { useT } from '../../i18n/translations';
import { GroupsScreen } from '../../screens/GroupsScreen';
import { useAppStore } from '../../store/AppContext';

export default function GroupsTab() {
  const { settings } = useAppStore();
  const t = useT(settings.language);
  return (
    <TabScreenShell title={t.groups.title}>
      <GroupsScreen />
    </TabScreenShell>
  );
}

