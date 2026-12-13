import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedSegmentedControl } from '../components/AnimatedSegmentedControl';
import { BottomDrawer } from '../components/BottomDrawer';
import { FloatingActionPill } from '../components/FloatingActionPill';
import {
  buildPoliteReminderMessage,
  computeEmiMinor,
  simulatePrepayment,
} from '../domain/loans';
import { GlassSurface } from '../components/GlassSurface';
import { formatMoney, getCurrencySymbol, parseMoneyInput } from '../domain/money';
import { computeDebtToIncome, simulateDebtStrategy } from '../domain/p2Features';
import {
  InterestMethod,
  InterestRateUnit,
  Loan,
  LoanDirection,
  LoanKind,
} from '../domain/types';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/AppContext';
import { CARD_SHADOW, CONTROLS, RADII, SPACING, TYPOGRAPHY, useThemePalette } from '../theme/tokens';

type LoanSubTab = 'borrowed' | 'lent' | 'cards';

export const LoansScreen: React.FC = () => {
  const {
    settings,
    accounts,
    transactions,
    loans,
    loanInstallments,
    addLoan,
    updateLoan,
    deleteLoan,
    markInstallmentPaid,
    applyLoanPrepayment,
  } = useAppStore();

  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);
  const insets = useSafeAreaInsets();

  const [subTab, setSubTab] = useState<LoanSubTab>('borrowed');
  const [newLoanModal, setNewLoanModal] = useState(false);
  const [editingLoan, setEditingLoan] = useState<Loan | null>(null);
  const [scheduleLoan, setScheduleLoan] = useState<Loan | null>(null);
  const [prepayLoan, setPrepayLoan] = useState<Loan | null>(null);
  const [extraPayStr, setExtraPayStr] = useState('50000');

  // New loan form
  const [direction, setDirection] = useState<LoanDirection>('borrowed');
  const [kind, setKind] = useState<LoanKind>('personal');
  const [loanName, setLoanName] = useState('');
  const [counterparty, setCounterparty] = useState('');
  const [principalStr, setPrincipalStr] = useState('');
  const [rateStr, setRateStr] = useState('10');
  const [rateUnit, setRateUnit] = useState<InterestRateUnit>('per_annum');
  const [method, setMethod] = useState<InterestMethod>('reducing');
  const [tenureStr, setTenureStr] = useState('12');

  const defaultAccountId = accounts.find((a) => !a.isArchived)?.id ?? '';

  const filteredLoans = useMemo(
    () =>
      loans.filter(
        (l) => !l.isDeleted && l.direction === (subTab === 'lent' ? 'lent' : 'borrowed')
      ),
    [loans, subTab]
  );

  const creditCards = useMemo(
    () => accounts.filter((a) => !a.isDeleted && a.type === 'credit_card'),
    [accounts]
  );

  const monthPrefix = new Date().toISOString().slice(0, 7);
  const dti = useMemo(
    () => computeDebtToIncome(transactions, loans, monthPrefix),
    [transactions, loans, monthPrefix]
  );

  const [extraStrategyStr, setExtraStrategyStr] = useState('5000');
  const strategyComparison = useMemo(() => {
    const extraMinor = parseMoneyInput(extraStrategyStr) ?? 0;
    return {
      avalanche: simulateDebtStrategy(loans, loanInstallments, extraMinor, 'avalanche'),
      snowball: simulateDebtStrategy(loans, loanInstallments, extraMinor, 'snowball'),
    };
  }, [loans, loanInstallments, extraStrategyStr]);

  const scheduleForSelected = useMemo(() => {
    if (!scheduleLoan) return [];
    return loanInstallments
      .filter((i) => i.loanId === scheduleLoan.id)
      .sort((a, b) => a.installmentNumber - b.installmentNumber);
  }, [loanInstallments, scheduleLoan]);

  const prepaySim = useMemo(() => {
    if (!prepayLoan) return null;
    const extraMinor = parseMoneyInput(extraPayStr) ?? 0;
    const insts = loanInstallments.filter((i) => i.loanId === prepayLoan.id);
    return simulatePrepayment(prepayLoan, insts, extraMinor, 'reduce_tenure');
  }, [prepayLoan, extraPayStr, loanInstallments]);

  const emiPreview = useMemo(() => {
    const p = parseMoneyInput(principalStr) ?? 0;
    const tMonths = parseInt(tenureStr, 10) || 0;
    const r = parseFloat(rateStr) || 0;
    if (p <= 0 || tMonths <= 0) return null;
    const emiMinor = computeEmiMinor(p, r, rateUnit, tMonths, method);
    const totalPayable = emiMinor * tMonths;
    const totalInterest = Math.max(0, totalPayable - p);
    return { emiMinor, totalInterest, totalPayable };
  }, [principalStr, tenureStr, rateStr, rateUnit, method]);

  const handleCreateLoan = async () => {
    const principalMinor = parseMoneyInput(principalStr);
    const tenureMonths = parseInt(tenureStr, 10);
    const rate = parseFloat(rateStr) || 0;
    if (!principalMinor || !tenureMonths || !loanName.trim()) {
      Alert.alert('Missing fields', 'Enter loan name, principal, and tenure.');
      return;
    }

    if (editingLoan) {
      await updateLoan({
        ...editingLoan,
        name: loanName.trim(),
        counterpartyName: counterparty.trim() || editingLoan.counterpartyName,
      });
      setEditingLoan(null);
      setLoanName('');
      setCounterparty('');
      setPrincipalStr('');
      setNewLoanModal(false);
      return;
    }

    await addLoan({
      name: loanName.trim(),
      direction,
      kind,
      counterpartyName: counterparty.trim() || (direction === 'lent' ? 'Friend' : 'Bank'),
      principalMinor,
      interestRatePct: rate,
      rateUnit,
      interestMethod: rate === 0 ? 'zero' : method,
      tenureMonths,
      startDateISO: new Date().toISOString().slice(0, 10),
      emiDayOfMonth: 5,
      accountId: defaultAccountId,
      reminderEnabled: true,
      currency: 'INR',
    });

    setLoanName('');
    setCounterparty('');
    setPrincipalStr('');
    setNewLoanModal(false);
  };

  const handleRemind = async (loan: Loan) => {
    const unpaid = loanInstallments
      .filter((i) => i.loanId === loan.id && i.status !== 'paid')
      .sort((a, b) => a.installmentNumber - b.installmentNumber);
    const nextInst = unpaid[0];
    if (!nextInst) return;
    const msg = buildPoliteReminderMessage(
      loan.counterpartyName,
      nextInst.totalMinor,
      nextInst.dueDateISO,
      settings.language
    );
    await Share.share({ message: msg });
  };

  const handleApplyPrepay = async () => {
    if (!prepayLoan || !defaultAccountId) return;
    const extraMinor = parseMoneyInput(extraPayStr);
    if (!extraMinor || extraMinor <= 0) return;
    await applyLoanPrepayment(prepayLoan.id, extraMinor, defaultAccountId);
    setPrepayLoan(null);
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScrollView
        style={[styles.container, { backgroundColor: palette.bg }]}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 92 }]}
      >
      {/* Sub-tabs */}
      <AnimatedSegmentedControl<LoanSubTab>
        options={[
          { value: 'borrowed', label: t.loans.borrowed },
          { value: 'lent', label: t.loans.lent },
          { value: 'cards', label: t.loans.cards },
        ]}
        value={subTab}
        onChange={setSubTab}
        palette={palette}
        style={{ marginBottom: SPACING.md }}
      />

      {subTab !== 'cards' ? (
        <>
          {/* P1: Debt-to-Income & P2: Avalanche vs Snowball */}
          {subTab === 'borrowed' && filteredLoans.length > 0 ? (
            <GlassSurface palette={palette} variant="card" style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>
                  Debt-to-Income (DTI): {dti.dtiPercent}% ({dti.band.toUpperCase()})
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                  EMI {formatMoney(dti.monthlyEmiMinor)}/mo
                </Text>
              </View>
              <Text style={{ color: palette.textMuted, fontSize: 11, marginTop: 6 }}>
                Avalanche vs Snowball (Extra {getCurrencySymbol(settings.displayCurrency)}{extraStrategyStr}/mo):
              </Text>
              <View style={[styles.rowBetween, { marginTop: 4 }]}>
                <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }}>
                  Avalanche: {strategyComparison.avalanche.monthsToDebtFree}m · Int{' '}
                  {formatMoney(strategyComparison.avalanche.totalInterestMinor)}
                </Text>
                <Text style={{ color: palette.text, fontSize: 12, fontWeight: '600' }}>
                  Snowball: {strategyComparison.snowball.monthsToDebtFree}m
                </Text>
              </View>
              <TextInput
                value={extraStrategyStr}
                onChangeText={setExtraStrategyStr}
                keyboardType="decimal-pad"
                placeholder={`Extra monthly ${getCurrencySymbol(settings.displayCurrency)}`}
                placeholderTextColor={palette.textMuted}
                style={[styles.input, { marginTop: 8, marginBottom: 0, color: palette.text, borderColor: palette.border }]}
              />
            </GlassSurface>
          ) : null}
        </>
      ) : null}

      {subTab === 'cards' ? (
        creditCards.length === 0 ? (
          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={{ color: palette.textMuted }}>
              No credit cards added yet. Add a Credit Card account in Insights & Settings.
            </Text>
          </View>
        ) : (
          creditCards.map((cc) => {
            const used = Math.abs(Math.min(0, cc.balanceMinor));
            const limit = cc.creditLimitMinor ?? 0;
            const utilPct = limit > 0 ? Math.round((used / limit) * 100) : 0;
            return (
              <GlassSurface key={cc.id} palette={palette} variant="card" style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Ionicons name="card" size={18} color={palette.primary} />
                    <Text style={[styles.cardTitle, { color: palette.text }]}>{cc.name}</Text>
                  </View>
                  <Text style={{ color: palette.expense, fontWeight: '800', fontSize: 16 }}>
                    {formatMoney(used)}
                  </Text>
                </View>
                <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 4 }}>
                  {t.loans.creditLimit}: {formatMoney(limit)} ({utilPct}% used) · Due day: {cc.dueDay ?? 5}
                </Text>
                {cc.minimumDueMinor ? (
                  <Text style={{ color: palette.warning, fontSize: 12, marginTop: 4, fontWeight: '600' }}>
                    {t.loans.minDue}: {formatMoney(cc.minimumDueMinor)}
                  </Text>
                ) : null}
              </GlassSurface>
            );
          })
        )
      ) : (
        filteredLoans.map((loan) => {
          const insts = loanInstallments.filter((i) => i.loanId === loan.id);
          const unpaid = insts.filter((i) => i.status !== 'paid');
          const remainingPrincipal = unpaid.reduce((s, i) => s + i.principalMinor, 0);
          const emi = computeEmiMinor(
            loan.principalMinor,
            loan.interestRatePct,
            loan.rateUnit,
            loan.tenureMonths,
            loan.interestMethod
          );
          const paidCount = insts.length - unpaid.length;
          const progressPct = insts.length > 0 ? Math.round((paidCount / insts.length) * 100) : 0;

          return (
            <GlassSurface key={loan.id} palette={palette} variant="card" style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cardTitle, { color: palette.text }]}>{loan.name}</Text>
                  <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                    {loan.counterpartyName} · {loan.interestRatePct}%{' '}
                    {loan.rateUnit === 'per_month' ? 'p.m.' : 'p.a.'} · {paidCount}/{insts.length} paid
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
                    {formatMoney(remainingPrincipal)}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                    {t.loans.emi}: {formatMoney(emi)}
                  </Text>
                </View>
              </View>

              <View style={[styles.progressTrack, { backgroundColor: palette.surfaceAlt }]}>
                <View style={[styles.progressFill, { width: `${progressPct}%`, backgroundColor: palette.primary }]} />
              </View>

              <View style={styles.loanActions}>
                <Pressable
                  onPress={() => setScheduleLoan(loan)}
                  style={[styles.actionBtn, { backgroundColor: palette.surfaceAlt }]}
                >
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: '700' }}>
                    {t.loans.schedule}
                  </Text>
                </Pressable>
                {loan.direction === 'borrowed' && loan.status === 'active' ? (
                  <Pressable
                    onPress={() => setPrepayLoan(loan)}
                    style={[styles.actionBtn, { backgroundColor: palette.primarySoft }]}
                  >
                    <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }}>
                      {t.loans.prepay}
                    </Text>
                  </Pressable>
                ) : null}
                {loan.direction === 'lent' && loan.status === 'active' ? (
                  <Pressable
                    onPress={() => handleRemind(loan)}
                    style={[styles.actionBtn, { backgroundColor: palette.primarySoft }]}
                  >
                    <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }}>
                      {t.loans.remind}
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => {
                    setEditingLoan(loan);
                    setLoanName(loan.name);
                    setCounterparty(loan.counterpartyName);
                    setPrincipalStr((loan.principalMinor / 100).toString());
                    setNewLoanModal(true);
                  }}
                  style={[styles.actionBtn, { backgroundColor: palette.surfaceAlt }]}
                >
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: '700' }}>Edit</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    Alert.alert('Delete Loan', `Delete "${loan.name}"?`, [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => void deleteLoan(loan.id) },
                    ])
                  }
                  style={[styles.actionBtn, { backgroundColor: palette.expenseSoft }]}
                >
                  <Text style={{ color: palette.expense, fontSize: 12, fontWeight: '700' }}>Delete</Text>
                </Pressable>
              </View>
            </GlassSurface>
          );
        })
      )}

      {/* Amortization Schedule Drawer */}
      <BottomDrawer
        visible={Boolean(scheduleLoan)}
        onClose={() => setScheduleLoan(null)}
        palette={palette}
        maxHeight="88%"
      >
        <ScrollView contentContainerStyle={{ padding: SPACING.xl }}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>
              {scheduleLoan?.name} — {t.loans.schedule}
            </Text>
            <Pressable onPress={() => setScheduleLoan(null)}>
              <Text style={{ color: palette.primary, fontWeight: '700' }}>Close</Text>
            </Pressable>
          </View>

          {scheduleForSelected.map((inst) => (
            <View
              key={inst.id}
              style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
            >
              <View style={styles.rowBetween}>
                <View>
                  <Text style={{ color: palette.text, fontWeight: '700' }}>
                    #{inst.installmentNumber} · {inst.dueDateISO}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                    Principal: {formatMoney(inst.principalMinor)} · Interest:{' '}
                    {formatMoney(inst.interestMinor)}
                  </Text>
                </View>
                {inst.status === 'paid' ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Ionicons name="checkmark-circle" size={16} color={palette.income} />
                    <Text style={{ color: palette.income, fontWeight: '700' }}>Paid</Text>
                  </View>
                ) : (
                  <Pressable
                    onPress={() =>
                      defaultAccountId &&
                      markInstallmentPaid(inst.id, scheduleLoan?.accountId ?? defaultAccountId)
                    }
                    style={[styles.actionBtn, { backgroundColor: palette.primary }]}
                  >
                    <Text style={{ color: palette.primaryText, fontSize: 12, fontWeight: '700' }}>
                      Pay {formatMoney(inst.totalMinor)}
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          ))}
        </ScrollView>
      </BottomDrawer>

      {/* Prepayment Simulator Drawer */}
      <BottomDrawer
        visible={Boolean(prepayLoan)}
        onClose={() => setPrepayLoan(null)}
        palette={palette}
        maxHeight="65%"
      >
        <View style={{ padding: SPACING.xl }}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>{t.loans.simulateTitle}</Text>
            <Text style={{ color: palette.textMuted, fontSize: 12, marginBottom: 6 }}>
              {t.loans.extraPayment}
            </Text>
            <TextInput
              value={extraPayStr}
              onChangeText={setExtraPayStr}
              keyboardType="decimal-pad"
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            {prepaySim ? (
              <View style={[styles.simBox, { backgroundColor: palette.primarySoft }]}>
                <Text style={{ color: palette.text, fontWeight: '700', fontSize: 14 }}>
                  {t.loans.interestSaved}: {formatMoney(prepaySim.interestSavedMinor)}
                </Text>
                <Text style={{ color: palette.text, fontSize: 13, marginTop: 4 }}>
                  {t.loans.monthsSaved}: {prepaySim.monthsSaved} months (Debt-free: {prepaySim.newPayoffDateISO})
                </Text>
              </View>
            ) : null}
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setPrepayLoan(null)} style={{ padding: 10 }}>
                <Text style={{ color: palette.textMuted }}>Cancel</Text>
              </Pressable>
              <Pressable onPress={handleApplyPrepay} style={[styles.actionBtn, { backgroundColor: palette.primary, paddingHorizontal: 16, paddingVertical: 10 }]}>
                <Text style={{ color: palette.primaryText, fontWeight: '700' }}>{t.loans.applyPrepay}</Text>
              </Pressable>
            </View>
        </View>
      </BottomDrawer>

      {/* New Loan Drawer */}
      <BottomDrawer
        visible={newLoanModal}
        onClose={() => setNewLoanModal(false)}
        palette={palette}
        maxHeight="88%"
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: SPACING.xl, paddingBottom: SPACING.xxl }}
        >
          <View style={styles.modalHeader}>
            <Pressable
              onPress={() => setNewLoanModal(false)}
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: palette.surfaceAlt,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="close" size={18} color={palette.text} />
            </Pressable>
            <Text style={[styles.modalTitle, { color: palette.text, marginBottom: 0 }]}>
              {editingLoan ? 'Edit Loan' : t.loans.newLoan}
            </Text>
            <Pressable
              onPress={handleCreateLoan}
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: palette.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="checkmark" size={18} color={palette.primaryText} />
            </Pressable>
          </View>

          <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
            Direction
          </Text>
          <AnimatedSegmentedControl<LoanDirection>
            options={[
              { value: 'borrowed', label: t.loans.borrowed, icon: 'arrow-down-circle-outline' },
              { value: 'lent', label: t.loans.lent, icon: 'arrow-up-circle-outline' },
            ]}
            value={direction}
            onChange={setDirection}
            palette={palette}
            style={{ marginBottom: SPACING.md }}
          />

          <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
            Category
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, marginBottom: SPACING.md }}
          >
            {(
              [
                { id: 'personal', label: 'Personal', icon: 'person-outline' },
                { id: 'home', label: 'Home', icon: 'home-outline' },
                { id: 'car', label: 'Car / Bike', icon: 'car-outline' },
                { id: 'education', label: 'Education', icon: 'school-outline' },
                { id: 'gold', label: 'Gold', icon: 'diamond-outline' },
                { id: 'other', label: 'Other', icon: 'ellipsis-horizontal-circle-outline' },
              ] as Array<{ id: LoanKind; label: string; icon: keyof typeof Ionicons.glyphMap }>
            ).map((opt) => {
              const active = kind === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setKind(opt.id)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    height: 34,
                    paddingHorizontal: 12,
                    borderRadius: RADII.pill,
                    borderWidth: 1,
                    backgroundColor: active ? palette.primary : palette.surfaceAlt,
                    borderColor: active ? palette.primary : palette.border,
                  }}
                >
                  <Ionicons
                    name={opt.icon}
                    size={14}
                    color={active ? palette.primaryText : palette.textMuted}
                  />
                  <Text
                    style={{
                      color: active ? palette.primaryText : palette.text,
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
            Loan Name
          </Text>
          <TextInput
            value={loanName}
            onChangeText={setLoanName}
            placeholder="e.g. Home Loan, Lent to Ravi"
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border }]}
          />

          <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
            {direction === 'lent' ? 'Borrower Name' : 'Lender / Bank Name'}
          </Text>
          <TextInput
            value={counterparty}
            onChangeText={setCounterparty}
            placeholder={direction === 'lent' ? 'e.g. Ravi' : 'e.g. HDFC Bank'}
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border }]}
          />

          <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
            Principal Amount ({getCurrencySymbol(settings.displayCurrency)})
          </Text>
          <TextInput
            value={principalStr}
            onChangeText={setPrincipalStr}
            keyboardType="decimal-pad"
            placeholder="e.g. 500000 or 5L"
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border }]}
          />

          <View style={{ flexDirection: 'row', gap: 10, marginBottom: SPACING.md }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
                Interest Rate
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TextInput
                  value={rateStr}
                  onChangeText={setRateStr}
                  keyboardType="decimal-pad"
                  placeholder="10"
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    {
                      flex: 1,
                      height: 46,
                      marginBottom: 0,
                      backgroundColor: palette.surface,
                      color: palette.text,
                      borderColor: palette.border,
                    },
                  ]}
                />
                <Pressable
                  onPress={() => setRateUnit(rateUnit === 'per_annum' ? 'per_month' : 'per_annum')}
                  style={{
                    height: 46,
                    paddingHorizontal: 12,
                    borderRadius: RADII.md,
                    borderWidth: 1,
                    borderColor: palette.border,
                    backgroundColor: palette.surfaceAlt,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: palette.text, fontWeight: '700', fontSize: 12 }}>
                    {rateUnit === 'per_annum' ? '% p.a.' : '% p.m.'}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={{ width: 118 }}>
              <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
                Tenure (Months)
              </Text>
              <TextInput
                value={tenureStr}
                onChangeText={setTenureStr}
                keyboardType="number-pad"
                placeholder="12"
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.input,
                  {
                    height: 46,
                    marginBottom: 0,
                    backgroundColor: palette.surface,
                    color: palette.text,
                    borderColor: palette.border,
                  },
                ]}
              />
            </View>
          </View>

          <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
            Interest Calculation Method
          </Text>
          <AnimatedSegmentedControl<InterestMethod>
            options={[
              { value: 'reducing', label: 'Reducing' },
              { value: 'flat', label: 'Flat' },
              { value: 'zero', label: 'Zero' },
            ]}
            value={method}
            onChange={setMethod}
            palette={palette}
            style={{ marginBottom: SPACING.md }}
          />

          {emiPreview ? (
            <View
              style={[
                styles.simBox,
                {
                  backgroundColor: palette.primarySoft,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                },
              ]}
            >
              <View>
                <Text style={{ color: palette.primary, fontSize: 11, fontWeight: '700' }}>
                  ESTIMATED MONTHLY EMI
                </Text>
                <Text style={{ color: palette.text, fontSize: 20, fontWeight: '800', marginTop: 2 }}>
                  {formatMoney(emiPreview.emiMinor)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
                  Total Interest
                </Text>
                <Text style={{ color: palette.text, fontSize: 14, fontWeight: '700', marginTop: 2 }}>
                  {formatMoney(emiPreview.totalInterest)}
                </Text>
              </View>
            </View>
          ) : null}

          <Pressable
            onPress={handleCreateLoan}
            style={[styles.primaryBtn, { backgroundColor: palette.primary, marginTop: 4 }]}
          >
            <Text style={{ color: palette.primaryText, fontWeight: '700', fontSize: 15 }}>
              {editingLoan ? 'Save Changes' : 'Create Loan & Generate Schedule'}
            </Text>
          </Pressable>
          </ScrollView>
        </BottomDrawer>
      </ScrollView>

      {subTab !== 'cards' ? (
        <FloatingActionPill
          palette={palette}
          accessibilityLabel={t.loans.newLoan}
          actions={[
            {
              key: 'borrowed',
              label: t.loans.borrowed,
              icon: 'arrow-down-outline',
              color: palette.expense,
              onPress: () => {
                setDirection('borrowed');
                setKind('personal');
                setNewLoanModal(true);
              },
            },
            {
              key: 'lent',
              label: t.loans.lent,
              icon: 'arrow-up-outline',
              color: palette.income,
              onPress: () => {
                setDirection('lent');
                setKind('informal');
                setNewLoanModal(true);
              },
            },
          ]}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  subTabRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md },
  subTab: { flex: 1, height: CONTROLS.smallButtonHeight + 6, borderWidth: 1, borderRadius: CONTROLS.buttonRadius, alignItems: 'center', justifyContent: 'center' },
  addLoanBtn: { height: CONTROLS.buttonHeight, borderRadius: CONTROLS.buttonRadius, alignItems: 'center', justifyContent: 'center', marginBottom: SPACING.md },
  card: { borderRadius: CONTROLS.cardRadius, padding: SPACING.lg, marginBottom: SPACING.md, ...CARD_SHADOW },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACING.sm },
  cardTitle: { ...TYPOGRAPHY.cardTitle },
  progressTrack: { height: 7, borderRadius: 4, marginVertical: SPACING.md, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  loanActions: { flexDirection: 'row', gap: SPACING.sm },
  actionBtn: { height: CONTROLS.smallButtonHeight, borderRadius: CONTROLS.smallButtonRadius, paddingHorizontal: SPACING.md, alignItems: 'center', justifyContent: 'center' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: SPACING.sm },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: SPACING.xl },
  modalCard: { borderRadius: CONTROLS.modalRadius, padding: SPACING.xl, ...CARD_SHADOW },
  input: { minHeight: CONTROLS.inputHeight, borderWidth: 1, borderRadius: CONTROLS.inputRadius, paddingHorizontal: SPACING.md, paddingVertical: 11, marginBottom: SPACING.md },
  simBox: { borderRadius: CONTROLS.inputRadius, padding: SPACING.md, marginBottom: SPACING.md },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: SPACING.sm },
  primaryBtn: { height: CONTROLS.buttonHeight, borderRadius: CONTROLS.buttonRadius, alignItems: 'center', justifyContent: 'center' },
});

