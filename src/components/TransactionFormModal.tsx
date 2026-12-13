import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { formatMoney, getCurrencySymbol, parseMoneyInput } from '../domain/money';
import { AccountType, PaymentRail, Transaction, TransactionType } from '../domain/types';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/AppContext';
import {
  CUSTOM_CATEGORY_ICONS,
  IoniconName,
  getAccountIcon,
  getCategoryIcon,
} from '../theme/icons';
import { CARD_SHADOW, CONTROLS, RADII, SPACING, useThemePalette } from '../theme/tokens';
import { AnimatedSegmentedControl } from './AnimatedSegmentedControl';
import { BottomDrawer } from './BottomDrawer';
import { DateTimeField, formatDisplayTime } from './DateTimeField';

const QUICK_TAGS = ['work', 'travel', 'home', 'family', 'bills', 'health'];
const QUICK_AMOUNTS = [50, 100, 500, 1000];

function inferRailFromAccountType(accType?: AccountType): PaymentRail {
  switch (accType) {
    case 'cash':
      return 'cash';
    case 'credit_card':
      return 'card';
    case 'upi_wallet':
      return 'upi';
    case 'bank':
    case 'savings':
      return 'netbanking';
    default:
      return 'upi';
  }
}

interface TransactionFormModalProps {
  visible: boolean;
  editingTx: Transaction | null;
  initialType?: TransactionType;
  onClose: () => void;
}

