import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { formatMoney, parseMoneyInput } from '../domain/money';
import {
  EXCHANGE_RATES_TO_INR,
  computeFullNetWorth,
  convertMinorCurrency,
  detectSubscriptions,
  generateHtmlReport,
  generateLocalSuggestions,
  generatePrintableRecoveryKey,
} from '../domain/p2Features';
import { AssetKind, CurrencyCode, LoanInstallment, SyncDeltaBundle } from '../domain/types';
import { LANGUAGE_LABELS, Language } from '../i18n/translations';
import { useAppStore } from '../store/AppContext';
import { getCategoryIcon } from '../theme/icons';
import { CARD_SHADOW, RADII, SPACING, TYPOGRAPHY, ThemePalette } from '../theme/tokens';
import { GlassSurface } from './GlassSurface';

const SettingActionRow: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  label: string;
  subtitle?: string;
  palette: ThemePalette;
  onPress: () => void;
  isLast?: boolean;
}> = ({ icon, iconBg, label, subtitle, palette, onPress, isLast }) => (
  <Pressable
    onPress={onPress}
    style={[
      styles.actionRow,
      !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
    ]}
  >
    <View style={[styles.iconBadge, { backgroundColor: iconBg }]}>
      <Ionicons name={icon} size={17} color="#FFFFFF" />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={{ color: palette.text, fontSize: 14, fontWeight: '600' }}>{label}</Text>
      {subtitle ? (
        <Text style={{ color: palette.textMuted, fontSize: 11, marginTop: 1 }}>{subtitle}</Text>
      ) : null}
    </View>
    <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
  </Pressable>
);

