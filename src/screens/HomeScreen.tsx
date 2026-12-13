import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppUpdateBanner } from '../components/AppUpdateBanner';
import { CategoryDonutChart } from '../components/AnalyticsCharts';
import { FloatingActionPill } from '../components/FloatingActionPill';
import { GlassSurface } from '../components/GlassSurface';
import { QuickAddBar } from '../components/QuickAddBar';
import { TransactionFormModal } from '../components/TransactionFormModal';
import { TransactionRow } from '../components/TransactionRow';
import {
  computeCashFlow,
  computeCategoryBreakdown,
  computeNetWorth,
  getPeriodDateRange,
} from '../domain/insights';
import { formatMoney } from '../domain/money';
import { convertMinorCurrency } from '../domain/p2Features';
import { LoanInstallment, Transaction, TransactionType } from '../domain/types';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/AppContext';
import { CARD_SHADOW, CONTROLS, RADII, SPACING, TYPOGRAPHY, useThemePalette } from '../theme/tokens';

export const HomeScreen: React.FC = () => {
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
    recurringItems,
    markInstallmentPaid,
    postRecurringItem,
  } = useAppStore();

  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);
  const insets = useSafeAreaInsets();
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [composerType, setComposerType] = useState<TransactionType>('expense');
  const [composerOpen, setComposerOpen] = useState(false);

  const installmentsByLoan = useMemo(() => {
    const map: Record<string, LoanInstallment[]> = {};
    for (const inst of loanInstallments) {
      if (!map[inst.loanId]) map[inst.loanId] = [];
      map[inst.loanId].push(inst);
    }
    return map;
  }, [loanInstallments]);

  const netWorth = useMemo(
    () => computeNetWorth(accounts, loans, installmentsByLoan),
    [accounts, loans, installmentsByLoan]
  );

  const { startISO: monthStartISO, endISO: monthEndISO } = useMemo(
    () => getPeriodDateRange('monthly'),
    []
  );

  const monthCashFlow = useMemo(
    () => computeCashFlow(transactions, monthStartISO, monthEndISO),
    [transactions, monthStartISO, monthEndISO]
  );

  const categoryBreakdown = useMemo(
    () =>
      computeCategoryBreakdown(
        transactions,
        categories,
        groups,
        groupExpenses,
        monthStartISO,
        monthEndISO,
        settings.groupAnalyticsMode
      ),
    [
      transactions,
      categories,
      groups,
      groupExpenses,
      monthStartISO,
      monthEndISO,
      settings.groupAnalyticsMode,
    ]
  );

  const today = new Date().toISOString().slice(0, 10);
  const dueSoonInsts = useMemo(() => {
    const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    return loanInstallments
      .filter((i) => i.status !== 'paid' && i.dueDateISO <= nextWeek)
      .sort((a, b) => a.dueDateISO.localeCompare(b.dueDateISO))
      .slice(0, 4);
  }, [loanInstallments]);

  const dueRecurring = useMemo(
    () => recurringItems.filter((r) => !r.isDeleted && r.isActive && r.nextDueDateISO <= today),
    [recurringItems, today]
  );

  const futureTxs = useMemo(
    () =>
      transactions
        .filter((tx) => !tx.isDeleted && tx.dateISO.slice(0, 10) > today)
        .sort((a, b) => a.dateISO.localeCompare(b.dateISO)),
    [transactions, today]
  );

  const recentTxs = useMemo(
    () =>
      transactions
        .filter((tx) => !tx.isDeleted && tx.dateISO.slice(0, 10) <= today)
        .sort((a, b) => b.dateISO.localeCompare(a.dateISO))
        .slice(0, 8),
    [transactions, today]
  );

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const defaultAccountId = accounts.find((a) => !a.isArchived)?.id ?? '';

  const displayCurr = settings.displayCurrency || 'INR';
  const mask = (minor: number) =>
    settings.hideBalances
      ? '••••'
      : formatMoney(convertMinorCurrency(minor, 'INR', displayCurr), displayCurr);

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScrollView
        style={[styles.container, { backgroundColor: palette.bg }]}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 92 }]}
        keyboardShouldPersistTaps="handled"
      >
      <AppUpdateBanner palette={palette} />

      {/* Net Worth Hero Card */}
      <GlassSurface
        palette={palette}
        variant="hero"
        tintColor={palette.isDark ? 'rgba(15, 118, 110, 0.72)' : 'rgba(15, 118, 110, 0.85)'}
        style={styles.heroCard}
      >
        <View style={styles.heroTop}>
          <Text style={styles.heroLabel}>
            {settings.userName ? `${settings.userName} · ${t.home.netWorth}` : t.home.netWorth}
          </Text>
            <Pressable
              onPress={() => updateSettings({ hideBalances: !settings.hideBalances })}
              accessibilityRole="button"
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Ionicons
                name={settings.hideBalances ? 'eye-outline' : 'eye-off-outline'}
                size={15}
                color="#FFFFFF"
              />
              <Text style={styles.eyeToggle}>
                {settings.hideBalances ? t.common.show : t.common.hide}
              </Text>
            </Pressable>
        </View>
        <Text style={[styles.heroValue, { fontVariant: ['tabular-nums'] }]}>
          {mask(netWorth.netWorthMinor)}
        </Text>

        <View style={styles.heroGrid}>
          {[
            [
              { label: t.home.liquidAssets, value: mask(netWorth.liquidAssetsMinor) },
              { label: t.home.moneyLent, value: mask(netWorth.moneyLentOutstandingMinor) },
            ],
            [
              { label: t.home.loansOwed, value: mask(netWorth.loansBorrowedOutstandingMinor) },
              { label: t.home.cardDues, value: mask(netWorth.creditCardDuesMinor) },
            ],
          ].map((row, rowIndex) => (
            <View key={rowIndex} style={styles.heroRow}>
              {row.map((item) => (
                <View key={item.label} style={styles.heroMetric}>
                  <Text style={styles.metricLabel} numberOfLines={1}>
                    {item.label}
                  </Text>
                  <Text
                    style={[styles.metricValue, { fontVariant: ['tabular-nums'] }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {item.value}
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      </GlassSurface>

      {/* Quick-Add Bar */}
      <QuickAddBar />

      {/* This Month Cash Flow */}
      <Pressable
        onPress={() => router.push('/(tabs)/insights')}
        style={[
          styles.cashFlowCard,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <View style={styles.sectionHeader}>
          <Text style={[styles.cardTitle, { color: palette.text }]}>{t.insights.cashFlow}</Text>
          <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />
        </View>
        <View style={styles.cashFlowGrid}>
          <View style={styles.cashFlowCol}>
            <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
              {t.insights.income}
            </Text>
            <Text
              style={[styles.cashFlowVal, { color: palette.income, fontVariant: ['tabular-nums'] }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {mask(monthCashFlow.incomeMinor)}
            </Text>
          </View>
          <View style={[styles.cashFlowDivider, { backgroundColor: palette.border }]} />
          <View style={styles.cashFlowCol}>
            <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
              {t.insights.spending}
            </Text>
            <Text
              style={[styles.cashFlowVal, { color: palette.expense, fontVariant: ['tabular-nums'] }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {mask(monthCashFlow.spendingMinor)}
            </Text>
          </View>
          <View style={[styles.cashFlowDivider, { backgroundColor: palette.border }]} />
          <View style={styles.cashFlowCol}>
            <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
              {t.insights.savings}
            </Text>
            <Text
              style={[
                styles.cashFlowVal,
                {
                  color: monthCashFlow.netSavingsMinor >= 0 ? palette.primary : palette.expense,
                  fontVariant: ['tabular-nums'],
                },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {mask(monthCashFlow.netSavingsMinor)}
            </Text>
          </View>
        </View>
      </Pressable>

      {/* Spending Breakdown */}
      {categoryBreakdown.length > 0 ? (
        <CategoryDonutChart
          items={categoryBreakdown}
          displayCurrency={displayCurr}
          palette={palette}
          onSelectCategory={() => router.push('/(tabs)/ledger')}
        />
      ) : null}

      {/* Due Soon: EMIs & Recurring */}
      <Text style={[styles.sectionTitle, { color: palette.text, marginTop: 8, marginBottom: 8 }]}>
        {t.home.dueSoon}
      </Text>

      {dueSoonInsts.length === 0 && dueRecurring.length === 0 && futureTxs.length === 0 ? (
        <GlassSurface palette={palette} variant="card" style={styles.card}>
          <Text style={[styles.cardSub, { color: palette.textMuted }]}>{t.home.noDueSoon}</Text>
        </GlassSurface>
      ) : null}

      {futureTxs.map((tx) => (
        <TransactionRow
          key={tx.id}
          tx={tx}
          category={catMap.get(tx.categoryId ?? '')}
          accountName={accMap.get(tx.accountId)?.name}
          hideBalance={settings.hideBalances}
          displayCurrency={displayCurr}
          palette={palette}
          onPress={() => setEditingTx(tx)}
        />
      ))}

      {dueSoonInsts.map((inst) => {
        const loan = loans.find((l) => l.id === inst.loanId);
        return (
          <GlassSurface key={inst.id} palette={palette} variant="card" style={styles.card}>
            <View style={styles.cardRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>
                  {loan?.name ?? 'Loan'} — #{inst.installmentNumber}
                </Text>
                <Text style={[styles.cardSub, { color: palette.textMuted }]}>
                  Due {inst.dueDateISO} · {mask(inst.totalMinor)}
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  defaultAccountId && markInstallmentPaid(inst.id, loan?.accountId ?? defaultAccountId)
                }
                style={[styles.smallBtn, { backgroundColor: palette.primary }]}
              >
                <Text style={[styles.smallBtnText, { color: palette.primaryText }]}>
                  {t.home.markPaid}
                </Text>
              </Pressable>
            </View>
          </GlassSurface>
        );
      })}

      {dueRecurring.map((rec) => (
        <GlassSurface key={rec.id} palette={palette} variant="card" style={styles.card}>
          <View style={styles.cardRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>{rec.title}</Text>
              <Text style={[styles.cardSub, { color: palette.textMuted }]}>
                Recurring ({rec.frequency}) · {mask(rec.amountMinor)}
              </Text>
            </View>
            <Pressable
              onPress={() => postRecurringItem(rec.id)}
              style={[styles.smallBtn, { backgroundColor: palette.primary }]}
            >
              <Text style={[styles.smallBtnText, { color: palette.primaryText }]}>
                {t.home.postDraft}
              </Text>
            </Pressable>
          </View>
        </GlassSurface>
      ))}

      {/* Recent Activity */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: palette.text, marginTop: 12 }]}>
          {t.home.recentTransactions}
        </Text>
        <Pressable onPress={() => router.push('/(tabs)/ledger')} hitSlop={8}>
          <Text style={[styles.actionLink, { color: palette.primary }]}>
            {t.tabs.ledger} →
          </Text>
        </Pressable>
      </View>

      {recentTxs.map((tx) => (
        <TransactionRow
          key={tx.id}
          tx={tx}
          category={catMap.get(tx.categoryId ?? '')}
          accountName={accMap.get(tx.accountId)?.name}
          hideBalance={settings.hideBalances}
          displayCurrency={displayCurr}
          palette={palette}
          onPress={() => {
            setEditingTx(tx);
            setComposerOpen(true);
          }}
        />
      ))}

        <TransactionFormModal
          visible={composerOpen}
          editingTx={editingTx}
          initialType={composerType}
          onClose={() => {
            setComposerOpen(false);
            setEditingTx(null);
          }}
        />
      </ScrollView>

      <FloatingActionPill
        palette={palette}
        accessibilityLabel={t.ledger.addEntry}
        actions={[
          {
            key: 'expense',
            label: t.ledger.expense,
            icon: 'arrow-up-outline',
            color: palette.expense,
            onPress: () => {
              setEditingTx(null);
              setComposerType('expense');
              setComposerOpen(true);
            },
          },
          {
            key: 'income',
            label: t.ledger.income,
            icon: 'arrow-down-outline',
            color: palette.income,
            onPress: () => {
              setEditingTx(null);
              setComposerType('income');
              setComposerOpen(true);
            },
          },
          {
            key: 'transfer',
            label: t.ledger.transfer,
            icon: 'swap-horizontal-outline',
            color: palette.primary,
            onPress: () => {
              setEditingTx(null);
              setComposerType('transfer');
              setComposerOpen(true);
            },
          },
          {
            key: 'refund',
            label: t.ledger.refund,
            icon: 'return-up-back-outline',
            color: '#0EA5E9',
            onPress: () => {
              setEditingTx(null);
              setComposerType('refund');
              setComposerOpen(true);
            },
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  heroCard: { borderRadius: RADII.xl, padding: SPACING.xl, marginBottom: SPACING.lg, ...CARD_SHADOW },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroLabel: { color: '#CCFBF1', fontSize: 13, fontWeight: '600', letterSpacing: 0.2 },
  eyeToggle: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  heroValue: { color: '#FFFFFF', ...TYPOGRAPHY.heroValue, marginVertical: SPACING.sm },
  heroGrid: { marginTop: SPACING.md, gap: SPACING.sm },
  heroRow: { flexDirection: 'row', gap: SPACING.sm },
  heroMetric: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
  },
  metricLabel: { color: '#CCFBF1', fontSize: 12, fontWeight: '500' },
  metricValue: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', marginTop: 2 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
    marginTop: SPACING.xs,
  },
  sectionTitle: { ...TYPOGRAPHY.sectionTitle },
  actionLink: { fontSize: 13, fontWeight: '700' },
  card: { borderRadius: CONTROLS.cardRadius, padding: SPACING.md, marginBottom: SPACING.sm, ...CARD_SHADOW },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  cardTitle: { ...TYPOGRAPHY.cardTitle },
  cardSub: { ...TYPOGRAPHY.caption, marginTop: 3 },
  dupWarn: { fontSize: 11, fontWeight: '700', marginTop: SPACING.xs },
  propBtns: { flexDirection: 'row', gap: SPACING.xs },
  smallBtn: { height: CONTROLS.smallButtonHeight, borderRadius: CONTROLS.smallButtonRadius, paddingHorizontal: SPACING.md, alignItems: 'center', justifyContent: 'center' },
  smallBtnText: { fontSize: 12, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  modalCard: { borderRadius: CONTROLS.modalRadius, padding: SPACING.xl, ...CARD_SHADOW },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: SPACING.sm },
  textArea: {
    borderWidth: 1,
    borderRadius: CONTROLS.inputRadius,
    padding: SPACING.md,
    minHeight: 88,
    textAlignVertical: 'top',
    fontSize: 14,
  },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: SPACING.sm, marginTop: SPACING.md },
  cashFlowCard: {
    borderRadius: CONTROLS.cardRadius,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    ...CARD_SHADOW,
  },
  cashFlowGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.xs,
  },
  cashFlowCol: {
    flex: 1,
    alignItems: 'center',
  },
  cashFlowVal: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 3,
  },
  cashFlowDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
  },
});

