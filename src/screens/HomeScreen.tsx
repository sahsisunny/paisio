import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
import { computeGroupBalances } from '../domain/splits';
import { LoanInstallment, Transaction, TransactionType } from '../domain/types';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/AppContext';
import { CARD_SHADOW, RADII, SPACING, TYPOGRAPHY, useThemePalette } from '../theme/tokens';

export const HomeScreen: React.FC = () => {
  const {
    settings,
    updateSettings,
    accounts,
    categories,
    transactions,
    loans,
    loanInstallments,
    groups,
    groupExpenses,
    groupSettlements,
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

  const today = new Date().toISOString().slice(0, 10);
  const { startISO, endISO } = useMemo(() => getPeriodDateRange('monthly'), []);

  const monthCashFlow = useMemo(
    () => computeCashFlow(transactions, startISO, endISO),
    [transactions, startISO, endISO]
  );

  const topCategory = useMemo(
    () =>
      computeCategoryBreakdown(
        transactions,
        categories,
        groups,
        groupExpenses,
        startISO,
        endISO,
        settings.groupAnalyticsMode
      )[0],
    [transactions, categories, groups, groupExpenses, startISO, endISO, settings.groupAnalyticsMode]
  );

  const groupWidgetSummary = useMemo(() => {
    const activeGroups = groups.filter((g) => !g.isDeleted);
    let netMinor = 0;
    for (const g of activeGroups) {
      const bals = computeGroupBalances(g, groupExpenses, groupSettlements);
      const self = bals.find((b) => b.isSelf);
      if (self) netMinor += self.netBalanceMinor;
    }
    return { count: activeGroups.length, netMinor };
  }, [groups, groupExpenses, groupSettlements]);

  const activeLoansCount = useMemo(
    () => loans.filter((l) => !l.isDeleted && l.status === 'active').length,
    [loans]
  );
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
    <ScrollView
      style={[styles.container, { backgroundColor: palette.bg }]}
      contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 92 }]}
      keyboardShouldPersistTaps="handled"
    >
      {/* Net Worth Hero Card */}
      <GlassSurface
        palette={palette}
        variant="hero"
        tintColor={palette.isDark ? 'rgba(15, 118, 110, 0.72)' : 'rgba(15, 118, 110, 0.85)'}
        style={styles.heroCard}
      >
        <View style={styles.heroTop}>
          <Text style={styles.heroLabel}>{t.home.netWorth}</Text>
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
              <Text style={styles.eyeToggle}>{settings.hideBalances ? 'Show' : 'Hide'}</Text>
            </Pressable>
        </View>
        <Text style={[styles.heroValue, { fontVariant: ['tabular-nums'] }]}>
          {mask(netWorth.netWorthMinor)}
        </Text>

        <View style={styles.heroGrid}>
          <View style={styles.heroMetric}>
            <Text style={styles.metricLabel}>{t.home.liquidAssets}</Text>
            <Text style={styles.metricValue}>{mask(netWorth.liquidAssetsMinor)}</Text>
          </View>
          <View style={styles.heroMetric}>
            <Text style={styles.metricLabel}>{t.home.moneyLent}</Text>
            <Text style={styles.metricValue}>{mask(netWorth.moneyLentOutstandingMinor)}</Text>
          </View>
          <View style={styles.heroMetric}>
            <Text style={styles.metricLabel}>{t.home.loansOwed}</Text>
            <Text style={styles.metricValue}>{mask(netWorth.loansBorrowedOutstandingMinor)}</Text>
          </View>
          <View style={styles.heroMetric}>
            <Text style={styles.metricLabel}>{t.home.cardDues}</Text>
            <Text style={styles.metricValue}>{mask(netWorth.creditCardDuesMinor)}</Text>
          </View>
        </View>
      </GlassSurface>

      {/* Quick-Add Bar */}
      <QuickAddBar />

      {/* Quick Actions Strip */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.quickStrip}
      >
        {[
          {
            label: 'Add Expense',
            icon: 'remove-circle-outline' as const,
            color: palette.expense,
            bg: palette.expenseSoft,
            onPress: () => {
              setEditingTx(null);
              setComposerType('expense');
              setComposerOpen(true);
            },
          },
          {
            label: 'Add Income',
            icon: 'add-circle-outline' as const,
            color: palette.income,
            bg: palette.incomeSoft,
            onPress: () => {
              setEditingTx(null);
              setComposerType('income');
              setComposerOpen(true);
            },
          },
          {
            label: 'Split Bill',
            icon: 'people-outline' as const,
            color: palette.primary,
            bg: palette.primarySoft,
            onPress: () => router.push('/(tabs)/groups'),
          },
          {
            label: 'Loans & EMI',
            icon: 'card-outline' as const,
            color: '#7C3AED',
            bg: palette.surfaceAlt,
            onPress: () => router.push('/(tabs)/loans'),
          },
          {
            label: 'Analytics',
            icon: 'pie-chart-outline' as const,
            color: '#2563EB',
            bg: palette.surfaceAlt,
            onPress: () => router.push('/(tabs)/insights'),
          },
        ].map((act) => (
          <Pressable
            key={act.label}
            onPress={act.onPress}
            style={[
              styles.quickActionPill,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: act.bg }]}>
              <Ionicons name={act.icon} size={14} color={act.color} />
            </View>
            <Text style={{ color: palette.text, fontSize: 12, fontWeight: '700' }}>{act.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Modern 2x2 Bento Widgets Grid */}
      <View style={styles.widgetGrid}>
        {/* Expenses & Cash Flow Widget */}
        <Pressable onPress={() => router.push('/(tabs)/ledger')} style={styles.widgetCell}>
          <GlassSurface palette={palette} variant="card" style={styles.widgetCard}>
            <View style={styles.widgetTop}>
              <View style={[styles.widgetBadge, { backgroundColor: palette.expenseSoft }]}>
                <Ionicons name="receipt-outline" size={15} color={palette.expense} />
              </View>
              <Text style={[styles.widgetLabel, { color: palette.textMuted }]}>This Month</Text>
            </View>
            <Text style={[styles.widgetValue, { color: palette.expense }]} numberOfLines={1}>
              {mask(monthCashFlow.spendingMinor)}
            </Text>
            <View style={[styles.miniBarTrack, { backgroundColor: palette.surfaceAlt }]}>
              <View
                style={[
                  styles.miniBarFill,
                  {
                    backgroundColor: palette.expense,
                    width: `${Math.min(
                      100,
                      monthCashFlow.incomeMinor > 0
                        ? Math.round((monthCashFlow.spendingMinor / monthCashFlow.incomeMinor) * 100)
                        : monthCashFlow.spendingMinor > 0
                        ? 100
                        : 0
                    )}%`,
                  },
                ]}
              />
            </View>
            <Text style={[styles.widgetSub, { color: palette.textMuted }]} numberOfLines={1}>
              In: {mask(monthCashFlow.incomeMinor)}
            </Text>
          </GlassSurface>
        </Pressable>

        {/* Groups Balance Widget */}
        <Pressable onPress={() => router.push('/(tabs)/groups')} style={styles.widgetCell}>
          <GlassSurface palette={palette} variant="card" style={styles.widgetCard}>
            <View style={styles.widgetTop}>
              <View style={[styles.widgetBadge, { backgroundColor: palette.primarySoft }]}>
                <Ionicons name="people-outline" size={15} color={palette.primary} />
              </View>
              <Text style={[styles.widgetLabel, { color: palette.textMuted }]}>Groups</Text>
            </View>
            <Text
              style={[
                styles.widgetValue,
                {
                  color:
                    groupWidgetSummary.netMinor > 0
                      ? palette.income
                      : groupWidgetSummary.netMinor < 0
                      ? palette.expense
                      : palette.text,
                },
              ]}
              numberOfLines={1}
            >
              {groupWidgetSummary.netMinor === 0
                ? 'Settled'
                : `${groupWidgetSummary.netMinor > 0 ? '+' : '-'}${mask(
                    Math.abs(groupWidgetSummary.netMinor)
                  )}`}
            </Text>
            <Text style={[styles.widgetSub, { color: palette.textMuted }]} numberOfLines={1}>
              {groupWidgetSummary.count} active group{groupWidgetSummary.count === 1 ? '' : 's'}
            </Text>
          </GlassSurface>
        </Pressable>

        {/* Analytics Widget */}
        <Pressable onPress={() => router.push('/(tabs)/insights')} style={styles.widgetCell}>
          <GlassSurface palette={palette} variant="card" style={styles.widgetCard}>
            <View style={styles.widgetTop}>
              <View style={[styles.widgetBadge, { backgroundColor: palette.incomeSoft }]}>
                <Ionicons name="pie-chart-outline" size={15} color={palette.income} />
              </View>
              <Text style={[styles.widgetLabel, { color: palette.textMuted }]}>Analytics</Text>
            </View>
            <Text style={[styles.widgetValue, { color: palette.text }]} numberOfLines={1}>
              {topCategory ? mask(topCategory.amountMinor) : '₹0'}
            </Text>
            <Text style={[styles.widgetSub, { color: palette.textMuted }]} numberOfLines={1}>
              {topCategory ? `Top: ${topCategory.categoryName}` : 'No spending yet'}
            </Text>
          </GlassSurface>
        </Pressable>

        {/* Loans & EMIs Widget */}
        <Pressable onPress={() => router.push('/(tabs)/loans')} style={styles.widgetCell}>
          <GlassSurface palette={palette} variant="card" style={styles.widgetCard}>
            <View style={styles.widgetTop}>
              <View style={[styles.widgetBadge, { backgroundColor: palette.warningSoft }]}>
                <Ionicons name="card-outline" size={15} color={palette.warning} />
              </View>
              <Text style={[styles.widgetLabel, { color: palette.textMuted }]}>Loans & EMI</Text>
            </View>
            <Text style={[styles.widgetValue, { color: palette.text }]} numberOfLines={1}>
              {activeLoansCount} Active
            </Text>
            <Text style={[styles.widgetSub, { color: palette.textMuted }]} numberOfLines={1}>
              {dueSoonInsts.length > 0
                ? `${dueSoonInsts.length} due this week`
                : 'No EMIs due soon'}
            </Text>
          </GlassSurface>
        </Pressable>
      </View>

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
                  Due {inst.dueDateISO} · {formatMoney(inst.totalMinor)}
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
                Recurring ({rec.frequency}) · {formatMoney(rec.amountMinor)}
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
        <Pressable
          onPress={() => {
            setEditingTx(null);
            setComposerOpen(true);
          }}
          style={[styles.smallBtn, { backgroundColor: palette.primarySoft, marginTop: 12 }]}
        >
          <Text style={[styles.smallBtnText, { color: palette.primary }]}>+ Add Entry</Text>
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
  heroGrid: { flexDirection: 'row', justifyContent: 'space-between', marginTop: SPACING.md, gap: SPACING.sm },
  heroMetric: { flex: 1 },
  metricLabel: { color: '#99F6E4', fontSize: 11, fontWeight: '500' },
  metricValue: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', marginTop: 3 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
    marginTop: SPACING.xs,
  },
  sectionTitle: { ...TYPOGRAPHY.sectionTitle },
  actionLink: { fontSize: 13, fontWeight: '700' },
  card: { borderRadius: RADII.lg, padding: SPACING.md, marginBottom: SPACING.sm, ...CARD_SHADOW },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  cardTitle: { ...TYPOGRAPHY.cardTitle },
  cardSub: { ...TYPOGRAPHY.caption, marginTop: 3 },
  dupWarn: { fontSize: 11, fontWeight: '700', marginTop: SPACING.xs },
  propBtns: { flexDirection: 'row', gap: SPACING.xs },
  smallBtn: { borderRadius: RADII.sm, paddingHorizontal: SPACING.md, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  smallBtnText: { fontSize: 12, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  modalCard: { borderRadius: RADII.xl, padding: SPACING.xl, ...CARD_SHADOW },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: SPACING.sm },
  textArea: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACING.md,
    minHeight: 88,
    textAlignVertical: 'top',
    fontSize: 14,
  },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: SPACING.sm, marginTop: SPACING.md },
  quickStrip: {
    gap: 8,
    paddingBottom: SPACING.sm,
    marginBottom: 4,
  },
  quickActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  quickActionIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  widgetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  widgetCell: {
    width: '48.5%',
  },
  widgetCard: {
    borderRadius: RADII.lg,
    padding: SPACING.md,
    minHeight: 108,
    justifyContent: 'space-between',
    ...CARD_SHADOW,
  },
  widgetTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  widgetBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  widgetLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  widgetValue: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 8,
    fontVariant: ['tabular-nums'],
  },
  widgetSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 4,
  },
  miniBarTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 6,
  },
  miniBarFill: {
    height: '100%',
    borderRadius: 3,
  },
});

