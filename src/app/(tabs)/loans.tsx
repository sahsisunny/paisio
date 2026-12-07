import React from 'react';
import { TabScreenShell } from '../../components/TabScreenShell';
import { useT } from '../../i18n/translations';
import { LoansScreen } from '../../screens/LoansScreen';
import { useAppStore } from '../../store/AppContext';

export default function LoansTab() {
  const { settings } = useAppStore();
  const t = useT(settings.language);
  return (
    <TabScreenShell title={t.loans.title}>
      <LoansScreen />
    </TabScreenShell>
  );
}

