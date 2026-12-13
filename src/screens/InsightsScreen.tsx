import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { pickDocumentSafe } from '../utils/documentPicker';
import * as FileSystem from 'expo-file-system/legacy';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GlassContainer, isGlassEffectAPIAvailable } from 'expo-glass-effect';
import {
  Alert,
  Animated,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CategoryDonutChart, IncomeExpenseBarChart } from '../components/AnalyticsCharts';
import { BottomDrawer } from '../components/BottomDrawer';
import { DateTimeField, formatDisplayTime } from '../components/DateTimeField';
import { DeveloperCard } from '../components/DeveloperCard';
import { ExplainModal } from '../components/ExplainModal';
import { GlassSurface } from '../components/GlassSurface';
import { syncDailyExpenseReminder } from '../utils/reminders';
import { LegalDocId, LegalDocModal } from '../components/LegalDocModal';
import { AnalyticsExtras, SettingsExtras } from '../components/P1P3InsightsBlocks';
import { SystemLockIcon, SystemLockIconKind, resolveLockIconKind } from '../components/SystemLockIcon';
import {
  EncryptedBackupEnvelope,
  PaisioBackupPayload,
  decryptBackup,
  encryptBackup,
  exportTransactionsToCsv,
  parseBackupFileText,
  parseCsvImport,
  summarizeBackupPayload,
} from '../domain/backup';
import {
  AnalyticsPeriod,
  computeBudgetStatuses,
  computeCashFlow,
  computeCategoryBreakdown,
  computeTrendBuckets,
  getPeriodDateRange,
} from '../domain/insights';
import { formatMoney, getCurrencySymbol, parseMoneyInput } from '../domain/money';
import {
  EXCHANGE_RATES_TO_INR,
  computeFullNetWorth,
  convertMinorCurrency,
  generateHtmlReport,
} from '../domain/p2Features';
import { Account, AccountType, CurrencyCode, LoanInstallment, Transaction } from '../domain/types';
import { resolveLanguageCode, useT } from '../i18n/translations';
import { AppLockMethod, AppLockTimeoutSeconds, useAppStore } from '../store/AppContext';
import { getAccountIcon, getCategoryIcon } from '../theme/icons';
import { CARD_SHADOW, CONTROLS, RADII, SPACING, TYPOGRAPHY, useThemePalette } from '../theme/tokens';
import { AnimatedSegmentedControl } from '../components/AnimatedSegmentedControl';

