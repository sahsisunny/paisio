import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface } from '../components/GlassSurface';
import { QuickAddBar } from '../components/QuickAddBar';
import { TransactionFormModal } from '../components/TransactionFormModal';
import { TransactionRow } from '../components/TransactionRow';
import { computeNetWorth } from '../domain/insights';
import { formatMoney } from '../domain/money';
import { convertMinorCurrency } from '../domain/p2Features';
import { LoanInstallment, Transaction } from '../domain/types';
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
    recurringItems,
    markInstallmentPaid,
    postRecurringItem,
  } = useAppStore();

  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);
  const insets = useSafeAreaInsets();
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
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
  smallBtn: { borderRadius: RADII.sm, paddingHorizontal: SPACING.md, paddingVertical: 8 },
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
});