export const AnalyticsExtras: React.FC<{ palette: ThemePalette }> = ({ palette }) => {
  const {
    settings,
    updateSettings,
    accounts,
    transactions,
    loans,
    loanInstallments,
    goals,
    assets,
    addGoal,
    contributeToGoal,
    deleteGoal,
    addAsset,
    deleteAsset,
  } = useAppStore();

  const [goalModal, setGoalModal] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');

  const [assetModal, setAssetModal] = useState(false);
  const [assetName, setAssetName] = useState('');
  const [assetKind, setAssetKind] = useState<AssetKind>('mutual_funds');
  const [assetVal, setAssetVal] = useState('');

  const installmentsByLoan = useMemo(() => {
    const map: Record<string, LoanInstallment[]> = {};
    for (const i of loanInstallments) {
      if (!map[i.loanId]) map[i.loanId] = [];
      map[i.loanId].push(i);
    }
    return map;
  }, [loanInstallments]);

  const fullNetWorth = useMemo(
    () => computeFullNetWorth(accounts, loans, installmentsByLoan, assets),
    [accounts, loans, installmentsByLoan, assets]
  );

  const subscriptions = useMemo(() => detectSubscriptions(transactions), [transactions]);
  const suggestions = useMemo(
    () => generateLocalSuggestions(transactions, loans, subscriptions),
    [transactions, loans, subscriptions]
  );

  const displayCurr = settings.displayCurrency || 'INR';
  const fmtDisp = (inrMinor: number) =>
    formatMoney(convertMinorCurrency(inrMinor, 'INR', displayCurr), displayCurr);

  return (
    <>
      {/* Fuller Net Worth + Multi-Currency Switcher */}
      <GlassSurface palette={palette} variant="card" style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            Full Net Worth (incl. Assets)
          </Text>
          <Pressable
            onPress={() => {
              const keys = Object.keys(EXCHANGE_RATES_TO_INR) as CurrencyCode[];
              const next = keys[(keys.indexOf(displayCurr) + 1) % keys.length];
              void updateSettings({ displayCurrency: next });
            }}
            style={[styles.pill, { backgroundColor: palette.primarySoft }]}
          >
            <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 12 }}>
              {displayCurr}
            </Text>
          </Pressable>
        </View>
        <Text style={{ color: palette.primary, fontSize: 24, fontWeight: '800', marginTop: 4 }}>
          {fmtDisp(fullNetWorth.totalNetWorthWithAssetsMinor)}
        </Text>
        <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 2 }}>
          Manual Assets: {fmtDisp(fullNetWorth.manualAssetsMinor)} · Liquid+Debt:{' '}
          {fmtDisp(fullNetWorth.netWorthMinor)}
        </Text>
      </GlassSurface>

      {/* On-Device Suggestions & Subscriptions */}
      {(suggestions.length > 0 || subscriptions.length > 0) && (
        <GlassSurface palette={palette} variant="card" style={styles.card}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            Smart Insights & Subscriptions
          </Text>
          {suggestions.map((s) => (
            <View key={s.id} style={[styles.tipBox, { backgroundColor: palette.surfaceAlt }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="bulb" size={15} color={palette.warning} />
                <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13, flex: 1 }}>
                  {s.title}
                </Text>
              </View>
              <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 2 }}>{s.detail}</Text>
            </View>
          ))}
          {subscriptions.map((sub, idx) => (
            <View key={`${sub.merchant}_${idx}`} style={styles.rowBetween}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="repeat" size={15} color={palette.primary} />
                <Text style={{ color: palette.text, fontSize: 13, fontWeight: '600' }}>
                  {sub.merchant} (~{sub.cadenceDays}d)
                </Text>
              </View>
              <Text style={{ color: palette.expense, fontSize: 13, fontWeight: '700' }}>
                {formatMoney(sub.amountMinor)}/mo
              </Text>
            </View>
          ))}
        </GlassSurface>
      )}

      {/* Savings Goals */}
      <GlassSurface palette={palette} variant="card" style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Savings Goals</Text>
          <Pressable onPress={() => setGoalModal(true)}>
            <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 13 }}>+ Goal</Text>
          </Pressable>
        </View>
        {goals.filter((g) => !g.isDeleted).length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 12 }}>No savings goals yet.</Text>
        ) : (
          goals
            .filter((g) => !g.isDeleted)
            .map((g) => {
              const pct =
                g.targetMinor > 0 ? Math.min(100, Math.round((g.savedMinor / g.targetMinor) * 100)) : 0;
              return (
                <View key={g.id} style={{ marginTop: 10 }}>
                  <View style={styles.rowBetween}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                      <Ionicons name="flag" size={15} color={palette.primary} />
                      <Text style={{ color: palette.text, fontWeight: '600', flex: 1 }}>
                        {g.name} ({pct}%)
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => void contributeToGoal(g.id, 100000)}
                      style={[styles.miniBtn, { backgroundColor: palette.primarySoft }]}
                    >
                      <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 11 }}>
                        + ₹1,000
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void deleteGoal(g.id)}
                      style={[styles.miniBtn, { backgroundColor: palette.expenseSoft }]}
                    >
                      <Text style={{ color: palette.expense, fontWeight: '700', fontSize: 11 }}>
                        Delete
                      </Text>
                    </Pressable>
                  </View>
                  <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                    {formatMoney(g.savedMinor)} / {formatMoney(g.targetMinor)}
                  </Text>
                </View>
              );
            })
        )}
      </GlassSurface>

      {/* Manual Assets */}
      <GlassSurface palette={palette} variant="card" style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Manual Assets</Text>
          <Pressable onPress={() => setAssetModal(true)}>
            <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 13 }}>+ Asset</Text>
          </Pressable>
        </View>
        {assets.filter((a) => !a.isDeleted).length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 12 }}>
            Add Mutual Funds, Gold, EPF/PPF, or Real Estate.
          </Text>
        ) : (
          assets
            .filter((a) => !a.isDeleted)
            .map((a) => (
              <View key={a.id} style={styles.rowBetween}>
                <Text style={{ color: palette.text, fontSize: 13, fontWeight: '600', flex: 1 }}>
                  {a.name} ({a.kind.replace('_', ' ')})
                </Text>
                <Text style={{ color: palette.income, fontWeight: '700' }}>
                  {formatMoney(a.valueMinor)}
                </Text>
                <Pressable onPress={() => void deleteAsset(a.id)} style={{ paddingLeft: 8 }}>
                  <Text style={{ color: palette.expense, fontSize: 12, fontWeight: '700' }}>
                    Delete
                  </Text>
                </Pressable>
              </View>
            ))
        )}
      </GlassSurface>

      {/* Goal & Asset Modals */}
      <Modal visible={goalModal} transparent animationType="fade" onRequestClose={() => setGoalModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>New Savings Goal</Text>
            <TextInput
              value={goalName}
              onChangeText={setGoalName}
              placeholder="Goal Name (e.g. Emergency Fund)"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <TextInput
              value={goalTarget}
              onChangeText={setGoalTarget}
              placeholder="Target Amount (₹)"
              keyboardType="decimal-pad"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setGoalModal(false)} style={{ padding: 10 }}>
                <Text style={{ color: palette.textMuted }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  const targetMinor = parseMoneyInput(goalTarget);
                  if (goalName.trim() && targetMinor) {
                    await addGoal({ name: goalName.trim(), emoji: '🎯', targetMinor });
                    setGoalName('');
                    setGoalTarget('');
                    setGoalModal(false);
                  }
                }}
                style={[styles.pill, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: '700' }}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={assetModal} transparent animationType="fade" onRequestClose={() => setAssetModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Add Manual Asset</Text>
            <TextInput
              value={assetName}
              onChangeText={setAssetName}
              placeholder="Asset Name (e.g. Nifty 50 Index Fund)"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              {(['mutual_funds', 'gold', 'epf_ppf', 'stocks', 'real_estate', 'vehicle'] as AssetKind[]).map((k) => (
                <Pressable
                  key={k}
                  onPress={() => setAssetKind(k)}
                  style={[
                    styles.pill,
                    { marginRight: 6, backgroundColor: assetKind === k ? palette.primary : palette.surfaceAlt },
                  ]}
                >
                  <Text style={{ color: assetKind === k ? palette.primaryText : palette.text }}>
                    {k.replace('_', ' ')}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput
              value={assetVal}
              onChangeText={setAssetVal}
              placeholder="Current Value (₹)"
              keyboardType="decimal-pad"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setAssetModal(false)} style={{ padding: 10 }}>
                <Text style={{ color: palette.textMuted }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  const valueMinor = parseMoneyInput(assetVal);
                  if (assetName.trim() && valueMinor) {
                    await addAsset({ name: assetName.trim(), kind: assetKind, valueMinor });
                    setAssetName('');
                    setAssetVal('');
                    setAssetModal(false);
                  }
                }}
                style={[styles.pill, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: '700' }}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

export const SettingsExtras: React.FC<{
  palette: ThemePalette;
  incomeMinor: number;
  spendingMinor: number;
}> = ({ palette, incomeMinor, spendingMinor }) => {
  const {
    settings,
    updateSettings,
    dedupeSecret,
    accounts,
    categories,
    loans,
    loanInstallments,
    assets,
    rules,
    addRule,
    toggleRule,
    deleteRule,
    exportSyncDelta,
    mergeSyncDelta,
  } = useAppStore();

  const [ruleModal, setRuleModal] = useState(false);
  const [rulePattern, setRulePattern] = useState('');
  const [ruleCatId, setRuleCatId] = useState('cat_food');
  const [ruleTags, setRuleTags] = useState('');

  const installmentsByLoan = useMemo(() => {
    const map: Record<string, LoanInstallment[]> = {};
    for (const i of loanInstallments) {
      if (!map[i.loanId]) map[i.loanId] = [];
      map[i.loanId].push(i);
    }
    return map;
  }, [loanInstallments]);

  const fullNetWorth = useMemo(
    () => computeFullNetWorth(accounts, loans, installmentsByLoan, assets),
    [accounts, loans, installmentsByLoan, assets]
  );

  const handleShareRecoveryKey = async () => {
    const key = generatePrintableRecoveryKey(dedupeSecret);
    await Share.share({
      title: 'Paisio Recovery Key',
      message: `Paisio Backup Recovery Key (keep offline & private):\n${key}`,
    });
  };

  const handleShareHtmlReport = async () => {
    const html = generateHtmlReport({
      title: 'Paisio Financial & Loan Statement',
      netWorthMinor: fullNetWorth.totalNetWorthWithAssetsMinor,
      incomeMinor,
      spendingMinor,
      loans,
    });
    const uri = `${FileSystem.cacheDirectory}paisio-report-${new Date().toISOString().slice(0, 10)}.html`;
    await FileSystem.writeAsStringAsync(uri, html, { encoding: 'utf8' });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri);
    } else {
      Alert.alert('Report Saved', uri);
    }
  };

  const handleExportSyncDelta = async () => {
    const bundle = exportSyncDelta();
    const uri = `${FileSystem.cacheDirectory}paisio-sync-delta.json`;
    await FileSystem.writeAsStringAsync(uri, JSON.stringify(bundle, null, 2), { encoding: 'utf8' });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri);
    }
  };

  const handleMergeSyncDelta = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'] });
    if (res.canceled || !res.assets?.[0]) return;
    const raw = await FileSystem.readAsStringAsync(res.assets[0].uri);
    try {
      const parsed = JSON.parse(raw) as SyncDeltaBundle;
      if (parsed.format !== 'paisio-sync-delta-v1') {
        Alert.alert('Invalid file', 'Not a Paisio sync delta bundle.');
        return;
      }
      await mergeSyncDelta(parsed);
      Alert.alert('Synced', 'Merged incoming device changes.');
    } catch {
      Alert.alert('Error', 'Could not parse sync delta bundle.');
    }
  };

  return (
    <>
      {/* Language Section */}
      <Text style={[styles.groupLabel, { color: palette.textMuted }]}>LANGUAGE</Text>
      <GlassSurface palette={palette} variant="card" style={styles.card}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {(Object.keys(LANGUAGE_LABELS) as Language[]).map((lang) => {
            const active = settings.language === lang;
            return (
              <Pressable
                key={lang}
                onPress={() => void updateSettings({ language: lang })}
                style={[
                  styles.pill,
                  {
                    marginRight: 8,
                    backgroundColor: active ? palette.primary : palette.surfaceAlt,
                  },
                ]}
              >
                <Text style={{ color: active ? palette.primaryText : palette.text, fontWeight: '700' }}>
                  {LANGUAGE_LABELS[lang]}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </GlassSurface>

      {/* Auto-Categorization Rules */}
      <Text style={[styles.groupLabel, { color: palette.textMuted }]}>AUTOMATION & RULES</Text>
      <GlassSurface palette={palette} variant="card" style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: palette.text, marginBottom: 0 }]}>
            Auto-Categorization Rules
          </Text>
          <Pressable onPress={() => setRuleModal(true)}>
            <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 13 }}>+ Add Rule</Text>
          </Pressable>
        </View>
        {rules.filter((r) => !r.isDeleted).length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 6 }}>
            Auto-categorize merchants (e.g. "swiggy" → Food & Dining).
          </Text>
        ) : (
          rules
            .filter((r) => !r.isDeleted)
            .map((r) => (
              <View key={r.id} style={[styles.rowBetween, { marginTop: 8 }]}>
                <Text style={{ color: palette.text, fontSize: 13, flex: 1 }}>
                  "{r.matchPattern}" →{' '}
                  {categories.find((c) => c.id === r.assignCategoryId)?.name ?? r.assignCategoryId}
                </Text>
                <Switch value={r.isActive} onValueChange={() => void toggleRule(r.id)} />
                <Pressable onPress={() => void deleteRule(r.id)} style={{ paddingLeft: 6 }}>
                  <Text style={{ color: palette.expense, fontSize: 12, fontWeight: '700' }}>
                    Delete
                  </Text>
                </Pressable>
              </View>
            ))
        )}
      </GlassSurface>

      {/* Reports, Recovery & Device Sync */}
      <Text style={[styles.groupLabel, { color: palette.textMuted }]}>
        REPORTS, RECOVERY & SYNC
      </Text>
      <GlassSurface palette={palette} variant="card" style={[styles.card, { paddingVertical: 4 }]}>
        <SettingActionRow
          icon="key"
          iconBg="#D97706"
          label="Printable Backup Recovery Key"
          subtitle="Keep offline in a safe place"
          palette={palette}
          onPress={handleShareRecoveryKey}
        />
        <SettingActionRow
          icon="print"
          iconBg="#059669"
          label="HTML Statement & Loan Report"
          subtitle="Share or print full summary"
          palette={palette}
          onPress={handleShareHtmlReport}
        />
        <SettingActionRow
          icon="sync"
          iconBg="#2563EB"
          label="Export Sync Delta Bundle"
          subtitle="Transfer changes to another device"
          palette={palette}
          onPress={handleExportSyncDelta}
        />
        <SettingActionRow
          icon="cloud-download"
          iconBg="#7C3AED"
          label="Merge Sync Delta Bundle"
          subtitle="Import changes from another device"
          palette={palette}
          onPress={handleMergeSyncDelta}
          isLast
        />
      </GlassSurface>

      {/* Rule & Capture Test Modals */}
      <Modal visible={ruleModal} transparent animationType="fade" onRequestClose={() => setRuleModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>New Auto-Rule</Text>
            <TextInput
              value={rulePattern}
              onChangeText={setRulePattern}
              placeholder="Merchant keyword (e.g. swiggy)"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              {categories.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => setRuleCatId(c.id)}
                  style={[
                    styles.pill,
                    { marginRight: 6, backgroundColor: ruleCatId === c.id ? palette.primary : palette.surfaceAlt },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Ionicons
                      name={getCategoryIcon(c.id)}
                      size={13}
                      color={ruleCatId === c.id ? palette.primaryText : c.color}
                    />
                    <Text style={{ color: ruleCatId === c.id ? palette.primaryText : palette.text }}>
                      {c.name}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput
              value={ruleTags}
              onChangeText={setRuleTags}
              placeholder="Auto tags (comma separated)"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setRuleModal(false)} style={{ padding: 10 }}>
                <Text style={{ color: palette.textMuted }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  if (rulePattern.trim()) {
                    await addRule({
                      name: rulePattern.trim(),
                      matchPattern: rulePattern.trim(),
                      assignCategoryId: ruleCatId,
                      assignTags: ruleTags.split(',').map((s) => s.trim()).filter(Boolean),
                    });
                    setRulePattern('');
                    setRuleTags('');
                    setRuleModal(false);
                  }
                }}
                style={[styles.pill, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: '700' }}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

    </>
  );
};

const styles = StyleSheet.create({
  groupLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 6,
    marginTop: 6,
    marginLeft: 4,
  },
  card: {
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    ...CARD_SHADOW,
  },
  sectionTitle: { ...TYPOGRAPHY.sectionTitle, marginBottom: SPACING.sm },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.xs,
    gap: SPACING.sm,
  },
  pill: { borderRadius: RADII.sm, paddingHorizontal: SPACING.md, paddingVertical: 7 },
  miniBtn: { borderRadius: RADII.sm, paddingHorizontal: 10, paddingVertical: 6 },
  tipBox: { borderRadius: RADII.md, padding: SPACING.md, marginBottom: SPACING.sm },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    gap: SPACING.md,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: SPACING.xl },
  modalCard: { borderRadius: RADII.xl, padding: SPACING.xl, ...CARD_SHADOW },
  input: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
    marginBottom: SPACING.md,
  },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: SPACING.sm, marginTop: SPACING.xs },
});