export const InsightsScreen: React.FC = () => {
  const {
    settings,
    updateSettings,
    accounts,
    categories,
    transactions,
    groups,
    groupExpenses,
    loans,
    loanInstallments,
    assets,
    budgets,
    addAccount,
    updateAccount,
    deleteAccount,
    addBudget,
    deleteBudget,
    buildBackupPayload,
    restoreBackupPayload,
    resetAppData,
    importTransactionsBatch,
  } = useAppStore();

  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);
  const insets = useSafeAreaInsets();
  const [sectionTab, setSectionTab] = useState<'analytics' | 'settings'>('analytics');
  const [analyticsPeriod, setAnalyticsPeriod] = useState<AnalyticsPeriod>('monthly');
  const [legalDoc, setLegalDoc] = useState<LegalDocId | null>(null);
  const [segmentWidth, setSegmentWidth] = useState(0);
  const thumbAnim = useRef(new Animated.Value(0)).current;
  const contentFade = useRef(new Animated.Value(1)).current;
  const contentSlide = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const switchSection = (nextTab: 'analytics' | 'settings') => {
    if (nextTab === sectionTab) return;
    const toIndex = nextTab === 'settings' ? 1 : 0;
    const slideStart = nextTab === 'settings' ? 18 : -18;

    setSectionTab(nextTab);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    Animated.spring(thumbAnim, {
      toValue: toIndex,
      useNativeDriver: true,
      stiffness: 260,
      damping: 24,
      mass: 0.9,
    }).start();

    contentFade.setValue(0.25);
    contentSlide.setValue(slideStart);
    Animated.parallel([
      Animated.timing(contentFade, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(contentSlide, {
        toValue: 0,
        useNativeDriver: true,
        stiffness: 240,
        damping: 24,
      }),
    ]).start();
  };

  useEffect(() => {
    Animated.spring(thumbAnim, {
      toValue: sectionTab === 'settings' ? 1 : 0,
      useNativeDriver: true,
      stiffness: 260,
      damping: 24,
    }).start();
  }, [sectionTab, thumbAnim]);

  const monthPrefix = new Date().toISOString().slice(0, 7);
  const { startISO, endISO } = useMemo(
    () => getPeriodDateRange(analyticsPeriod),
    [analyticsPeriod]
  );

  const cashFlow = useMemo(
    () => computeCashFlow(transactions, startISO, endISO),
    [transactions, startISO, endISO]
  );

  const trendBuckets = useMemo(
    () => computeTrendBuckets(transactions, analyticsPeriod),
    [transactions, analyticsPeriod]
  );

  const catBreakdown = useMemo(
    () =>
      computeCategoryBreakdown(
        transactions,
        categories,
        groups,
        groupExpenses,
        startISO,
        endISO,
        settings.groupAnalyticsMode
      ),
    [transactions, categories, groups, groupExpenses, startISO, endISO, settings.groupAnalyticsMode]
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
  const [encryptExport, setEncryptExport] = useState(false);
  const [restorePreview, setRestorePreview] = useState<{
    payload: PaisioBackupPayload;
    sourceLabel: string;
  } | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [budgetModal, setBudgetModal] = useState(false);
  const [budgetCatId, setBudgetCatId] = useState('cat_food');
  const [budgetLimit, setBudgetLimit] = useState('10000');
  const [accModal, setAccModal] = useState(false);
  const [editingAcc, setEditingAcc] = useState<Account | null>(null);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('bank');
  const [accBalance, setAccBalance] = useState('0');
  const [currencyDrawer, setCurrencyDrawer] = useState(false);
  const [lockIconKind, setLockIconKind] = useState<SystemLockIconKind>('passcode');

  useEffect(() => {
    void LocalAuthentication.supportedAuthenticationTypesAsync()
      .then((types) => setLockIconKind(resolveLockIconKind(types)))
      .catch(() => {});
  }, []);

  const CURRENCY_META: Record<string, string> = {
    INR: 'Indian Rupee (₹)',
    USD: 'US Dollar ($)',
    EUR: 'Euro (€)',
    GBP: 'British Pound (£)',
    AED: 'UAE Dirham',
    SGD: 'Singapore Dollar',
  };

  const shareTextFile = async (filename: string, content: string) => {
    const uri = `${FileSystem.cacheDirectory}${filename}`;
    await FileSystem.writeAsStringAsync(uri, content, { encoding: 'utf8' });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri);
    } else {
      Alert.alert('Saved', `Exported to ${uri}`);
    }
  };

  const handleExportBackup = async () => {
    const payload = buildBackupPayload(true);
    const dateStamp = new Date().toISOString().slice(0, 10);
    if (encryptExport) {
      if (passphrase.length < 4) {
        Alert.alert(t.insights.passphraseTooShortTitle, t.insights.passphraseTooShortBody);
        return;
      }
      const encrypted = encryptBackup(payload, passphrase);
      await shareTextFile(`paisio-backup-${dateStamp}.paisio`, JSON.stringify(encrypted));
    } else {
      await shareTextFile(`paisio-backup-${dateStamp}.json`, JSON.stringify(payload, null, 2));
    }
    await updateSettings({ lastBackupAt: new Date().toISOString() });
    setPassphrase('');
    setEncryptExport(false);
    setPassphraseModal(null);
  };

  const performBackupAndReset = async () => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `paisio-pre-reset-backup-${timestamp}.json`;
    const backupDir = FileSystem.documentDirectory ?? FileSystem.cacheDirectory ?? '';
    const uri = `${backupDir}${filename}`;
    try {
      const payload = buildBackupPayload(true);
      await FileSystem.writeAsStringAsync(uri, JSON.stringify(payload, null, 2), { encoding: 'utf8' });
    } catch {
      Alert.alert(
        'Backup Failed',
        'Could not generate automatic backup. App reset was cancelled to protect your data.'
      );
      return;
    }

    try {
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/json',
          dialogTitle: 'Save Pre-Reset Backup',
        });
      }
    } catch {
      // Backup file is already saved locally at `uri` even if sharing was dismissed/unavailable.
    }

    await resetAppData();
  };

  const handleResetApp = () => {
    Alert.alert(
      'Reset App Data?',
      'A JSON backup of your current data will be automatically generated before all local accounts, transactions, groups, loans, and settings are erased.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Backup & Reset',
          style: 'destructive',
          onPress: () => void performBackupAndReset(),
        },
      ]
    );
  };

  const handleExportCsv = async () => {
    const csv = exportTransactionsToCsv(transactions);
    await shareTextFile(`paisio-ledger-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  const handleShareHtmlReport = async () => {
    const map: Record<string, LoanInstallment[]> = {};
    for (const i of loanInstallments) {
      if (!map[i.loanId]) map[i.loanId] = [];
      map[i.loanId].push(i);
    }
    const nw = computeFullNetWorth(accounts, loans, map, assets);
    const html = generateHtmlReport({
      title: 'Paisio Financial & Loan Statement',
      netWorthMinor: nw.totalNetWorthWithAssetsMinor,
      incomeMinor: cashFlow.incomeMinor,
      spendingMinor: cashFlow.spendingMinor,
      loans,
    });
    await shareTextFile(`paisio-statement-${new Date().toISOString().slice(0, 10)}.html`, html);
  };

  const handleImportCsv = async () => {
    const res = await pickDocumentSafe({
      type: ['text/csv', 'text/comma-separated-values', 'public.comma-separated-values-text', 'text/plain'],
      copyToCacheDirectory: true,
    });
    if (!res || res.canceled || !res.assets?.[0]) return;
    try {
      const text = await FileSystem.readAsStringAsync(res.assets[0].uri);
      const defaultAcc = accounts[0]?.id ?? '';
      const preview = parseCsvImport(text, defaultAcc);
      if (preview.validTransactions.length === 0) {
        Alert.alert(
          'No Valid Rows Found',
          preview.errors[0] ?? `Checked CSV (${preview.skippedRows} rows skipped).`
        );
        return;
      }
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
    } catch (err) {
      Alert.alert('CSV Import Failed', err instanceof Error ? err.message : 'Could not read CSV file.');
    }
  };

  const handlePickRestoreFile = async () => {
    const res = await pickDocumentSafe({ type: ['*/*'], copyToCacheDirectory: true });
    if (!res || res.canceled || !res.assets?.[0]) return;
    try {
      const raw = await FileSystem.readAsStringAsync(res.assets[0].uri);
      const parsedFile = parseBackupFileText(raw);
      if (parsedFile.kind === 'encrypted') {
        setPassphrase('');
        setPassphraseModal({ mode: 'restore', rawEnvelope: parsedFile.envelope });
      } else {
        setRestorePreview({
          payload: parsedFile.payload,
          sourceLabel: t.insights.exportJson,
        });
      }
    } catch (err) {
      Alert.alert(
        t.insights.restoreFailedTitle,
        err instanceof Error ? err.message : 'Could not read backup file.'
      );
    }
  };

  const handleDecryptAndRestore = async () => {
    if (!passphraseModal?.rawEnvelope) return;
    try {
      const payload = decryptBackup(passphraseModal.rawEnvelope, passphrase);
      setPassphrase('');
      setPassphraseModal(null);
      setRestorePreview({
        payload,
        sourceLabel: t.insights.exportEncrypted,
      });
    } catch (e) {
      Alert.alert(
        t.insights.decryptionFailedTitle,
        e instanceof Error ? e.message : 'Invalid passphrase.'
      );
    }
  };

  const executeRestore = async (backupCurrentFirst: boolean) => {
    if (!restorePreview || isRestoring) return;
    setIsRestoring(true);
    try {
      if (backupCurrentFirst) {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `paisio-pre-restore-backup-${timestamp}.json`;
        const backupDir = FileSystem.documentDirectory ?? FileSystem.cacheDirectory ?? '';
        const uri = `${backupDir}${filename}`;
        const currentPayload = buildBackupPayload(true);
        await FileSystem.writeAsStringAsync(uri, JSON.stringify(currentPayload, null, 2), { encoding: 'utf8' });
        try {
          if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(uri, {
              mimeType: 'application/json',
              dialogTitle: t.insights.backupCurrentAndRestore,
            });
          }
        } catch {
          // Local safety backup is already saved at `uri`
        }
      }

      const summary = summarizeBackupPayload(restorePreview.payload);
      await restoreBackupPayload(restorePreview.payload);
      setRestorePreview(null);
      Alert.alert(
        t.insights.backupRestoredTitle,
        `${summary.accounts} ${t.insights.accounts} · ${summary.transactions} ${t.tabs.ledger} · ${summary.groups} ${t.tabs.groups} · ${summary.loans} ${t.tabs.loans}`
      );
    } catch (err) {
      Alert.alert(
        t.insights.restoreFailedTitle,
        err instanceof Error ? err.message : 'Could not restore backup. Your existing data was not modified.'
      );
    } finally {
      setIsRestoring(false);
    }
  };

  const handleToggleAppLock = async (enabled: boolean) => {
    try {
      const enrolledLevel = await LocalAuthentication.getEnrolledLevelAsync();
      if (enabled && enrolledLevel === LocalAuthentication.SecurityLevel.NONE) {
        Alert.alert(
          t.insights.noDeviceLockTitle,
          t.insights.noDeviceLockBody,
          [
            { text: t.common.cancel, style: 'cancel' },
            { text: t.insights.openSettings, onPress: () => void Linking.openSettings() },
          ]
        );
        return;
      }

      if (enrolledLevel !== LocalAuthentication.SecurityLevel.NONE) {
        const res = await LocalAuthentication.authenticateAsync({
          promptMessage: enabled
            ? t.insights.enableSystemLockPrompt
            : t.insights.disableSystemLockPrompt,
          fallbackLabel: t.lock.useDevicePasscode,
          disableDeviceFallback: false,
        });
        if (!res.success) return;
      }

      await updateSettings({ appLockEnabled: enabled });
    } catch {
      Alert.alert(t.insights.authUnavailableTitle, t.insights.authUnavailableBody);
    }
  };

  const displayCurr = settings.displayCurrency || 'INR';
  const fmt = (inrMinor: number, opts?: { showDecimals?: boolean; showSign?: boolean }) =>
    formatMoney(convertMinorCurrency(inrMinor, 'INR', displayCurr), displayCurr, opts);

  const useLiquidGlass = Platform.OS === 'ios' && isGlassEffectAPIAvailable();

  const renderGlassPillToggle = <T extends string | number>(
    options: Array<{ value: T; label: string }>,
    currentValue: T,
    onSelect: (val: T) => void
  ) => {
    const pills = options.map((opt) => {
      const active = currentValue === opt.value;
      if (Platform.OS === 'ios') {
        return (
          <GlassSurface
            key={String(opt.value)}
            palette={palette}
            variant="pill"
            interactive
            tintColor={active ? palette.primary : undefined}
            style={{ borderRadius: RADII.pill }}
          >
            <Pressable
              onPress={() => onSelect(opt.value)}
              style={[
                styles.pill,
                {
                  backgroundColor: useLiquidGlass
                    ? 'transparent'
                    : active
                      ? palette.primary
                      : 'transparent',
                },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text
                style={{
                  color: active ? palette.primaryText : palette.text,
                  fontSize: 12,
                  fontWeight: '600',
                }}
              >
                {opt.label}
              </Text>
            </Pressable>
          </GlassSurface>
        );
      }

      return (
        <Pressable
          key={String(opt.value)}
          onPress={() => onSelect(opt.value)}
          style={[
            styles.pill,
            {
              backgroundColor: active ? palette.primary : palette.surfaceAlt,
              borderWidth: 1,
              borderColor: active ? palette.primary : palette.border,
            },
          ]}
          accessibilityRole="button"
          accessibilityState={{ selected: active }}
        >
          <Text
            style={{
              color: active ? palette.primaryText : palette.text,
              fontSize: 12,
              fontWeight: '600',
            }}
          >
            {opt.label}
          </Text>
        </Pressable>
      );
    });

    if (useLiquidGlass) {
      return (
        <GlassContainer spacing={8} style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {pills}
        </GlassContainer>
      );
    }
    return <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{pills}</View>;
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      {/* Sticky Top Segmented Switcher: Analytics | Settings */}
      <View
        style={[
          styles.stickySegmentBar,
          { backgroundColor: palette.bg, borderBottomColor: palette.border },
        ]}
      >
        <GlassSurface palette={palette} variant="pill" style={styles.segmentWrap}>
          <View
            style={styles.segmentTrack}
            onLayout={(e) => setSegmentWidth(e.nativeEvent.layout.width)}
          >
            {segmentWidth > 0 ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.segmentThumb,
                  {
                    width: (segmentWidth - 4) / 2,
                    backgroundColor: palette.primary,
                    transform: [
                      {
                        translateX: thumbAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, (segmentWidth - 4) / 2 + 4],
                        }),
                      },
                    ],
                  },
                ]}
              />
            ) : null}
            {(['analytics', 'settings'] as const).map((tab) => {
              const active = sectionTab === tab;
              return (
                <Pressable
                  key={tab}
                  onPress={() => switchSection(tab)}
                  style={styles.segmentBtn}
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
                    }}
                  >
                    {tab === 'analytics' ? t.insights.analyticsTab : t.insights.settingsTab}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </GlassSurface>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 92 }]}
      >

      <Animated.View
        style={{
          opacity: contentFade,
          transform: [{ translateX: contentSlide }],
        }}
      >

      {sectionTab === 'analytics' ? (
        <>
          {/* Full Net Worth, Subscriptions, Goals, Assets */}
          <AnalyticsExtras palette={palette} />

          {/* Period Filter right with the Chart & Cash Flow data */}
          <AnimatedSegmentedControl<AnalyticsPeriod>
            options={[
              { value: 'daily', label: t.common.daily },
              { value: 'weekly', label: t.common.weekly },
              { value: 'monthly', label: t.common.monthly },
              { value: 'yearly', label: t.common.yearly },
              { value: 'all', label: t.common.all },
            ]}
            value={analyticsPeriod}
            onChange={setAnalyticsPeriod}
            palette={palette}
            fontSize={12}
            style={{ marginBottom: SPACING.sm, marginTop: SPACING.xs }}
          />

          {/* Income vs Spending Chart */}
          <IncomeExpenseBarChart
            buckets={trendBuckets}
            displayCurrency={displayCurr}
            palette={palette}
            title="Cash Flow"
          />

          {/* Cash Flow Summary Card */}
          <GlassSurface palette={palette} variant="card" interactive style={styles.card}>
            <Pressable
              onPress={() =>
                setExplainState({
                  visible: true,
                  title: `${analyticsPeriod.toUpperCase()} Cash Flow`,
                  totalMinor: cashFlow.spendingMinor,
                  rule: 'Includes expenses, EMI interest, and refunds (subtracted). Excludes EMI principal repayments, group settlements, and internal transfers.',
                  txs: cashFlow.contributingTransactions,
                })
              }
            >
              <Text style={[styles.sectionTitle, { color: palette.text }]}>
                {analyticsPeriod === 'all'
                  ? 'All-Time Summary'
                  : `${analyticsPeriod.charAt(0).toUpperCase() + analyticsPeriod.slice(1)} Summary`}
              </Text>
              <View style={styles.cfRow}>
                <View>
                  <Text style={{ color: palette.textMuted, fontSize: 12 }}>{t.insights.income}</Text>
                  <Text style={{ color: palette.income, fontSize: 18, fontWeight: '800' }}>
                    {fmt(cashFlow.incomeMinor)}
                  </Text>
                </View>
                <View>
                  <Text style={{ color: palette.textMuted, fontSize: 12 }}>{t.insights.spending}</Text>
                  <Text style={{ color: palette.expense, fontSize: 18, fontWeight: '800' }}>
                    {fmt(cashFlow.spendingMinor)}
                  </Text>
                </View>
                <View>
                  <Text style={{ color: palette.textMuted, fontSize: 12 }}>{t.insights.savings}</Text>
                  <Text style={{ color: palette.primary, fontSize: 18, fontWeight: '800' }}>
                    {fmt(cashFlow.netSavingsMinor)}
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

          {/* Category Donut / Breakdown */}
          <CategoryDonutChart
            items={catBreakdown}
            displayCurrency={displayCurr}
            palette={palette}
            onSelectCategory={(item) =>
              setExplainState({
                visible: true,
                title: item.categoryName,
                totalMinor: item.amountMinor,
                rule: `Group analytics mode: ${settings.groupAnalyticsMode.replace('_', ' ')}`,
                txs: item.transactions,
              })
            }
          />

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
            {t.insights.appearancePrivacy}
          </Text>
          <GlassSurface palette={palette} variant="card" style={styles.card}>
            <Pressable
              onPress={() => setCurrencyDrawer(true)}
              style={[
                styles.settingRow,
                { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border, marginBottom: 10 },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.iconBadge, { backgroundColor: '#0284C7' }]}>
                  <Ionicons name="cash-outline" size={16} color="#FFFFFF" />
                </View>
                <Text style={{ color: palette.text, fontWeight: '600' }}>
                  {t.insights.displayCurrency}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 13 }}>
                  {displayCurr}
                </Text>
                <Ionicons name="chevron-down" size={16} color={palette.textMuted} />
              </View>
            </Pressable>

            <Text style={{ color: palette.text, fontWeight: '600', fontSize: 13, marginBottom: 8 }}>
              {t.insights.theme}
            </Text>
            <AnimatedSegmentedControl<'system' | 'light' | 'dark'>
              options={[
                { value: 'system', label: t.common.system, icon: 'phone-portrait-outline' },
                { value: 'light', label: t.common.light, icon: 'sunny-outline' },
                { value: 'dark', label: t.common.dark, icon: 'moon-outline' },
              ]}
              value={settings.themeMode}
              onChange={(mode) => void updateSettings({ themeMode: mode })}
              palette={palette}
              activeColor={palette.surface}
              activeTextColor={palette.primary}
              style={{ marginBottom: SPACING.md }}
            />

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

            <View
              style={[
                styles.settingRow,
                { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={[styles.iconBadge, { backgroundColor: '#0284C7' }]}>
                  <Ionicons name="people" size={16} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontWeight: '600' }}>
                    {t.tabs.groups} & Split Expenses
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                    Show Groups tab to split bills & track shared balances
                  </Text>
                </View>
              </View>
              <Switch
                value={settings.groupsEnabled}
                onValueChange={(v) => updateSettings({ groupsEnabled: v })}
              />
            </View>

            <View
              style={[
                styles.settingRow,
                { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={[styles.iconBadge, { backgroundColor: '#D97706' }]}>
                  <Ionicons name="notifications-outline" size={16} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontWeight: '600' }}>
                    Daily Expense Reminder
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                    {settings.dailyReminderEnabled
                      ? `Reminds daily at ${formatDisplayTime(settings.dailyReminderTime)}`
                      : 'End-of-day reminder to log your expenses'}
                  </Text>
                </View>
              </View>
              <Switch
                value={settings.dailyReminderEnabled}
                onValueChange={async (v) => {
                  const ok = await syncDailyExpenseReminder(
                    v,
                    settings.dailyReminderTime,
                    settings.language
                  );
                  if (v && !ok) {
                    Alert.alert(
                      'Notifications Disabled',
                      'Please enable notification permissions in device settings to receive daily reminders.'
                    );
                    return;
                  }
                  await updateSettings({ dailyReminderEnabled: v });
                }}
              />
            </View>

            {settings.dailyReminderEnabled ? (
              <View
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: palette.border,
                  paddingVertical: 10,
                  gap: 8,
                }}
              >
                <DateTimeField
                  mode="time"
                  value={settings.dailyReminderTime}
                  onChange={(nextTime) => {
                    void updateSettings({ dailyReminderTime: nextTime });
                  }}
                  palette={palette}
                  label="Reminder Time"
                />
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  {['20:00', '21:00', '22:00'].map((preset) => {
                    const active = settings.dailyReminderTime === preset;
                    return (
                      <Pressable
                        key={preset}
                        onPress={() => void updateSettings({ dailyReminderTime: preset })}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 6,
                          borderRadius: RADII.pill,
                          borderWidth: 1,
                          backgroundColor: active ? palette.primarySoft : palette.surfaceAlt,
                          borderColor: active ? palette.primary : palette.border,
                        }}
                      >
                        <Text
                          style={{
                            color: active ? palette.primary : palette.textMuted,
                            fontSize: 12,
                            fontWeight: '700',
                          }}
                        >
                          {formatDisplayTime(preset)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View style={styles.settingRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={[styles.iconBadge, { backgroundColor: '#0F766E' }]}>
                  <SystemLockIcon kind={lockIconKind} size={16} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontWeight: '600' }}>
                    {t.insights.appLock}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                    {t.insights.appLockSubtitle}
                  </Text>
                </View>
              </View>
              <Switch value={settings.appLockEnabled} onValueChange={handleToggleAppLock} />
            </View>

            {settings.appLockEnabled ? (
              <View
                style={{
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: palette.border,
                  paddingTop: 12,
                  marginTop: 4,
                  gap: 12,
                }}
              >
                <View>
                  <Text style={{ color: palette.text, fontWeight: '600', fontSize: 13, marginBottom: 8 }}>
                    {t.insights.autoLockLabel}
                  </Text>
                  {renderGlassPillToggle<AppLockTimeoutSeconds>(
                    [
                      { value: 0, label: t.insights.lockImmediately },
                      { value: 30, label: t.insights.lock30s },
                      { value: 60, label: t.insights.lock1m },
                      { value: 300, label: t.insights.lock5m },
                    ],
                    settings.appLockTimeoutSeconds,
                    (val) => void updateSettings({ appLockTimeoutSeconds: val })
                  )}
                </View>

                <View>
                  <Text style={{ color: palette.text, fontWeight: '600', fontSize: 13, marginBottom: 8 }}>
                    {t.insights.unlockMethod}
                  </Text>
                  {renderGlassPillToggle<AppLockMethod>(
                    [
                      { value: 'biometric_or_passcode', label: t.insights.biometricAndPasscode },
                      { value: 'biometric_only', label: t.insights.biometricOnly },
                    ],
                    settings.appLockMethod,
                    (val) => void updateSettings({ appLockMethod: val })
                  )}
                </View>

                <View style={[styles.settingRow, { paddingVertical: 4 }]}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={{ color: palette.text, fontWeight: '600', fontSize: 13 }}>
                      {t.insights.privacyScreenTitle}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                      {t.insights.privacyScreenSubtitle}
                    </Text>
                  </View>
                  <Switch
                    value={settings.appLockPrivacyOverlay}
                    onValueChange={(v) => void updateSettings({ appLockPrivacyOverlay: v })}
                  />
                </View>
              </View>
            ) : null}
          </GlassSurface>

          {/* Backup & Restore */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={[styles.groupLabel, { color: palette.textMuted }]}>
              {t.insights.backupRestoreHeader}
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 11, marginRight: 4 }}>
              {t.insights.lastBackup}:{' '}
              {settings.lastBackupAt
                ? new Date(settings.lastBackupAt).toLocaleDateString(
                    resolveLanguageCode(settings.language)
                  )
                : t.insights.never}
            </Text>
          </View>
          <GlassSurface palette={palette} variant="card" style={[styles.card, { paddingVertical: 4 }]}>
            {[
              {
                icon: 'cloud-upload-outline' as const,
                bg: '#0F766E',
                label: t.insights.createBackup,
                onPress: () => {
                  setPassphrase('');
                  setEncryptExport(false);
                  setPassphraseModal({ mode: 'export' });
                },
              },
              {
                icon: 'refresh' as const,
                bg: '#7C3AED',
                label: t.insights.restoreBackup,
                onPress: handlePickRestoreFile,
              },
              {
                icon: 'trash-outline' as const,
                bg: '#DC2626',
                label: t.insights.resetAppData,
                onPress: handleResetApp,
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

          {/* Data Portability & Reports */}
          <Text style={[styles.groupLabel, { color: palette.textMuted }]}>
            DATA PORTABILITY & REPORTS
          </Text>
          <GlassSurface palette={palette} variant="card" style={[styles.card, { paddingVertical: 4 }]}>
            {[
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
                icon: 'document-text' as const,
                bg: '#0EA5E9',
                label: 'Financial & Loan Statement (HTML)',
                onPress: handleShareHtmlReport,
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

          {/* Language & Auto-Categorization Rules */}
          <SettingsExtras palette={palette} />

          {/* Legal & Play Store Compliance */}
          <Text style={[styles.groupLabel, { color: palette.textMuted }]}>LEGAL & ABOUT</Text>
          <GlassSurface palette={palette} variant="card" style={[styles.card, { paddingVertical: 4 }]}>
            {[
              {
                id: 'privacy' as LegalDocId,
                label: 'Privacy Policy',
                icon: 'shield-checkmark-outline' as const,
                bg: '#0F766E',
              },
              {
                id: 'terms' as LegalDocId,
                label: 'Terms & Conditions',
                icon: 'document-text-outline' as const,
                bg: '#2563EB',
              },
              {
                id: 'data_safety' as LegalDocId,
                label: 'Data Safety & Permissions',
                icon: 'lock-closed-outline' as const,
                bg: '#7C3AED',
              },
              {
                id: 'licenses' as LegalDocId,
                label: 'Open Source & App Info',
                icon: 'code-slash-outline' as const,
                bg: '#475569',
              },
            ].map((item, idx, arr) => (
              <Pressable
                key={item.id}
                onPress={() => setLegalDoc(item.id)}
                style={[
                  styles.listRow,
                  idx < arr.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: palette.border,
                  },
                ]}
              >
                <View style={[styles.iconBadge, { backgroundColor: item.bg }]}>
                  <Ionicons name={item.icon} size={16} color="#FFFFFF" />
                </View>
                <Text style={{ color: palette.text, fontWeight: '600', fontSize: 14, flex: 1 }}>
                  {item.label}
                </Text>
                <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
              </Pressable>
            ))}
          </GlassSurface>

          {/* Developer */}
          <Text style={[styles.groupLabel, { color: palette.textMuted }]}>DEVELOPER</Text>
          <DeveloperCard palette={palette} />

          <Pressable onPress={() => void Linking.openURL('https://paisio.sunnysahsi.com').catch(() => {})}>
            <Text style={[styles.footerNote, { color: palette.textMuted }]}>
              Paisio v{Constants.expoConfig?.version ?? '1.2.0'} · <Text style={{ color: palette.primary, fontWeight: '600' }}>paisio.sunnysahsi.com</Text> · Sunny Sahsi
            </Text>
          </Pressable>
        </>
      )}
      </Animated.View>

      {/* Currency Picker Drawer */}
      <BottomDrawer
        visible={currencyDrawer}
        onClose={() => setCurrencyDrawer(false)}
        palette={palette}
        maxHeight="60%"
      >
        <View style={{ padding: SPACING.xl }}>
          <Text style={[styles.sectionTitle, { color: palette.text, marginBottom: 12 }]}>
            Select Display Currency
          </Text>
          {(Object.keys(EXCHANGE_RATES_TO_INR) as CurrencyCode[]).map((curr, idx, arr) => {
            const active = displayCurr === curr;
            return (
              <Pressable
                key={curr}
                onPress={() => {
                  void updateSettings({ displayCurrency: curr });
                  setCurrencyDrawer(false);
                }}
                style={[
                  styles.listRow,
                  idx < arr.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: palette.border,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontWeight: '700', fontSize: 15 }}>
                    {curr}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                    {CURRENCY_META[curr] ?? curr}
                  </Text>
                </View>
                {active ? (
                  <Ionicons name="checkmark-circle" size={20} color={palette.primary} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </BottomDrawer>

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

      {/* Passphrase Drawer */}
      <BottomDrawer
        visible={Boolean(passphraseModal)}
        onClose={() => {
          setPassphrase('');
          setPassphraseModal(null);
        }}
        palette={palette}
        maxHeight="50%"
      >
        <View style={{ padding: SPACING.xl }}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {passphraseModal?.mode === 'export'
                ? t.insights.createBackup
                : t.insights.decryptBackupTitle}
            </Text>
            {passphraseModal?.mode === 'export' ? (
              <View style={[styles.settingRow, { paddingHorizontal: 0, marginBottom: 8 }]}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={{ color: palette.text, fontWeight: '600', fontSize: 13 }}>
                    {t.insights.encryptOptionalLabel}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                    {t.insights.encryptOptionalHint}
                  </Text>
                </View>
                <Switch
                  value={encryptExport}
                  onValueChange={(v) => {
                    setEncryptExport(v);
                    if (!v) setPassphrase('');
                  }}
                />
              </View>
            ) : null}
            {passphraseModal?.mode === 'restore' || encryptExport ? (
              <TextInput
                value={passphrase}
                onChangeText={setPassphrase}
                secureTextEntry
                placeholder={t.insights.passphrasePlaceholder}
                placeholderTextColor={palette.textMuted}
                style={[styles.input, { color: palette.text, borderColor: palette.border }]}
              />
            ) : null}
            <View style={styles.modalBtns}>
              <Pressable
                onPress={() => {
                  setPassphrase('');
                  setEncryptExport(false);
                  setPassphraseModal(null);
                }}
                style={{ padding: 10 }}
              >
                <Text style={{ color: palette.textMuted }}>{t.common.cancel}</Text>
              </Pressable>
              <Pressable
                onPress={
                  passphraseModal?.mode === 'export' ? handleExportBackup : handleDecryptAndRestore
                }
                style={[styles.pill, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: '700' }}>
                  {t.insights.continueBtn}
                </Text>
              </Pressable>
            </View>
        </View>
      </BottomDrawer>

      {/* Restore Preview & Confirmation Drawer */}
      <BottomDrawer
        visible={Boolean(restorePreview)}
        onClose={() => {
          if (!isRestoring) setRestorePreview(null);
        }}
        palette={palette}
        maxHeight="70%"
      >
        {restorePreview ? (
          <View style={{ padding: SPACING.xl }}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {t.insights.restorePreviewTitle}
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 12, marginBottom: 12 }}>
              {restorePreview.sourceLabel} · v{restorePreview.payload.schemaVersion} ·{' '}
              {restorePreview.payload.exportedAt
                ? new Date(restorePreview.payload.exportedAt).toLocaleString(
                    resolveLanguageCode(settings.language)
                  )
                : '—'}
            </Text>
            {(() => {
              const s = summarizeBackupPayload(restorePreview.payload);
              return (
                <View
                  style={{
                    backgroundColor: palette.surfaceAlt,
                    borderRadius: 12,
                    padding: 12,
                    marginBottom: 14,
                    gap: 4,
                  }}
                >
                  <Text style={{ color: palette.text, fontSize: 13, fontWeight: '600' }}>
                    {t.insights.accounts}: {s.accounts} · {t.tabs.ledger}: {s.transactions}
                  </Text>
                  <Text style={{ color: palette.text, fontSize: 13 }}>
                    {t.tabs.groups}: {s.groups} · {t.tabs.loans}: {s.loans} · {t.insights.budgets}: {s.budgets}
                  </Text>
                </View>
              );
            })()}
            <Text style={{ color: palette.expense, fontSize: 12, marginBottom: 16 }}>
              {t.insights.restoreWarning}
            </Text>
            <View style={{ gap: 10 }}>
              <Pressable
                disabled={isRestoring}
                onPress={() => void executeRestore(true)}
                style={[
                  styles.pill,
                  { backgroundColor: palette.primary, alignItems: 'center', paddingVertical: 12 },
                ]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: '700' }}>
                  {isRestoring ? t.insights.restoring : t.insights.backupCurrentAndRestore}
                </Text>
              </Pressable>
              <Pressable
                disabled={isRestoring}
                onPress={() => void executeRestore(false)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: palette.surfaceAlt,
                    borderWidth: 1,
                    borderColor: palette.border,
                    alignItems: 'center',
                    paddingVertical: 12,
                  },
                ]}
              >
                <Text style={{ color: palette.text, fontWeight: '700' }}>{t.insights.restoreNow}</Text>
              </Pressable>
              <Pressable
                disabled={isRestoring}
                onPress={() => setRestorePreview(null)}
                style={{ alignItems: 'center', paddingVertical: 8 }}
              >
                <Text style={{ color: palette.textMuted, fontWeight: '600' }}>{t.common.cancel}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </BottomDrawer>

      <LegalDocModal docId={legalDoc} onClose={() => setLegalDoc(null)} palette={palette} />

      <LegalDocModal docId={legalDoc} onClose={() => setLegalDoc(null)} palette={palette} />

      {/* Add Budget Drawer */}
      <BottomDrawer
        visible={budgetModal}
        onClose={() => setBudgetModal(false)}
        palette={palette}
        maxHeight="65%"
      >
        <View style={{ padding: SPACING.xl }}>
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
              placeholder={`Monthly Limit (${getCurrencySymbol(displayCurr)})`}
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
      </BottomDrawer>

      <LegalDocModal docId={legalDoc} onClose={() => setLegalDoc(null)} palette={palette} />

      {/* Add/Edit Account Drawer */}
      <BottomDrawer
        visible={accModal}
        onClose={() => setAccModal(false)}
        palette={palette}
        maxHeight="70%"
      >
        <View style={{ padding: SPACING.xl }}>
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
              placeholder={`Opening Balance (${getCurrencySymbol(displayCurr)})`}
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
      </BottomDrawer>

      <LegalDocModal docId={legalDoc} onClose={() => setLegalDoc(null)} palette={palette} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  stickySegmentBar: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  segmentWrap: {
    padding: 4,
    borderRadius: RADII.pill,
  },
  segmentTrack: {
    flexDirection: 'row',
    position: 'relative',
    gap: 4,
  },
  segmentThumb: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: RADII.pill,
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
  card: { borderRadius: CONTROLS.cardRadius, padding: SPACING.lg, marginBottom: SPACING.md, ...CARD_SHADOW },
  sectionTitle: { ...TYPOGRAPHY.sectionTitle, marginBottom: SPACING.sm },
  cfRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: SPACING.xs, gap: SPACING.sm },
  catRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: SPACING.sm, gap: SPACING.sm },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
  iconBadge: { width: 32, height: 32, borderRadius: CONTROLS.iconBoxRadius, justifyContent: 'center', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACING.sm },
  progressTrack: { height: 7, borderRadius: 4, marginTop: 6, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, gap: SPACING.md },
  pill: { height: CONTROLS.smallButtonHeight, borderRadius: CONTROLS.smallButtonRadius, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  footerNote: { textAlign: 'center', fontSize: 11, marginTop: SPACING.md, marginBottom: SPACING.lg },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: SPACING.xl },
  modalCard: { borderRadius: CONTROLS.modalRadius, padding: SPACING.xl, ...CARD_SHADOW },
  input: { minHeight: CONTROLS.inputHeight, borderWidth: 1, borderRadius: CONTROLS.inputRadius, paddingHorizontal: SPACING.md, paddingVertical: 11, marginBottom: SPACING.md },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: SPACING.sm },
});