export const TransactionFormModal: React.FC<TransactionFormModalProps> = ({
  visible,
  editingTx,
  initialType,
  onClose,
}) => {
  const {
    settings,
    accounts,
    categories,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addCategory,
  } = useAppStore();
  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);

  const [entryType, setEntryType] = useState<TransactionType>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [merchant, setMerchant] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('cat_food');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showTagInput, setShowTagInput] = useState(false);
  const [customTagText, setCustomTagText] = useState('');
  const [note, setNote] = useState('');
  const [dateISO, setDateISO] = useState(new Date().toISOString().slice(0, 10));
  const [timeHHMM, setTimeHHMM] = useState(new Date().toTimeString().slice(0, 5));
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const stepFade = useRef(new Animated.Value(1)).current;
  const stepSlide = useRef(new Animated.Value(0)).current;
  const merchantInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const newCatEmojiRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Add Custom Category modal state
  const [newCatModal, setNewCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState<IoniconName>('pricetag');
  const [newCatEmoji, setNewCatEmoji] = useState('');

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.isArchived && !a.isDeleted),
    [accounts]
  );

  const relevantCategories = useMemo(() => {
    if (entryType === 'income') {
      return categories.filter((c) => c.kind === 'income' || c.kind === 'both');
    }
    return categories.filter((c) => c.kind === 'expense' || c.kind === 'both');
  }, [categories, entryType]);

  const shiftDaysISO = (days: number) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };

  useEffect(() => {
    if (!visible) return;
    if (editingTx) {
      setEntryType(editingTx.type);
      setAmountStr((editingTx.amountMinor / 100).toString());
      setMerchant(editingTx.merchant ?? '');
      setAccountId(editingTx.accountId);
      setToAccountId(editingTx.toAccountId ?? activeAccounts[1]?.id ?? '');
      setCategoryId(editingTx.categoryId ?? 'cat_other');
      setSelectedTags(editingTx.tags ?? []);
      setShowTagInput(false);
      setCustomTagText('');
      setNote(editingTx.note ?? '');
      setDateISO(editingTx.dateISO.slice(0, 10));
      setTimeHHMM(
        editingTx.dateISO.includes('T')
          ? editingTx.dateISO.slice(11, 16)
          : new Date().toTimeString().slice(0, 5)
      );
      setStep(1);
    } else {
      const nextType = initialType ?? 'expense';
      setEntryType(nextType);
      setAmountStr('');
      setMerchant('');
      setAccountId(activeAccounts[0]?.id ?? '');
      setToAccountId(activeAccounts[1]?.id ?? '');
      setCategoryId(nextType === 'income' ? 'cat_salary' : 'cat_food');
      setSelectedTags([]);
      setShowTagInput(false);
      setCustomTagText('');
      setNote('');
      setDateISO(shiftDaysISO(0));
      setTimeHHMM(new Date().toTimeString().slice(0, 5));
      setStep(1);
    }
    stepFade.setValue(1);
    stepSlide.setValue(0);
  }, [visible, editingTx, initialType, activeAccounts, stepFade, stepSlide]);

  const goToStep = (next: 1 | 2 | 3) => {
    if (next === step) return;
    if (next > 1) {
      const amountMinor = parseMoneyInput(amountStr);
      const currSym = getCurrencySymbol(settings.displayCurrency);
      if (!amountMinor || amountMinor <= 0) {
        Alert.alert('Enter Amount', `Please enter an amount greater than ${currSym}0.`);
        return;
      }
    }
    const dir = next > step ? 1 : -1;
    setStep(next);
    stepFade.setValue(0.2);
    stepSlide.setValue(dir * 22);
    Animated.parallel([
      Animated.timing(stepFade, {
        toValue: 1,
        duration: 190,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(stepSlide, {
        toValue: 0,
        stiffness: 300,
        damping: 26,
        mass: 0.85,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleTypeSwitch = (nextType: TransactionType) => {
    setEntryType(nextType);
    if (nextType === 'income') setCategoryId('cat_salary');
    else if (nextType === 'expense' && categoryId === 'cat_salary') setCategoryId('cat_food');
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]
    );
  };

  const addCustomTag = () => {
    const clean = customTagText.trim().replace(/^#/, '').toLowerCase();
    if (clean && !selectedTags.includes(clean)) {
      setSelectedTags((prev) => [...prev, clean]);
    }
    setCustomTagText('');
    setShowTagInput(false);
  };

  const addQuickAmount = (rupees: number) => {
    const current = parseFloat(amountStr) || 0;
    setAmountStr(String(current + rupees));
  };

  const handleCreateCategory = async () => {
    if (!newCatName.trim()) return;
    const created = await addCategory({
      name: newCatName.trim(),
      kind: entryType === 'income' ? 'income' : 'expense',
      iconName: newCatIcon,
      emoji: newCatEmoji.trim() || undefined,
    });
    setCategoryId(created.id);
    setNewCatName('');
    setNewCatIcon('pricetag');
    setNewCatEmoji('');
    setNewCatModal(false);
  };

  const handleSave = async (keepOpen: boolean) => {
    const amountMinor = parseMoneyInput(amountStr);
    const chosenAcc = activeAccounts.find((a) => a.id === accountId) ?? activeAccounts[0];
    const currSym = getCurrencySymbol(settings.displayCurrency);
    if (!amountMinor || amountMinor <= 0 || !chosenAcc) {
      Alert.alert('Enter Amount', `Please enter an amount greater than ${currSym}0.`);
      return;
    }

    const rail = editingTx?.paymentRail ?? inferRailFromAccountType(chosenAcc.type);
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(dateISO.trim())
      ? dateISO.trim()
      : shiftDaysISO(0);
    const validTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(timeHHMM.trim())
      ? timeHHMM.trim()
      : new Date().toTimeString().slice(0, 5);
    const fullDateTimeISO = `${validDate}T${validTime}:00`;

    if (editingTx) {
      await updateTransaction({
        ...editingTx,
        type: entryType,
        amountMinor,
        accountId: chosenAcc.id,
        toAccountId: entryType === 'transfer' ? toAccountId : undefined,
        categoryId,
        merchant: merchant.trim() || undefined,
        note: note.trim() || undefined,
        tags: selectedTags,
        dateISO: fullDateTimeISO,
        paymentRail: rail,
      });
      onClose();
      return;
    }

    await addTransaction({
      type: entryType,
      amountMinor,
      accountId: chosenAcc.id,
      toAccountId: entryType === 'transfer' ? toAccountId : undefined,
      categoryId,
      merchant: merchant.trim() || undefined,
      note: note.trim() || undefined,
      tags: selectedTags,
      dateISO: fullDateTimeISO,
      paymentRail: rail,
      source: 'manual',
    });

    if (keepOpen) {
      setAmountStr('');
      setMerchant('');
      setSelectedTags([]);
      setNote('');
      goToStep(1);
    } else {
      onClose();
    }
  };

  const handleDelete = () => {
    if (!editingTx) return;
    Alert.alert(
      'Delete Entry',
      `Delete ${formatMoney(editingTx.amountMinor)} (${editingTx.merchant ?? editingTx.type})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteTransaction(editingTx.id);
            onClose();
          },
        },
      ]
    );
  };

  const allDisplayTags = Array.from(new Set([...QUICK_TAGS, ...selectedTags]));
  const selectedAccount = activeAccounts.find((a) => a.id === accountId) ?? activeAccounts[0];
  const selectedCategory = relevantCategories.find((c) => c.id === categoryId);
  const currSym = getCurrencySymbol(settings.displayCurrency);
  const summaryLine = [
    entryType.charAt(0).toUpperCase() + entryType.slice(1),
    amountStr ? `${currSym}${amountStr}` : null,
    selectedAccount?.name,
    entryType !== 'transfer' && selectedCategory
      ? settings.language === 'hi'
        ? selectedCategory.nameHi
        : selectedCategory.name
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <BottomDrawer visible={visible} onClose={onClose} palette={palette} maxHeight="74%">
      {/* Header */}
      <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
        {step > 1 ? (
          <Pressable
            onPress={() => goToStep((step - 1) as 1 | 2 | 3)}
            style={[styles.iconCircle, { backgroundColor: palette.surfaceAlt }]}
            accessibilityLabel="Back"
          >
            <Ionicons name="chevron-back" size={20} color={palette.text} />
          </Pressable>
        ) : (
          <View style={styles.iconCircle} />
        )}

        <View style={{ alignItems: 'center', gap: 5 }}>
          <Text style={[styles.modalTitle, { color: palette.text }]}>
            {editingTx ? 'Edit Entry' : 'New Entry'}
          </Text>
          <View style={styles.stepDotsRow}>
            {([1, 2, 3] as const).map((s) => {
              const active = step === s;
              const completed = step > s;
              return (
                <Pressable
                  key={s}
                  onPress={() => {
                    if (s < step || s === step + 1) goToStep(s);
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
          onPress={() => void handleSave(false)}
          style={[styles.iconCircle, { backgroundColor: palette.primary }]}
          accessibilityLabel="Save"
        >
          <Ionicons name="checkmark" size={20} color={palette.primaryText} />
        </Pressable>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 24 }}
      >
        <Animated.View
          style={{
            opacity: stepFade,
            transform: [{ translateX: stepSlide }],
          }}
        >
          {step === 1 ? (
            <>
              {/* Type Segmented Pills */}
              <AnimatedSegmentedControl<TransactionType>
                options={[
                  { value: 'expense', label: t.ledger.expense },
                  { value: 'income', label: t.ledger.income },
                  { value: 'transfer', label: t.ledger.transfer },
                  { value: 'refund', label: t.ledger.refund },
                ]}
                value={entryType}
                onChange={handleTypeSwitch}
                palette={palette}
                activeColor={palette.surface}
                activeTextColor={palette.primary}
                style={{ marginBottom: SPACING.md }}
              />

              {/* Amount + Quick Amount Chips + Title */}
              <View
                style={[
                  styles.heroCard,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    borderWidth: StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <View style={styles.amountRow}>
                  <Text style={{ color: palette.textMuted, fontSize: 28, fontWeight: '700' }}>
                    {currSym}
                  </Text>
                  <TextInput
                    value={amountStr}
                    onChangeText={setAmountStr}
                    keyboardType="decimal-pad"
                    returnKeyType="next"
                    submitBehavior="submit"
                    onSubmitEditing={() => merchantInputRef.current?.focus()}
                    placeholder="0"
                    placeholderTextColor={palette.textMuted}
                    style={[styles.amountInput, { color: palette.text }]}
                    autoFocus={!editingTx}
                  />
                  {amountStr ? (
                    <Pressable onPress={() => setAmountStr('')}>
                      <Ionicons name="close-circle" size={20} color={palette.textMuted} />
                    </Pressable>
                  ) : null}
                </View>

                <View style={styles.quickAmtRow}>
                  {QUICK_AMOUNTS.map((amt) => (
                    <Pressable
                      key={amt}
                      onPress={() => addQuickAmount(amt)}
                      style={[styles.quickAmtChip, { backgroundColor: palette.surfaceAlt }]}
                    >
                      <Text style={{ color: palette.text, fontSize: 12, fontWeight: '700' }}>
                        +{currSym}{amt}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <TextInput
                  ref={merchantInputRef}
                  value={merchant}
                  onChangeText={setMerchant}
                  returnKeyType="next"
                  onSubmitEditing={() => goToStep(2)}
                  placeholder={
                    entryType === 'income'
                      ? 'Source (e.g. Salary, Client)'
                      : 'Paid for / Merchant (optional)'
                  }
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.merchantInput,
                    { color: palette.text, borderTopColor: palette.border },
                  ]}
                />
              </View>

              <Pressable
                onPress={() => goToStep(2)}
                style={[styles.primaryBtn, styles.stepNextBtn, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: '700', fontSize: 15 }}>
                  Next · Account & Category
                </Text>
                <Ionicons name="arrow-forward" size={17} color={palette.primaryText} />
              </Pressable>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <View
                style={[
                  styles.summaryPill,
                  { backgroundColor: palette.primarySoft, borderColor: palette.primary },
                ]}
              >
                <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                  {summaryLine}
                </Text>
              </View>

              {/* Account */}
              <Text style={[styles.label, { color: palette.textMuted }]}>{t.ledger.account}</Text>
              <View style={styles.wrapGrid}>
                {activeAccounts.map((acc) => {
                  const active = (accountId || activeAccounts[0]?.id) === acc.id;
                  return (
                    <Pressable
                      key={acc.id}
                      onPress={() => setAccountId(acc.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? palette.primary : palette.surface,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Ionicons
                        name={getAccountIcon(acc.type)}
                        size={14}
                        color={active ? palette.primaryText : palette.primary}
                      />
                      <Text
                        style={{
                          color: active ? palette.primaryText : palette.text,
                          fontWeight: '600',
                          fontSize: 12,
                        }}
                      >
                        {acc.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {entryType === 'transfer' ? (
                <>
                  <Text style={[styles.label, { color: palette.textMuted }]}>{t.ledger.toAccount}</Text>
                  <View style={styles.wrapGrid}>
                    {activeAccounts.map((acc) => {
                      const active = toAccountId === acc.id;
                      return (
                        <Pressable
                          key={acc.id}
                          onPress={() => setToAccountId(acc.id)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? palette.primary : palette.surface,
                              borderColor: active ? palette.primary : palette.border,
                            },
                          ]}
                        >
                          <Ionicons
                            name={getAccountIcon(acc.type)}
                            size={14}
                            color={active ? palette.primaryText : palette.primary}
                          />
                          <Text
                            style={{
                              color: active ? palette.primaryText : palette.text,
                              fontWeight: '600',
                              fontSize: 12,
                            }}
                          >
                            {acc.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : (
                <>
                  <Text style={[styles.label, { color: palette.textMuted }]}>{t.ledger.category}</Text>
                  <View style={styles.wrapGrid}>
                    {relevantCategories.map((cat) => {
                      const active = categoryId === cat.id;
                      return (
                        <Pressable
                          key={cat.id}
                          onPress={() => setCategoryId(cat.id)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? palette.primary : palette.surface,
                              borderColor: active ? palette.primary : palette.border,
                            },
                          ]}
                        >
                          {!cat.isSystem && cat.emoji && cat.emoji !== '🏷️' ? (
                            <Text style={{ fontSize: 13 }}>{cat.emoji}</Text>
                          ) : (
                            <Ionicons
                              name={getCategoryIcon(cat.id, cat.iconName)}
                              size={14}
                              color={active ? palette.primaryText : cat.color}
                            />
                          )}
                          <Text
                            style={{
                              color: active ? palette.primaryText : palette.text,
                              fontWeight: '600',
                              fontSize: 12,
                            }}
                          >
                            {settings.language === 'hi' ? cat.nameHi : cat.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                    <Pressable
                      onPress={() => setNewCatModal(true)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: palette.primarySoft,
                          borderColor: palette.primary,
                        },
                      ]}
                    >
                      <Ionicons name="add" size={14} color={palette.primary} />
                      <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 12 }}>
                        New Category
                      </Text>
                    </Pressable>
                  </View>
                </>
              )}

              <View style={styles.stepFooterRow}>
                <Pressable
                  onPress={() => void handleSave(false)}
                  style={[styles.secondaryBtn, { flex: 1, borderColor: palette.primary }]}
                >
                  <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 14 }}>
                    {editingTx ? 'Save Changes' : t.ledger.save}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => goToStep(3)}
                  style={[styles.primaryBtn, styles.stepNextBtn, { flex: 1, backgroundColor: palette.primary }]}
                >
                  <Text style={{ color: palette.primaryText, fontWeight: '700', fontSize: 14 }}>
                    Tags & Date
                  </Text>
                  <Ionicons name="arrow-forward" size={16} color={palette.primaryText} />
                </Pressable>
              </View>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <View
                style={[
                  styles.summaryPill,
                  { backgroundColor: palette.primarySoft, borderColor: palette.primary },
                ]}
              >
                <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                  {summaryLine}
                </Text>
              </View>

              {/* Multi-Select Tags + Inline Add Tag */}
              <Text style={[styles.label, { color: palette.textMuted }]}>Tags</Text>
              <View style={styles.wrapGrid}>
                {allDisplayTags.map((tag) => {
                  const selected = selectedTags.includes(tag);
                  return (
                    <Pressable
                      key={tag}
                      onPress={() => toggleTag(tag)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? palette.primarySoft : palette.surface,
                          borderColor: selected ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      {selected ? (
                        <Ionicons name="checkmark" size={13} color={palette.primary} />
                      ) : null}
                      <Text
                        style={{
                          color: selected ? palette.primary : palette.textMuted,
                          fontWeight: '600',
                          fontSize: 12,
                        }}
                      >
                        #{tag}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setShowTagInput((s) => !s)}
                  style={[styles.chip, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}
                >
                  <Ionicons name="add" size={13} color={palette.text} />
                  <Text style={{ color: palette.text, fontWeight: '600', fontSize: 12 }}>Tag</Text>
                </Pressable>
              </View>

              {showTagInput ? (
                <View style={styles.inlineAddRow}>
                  <TextInput
                    value={customTagText}
                    onChangeText={setCustomTagText}
                    placeholder="New tag name"
                    placeholderTextColor={palette.textMuted}
                    onSubmitEditing={addCustomTag}
                    style={[
                      styles.subInput,
                      { flex: 1, marginBottom: 0, color: palette.text, borderColor: palette.border },
                    ]}
                  />
                  <Pressable
                    onPress={addCustomTag}
                    style={[styles.inlineAddBtn, { backgroundColor: palette.primary }]}
                  >
                    <Text style={{ color: palette.primaryText, fontWeight: '700', fontSize: 12 }}>
                      Add
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              {/* Date, Time & Note */}
              <View
                style={[
                  styles.moreCard,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    borderWidth: StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <View style={styles.wrapGrid}>
                  {[
                    { label: 'Yesterday', offset: -1 },
                    { label: 'Today', offset: 0 },
                    { label: 'Tomorrow', offset: 1 },
                    { label: '+7 Days', offset: 7 },
                  ].map((opt) => {
                    const iso = shiftDaysISO(opt.offset);
                    const active = dateISO === iso;
                    return (
                      <Pressable
                        key={opt.label}
                        onPress={() => setDateISO(iso)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? palette.primary : palette.surfaceAlt,
                            borderColor: active ? palette.primary : palette.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? palette.primaryText : palette.text,
                            fontWeight: '600',
                            fontSize: 12,
                          }}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <DateTimeField
                  mode="date"
                  value={dateISO}
                  onChange={setDateISO}
                  palette={palette}
                  label="Date"
                />
                <View style={styles.wrapGrid}>
                  {[
                    { label: 'Now', val: new Date().toTimeString().slice(0, 5) },
                    { label: formatDisplayTime('09:00'), val: '09:00' },
                    { label: formatDisplayTime('13:00'), val: '13:00' },
                    { label: formatDisplayTime('19:00'), val: '19:00' },
                  ].map((opt) => (
                    <Pressable
                      key={opt.label}
                      onPress={() => setTimeHHMM(opt.val)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: timeHHMM === opt.val ? palette.primary : palette.surfaceAlt,
                          borderColor: timeHHMM === opt.val ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: timeHHMM === opt.val ? palette.primaryText : palette.text,
                          fontWeight: '600',
                          fontSize: 12,
                        }}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <DateTimeField
                  mode="time"
                  value={timeHHMM}
                  onChange={setTimeHHMM}
                  palette={palette}
                  label="Time"
                />
                <TextInput
                  value={note}
                  onChangeText={setNote}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleSave(false)}
                  placeholder="Optional note"
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.subInput,
                    { color: palette.text, borderColor: palette.border, marginBottom: 0 },
                  ]}
                />
              </View>

              {/* Primary Save Actions */}
              <View style={styles.saveActions}>
                <Pressable
                  onPress={() => void handleSave(false)}
                  style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
                >
                  <Text style={{ color: palette.primaryText, fontWeight: '700', fontSize: 15 }}>
                    {editingTx ? 'Save Changes' : t.ledger.save}
                  </Text>
                </Pressable>

                {!editingTx ? (
                  <Pressable
                    onPress={() => void handleSave(true)}
                    style={[styles.secondaryBtn, { borderColor: palette.primary }]}
                  >
                    <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 14 }}>
                      {t.ledger.saveAnother}
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={handleDelete}
                    style={[styles.secondaryBtn, { borderColor: palette.expense }]}
                  >
                    <Text style={{ color: palette.expense, fontWeight: '700', fontSize: 14 }}>
                      Delete Transaction
                    </Text>
                  </Pressable>
                )}
              </View>
            </>
          ) : null}
        </Animated.View>
      </ScrollView>

        {/* Add Custom Category Drawer */}
        <BottomDrawer
          visible={newCatModal}
          onClose={() => setNewCatModal(false)}
          palette={palette}
          maxHeight="75%"
        >
          <View style={{ padding: SPACING.lg }}>
              <Text style={[styles.modalTitle, { color: palette.text, marginBottom: 12 }]}>
                New Category
              </Text>
              <TextInput
                value={newCatName}
                onChangeText={setNewCatName}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => newCatEmojiRef.current?.focus()}
                placeholder="Category name (e.g. Pets, Gym)"
                placeholderTextColor={palette.textMuted}
                style={[styles.subInput, { color: palette.text, borderColor: palette.border }]}
              />
              <TextInput
                ref={newCatEmojiRef}
                value={newCatEmoji}
                onChangeText={setNewCatEmoji}
                returnKeyType="done"
                placeholder="Optional emoji (e.g. 🐶, 🏋️, 🍕)"
                placeholderTextColor={palette.textMuted}
                style={[styles.subInput, { color: palette.text, borderColor: palette.border }]}
              />
              <Text style={[styles.label, { color: palette.textMuted }]}>Or pick an icon</Text>
              <ScrollView style={{ maxHeight: 160, marginBottom: SPACING.md }}>
                <View style={styles.wrapGrid}>
                  {CUSTOM_CATEGORY_ICONS.map((ic) => {
                    const active = !newCatEmoji.trim() && newCatIcon === ic;
                    return (
                      <Pressable
                        key={ic}
                        onPress={() => {
                          setNewCatEmoji('');
                          setNewCatIcon(ic);
                        }}
                        style={[
                          styles.iconPickBox,
                          {
                            backgroundColor: active ? palette.primary : palette.surfaceAlt,
                            borderColor: active ? palette.primary : palette.border,
                          },
                        ]}
                      >
                        <Ionicons
                          name={ic}
                          size={18}
                          color={active ? palette.primaryText : palette.text}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
              <View style={styles.dialogBtns}>
                <Pressable onPress={() => setNewCatModal(false)} style={{ padding: 10 }}>
                  <Text style={{ color: palette.textMuted }}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleCreateCategory()}
                  style={[styles.inlineAddBtn, { backgroundColor: palette.primary, paddingHorizontal: 18 }]}
                >
                  <Text style={{ color: palette.primaryText, fontWeight: '700' }}>Create</Text>
                </Pressable>
              </View>
          </View>
        </BottomDrawer>
    </BottomDrawer>
  );
};

const styles = StyleSheet.create({
  modalContainer: { flex: 1 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  iconCircle: { width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' },
  stepDotsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepDot: { height: 5, borderRadius: 3 },
  summaryPill: {
    borderRadius: RADII.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignSelf: 'flex-start',
    marginBottom: SPACING.md,
  },
  stepNextBtn: { flexDirection: 'row', gap: 6 },
  stepFooterRow: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.sm },
  typeTrack: { flexDirection: 'row', borderRadius: RADII.pill, padding: 3, marginBottom: SPACING.md },
  typeBtn: { flex: 1, borderRadius: RADII.pill, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  heroCard: { borderRadius: RADII.lg, padding: SPACING.lg, marginBottom: SPACING.lg, ...CARD_SHADOW },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  amountInput: { flex: 1, fontSize: 34, fontWeight: '800', paddingVertical: 4 },
  quickAmtRow: { flexDirection: 'row', gap: 8, marginTop: SPACING.sm, marginBottom: SPACING.md },
  quickAmtChip: { borderRadius: RADII.pill, paddingHorizontal: 12, paddingVertical: 6, alignItems: 'center', justifyContent: 'center' },
  merchantInput: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACING.md,
    fontSize: 15,
  },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 8 },
  wrapGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: SPACING.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  inlineAddRow: { flexDirection: 'row', gap: 8, marginBottom: SPACING.md, alignItems: 'center' },
  inlineAddBtn: { borderRadius: RADII.sm, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
  moreToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    marginBottom: SPACING.md,
  },
  moreCard: { borderRadius: RADII.lg, padding: SPACING.md, marginBottom: SPACING.md, ...CARD_SHADOW },
  subInput: {
    minHeight: CONTROLS.inputHeight - 6,
    borderWidth: 1,
    borderRadius: CONTROLS.inputRadius,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: SPACING.md,
    fontSize: 13,
  },
  saveActions: { gap: SPACING.sm, marginTop: SPACING.xs },
  primaryBtn: { height: CONTROLS.buttonHeight, borderRadius: CONTROLS.buttonRadius, alignItems: 'center', justifyContent: 'center' },
  secondaryBtn: { height: CONTROLS.buttonHeight, borderRadius: CONTROLS.buttonRadius, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  dialogBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: SPACING.xl },
  dialogCard: { borderRadius: CONTROLS.modalRadius, padding: SPACING.xl, ...CARD_SHADOW },
  iconPickBox: { width: 40, height: 40, borderRadius: CONTROLS.iconBoxRadius, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  dialogBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
});
