import React from 'react';
import { TabScreenShell } from '../../components/TabScreenShell';
import { useT } from '../../i18n/translations';
import { LedgerScreen } from '../../screens/LedgerScreen';
import { useAppStore } from '../../store/AppContext';

export default function LedgerTab() {
  const { settings } = useAppStore();
  const t = useT(settings.language);
  return (
    <TabScreenShell title={t.ledger.title}>
      <LedgerScreen />
    </TabScreenShell>
  );
}

