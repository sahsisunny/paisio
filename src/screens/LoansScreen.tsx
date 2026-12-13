import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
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
  Account,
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

function getLoanKindIcon(kind: LoanKind): keyof typeof Ionicons.glyphMap {
  switch (kind) {
    case 'home':
      return 'home-outline';
    case 'car':
      return 'car-outline';
    case 'education':
      return 'school-outline';
    case 'gold':
      return 'diamond-outline';
    case 'personal':
      return 'person-outline';
    case 'informal':
      return 'people-outline';
    default:
      return 'cash-outline';
  }
}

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
  const [viewLoan, setViewLoan] = useState<Loan | null>(null);
  const [viewCard, setViewCard] = useState<Account | null>(null);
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
  const [loanStep, setLoanStep] = useState<1 | 2 | 3>(1);
  const loanStepFade = useRef(new Animated.Value(1)).current;
  const loanStepSlide = useRef(new Animated.Value(0)).current;
  const counterpartyInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const principalInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const rateInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const tenureInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (newLoanModal) {
      setLoanStep(1);
      loanStepFade.setValue(1);
      loanStepSlide.setValue(0);
    }
  }, [newLoanModal, loanStepFade, loanStepSlide]);

  const goToLoanStep = (next: 1 | 2 | 3) => {
    if (next === loanStep) return;
    if (next === 2 && !loanName.trim()) {
      Alert.alert('Loan Name Required', 'Please enter a name for this loan.');
      return;
    }
    if (next === 3) {
      const p = parseMoneyInput(principalStr);
      const tm = parseInt(tenureStr, 10);
      if (!p || p <= 0 || !tm || tm <= 0) {
        Alert.alert('Enter Amount & Tenure', 'Please enter a valid principal amount and tenure in months.');
        return;
      }
    }
    const dir = next > loanStep ? 1 : -1;
    setLoanStep(next);
    loanStepFade.setValue(0.2);
    loanStepSlide.setValue(dir * 22);
    Animated.parallel([
      Animated.timing(loanStepFade, {
        toValue: 1,
        duration: 190,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(loanStepSlide, {
        toValue: 0,
        stiffness: 300,
        damping: 26,
        mass: 0.85,
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (next === 2 && !principalStr) {
        principalInputRef.current?.focus();
      }
    });
  };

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
          { value: 'borrowed', label: t.loans.borrowed, icon: 'arrow-down-circle-outline' },
          { value: 'lent', label: t.loans.lent, icon: 'arrow-up-circle-outline' },
          { value: 'cards', label: t.loans.cards, icon: 'card-outline' },
        ]}
        value={subTab}
        onChange={setSubTab}
        palette={palette}
        activeColor={palette.surface}
        activeTextColor={palette.primary}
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
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <View style={[styles.cardIconBox, { backgroundColor: palette.primarySoft }]}>
                      <Ionicons name="card" size={18} color={palette.primary} />
                    </View>
                    <Text style={[styles.cardTitle, { color: palette.text }]} numberOfLines={1}>
                      {cc.name}
                    </Text>
                  </View>
                  <Text style={{ color: palette.expense, fontWeight: '800', fontSize: 16 }}>
                    {formatMoney(used)}
                  </Text>
                </View>
                <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 6 }}>
                  {t.loans.creditLimit}: {formatMoney(limit)} ({utilPct}% used) · Due day: {cc.dueDay ?? 5}
                </Text>
                {cc.minimumDueMinor ? (
                  <Text style={{ color: palette.warning, fontSize: 12, marginTop: 4, fontWeight: '600' }}>
                    {t.loans.minDue}: {formatMoney(cc.minimumDueMinor)}
                  </Text>
                ) : null}
                <View style={[styles.loanActions, { marginTop: SPACING.md }]}>
                  <Pressable
                    onPress={() => setViewCard(cc)}
                    style={[styles.actionBtn, styles.actionBtnIcon, { backgroundColor: palette.primarySoft }]}
                  >
                    <Ionicons name="eye-outline" size={14} color={palette.primary} />
                    <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }}>
                      View
                    </Text>
                  </Pressable>
                </View>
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
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                  <View
                    style={[
                      styles.cardIconBox,
                      {
                        backgroundColor:
                          loan.direction === 'lent' ? palette.incomeSoft : palette.primarySoft,
                      },
                    ]}
                  >
                    <Ionicons
                      name={getLoanKindIcon(loan.kind)}
                      size={18}
                      color={loan.direction === 'lent' ? palette.income : palette.primary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: palette.text }]} numberOfLines={1}>
                      {loan.name}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 12 }} numberOfLines={1}>
                      {loan.counterpartyName} · {loan.interestRatePct}%{' '}
                      {loan.rateUnit === 'per_month' ? 'p.m.' : 'p.a.'} · {paidCount}/{insts.length} paid
                    </Text>
                  </View>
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
                  onPress={() => setViewLoan(loan)}
                  style={[styles.actionBtn, styles.actionBtnIcon, { backgroundColor: palette.primarySoft }]}
                >
                  <Ionicons name="eye-outline" size={14} color={palette.primary} />
                  <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }}>
                    View
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setScheduleLoan(loan)}
                  style={[styles.actionBtn, styles.actionBtnIcon, { backgroundColor: palette.surfaceAlt }]}
                >
                  <Ionicons name="calendar-outline" size={14} color={palette.text} />
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: '700' }}>
                    {t.loans.schedule}
                  </Text>
                </Pressable>
                {loan.direction === 'lent' && loan.status === 'active' ? (
                  <Pressable
                    onPress={() => handleRemind(loan)}
                    style={[styles.actionBtn, styles.actionBtnIcon, { backgroundColor: palette.surfaceAlt }]}
                  >
                    <Ionicons name="paper-plane-outline" size={14} color={palette.primary} />
                    <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }}>
                      {t.loans.remind}
                    </Text>
                  </Pressable>
                ) : loan.direction === 'borrowed' && loan.status === 'active' ? (
                  <Pressable
                    onPress={() => setPrepayLoan(loan)}
                    style={[styles.actionBtn, styles.actionBtnIcon, { backgroundColor: palette.surfaceAlt }]}
                  >
                    <Ionicons name="flash-outline" size={14} color={palette.primary} />
                    <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }}>
                      {t.loans.prepay}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </GlassSurface>
          );
        })
      )}

      {/* Loan Details Drawer (with properly organized actions: Schedule, Remind/Prepay, Edit, Delete) */}
      <BottomDrawer
        visible={Boolean(viewLoan)}
        onClose={() => setViewLoan(null)}
        palette={palette}
        maxHeight="80%"
      >
        {viewLoan ? (
          (() => {
            const insts = loanInstallments.filter((i) => i.loanId === viewLoan.id);
            const unpaid = insts.filter((i) => i.status !== 'paid');
            const paidCount = insts.length - unpaid.length;
            const remainingPrincipal = unpaid.reduce((s, i) => s + i.principalMinor, 0);
            const emi = computeEmiMinor(
              viewLoan.principalMinor,
              viewLoan.interestRatePct,
              viewLoan.rateUnit,
              viewLoan.tenureMonths,
              viewLoan.interestMethod
            );
            const nextDue = unpaid[0]?.dueDateISO;
            const progressPct = insts.length > 0 ? Math.round((paidCount / insts.length) * 100) : 0;

            return (
              <ScrollView contentContainerStyle={{ padding: SPACING.xl, paddingBottom: SPACING.xxl }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: SPACING.md }}>
                  <View
                    style={[
                      styles.cardIconBox,
                      {
                        width: 44,
                        height: 44,
                        borderRadius: 14,
                        backgroundColor:
                          viewLoan.direction === 'lent' ? palette.incomeSoft : palette.primarySoft,
                      },
                    ]}
                  >
                    <Ionicons
                      name={getLoanKindIcon(viewLoan.kind)}
                      size={22}
                      color={viewLoan.direction === 'lent' ? palette.income : palette.primary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalTitle, { color: palette.text, marginBottom: 2 }]}>
                      {viewLoan.name}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 13 }}>
                      {viewLoan.counterpartyName} ·{' '}
                      {viewLoan.direction === 'lent' ? t.loans.lent : t.loans.borrowed}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.breakdownCard,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <Text style={{ color: palette.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 }}>
                    REMAINING PRINCIPAL
                  </Text>
                  <Text style={{ color: palette.text, fontSize: 28, fontWeight: '800', marginTop: 4 }}>
                    {formatMoney(remainingPrincipal)}
                  </Text>
                  <View style={[styles.progressTrack, { backgroundColor: palette.surfaceAlt }]}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${progressPct}%`, backgroundColor: palette.primary },
                      ]}
                    />
                  </View>

                  <View style={[styles.breakdownGrid, { borderTopColor: palette.border }]}>
                    <View style={styles.breakdownItem}>
                      <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
                        Principal
                      </Text>
                      <Text style={{ color: palette.text, fontSize: 14, fontWeight: '800', marginTop: 3 }}>
                        {formatMoney(viewLoan.principalMinor)}
                      </Text>
                    </View>
                    <View style={styles.breakdownItem}>
                      <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
                        Monthly EMI
                      </Text>
                      <Text style={{ color: palette.text, fontSize: 14, fontWeight: '800', marginTop: 3 }}>
                        {formatMoney(emi)}
                      </Text>
                    </View>
                    <View style={styles.breakdownItem}>
                      <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
                        Paid
                      </Text>
                      <Text style={{ color: palette.primary, fontSize: 14, fontWeight: '800', marginTop: 3 }}>
                        {paidCount}/{insts.length}
                      </Text>
                    </View>
                  </View>

                  <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: SPACING.md }}>
                    {viewLoan.interestRatePct}% {viewLoan.rateUnit === 'per_month' ? 'p.m.' : 'p.a.'} ·{' '}
                    {viewLoan.interestMethod.charAt(0).toUpperCase() + viewLoan.interestMethod.slice(1)}
                    {nextDue ? ` · Next due ${nextDue}` : ''}
                  </Text>
                </View>

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>Actions</Text>
                <View style={styles.detailActionGrid}>
                  <Pressable
                    onPress={() => {
                      const target = viewLoan;
                      setViewLoan(null);
                      setScheduleLoan(target);
                    }}
                    style={[styles.detailActionBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
                  >
                    <Ionicons name="calendar-outline" size={18} color={palette.primary} />
                    <Text style={{ color: palette.text, fontSize: 13, fontWeight: '700' }}>
                      {t.loans.schedule}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      const target = viewLoan;
                      setViewLoan(null);
                      if (target.direction === 'lent') {
                        void handleRemind(target);
                      } else {
                        setPrepayLoan(target);
                      }
                    }}
                    style={[styles.detailActionBtn, { backgroundColor: palette.primarySoft, borderColor: palette.primary }]}
                  >
                    <Ionicons
                      name={viewLoan.direction === 'lent' ? 'paper-plane-outline' : 'flash-outline'}
                      size={18}
                      color={palette.primary}
                    />
                    <Text style={{ color: palette.primary, fontSize: 13, fontWeight: '700' }}>
                      {viewLoan.direction === 'lent' ? t.loans.remind : t.loans.prepay}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      const target = viewLoan;
                      setViewLoan(null);
                      setEditingLoan(target);
                      setLoanName(target.name);
                      setCounterparty(target.counterpartyName);
                      setPrincipalStr((target.principalMinor / 100).toString());
                      setNewLoanModal(true);
                    }}
                    style={[styles.detailActionBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
                  >
                    <Ionicons name="create-outline" size={18} color={palette.text} />
                    <Text style={{ color: palette.text, fontSize: 13, fontWeight: '700' }}>
                      Edit
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      const target = viewLoan;
                      Alert.alert('Delete Loan', `Delete "${target.name}"?`, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: () => {
                            setViewLoan(null);
                            void deleteLoan(target.id);
                          },
                        },
                      ]);
                    }}
                    style={[styles.detailActionBtn, { backgroundColor: palette.expenseSoft, borderColor: palette.expense }]}
                  >
                    <Ionicons name="trash-outline" size={18} color={palette.expense} />
                    <Text style={{ color: palette.expense, fontSize: 13, fontWeight: '700' }}>
                      Delete
                    </Text>
                  </Pressable>
                </View>
              </ScrollView>
            );
          })()
        ) : null}
      </BottomDrawer>

      {/* Credit Card Details Drawer */}
      <BottomDrawer
        visible={Boolean(viewCard)}
        onClose={() => setViewCard(null)}
        palette={palette}
        maxHeight="70%"
      >
        {viewCard ? (
          (() => {
            const used = Math.abs(Math.min(0, viewCard.balanceMinor));
            const limit = viewCard.creditLimitMinor ?? 0;
            const available = Math.max(0, limit - used);
            const utilPct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;

            return (
              <ScrollView contentContainerStyle={{ padding: SPACING.xl, paddingBottom: SPACING.xxl }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: SPACING.md }}>
                  <View
                    style={[
                      styles.cardIconBox,
                      { width: 44, height: 44, borderRadius: 14, backgroundColor: palette.primarySoft },
                    ]}
                  >
                    <Ionicons name="card" size={22} color={palette.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalTitle, { color: palette.text, marginBottom: 2 }]}>
                      {viewCard.name}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 13 }}>
                      Credit Card · Due day {viewCard.dueDay ?? 5}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.breakdownCard,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <Text style={{ color: palette.expense, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 }}>
                    CURRENT UTILIZATION ({utilPct}%)
                  </Text>
                  <Text style={{ color: palette.text, fontSize: 28, fontWeight: '800', marginTop: 4 }}>
                    {formatMoney(used)}
                  </Text>
                  <View style={[styles.progressTrack, { backgroundColor: palette.surfaceAlt }]}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${utilPct}%`,
                          backgroundColor: utilPct > 75 ? palette.expense : palette.primary,
                        },
                      ]}
                    />
                  </View>

                  <View style={[styles.breakdownGrid, { borderTopColor: palette.border }]}>
                    <View style={styles.breakdownItem}>
                      <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
                        {t.loans.creditLimit}
                      </Text>
                      <Text style={{ color: palette.text, fontSize: 14, fontWeight: '800', marginTop: 3 }}>
                        {formatMoney(limit)}
                      </Text>
                    </View>
                    <View style={styles.breakdownItem}>
                      <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
                        Available
                      </Text>
                      <Text style={{ color: palette.income, fontSize: 14, fontWeight: '800', marginTop: 3 }}>
                        {formatMoney(available)}
                      </Text>
                    </View>
                    <View style={styles.breakdownItem}>
                      <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
                        {t.loans.minDue}
                      </Text>
                      <Text style={{ color: palette.warning, fontSize: 14, fontWeight: '800', marginTop: 3 }}>
                        {formatMoney(viewCard.minimumDueMinor ?? 0)}
                      </Text>
                    </View>
                  </View>
                </View>
              </ScrollView>
            );
          })()
        ) : null}
      </BottomDrawer>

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
        maxHeight="74%"
      >
        {/* Header */}
        <View style={[styles.loanDrawerHeader, { borderBottomColor: palette.border }]}>
          {loanStep > 1 ? (
            <Pressable
              onPress={() => goToLoanStep((loanStep - 1) as 1 | 2 | 3)}
              style={[styles.loanIconCircle, { backgroundColor: palette.surfaceAlt }]}
              accessibilityLabel="Back"
            >
              <Ionicons name="chevron-back" size={18} color={palette.text} />
            </Pressable>
          ) : (
            <View style={styles.loanIconCircle} />
          )}

          <View style={{ alignItems: 'center', gap: 5 }}>
            <Text style={[styles.modalTitle, { color: palette.text, marginBottom: 0 }]}>
              {editingLoan ? 'Edit Loan' : t.loans.newLoan}
            </Text>
            <View style={styles.stepDotsRow}>
              {([1, 2, 3] as const).map((s) => {
                const active = loanStep === s;
                const completed = loanStep > s;
                return (
                  <Pressable
                    key={s}
                    onPress={() => {
                      if (s < loanStep || s === loanStep + 1) goToLoanStep(s);
                    }}
                    hitSlop={6}
                    style={[
                      styles.stepDot,
                      {
                        width: active ? 22 : 8,
                        backgroundColor:
                          active || completed ? palette.primary : palette.surfaceAlt,
                      },
                    ]}
                  />
                );
              })}
            </View>
          </View>

          <Pressable
            onPress={handleCreateLoan}
            style={[styles.loanIconCircle, { backgroundColor: palette.primary }]}
            accessibilityLabel="Save Loan"
          >
            <Ionicons name="checkmark" size={18} color={palette.primaryText} />
          </Pressable>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: SPACING.lg, paddingBottom: SPACING.xxl }}
        >
          <Animated.View
            style={{
              opacity: loanStepFade,
              transform: [{ translateX: loanStepSlide }],
            }}
          >
            {loanStep === 1 ? (
              <>
                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>Direction</Text>
                <AnimatedSegmentedControl<LoanDirection>
                  options={[
                    { value: 'borrowed', label: t.loans.borrowed, icon: 'arrow-down-circle-outline' },
                    { value: 'lent', label: t.loans.lent, icon: 'arrow-up-circle-outline' },
                  ]}
                  value={direction}
                  onChange={setDirection}
                  palette={palette}
                  activeColor={palette.surface}
                  activeTextColor={palette.primary}
                  style={{ marginBottom: SPACING.md }}
                />

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>Category</Text>
                <View style={styles.wrapChips}>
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
                        style={[
                          styles.kindChip,
                          {
                            backgroundColor: active ? palette.primary : palette.surface,
                            borderColor: active ? palette.primary : palette.border,
                          },
                        ]}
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
                </View>

                <View
                  style={[
                    styles.formCard,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>Loan Name</Text>
                  <TextInput
                    value={loanName}
                    onChangeText={setLoanName}
                    returnKeyType="next"
                    submitBehavior="submit"
                    onSubmitEditing={() => counterpartyInputRef.current?.focus()}
                    placeholder="e.g. Home Loan, Lent to Ravi"
                    placeholderTextColor={palette.textMuted}
                    style={[
                      styles.input,
                      { backgroundColor: palette.bg, color: palette.text, borderColor: palette.border },
                    ]}
                  />

                  <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                    {direction === 'lent' ? 'Borrower Name' : 'Lender / Bank Name'}
                  </Text>
                  <TextInput
                    ref={counterpartyInputRef}
                    value={counterparty}
                    onChangeText={setCounterparty}
                    returnKeyType="next"
                    onSubmitEditing={() => goToLoanStep(2)}
                    placeholder={direction === 'lent' ? 'e.g. Ravi' : 'e.g. HDFC Bank'}
                    placeholderTextColor={palette.textMuted}
                    style={[
                      styles.input,
                      {
                        backgroundColor: palette.bg,
                        color: palette.text,
                        borderColor: palette.border,
                        marginBottom: 0,
                      },
                    ]}
                  />
                </View>

                <Pressable
                  onPress={() => goToLoanStep(2)}
                  style={[styles.primaryBtn, styles.stepNextBtn, { backgroundColor: palette.primary }]}
                >
                  <Text style={{ color: palette.primaryText, fontWeight: '700', fontSize: 15 }}>
                    Next · Amount & Terms
                  </Text>
                  <Ionicons name="arrow-forward" size={17} color={palette.primaryText} />
                </Pressable>
              </>
            ) : null}

            {loanStep === 2 ? (
              <>
                <View
                  style={[
                    styles.summaryPill,
                    { backgroundColor: palette.primarySoft, borderColor: palette.primary },
                  ]}
                >
                  <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                    {[
                      direction === 'lent' ? t.loans.lent : t.loans.borrowed,
                      loanName.trim() || 'Loan',
                      counterparty.trim() || null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>

                <View
                  style={[
                    styles.formCard,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                    Principal Amount
                  </Text>
                  <View style={styles.principalHeroRow}>
                    <Text style={{ color: palette.textMuted, fontSize: 24, fontWeight: '700' }}>
                      {getCurrencySymbol(settings.displayCurrency)}
                    </Text>
                    <TextInput
                      ref={principalInputRef}
                      value={principalStr}
                      onChangeText={setPrincipalStr}
                      keyboardType="decimal-pad"
                      returnKeyType="next"
                      submitBehavior="submit"
                      onSubmitEditing={() => rateInputRef.current?.focus()}
                      placeholder="500000"
                      placeholderTextColor={palette.textMuted}
                      style={[styles.principalHeroInput, { color: palette.text }]}
                    />
                  </View>
                  <View style={styles.quickAmtRow}>
                    {[
                      { label: '+10K', val: 10000 },
                      { label: '+50K', val: 50000 },
                      { label: '+1L', val: 100000 },
                      { label: '+5L', val: 500000 },
                    ].map((chip) => (
                      <Pressable
                        key={chip.label}
                        onPress={() => {
                          const cur = parseFloat(principalStr) || 0;
                          setPrincipalStr(String(cur + chip.val));
                        }}
                        style={[styles.quickAmtChip, { backgroundColor: palette.surfaceAlt }]}
                      >
                        <Text style={{ color: palette.text, fontSize: 12, fontWeight: '700' }}>
                          {chip.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 10, marginBottom: SPACING.md }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                      Interest Rate
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <TextInput
                        ref={rateInputRef}
                        value={rateStr}
                        onChangeText={setRateStr}
                        keyboardType="decimal-pad"
                        returnKeyType="next"
                        submitBehavior="submit"
                        onSubmitEditing={() => tenureInputRef.current?.focus()}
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
                    <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                      Tenure (Mo)
                    </Text>
                    <TextInput
                      ref={tenureInputRef}
                      value={tenureStr}
                      onChangeText={setTenureStr}
                      keyboardType="number-pad"
                      returnKeyType="next"
                      onSubmitEditing={() => goToLoanStep(3)}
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

                <View style={styles.wrapChips}>
                  {[6, 12, 24, 36, 60].map((m) => {
                    const active = tenureStr === String(m);
                    return (
                      <Pressable
                        key={m}
                        onPress={() => setTenureStr(String(m))}
                        style={[
                          styles.kindChip,
                          {
                            backgroundColor: active ? palette.primarySoft : palette.surface,
                            borderColor: active ? palette.primary : palette.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? palette.primary : palette.textMuted,
                            fontSize: 12,
                            fontWeight: '700',
                          }}
                        >
                          {m} mo
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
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
                  activeColor={palette.surface}
                  activeTextColor={palette.primary}
                  style={{ marginBottom: SPACING.md }}
                />

                <Pressable
                  onPress={() => goToLoanStep(3)}
                  style={[styles.primaryBtn, styles.stepNextBtn, { backgroundColor: palette.primary }]}
                >
                  <Text style={{ color: palette.primaryText, fontWeight: '700', fontSize: 15 }}>
                    Next · Review EMI & Details
                  </Text>
                  <Ionicons name="arrow-forward" size={17} color={palette.primaryText} />
                </Pressable>
              </>
            ) : null}

            {loanStep === 3 ? (
              <>
                <View
                  style={[
                    styles.summaryPill,
                    { backgroundColor: palette.primarySoft, borderColor: palette.primary },
                  ]}
                >
                  <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                    {[
                      direction === 'lent' ? t.loans.lent : t.loans.borrowed,
                      loanName.trim() || 'Loan',
                      counterparty.trim() || null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>

                {emiPreview ? (
                  <View
                    style={[
                      styles.breakdownCard,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <Text style={{ color: palette.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 }}>
                      ESTIMATED MONTHLY EMI
                    </Text>
                    <Text style={{ color: palette.text, fontSize: 30, fontWeight: '800', marginTop: 4 }}>
                      {formatMoney(emiPreview.emiMinor)}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '600', marginTop: 2 }}>
                      {rateStr || '0'}{rateUnit === 'per_annum' ? '% p.a.' : '% p.m.'} · {tenureStr} months ·{' '}
                      {method.charAt(0).toUpperCase() + method.slice(1)}
                    </Text>

                    {/* Principal vs Interest Ratio Bar */}
                    {emiPreview.totalPayable > 0 ? (
                      <View style={[styles.ratioTrack, { backgroundColor: palette.expenseSoft }]}>
                        <View
                          style={[
                            styles.ratioFill,
                            {
                              backgroundColor: palette.primary,
                              width: `${Math.round(
                                ((parseMoneyInput(principalStr) ?? 0) / emiPreview.totalPayable) * 100
                              )}%`,
                            },
                          ]}
                        />
                      </View>
                    ) : null}

                    <View style={[styles.breakdownGrid, { borderTopColor: palette.border }]}>
                      <View style={styles.breakdownItem}>
                        <View style={styles.legendDotRow}>
                          <View style={[styles.legendDot, { backgroundColor: palette.primary }]} />
                          <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
                            Principal
                          </Text>
                        </View>
                        <Text style={{ color: palette.text, fontSize: 15, fontWeight: '800', marginTop: 3 }}>
                          {formatMoney(parseMoneyInput(principalStr) ?? 0)}
                        </Text>
                      </View>

                      <View style={styles.breakdownItem}>
                        <View style={styles.legendDotRow}>
                          <View style={[styles.legendDot, { backgroundColor: palette.expense }]} />
                          <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
                            Total Interest
                          </Text>
                        </View>
                        <Text style={{ color: palette.expense, fontSize: 15, fontWeight: '800', marginTop: 3 }}>
                          {formatMoney(emiPreview.totalInterest)}
                        </Text>
                      </View>

                      <View style={styles.breakdownItem}>
                        <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
                          Total Payable
                        </Text>
                        <Text style={{ color: palette.text, fontSize: 15, fontWeight: '800', marginTop: 3 }}>
                          {formatMoney(emiPreview.totalPayable)}
                        </Text>
                      </View>
                    </View>
                  </View>
                ) : null}

                <Pressable
                  onPress={handleCreateLoan}
                  style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
                >
                  <Text style={{ color: palette.primaryText, fontWeight: '700', fontSize: 15 }}>
                    {editingLoan ? 'Save Changes' : 'Create Loan & Generate Schedule'}
                  </Text>
                </Pressable>
              </>
            ) : null}
          </Animated.View>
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
  cardIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: { height: 7, borderRadius: 4, marginVertical: SPACING.md, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  loanActions: { flexDirection: 'row', gap: SPACING.sm },
  actionBtn: { height: CONTROLS.smallButtonHeight, borderRadius: CONTROLS.smallButtonRadius, paddingHorizontal: SPACING.md, alignItems: 'center', justifyContent: 'center' },
  actionBtnIcon: { flexDirection: 'row', gap: 5 },
  detailActionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  detailActionBtn: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: SPACING.sm },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: SPACING.xl },
  modalCard: { borderRadius: CONTROLS.modalRadius, padding: SPACING.xl, ...CARD_SHADOW },
  input: { minHeight: CONTROLS.inputHeight, borderWidth: 1, borderRadius: CONTROLS.inputRadius, paddingHorizontal: SPACING.md, paddingVertical: 11, marginBottom: SPACING.md },
  simBox: { borderRadius: CONTROLS.inputRadius, padding: SPACING.md, marginBottom: SPACING.md },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: SPACING.sm },
  primaryBtn: { height: CONTROLS.buttonHeight, borderRadius: CONTROLS.buttonRadius, alignItems: 'center', justifyContent: 'center' },
  loanDrawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  loanIconCircle: { width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' },
  stepDotsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepDot: { height: 5, borderRadius: 3 },
  fieldLabel: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  wrapChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: SPACING.md },
  kindChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  formCard: {
    borderRadius: RADII.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    ...CARD_SHADOW,
  },
  stepNextBtn: { flexDirection: 'row', gap: 6 },
  summaryPill: {
    borderRadius: RADII.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignSelf: 'flex-start',
    marginBottom: SPACING.md,
  },
  principalHeroRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  principalHeroInput: { flex: 1, fontSize: 28, fontWeight: '800', paddingVertical: 4 },
  quickAmtRow: { flexDirection: 'row', gap: 8, marginTop: SPACING.sm },
  quickAmtChip: {
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  breakdownCard: {
    borderRadius: RADII.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    ...CARD_SHADOW,
  },
  ratioTrack: {
    height: 8,
    borderRadius: 4,
    marginTop: SPACING.md,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  ratioFill: { height: '100%' },
  breakdownGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: SPACING.sm,
  },
  breakdownItem: { flex: 1 },
  legendDotRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
});

