import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Sharing from 'expo-sharing';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ExplainModal } from '../components/ExplainModal';
import { GlassSurface } from '../components/GlassSurface';
import { AnalyticsExtras, SettingsExtras } from '../components/P1P3InsightsBlocks';
import {
  EncryptedBackupEnvelope,
  PaisioBackupPayload,
  decryptBackup,
  encryptBackup,
  exportTransactionsToCsv,
  parseCsvImport,
} from '../domain/backup';
import {
  computeBudgetStatuses,
  computeCashFlow,
  computeCategoryBreakdown,
} from '../domain/insights';
import { formatMoney, parseMoneyInput } from '../domain/money';
import { Account, AccountType, Transaction } from '../domain/types';
import { useT } from '../i18n/translations';
import { savePin } from '../storage/secure';
import { useAppStore } from '../store/AppContext';
import { getAccountIcon, getCategoryIcon } from '../theme/icons';
import { CARD_SHADOW, RADII, SPACING, TYPOGRAPHY, useThemePalette } from '../theme/tokens';

export const InsightsScreen: React.FC = () => {
  const {
    settings,
    updateSettings,
    accounts,
    categories,
    transactions,
    groups,
    groupExpenses,
    budgets,
    addAccount,
    updateAccount,
    deleteAccount,
    addBudget,
    deleteBudget,
    buildBackupPayload,
    restoreBackupPayload,
    importTransactionsBatch,
  } = useAppStore();

  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);
  const [sectionTab, setSectionTab] = useState<'analytics' | 'settings'>('analytics');

  const monthPrefix = new Date().toISOString().slice(0, 7);
  const startMonth = `${monthPrefix}-01`;
  const endMonth = `${monthPrefix}-31`;

  const cashFlow = useMemo(
    () => computeCashFlow(transactions, startMonth, endMonth),
    [transactions, startMonth, endMonth]
  );

  const catBreakdown = useMemo(
    () =>
      computeCategoryBreakdown(
        transactions,
        categories,
        groups,
        groupExpenses,
        startMonth,
        endMonth,
        settings.groupAnalyticsMode
      ),
    [transactions, categories, groups, groupExpenses, startMonth, endMonth, settings.groupAnalyticsMode]
  );

  const budgetStatuses = useMemo(
    () => computeBudgetStatuses(budgets, transactions, categories, monthPrefix),
    [budgets, transactions, categories, monthPrefix]
  );

  const [explainState, setExplainState] = useState<{
    visible: boolean;
    title: string;
    totalMinor: number;
    rule: string;
    txs: Transaction[];
  }>({ visible: false, title: '', totalMinor: 0, rule: '', txs: [] });

  // Modals
  const [passphraseModal, setPassphraseModal] = useState<{
    mode: 'export' | 'restore';
    rawEnvelope?: EncryptedBackupEnvelope;
  } | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [pinModal, setPinModal] = useState(false);
  const [pinValue, setPinValue] = useState('');
  const [budgetModal, setBudgetModal] = useState(false);
  const [budgetCatId, setBudgetCatId] = useState('cat_food');
  const [budgetLimit, setBudgetLimit] = useState('10000');
  const [accModal, setAccModal] = useState(false);
  const [editingAcc, setEditingAcc] = useState<Account | null>(null);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('bank');
  const [accBalance, setAccBalance] = useState('0');

  const shareTextFile = async (filename: string, content: string) => {
    const uri = `${FileSystem.cacheDirectory}${filename}`;
    await FileSystem.writeAsStringAsync(uri, content, { encoding: 'utf8' });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri);
    } else {
      Alert.alert('Saved', `Exported to ${uri}`);
    }
  };

  const handleExportEncrypted = async () => {
    if (passphrase.length < 4) {
      Alert.alert('Passphrase too short', 'Enter at least 4 characters.');
      return;
    }
    const payload = buildBackupPayload(true);
    const encrypted = encryptBackup(payload, passphrase);
    await shareTextFile(
      `paisio-backup-${new Date().toISOString().slice(0, 10)}.paisio`,
      JSON.stringify(encrypted)
    );
    await updateSettings({ lastBackupAt: new Date().toISOString() });
    setPassphrase('');
    setPassphraseModal(null);
  };

  const handleExportJson = async () => {
    const payload = buildBackupPayload(true);
    await shareTextFile(
      `paisio-export-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(payload, null, 2)
    );
    await updateSettings({ lastBackupAt: new Date().toISOString() });
  };

  const handleExportCsv = async () => {
    const csv = exportTransactionsToCsv(transactions);
    await shareTextFile(`paisio-ledger-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  const handleImportCsv = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/plain', '*/*'] });
    if (res.canceled || !res.assets?.[0]) return;
    const text = await FileSystem.readAsStringAsync(res.assets[0].uri);
    const defaultAcc = accounts[0]?.id ?? '';
    const preview = parseCsvImport(text, defaultAcc);
    Alert.alert(
      'CSV Import Preview',
      `Found ${preview.validTransactions.length} valid rows (${preview.skippedRows} skipped). Import now?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Import',
          onPress: async () => {
            const count = await importTransactionsBatch(preview.validTransactions);
            Alert.alert('Imported', `${count} transactions added.`);
          },
        },
      ]
    );
  };

  const handlePickRestoreFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ['*/*'] });
    if (res.canceled || !res.assets?.[0]) return;
    const raw = await FileSystem.readAsStringAsync(res.assets[0].uri);
    try {
      const parsed = JSON.parse(raw);
      if (parsed.format === 'paisio-encrypted-v1') {
        setPassphraseModal({ mode: 'restore', rawEnvelope: parsed });
      } else if (parsed.app === 'paisio') {
        await restoreBackupPayload(parsed as PaisioBackupPayload);
        Alert.alert('Restored', 'Backup restored successfully.');
      } else {
        Alert.alert('Invalid file', 'Selected file is not a valid Paisio backup.');
      }
    } catch {
      Alert.alert('Error', 'Could not read backup file.');
    }
  };

  const handleDecryptAndRestore = async () => {
    if (!passphraseModal?.rawEnvelope) return;
    try {
      const payload = decryptBackup(passphraseModal.rawEnvelope, passphrase);
      await restoreBackupPayload(payload);
      setPassphrase('');
      setPassphraseModal(null);
      Alert.alert('Restored', 'Encrypted backup restored successfully.');
    } catch (e) {
      Alert.alert('Restore Failed', (e as Error).message);
    }
  };

  const handleToggleAppLock = async (enabled: boolean) => {
    if (!enabled) {
      await updateSettings({ appLockEnabled: false });
      return;
    }

    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (hasHardware && enrolled) {
        const res = await LocalAuthentication.authenticateAsync({
          promptMessage: 'Enable Biometric App Lock',
          fallbackLabel: 'Use Passcode',
          disableDeviceFallback: false,
        });
        if (res.success) {
          await updateSettings({ appLockEnabled: true });
          return;
        }
        return;
      }
    } catch {
      // Fallback to PIN setup if biometrics unavailable
    }

    setPinModal(true);
  };

  const handleSavePin = async () => {
    if (pinValue.length < 4) {
      Alert.alert('Invalid PIN', 'Enter a 4-digit PIN.');
      return;
    }
    await savePin(pinValue);
    await updateSettings({ appLockEnabled: true });
    setPinValue('');
    setPinModal(false);
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={styles.content}>
      {/* Segmented Switcher: Analytics | Settings */}
      <GlassSurface palette={palette} variant="pill" style={styles.segmentWrap}>
        {(['analytics', 'settings'] as const).map((tab) => {
          const active = sectionTab === tab;
          return (
            <Pressable
              key={tab}
              onPress={() => setSectionTab(tab)}
              style={[
                styles.segmentBtn,
                active && { backgroundColor: palette.primary },
              ]}
            >
              <Ionicons
                name={tab === 'analytics' ? 'stats-chart' : 'settings'}
                size={15}
                color={active ? palette.primaryText : palette.textMuted}
              />
              <Text
                style={{
                  color: active ? palette.primaryText : palette.textMuted,
                  fontWeight: '700',
                  fontSize: 13,
                  textTransform: 'capitalize',
                }}
              >
                {tab}
              </Text>
            </Pressable>
          );
        })}
      </GlassSurface>

      {sectionTab === 'analytics' ? (
        <>
          {/* Cash Flow Card */}
          <GlassSurface palette={palette} variant="card" interactive style={styles.card}>
            <Pressable
              onPress={() =>
                setExplainState({
                  visible: true,
                  title: t.insights.cashFlow,
                  totalMinor: cashFlow.spendingMinor,
                  rule: 'Includes expenses, EMI interest, and refunds (subtracted). Excludes EMI principal repayments, group settlements, and internal transfers.',
                  txs: cashFlow.contributingTransactions,
                })
              }
            >
              <Text style={[styles.sectionTitle, { color: palette.text }]}>{t.insights.cashFlow}</Text>
              <View style={styles.cfRow}>
                <View>
                  <Text style={{ color: palette.textMuted, fontSize: 12 }}>{t.insights.income}</Text>
                  <Text style={{ color: palette.income, fontSize: 18, fontWeight: '800' }}>
                    {formatMoney(cashFlow.incomeMinor)}
                  </Text>
                </View>
                <View>
                  <Text style={{ color: palette.textMuted, fontSize: 12 }}>{t.insights.spending}</Text>
                  <Text style={{ color: palette.expense, fontSize: 18, fontWeight: '800' }}>
                    {formatMoney(cashFlow.spendingMinor)}
                  </Text>
                </View>
                <View>
                  <Text style={{ color: palette.textMuted, fontSize: 12 }}>{t.insights.savings}</Text>
                  <Text style={{ color: palette.primary, fontSize: 18, fontWeight: '800' }}>
                    {formatMoney(cashFlow.netSavingsMinor)}
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 }}>
                <Ionicons name="information-circle-outline" size={14} color={palette.textMuted} />
                <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                  {t.insights.excludedNote} · Tap to explain
                </Text>
              </View>
            </Pressable>
          </GlassSurface>

          {/* Full Net Worth, Subscriptions, Goals, Assets */}
          <AnalyticsExtras palette={palette} />

          {/* Category Breakdown */}
          <GlassSurface palette={palette} variant="card" style={styles.card}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>{t.insights.categories}</Text>
            {catBreakdown.length === 0 ? (
              <Text style={{ color: palette.textMuted, fontSize: 13 }}>
                No spending recorded this month.
              </Text>
            ) : (
              catBreakdown.map((item) => (
                <Pressable
                  key={item.categoryId}
                  onPress={() =>
                    setExplainState({
                      visible: true,
                      title: `${item.emoji} ${item.categoryName}`,
                      totalMinor: item.amountMinor,
                      rule: `Group analytics mode: ${settings.groupAnalyticsMode.replace('_', ' ')}`,
                      txs: item.transactions,
                    })
                  }
                  style={styles.catRow}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <Ionicons name={getCategoryIcon(item.categoryId)} size={16} color={item.color} />
                    <Text style={{ color: palette.text, flex: 1, fontWeight: '600' }}>
                      {settings.language === 'hi' ? item.categoryNameHi : item.categoryName}
                    </Text>
                  </View>
                  <Text style={{ color: palette.textMuted, fontSize: 12, marginRight: 10 }}>
                    {item.percentage}%
                  </Text>
                  <Text style={{ color: palette.text, fontWeight: '700' }}>
                    {formatMoney(item.amountMinor)}
                  </Text>
                </Pressable>
              ))
            )}
          </GlassSurface>

          {/* Budgets */}
          <GlassSurface palette={palette} variant="card" style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>{t.insights.budgets}</Text>
              <Pressable onPress={() => setBudgetModal(true)}>
                <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 13 }}>
                  {t.insights.addBudget}
                </Text>
              </Pressable>
            </View>
            {budgetStatuses.map((bs) => (
              <View key={bs.budget.id} style={{ marginTop: 10 }}>
                <View style={styles.rowBetween}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                    <Ionicons
                      name={getCategoryIcon(bs.category?.id)}
                      size={15}
                      color={bs.category?.color ?? palette.primary}
                    />
                    <Text style={{ color: palette.text, fontWeight: '600', flex: 1 }}>
                      {bs.category?.name}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: bs.isOverLimit
                        ? palette.expense
                        : bs.isNearLimit
                        ? palette.warning
                        : palette.textMuted,
                      fontWeight: '700',
                      fontSize: 12,
                    }}
                  >
                    {formatMoney(bs.spentMinor)} / {formatMoney(bs.budget.limitMinor)} ({bs.percentUsed}%)
                  </Text>
                  <Pressable
                    onPress={() =>
                      Alert.alert('Delete Budget', 'Remove this monthly budget?', [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Delete', style: 'destructive', onPress: () => void deleteBudget(bs.budget.id) },
                      ])
                    }
                    style={{ paddingLeft: 8 }}
                  >
                    <Text style={{ color: palette.expense, fontSize: 12, fontWeight: '700' }}>Delete</Text>
                  </Pressable>
                </View>
                <View style={[styles.progressTrack, { backgroundColor: palette.surfaceAlt }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.min(100, bs.percentUsed)}%`,
                        backgroundColor: bs.isOverLimit
                          ? palette.expense
                          : bs.isNearLimit
                          ? palette.warning
                          : palette.primary,
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </GlassSurface>
        </>
      ) : (
        <>
          {/* Vault Status Banner */}
          <GlassSurface
            palette={palette}
            variant="hero"
            tintColor={palette.isDark ? 'rgba(15, 118, 110, 0.4)' : 'rgba(204, 251, 241, 0.7)'}
            style={styles.vaultBanner}
          >
            <View style={[styles.vaultIcon, { backgroundColor: palette.primary }]}>
              <Ionicons name="shield-checkmark" size={22} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.text, fontSize: 15, fontWeight: '800' }}>
                Local-First Encrypted Vault
              </Text>
              <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 2 }}>
                {t.insights.lastBackup}:{' '}
                {settings.lastBackupAt ? settings.lastBackupAt.slice(0, 10) : t.insights.never} · Zero Telemetry
              </Text>
            </View>
          </GlassSurface>

          {/* Accounts & Wallets */}
          <View style={styles.sectionLabelRow}>
            <Text style={[styles.groupLabel, { color: palette.textMuted }]}>ACCOUNTS & WALLETS</Text>
            <Pressable
              onPress={() => {
                setEditingAcc(null);
                setAccName('');
                setAccBalance('0');
                setAccModal(true);
              }}
            >
              <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 12 }}>
                {t.insights.addAccount}
              </Text>
            </Pressable>
          </View>
          <GlassSurface palette={palette} variant="card" style={[styles.card, { paddingVertical: 4 }]}>
            {accounts
              .filter((a) => !a.isArchived && !a.isDeleted)
              .map((acc, idx, arr) => (
                <Pressable
                  key={acc.id}
                  onPress={() => {
                    setEditingAcc(acc);
                    setAccName(acc.name);
                    setAccType(acc.type);
                    setAccBalance((Math.abs(acc.balanceMinor) / 100).toString());
                    setAccModal(true);
                  }}
                  style={[
                    styles.listRow,
                    idx < arr.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: palette.border,
                    },
                  ]}
                >
                  <View style={[styles.iconBadge, { backgroundColor: palette.primarySoft }]}>
                    <Ionicons name={getAccountIcon(acc.type)} size={16} color={palette.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: palette.text, fontWeight: '600', fontSize: 14 }}>
                      {acc.name}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11, textTransform: 'capitalize' }}>
                      {acc.type.replace('_', ' ')}
                    </Text>
                  </View>
                  <Text style={{ color: palette.text, fontWeight: '700', fontSize: 14 }}>
                    {formatMoney(acc.balanceMinor)}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />
                </Pressable>
              ))}
          </GlassSurface>

          {/* Appearance & Security */}
          <Text style={[styles.groupLabel, { color: palette.textMuted }]}>
            APPEARANCE & PRIVACY
          </Text>
          <GlassSurface palette={palette} variant="card" style={styles.card}>
            <Text style={{ color: palette.text, fontWeight: '600', fontSize: 13, marginBottom: 8 }}>
              {t.insights.theme}
            </Text>
            <View style={[styles.themePicker, { backgroundColor: palette.surfaceAlt }]}>
              {(['system', 'light', 'dark'] as const).map((mode) => {
                const active = settings.themeMode === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => void updateSettings({ themeMode: mode })}
                    style={[
                      styles.themeOption,
                      active && { backgroundColor: palette.surface, ...CARD_SHADOW },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? palette.primary : palette.textMuted,
                        fontWeight: '700',
                        fontSize: 12,
                        textTransform: 'capitalize',
                      }}
                    >
                      {mode}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View
              style={[
                styles.settingRow,
                { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.iconBadge, { backgroundColor: '#64748B' }]}>
                  <Ionicons name="eye-off" size={16} color="#FFFFFF" />
                </View>
                <Text style={{ color: palette.text, fontWeight: '600' }}>
                  {t.insights.hideBalances}
                </Text>
              </View>
              <Switch
                value={settings.hideBalances}
                onValueChange={(v) => updateSettings({ hideBalances: v })}
              />
            </View>

            <View style={styles.settingRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.iconBadge, { backgroundColor: '#0F766E' }]}>
                  <Ionicons name="lock-closed" size={16} color="#FFFFFF" />
                </View>
                <Text style={{ color: palette.text, fontWeight: '600' }}>
                  {t.insights.appLock}
                </Text>
              </View>
              <Switch value={settings.appLockEnabled} onValueChange={handleToggleAppLock} />
            </View>
          </GlassSurface>

          {/* Backup & Portability */}
          <Text style={[styles.groupLabel, { color: palette.textMuted }]}>
            BACKUP & PORTABILITY
          </Text>
          <GlassSurface palette={palette} variant="card" style={[styles.card, { paddingVertical: 4 }]}>
            {[
              {
                icon: 'lock-closed' as const,
                bg: '#0F766E',
                label: t.insights.exportEncrypted,
                onPress: () => setPassphraseModal({ mode: 'export' }),
              },
              {
                icon: 'code-slash' as const,
                bg: '#2563EB',
                label: t.insights.exportJson,
                onPress: handleExportJson,
              },
              {
                icon: 'grid' as const,
                bg: '#059669',
                label: t.insights.exportCsv,
                onPress: handleExportCsv,
              },
              {
                icon: 'download' as const,
                bg: '#D97706',
                label: t.insights.importCsv,
                onPress: handleImportCsv,
              },
              {
                icon: 'refresh' as const,
                bg: '#7C3AED',
                label: t.insights.restoreBackup,
                onPress: handlePickRestoreFile,
              },
            ].map((row, idx, arr) => (
              <Pressable
                key={row.label}
                onPress={row.onPress}
                style={[
                  styles.listRow,
                  idx < arr.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: palette.border,
                  },
                ]}
              >
                <View style={[styles.iconBadge, { backgroundColor: row.bg }]}>
                  <Ionicons name={row.icon} size={16} color="#FFFFFF" />
                </View>
                <Text style={{ color: palette.text, fontWeight: '600', fontSize: 14, flex: 1 }}>
                  {row.label}
                </Text>
                <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
              </Pressable>
            ))}
          </GlassSurface>

          {/* Language, Rules, Parsers, Reports & Sync */}
          <SettingsExtras
            palette={palette}
            incomeMinor={cashFlow.incomeMinor}
            spendingMinor={cashFlow.spendingMinor}
          />

          {/* About & Developer */}
          <Text style={[styles.groupLabel, { color: palette.textMuted }]}>ABOUT & DEVELOPER</Text>
          <GlassSurface palette={palette} variant="card" style={[styles.card, { paddingVertical: 4 }]}>
            <View
              style={[
                styles.listRow,
                { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
              ]}
            >
              <View style={[styles.iconBadge, { backgroundColor: '#0F766E' }]}>
                <Ionicons name="person" size={16} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.text, fontWeight: '600', fontSize: 14 }}>
                  Sunny Sahsi
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 11 }}>Developer</Text>
              </View>
            </View>

            <Pressable
              onPress={() => void Linking.openURL('https://sunnysahsi.com')}
              style={styles.listRow}
            >
              <View style={[styles.iconBadge, { backgroundColor: '#2563EB' }]}>
                <Ionicons name="globe-outline" size={16} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 14 }}>
                  sunnysahsi.com
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 11 }}>Developer Website</Text>
              </View>
              <Ionicons name="open-outline" size={17} color={palette.textMuted} />
            </Pressable>
          </GlassSurface>

          <Text style={[styles.footerNote, { color: palette.textMuted }]}>
            Paisio v1.0.0 · Built by Sunny Sahsi · sunnysahsi.com
          </Text>
        </>
      )}

      {/* Explain Modal */}
      <ExplainModal
        visible={explainState.visible}
        title={explainState.title}
        totalMinor={explainState.totalMinor}
        ruleExplanation={explainState.rule}
        transactions={explainState.txs}
        categories={categories}
        palette={palette}
        onClose={() => setExplainState((s) => ({ ...s, visible: false }))}
      />

      {/* Passphrase Modal */}
      <Modal visible={Boolean(passphraseModal)} transparent animationType="fade" onRequestClose={() => setPassphraseModal(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {passphraseModal?.mode === 'export' ? 'Encrypt Backup' : 'Decrypt Backup'}
            </Text>
            <TextInput
              value={passphrase}
              onChangeText={setPassphrase}
              secureTextEntry
              placeholder="Enter passphrase (min 4 chars)"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setPassphraseModal(null)} style={{ padding: 10 }}>
                <Text style={{ color: palette.textMuted }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={
                  passphraseModal?.mode === 'export' ? handleExportEncrypted : handleDecryptAndRestore
                }
                style={[styles.pill, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: '700' }}>Continue</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* PIN Setup Modal */}
      <Modal visible={pinModal} transparent animationType="fade" onRequestClose={() => setPinModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Set App Lock PIN</Text>
            <TextInput
              value={pinValue}
              onChangeText={setPinValue}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              placeholder="4-digit PIN"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setPinModal(false)} style={{ padding: 10 }}>
                <Text style={{ color: palette.textMuted }}>Cancel</Text>
              </Pressable>
              <Pressable onPress={handleSavePin} style={[styles.pill, { backgroundColor: palette.primary }]}>
                <Text style={{ color: palette.primaryText, fontWeight: '700' }}>Enable</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add Budget Modal */}
      <Modal visible={budgetModal} transparent animationType="fade" onRequestClose={() => setBudgetModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>{t.insights.addBudget}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              {categories.filter((c) => c.kind !== 'income').map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => setBudgetCatId(c.id)}
                  style={[
                    styles.pill,
                    {
                      marginRight: 6,
                      backgroundColor: budgetCatId === c.id ? palette.primary : palette.surfaceAlt,
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Ionicons
                      name={getCategoryIcon(c.id)}
                      size={13}
                      color={budgetCatId === c.id ? palette.primaryText : c.color}
                    />
                    <Text style={{ color: budgetCatId === c.id ? palette.primaryText : palette.text }}>
                      {c.name}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput
              value={budgetLimit}
              onChangeText={setBudgetLimit}
              keyboardType="decimal-pad"
              placeholder="Monthly Limit (₹)"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setBudgetModal(false)} style={{ padding: 10 }}>
                <Text style={{ color: palette.textMuted }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  const limitMinor = parseMoneyInput(budgetLimit);
                  if (limitMinor && limitMinor > 0) {
                    await addBudget({ categoryId: budgetCatId, limitMinor });
                    setBudgetModal(false);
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

      {/* Add/Edit Account Modal */}
      <Modal visible={accModal} transparent animationType="fade" onRequestClose={() => setAccModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {editingAcc ? 'Edit Account' : t.insights.addAccount}
            </Text>
            <TextInput
              value={accName}
              onChangeText={setAccName}
              placeholder="Account Name (e.g. SBI Savings, HDFC Card)"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              {(['bank', 'cash', 'upi_wallet', 'credit_card', 'savings'] as AccountType[]).map((tp) => (
                <Pressable
                  key={tp}
                  onPress={() => setAccType(tp)}
                  style={[
                    styles.pill,
                    {
                      marginRight: 6,
                      backgroundColor: accType === tp ? palette.primary : palette.surfaceAlt,
                    },
                  ]}
                >
                  <Text style={{ color: accType === tp ? palette.primaryText : palette.text, textTransform: 'capitalize' }}>
                    {tp.replace('_', ' ')}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput
              value={accBalance}
              onChangeText={setAccBalance}
              keyboardType="decimal-pad"
              placeholder="Opening Balance (₹)"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <View style={styles.modalBtns}>
              {editingAcc ? (
                <Pressable
                  onPress={() => {
                    Alert.alert('Delete Account', `Remove "${editingAcc.name}"?`, [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Delete',
                        style: 'destructive',
                        onPress: async () => {
                          await deleteAccount(editingAcc.id);
                          setEditingAcc(null);
                          setAccModal(false);
                        },
                      },
                    ]);
                  }}
                  style={{ padding: 10, marginRight: 'auto' }}
                >
                  <Text style={{ color: palette.expense, fontWeight: '700' }}>Delete</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={() => setAccModal(false)} style={{ padding: 10 }}>
                <Text style={{ color: palette.textMuted }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  const bal = parseMoneyInput(accBalance) ?? 0;
                  if (accName.trim()) {
                    const finalBal = accType === 'credit_card' ? -Math.abs(bal) : bal;
                    if (editingAcc) {
                      await updateAccount({
                        ...editingAcc,
                        name: accName.trim(),
                        type: accType,
                        balanceMinor: finalBal,
                      });
                    } else {
                      await addAccount({
                        name: accName.trim(),
                        type: accType,
                        balanceMinor: finalBal,
                        creditLimitMinor: accType === 'credit_card' ? 10000000 : undefined,
                        dueDay: accType === 'credit_card' ? 5 : undefined,
                        currency: 'INR',
                        emoji: accType === 'credit_card' ? '💳' : accType === 'cash' ? '💵' : '🏦',
                        color: '#0F766E',
                        isArchived: false,
                      });
                    }
                    setEditingAcc(null);
                    setAccName('');
                    setAccBalance('0');
                    setAccModal(false);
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
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  segmentWrap: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADII.pill,
    marginBottom: SPACING.lg,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  vaultBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.lg,
    borderRadius: RADII.lg,
    marginBottom: SPACING.lg,
  },
  vaultIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  groupLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 6,
    marginTop: 6,
    marginLeft: 4,
  },
  card: { borderRadius: RADII.lg, padding: SPACING.lg, marginBottom: SPACING.md, ...CARD_SHADOW },
  sectionTitle: { ...TYPOGRAPHY.sectionTitle, marginBottom: SPACING.sm },
  cfRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: SPACING.xs, gap: SPACING.sm },
  catRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: SPACING.sm, gap: SPACING.sm },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
  iconBadge: { width: 32, height: 32, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  themePicker: { flexDirection: 'row', borderRadius: RADII.md, padding: 3, marginBottom: SPACING.md },
  themeOption: { flex: 1, paddingVertical: 8, borderRadius: RADII.sm, alignItems: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACING.sm },
  progressTrack: { height: 7, borderRadius: 4, marginTop: 6, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, gap: SPACING.md },
  pill: { borderRadius: RADII.sm, paddingHorizontal: 14, paddingVertical: 8 },
  footerNote: { textAlign: 'center', fontSize: 11, marginTop: SPACING.md, marginBottom: SPACING.lg },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: SPACING.xl },
  modalCard: { borderRadius: RADII.xl, padding: SPACING.xl, ...CARD_SHADOW },
  input: { borderWidth: 1, borderRadius: RADII.md, paddingHorizontal: SPACING.md, paddingVertical: 11, marginBottom: SPACING.md },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: SPACING.sm },
});
