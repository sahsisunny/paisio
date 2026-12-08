import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { formatMoney } from '../domain/money';
import { parseQuickAdd } from '../domain/quickAddParser';
import { PaymentRail, TransactionType } from '../domain/types';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/AppContext';
import { getCategoryIcon } from '../theme/icons';
import { CARD_SHADOW, CONTROLS, RADII, SPACING, useThemePalette } from '../theme/tokens';
import { GlassSurface } from './GlassSurface';

type PickerField = 'type' | 'category' | 'account' | 'toAccount' | null;

const VALID_TYPES: Array<{ value: TransactionType; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { value: 'expense', label: 'Expense', icon: 'arrow-up-circle-outline' },
  { value: 'income', label: 'Income', icon: 'arrow-down-circle-outline' },
  { value: 'refund', label: 'Refund', icon: 'refresh-circle-outline' },
  { value: 'transfer', label: 'Transfer', icon: 'swap-horizontal-outline' },
];

const QUICK_AMOUNTS = [20, 50, 100, 200, 500];

const QUICK_EXAMPLES = [
  'chai 25 cash',
  'uber 340 upi #work',
  'salary 85k hdfc',
  'dinner 1200 split with Rahul',
  'groceries 650 blinkit',
  'refund 499 amazon',
  'transfer 2000 hdfc to cash',
  'metro 60 yesterday',
];

function railFromAccountType(type: string): PaymentRail {
  if (type === 'cash') return 'cash';
  if (type === 'upi_wallet') return 'upi';
  if (type === 'credit_card') return 'card';
  return 'netbanking';
}

export const QuickAddBar: React.FC<{ onSaved?: () => void }> = ({ onSaved }) => {
  const { settings, accounts, categories, transactions, addTransaction, groups, addGroupExpense, addGroup } =
    useAppStore();
  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);

  const [text, setText] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [activePicker, setActivePicker] = useState<PickerField>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [exampleIndex, setExampleIndex] = useState(() =>
    Math.floor(Math.random() * QUICK_EXAMPLES.length)
  );
  const placeholderOpacity = useRef(new Animated.Value(1)).current;
  const placeholderTranslateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (text.length > 0) return;

    const interval = setInterval(() => {
      Animated.parallel([
        Animated.timing(placeholderOpacity, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(placeholderTranslateY, {
          toValue: -6,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (!finished) return;
        setExampleIndex((prev) => {
          let next = Math.floor(Math.random() * QUICK_EXAMPLES.length);
          if (next === prev) next = (prev + 1) % QUICK_EXAMPLES.length;
          return next;
        });
        placeholderTranslateY.setValue(6);
        Animated.parallel([
          Animated.timing(placeholderOpacity, {
            toValue: 1,
            duration: 220,
            useNativeDriver: true,
          }),
          Animated.timing(placeholderTranslateY, {
            toValue: 0,
            duration: 220,
            useNativeDriver: true,
          }),
        ]).start();
      });
    }, 3200);

    return () => clearInterval(interval);
  }, [text.length, placeholderOpacity, placeholderTranslateY]);

  // User overrides on top of parsed values
  const [typeOverride, setTypeOverride] = useState<TransactionType | null>(null);
  const [categoryOverride, setCategoryOverride] = useState<string | null>(null);
  const [accountOverride, setAccountOverride] = useState<string | null>(null);
  const [toAccountOverride, setToAccountOverride] = useState<string | null>(null);
  const [dateOverride, setDateOverride] = useState<string | null>(null);

  const activeAccounts = useMemo(() => accounts.filter((a) => !a.isArchived), [accounts]);

  // Learn frequent/recent quick-add templates from the user's real transactions
  const smartSuggestions = useMemo(() => {
    const counts = new Map<
      string,
      { label: string; command: string; count: number; latestAt: string }
    >();
    for (const tx of transactions) {
      if (tx.isDeleted || tx.type === 'transfer' || !tx.merchant) continue;
      const amtRupees = Math.round(tx.amountMinor / 100);
      if (amtRupees <= 0) continue;
      const merchant = tx.merchant.trim();
      const key = `${merchant.toLowerCase()}|${amtRupees}|${tx.paymentRail}`;
      const existing = counts.get(key);
      const railToken = tx.paymentRail !== 'other' ? ` ${tx.paymentRail}` : '';
      if (existing) {
        existing.count += 1;
        if (tx.dateISO > existing.latestAt) existing.latestAt = tx.dateISO;
      } else {
        counts.set(key, {
          label: `${merchant} · ${formatMoney(tx.amountMinor)}`,
          command: `${merchant} ${amtRupees}${railToken}`,
          count: 1,
          latestAt: tx.dateISO,
        });
      }
    }
    const ranked = Array.from(counts.values())
      .sort((a, b) => b.count - a.count || b.latestAt.localeCompare(a.latestAt))
      .slice(0, 5);

    if (ranked.length > 0) return ranked;
    return [
      { label: 'Chai · ₹25', command: 'chai 25 cash', count: 1, latestAt: '' },
      { label: 'Lunch · ₹150', command: 'lunch 150 upi', count: 1, latestAt: '' },
      { label: 'Uber · ₹200', command: 'uber 200 upi', count: 1, latestAt: '' },
    ];
  }, [transactions]);

  const matchingSuggestions = useMemo(() => {
    const q = text.trim().toLowerCase();
    if (!q) return smartSuggestions;
    return smartSuggestions.filter(
      (s) => s.command.toLowerCase().includes(q) && s.command.toLowerCase() !== q
    );
  }, [text, smartSuggestions]);

  const parsed = useMemo(
    () => (text.trim() ? parseQuickAdd(text, { accounts: activeAccounts, categories }) : null),
    [text, activeAccounts, categories]
  );

  const effectiveType: TransactionType = typeOverride ?? parsed?.type ?? 'expense';
  const effectiveDateISO = dateOverride ?? parsed?.dateISO ?? new Date().toISOString().slice(0, 10);

  const validCategories = useMemo(() => {
    if (effectiveType === 'income') {
      return categories.filter((c) => c.kind === 'income' || c.kind === 'both');
    }
    return categories.filter((c) => c.kind === 'expense' || c.kind === 'both');
  }, [categories, effectiveType]);

  const effectiveCategoryId = useMemo(() => {
    if (categoryOverride && validCategories.some((c) => c.id === categoryOverride)) {
      return categoryOverride;
    }
    if (parsed?.categoryId && validCategories.some((c) => c.id === parsed.categoryId)) {
      return parsed.categoryId;
    }
    return effectiveType === 'income' ? 'cat_salary' : 'cat_other';
  }, [categoryOverride, validCategories, parsed, effectiveType]);

  const matchedCat = useMemo(
    () => categories.find((c) => c.id === effectiveCategoryId),
    [categories, effectiveCategoryId]
  );

  const effectiveAccount = useMemo(() => {
    if (accountOverride) {
      const found = activeAccounts.find((a) => a.id === accountOverride);
      if (found) return found;
    }
    if (parsed?.accountId) {
      const found = activeAccounts.find((a) => a.id === parsed.accountId);
      if (found) return found;
    }
    return activeAccounts[0];
  }, [accountOverride, parsed, activeAccounts]);

  const effectiveToAccount = useMemo(() => {
    if (effectiveType !== 'transfer') return undefined;
    if (toAccountOverride && toAccountOverride !== effectiveAccount?.id) {
      const found = activeAccounts.find((a) => a.id === toAccountOverride);
      if (found) return found;
    }
    if (parsed?.toAccountId && parsed.toAccountId !== effectiveAccount?.id) {
      const found = activeAccounts.find((a) => a.id === parsed.toAccountId);
      if (found) return found;
    }
    return activeAccounts.find((a) => a.id !== effectiveAccount?.id);
  }, [effectiveType, toAccountOverride, parsed, activeAccounts, effectiveAccount]);

  const effectiveRail: PaymentRail = useMemo(() => {
    if (accountOverride && effectiveAccount) {
      return railFromAccountType(effectiveAccount.type);
    }
    return parsed?.paymentRail ?? (effectiveAccount ? railFromAccountType(effectiveAccount.type) : 'upi');
  }, [accountOverride, effectiveAccount, parsed]);

  const validationIssues = useMemo(() => {
    if (!parsed) return [];
    const list = [...parsed.issues];
    if (!effectiveAccount && !list.some((i) => i.includes('account'))) {
      list.push('Create an account first to record transactions');
    }
    if (effectiveType === 'transfer' && (!effectiveToAccount || effectiveToAccount.id === effectiveAccount?.id)) {
      if (!list.some((i) => i.includes('Transfer'))) {
        list.push('Transfer requires a different destination account');
      }
    } else if (effectiveType !== 'transfer') {
      // Remove transfer-only issue if user switched type away from transfer
      return list.filter((i) => !i.includes('Transfer'));
    }
    return list;
  }, [parsed, effectiveAccount, effectiveType, effectiveToAccount]);

  const canSave = Boolean(
    parsed && parsed.amountMinor && parsed.amountMinor > 0 && effectiveAccount && validationIssues.length === 0 && !isSaving
  );

  const resetOverrides = () => {
    setTypeOverride(null);
    setCategoryOverride(null);
    setAccountOverride(null);
    setToAccountOverride(null);
    setDateOverride(null);
    setActivePicker(null);
  };

  const handleTextChange = (next: string) => {
    setText(next);
    if (!next.trim()) {
      resetOverrides();
    }
  };

  const handleSave = async () => {
    if (!canSave || !parsed || !parsed.amountMinor || !effectiveAccount) return;
    setIsSaving(true);
    try {
      const tx = await addTransaction({
        type: effectiveType,
        amountMinor: parsed.amountMinor,
        accountId: effectiveAccount.id,
        toAccountId: effectiveType === 'transfer' ? effectiveToAccount?.id : undefined,
        categoryId: effectiveType === 'transfer' ? undefined : effectiveCategoryId,
        merchant: parsed.merchant,
        note: parsed.note,
        tags: parsed.tags,
        dateISO: effectiveDateISO,
        paymentRail: effectiveRail,
        source: 'quick_add',
      });

      if (parsed.splitWith.length > 0 && effectiveType === 'expense') {
        const lowerSplit = parsed.splitWith.map((s) => s.toLowerCase());
        const activeGroups = groups.filter((g) => !g.isDeleted);
        let targetGroup =
          activeGroups.find((g) =>
            lowerSplit.some((name) =>
              g.members.some((m) => m.name.toLowerCase().includes(name))
            )
          ) ?? activeGroups[0];
        if (!targetGroup) {
          targetGroup = await addGroup({
            name: 'Quick Splits',
            emoji: '🤝',
            category: 'other',
            defaultSplitMethod: 'equal',
            memberNames: parsed.splitWith,
          });
        }
        const participants = targetGroup.members.slice(0, parsed.splitWith.length + 1);
        const selfMember = targetGroup.members.find((m) => m.isSelf) ?? targetGroup.members[0];
        await addGroupExpense({
          groupId: targetGroup.id,
          title: parsed.merchant ?? 'Split expense',
          totalMinor: parsed.amountMinor,
          paidByMemberId: selfMember.id,
          splitMethod: 'equal',
          participantInputs: participants.map((m) => ({ memberId: m.id })),
          categoryId: effectiveCategoryId,
          note: `Quick-add: ${tx.id}`,
        });
      }

      const summaryLabel =
        effectiveType === 'transfer' && effectiveToAccount
          ? `${effectiveAccount.name} → ${effectiveToAccount.name}`
          : `${matchedCat?.name ?? effectiveType} · ${effectiveAccount.name}`;
      setText('');
      resetOverrides();
      setStatusMsg(`Saved ${formatMoney(parsed.amountMinor)} · ${summaryLabel}`);
      setTimeout(() => setStatusMsg(null), 2600);
      onSaved?.();
    } finally {
      setIsSaving(false);
    }
  };

  const todayISO = new Date().toISOString().slice(0, 10);
  const yesterdayISO = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const dateLabel =
    effectiveDateISO === todayISO
      ? 'Today'
      : effectiveDateISO === yesterdayISO
      ? 'Yesterday'
      : effectiveDateISO;

  const activeTypeMeta = VALID_TYPES.find((item) => item.value === effectiveType) ?? VALID_TYPES[0];

  return (
    <GlassSurface palette={palette} variant="card" interactive style={styles.wrapper}>
      <View style={styles.inputRow}>
        <Ionicons name="flash" size={18} color={palette.primary} style={{ marginRight: SPACING.sm }} />
        <View style={styles.inputWrap}>
          {text.length === 0 ? (
            <Animated.Text
              pointerEvents="none"
              numberOfLines={1}
              style={[
                styles.animatedPlaceholder,
                {
                  color: palette.textMuted,
                  opacity: placeholderOpacity,
                  transform: [{ translateY: placeholderTranslateY }],
                },
              ]}
            >
              {`e.g. "${QUICK_EXAMPLES[exampleIndex]}"`}
            </Animated.Text>
          ) : null}
          <TextInput
            value={text}
            onChangeText={handleTextChange}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder=""
            style={[styles.input, { color: palette.text }]}
            returnKeyType="done"
            onSubmitEditing={handleSave}
            accessibilityLabel={t.home.quickAddPlaceholder}
          />
        </View>
        {text.length > 0 ? (
          <Pressable
            onPress={() => handleTextChange('')}
            hitSlop={8}
            style={styles.clearBtn}
            accessibilityLabel="Clear quick add"
          >
            <Ionicons name="close-circle" size={18} color={palette.textMuted} />
          </Pressable>
        ) : null}
        {text.trim().length > 0 ? (
          <Pressable
            onPress={handleSave}
            disabled={!canSave}
            style={[
              styles.saveBtn,
              {
                backgroundColor: canSave ? palette.primary : palette.surfaceAlt,
                opacity: canSave ? 1 : 0.7,
              },
            ]}
            accessibilityRole="button"
          >
            <Text style={[styles.saveBtnText, { color: canSave ? palette.primaryText : palette.textMuted }]}>
              {isSaving ? '...' : 'Add'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Smart personalized repeat/autocomplete chips when focused */}
      {isFocused && !text.trim() && matchingSuggestions.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.suggestionsRow}
        >
          {matchingSuggestions.map((s) => (
            <Pressable
              key={s.command}
              onPress={() => handleTextChange(s.command)}
              style={[
                styles.suggestionChip,
                { backgroundColor: palette.primarySoft, borderColor: palette.primary },
              ]}
            >
              <Ionicons name="sparkles" size={11} color={palette.primary} />
              <Text style={[styles.suggestionText, { color: palette.primary }]}>{s.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {/* Live parsed preview + interactive valid options */}
      {parsed ? (
        <View style={[styles.previewRow, { borderTopColor: palette.border }]}>
          <View style={styles.previewHeader}>
            <Text
              style={[
                styles.amountPreview,
                { color: parsed.amountMinor ? palette.text : palette.warning, fontVariant: ['tabular-nums'] },
              ]}
            >
              {parsed.amountMinor ? formatMoney(parsed.amountMinor) : 'Amount needed'}
            </Text>
            {parsed.merchant ? (
              <Text style={[styles.merchantPreview, { color: palette.textMuted }]} numberOfLines={1}>
                · {parsed.merchant}
              </Text>
            ) : null}
          </View>

          {/* Interactive valid option pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {/* Type pill */}
            <Pressable
              onPress={() => setActivePicker(activePicker === 'type' ? null : 'type')}
              style={[
                styles.optionChip,
                {
                  backgroundColor: activePicker === 'type' ? palette.primarySoft : palette.surfaceAlt,
                  borderColor: activePicker === 'type' ? palette.primary : palette.border,
                },
              ]}
            >
              <Ionicons name={activeTypeMeta.icon} size={13} color={palette.primary} />
              <Text style={[styles.optionChipText, { color: palette.text }]}>{activeTypeMeta.label}</Text>
              <Ionicons name="chevron-down" size={11} color={palette.textMuted} />
            </Pressable>

            {/* Category pill (for non-transfer) */}
            {effectiveType !== 'transfer' ? (
              <Pressable
                onPress={() => setActivePicker(activePicker === 'category' ? null : 'category')}
                style={[
                  styles.optionChip,
                  {
                    backgroundColor: activePicker === 'category' ? palette.primarySoft : palette.surfaceAlt,
                    borderColor: activePicker === 'category' ? palette.primary : palette.border,
                  },
                ]}
              >
                <Ionicons name={getCategoryIcon(matchedCat?.id)} size={13} color={palette.primary} />
                <Text style={[styles.optionChipText, { color: palette.text }]}>
                  {matchedCat?.name ?? 'Category'}
                </Text>
                <Ionicons name="chevron-down" size={11} color={palette.textMuted} />
              </Pressable>
            ) : null}

            {/* Account pill */}
            {effectiveAccount ? (
              <Pressable
                onPress={() => setActivePicker(activePicker === 'account' ? null : 'account')}
                style={[
                  styles.optionChip,
                  {
                    backgroundColor: activePicker === 'account' ? palette.primarySoft : palette.surfaceAlt,
                    borderColor: activePicker === 'account' ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text style={styles.chipEmoji}>{effectiveAccount.emoji}</Text>
                <Text style={[styles.optionChipText, { color: palette.text }]}>
                  {effectiveAccount.name}
                </Text>
                <Ionicons name="chevron-down" size={11} color={palette.textMuted} />
              </Pressable>
            ) : null}

            {/* To Account pill (for transfers) */}
            {effectiveType === 'transfer' && effectiveToAccount ? (
              <Pressable
                onPress={() => setActivePicker(activePicker === 'toAccount' ? null : 'toAccount')}
                style={[
                  styles.optionChip,
                  {
                    backgroundColor: activePicker === 'toAccount' ? palette.primarySoft : palette.surfaceAlt,
                    borderColor: activePicker === 'toAccount' ? palette.primary : palette.border,
                  },
                ]}
              >
                <Ionicons name="arrow-forward" size={12} color={palette.primary} />
                <Text style={styles.chipEmoji}>{effectiveToAccount.emoji}</Text>
                <Text style={[styles.optionChipText, { color: palette.text }]}>
                  {effectiveToAccount.name}
                </Text>
                <Ionicons name="chevron-down" size={11} color={palette.textMuted} />
              </Pressable>
            ) : null}

            {/* Date quick-toggle pill */}
            <Pressable
              onPress={() =>
                setDateOverride(effectiveDateISO === todayISO ? yesterdayISO : todayISO)
              }
              style={[
                styles.optionChip,
                { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
              ]}
            >
              <Ionicons name="calendar-outline" size={12} color={palette.textMuted} />
              <Text style={[styles.optionChipText, { color: palette.text }]}>{dateLabel}</Text>
            </Pressable>

            {/* Tags / Split indicators */}
            {parsed.tags.map((tag) => (
              <View
                key={tag}
                style={[styles.badgeChip, { backgroundColor: palette.primarySoft }]}
              >
                <Text style={[styles.badgeChipText, { color: palette.primary }]}>#{tag}</Text>
              </View>
            ))}
            {parsed.splitWith.length > 0 ? (
              <View style={[styles.badgeChip, { backgroundColor: palette.primarySoft }]}>
                <Text style={[styles.badgeChipText, { color: palette.primary }]}>
                  Split: {parsed.splitWith.join(', ')}
                </Text>
              </View>
            ) : null}
          </ScrollView>

          {/* Inline valid-options picker */}
          {activePicker === 'type' ? (
            <View style={[styles.pickerBox, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}>
              {VALID_TYPES.map((item) => {
                const selected = item.value === effectiveType;
                return (
                  <Pressable
                    key={item.value}
                    onPress={() => {
                      setTypeOverride(item.value);
                      setActivePicker(null);
                    }}
                    style={[
                      styles.pickerOption,
                      selected && { backgroundColor: palette.primarySoft, borderColor: palette.primary },
                    ]}
                  >
                    <Ionicons
                      name={item.icon}
                      size={13}
                      color={selected ? palette.primary : palette.textMuted}
                    />
                    <Text
                      style={[
                        styles.pickerOptionText,
                        { color: selected ? palette.primary : palette.text },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {activePicker === 'category' ? (
            <View style={[styles.pickerBox, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}>
              {validCategories.map((cat) => {
                const selected = cat.id === effectiveCategoryId;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => {
                      setCategoryOverride(cat.id);
                      setActivePicker(null);
                    }}
                    style={[
                      styles.pickerOption,
                      selected && { backgroundColor: palette.primarySoft, borderColor: palette.primary },
                    ]}
                  >
                    <Ionicons
                      name={getCategoryIcon(cat.id)}
                      size={13}
                      color={selected ? palette.primary : palette.textMuted}
                    />
                    <Text
                      style={[
                        styles.pickerOptionText,
                        { color: selected ? palette.primary : palette.text },
                      ]}
                    >
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {activePicker === 'account' || activePicker === 'toAccount' ? (
            <View style={[styles.pickerBox, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}>
              {activeAccounts
                .filter((acc) => (activePicker === 'toAccount' ? acc.id !== effectiveAccount?.id : true))
                .map((acc) => {
                  const selected =
                    activePicker === 'toAccount'
                      ? acc.id === effectiveToAccount?.id
                      : acc.id === effectiveAccount?.id;
                  return (
                    <Pressable
                      key={acc.id}
                      onPress={() => {
                        if (activePicker === 'toAccount') {
                          setToAccountOverride(acc.id);
                        } else {
                          setAccountOverride(acc.id);
                        }
                        setActivePicker(null);
                      }}
                      style={[
                        styles.pickerOption,
                        selected && { backgroundColor: palette.primarySoft, borderColor: palette.primary },
                      ]}
                    >
                      <Text style={styles.chipEmoji}>{acc.emoji}</Text>
                      <Text
                        style={[
                          styles.pickerOptionText,
                          { color: selected ? palette.primary : palette.text },
                        ]}
                      >
                        {acc.name}
                      </Text>
                    </Pressable>
                  );
                })}
            </View>
          ) : null}

          {/* Quick amount pills when user typed a merchant/note without an amount */}
          {!parsed.amountMinor ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.chipsRow}
            >
              {QUICK_AMOUNTS.map((amt) => (
                <Pressable
                  key={amt}
                  onPress={() => handleTextChange(`${text.trim()} ${amt}`)}
                  style={[
                    styles.quickAmtChip,
                    { backgroundColor: palette.primarySoft, borderColor: palette.primary },
                  ]}
                >
                  <Text style={[styles.quickAmtText, { color: palette.primary }]}>+₹{amt}</Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}

          {/* Validation feedback */}
          {validationIssues.length > 0 ? (
            <View style={[styles.issueRow, { backgroundColor: palette.warningSoft }]}>
              <Ionicons name="alert-circle" size={14} color={palette.warning} />
              <Text style={[styles.issueText, { color: palette.warning }]}>
                {validationIssues[0]}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {statusMsg ? (
        <View style={styles.statusRow}>
          <Ionicons name="checkmark-circle" size={14} color={palette.income} />
          <Text style={[styles.statusText, { color: palette.income }]}>{statusMsg}</Text>
        </View>
      ) : null}
    </GlassSurface>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: CONTROLS.inputRadius,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 2,
    marginBottom: SPACING.lg,
    ...CARD_SHADOW,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center' },
  inputWrap: { flex: 1, justifyContent: 'center' },
  animatedPlaceholder: {
    position: 'absolute',
    left: 0,
    right: 0,
    fontSize: 15,
  },
  input: { fontSize: 15, paddingVertical: 6 },
  clearBtn: { marginLeft: SPACING.xs, padding: 2 },
  saveBtn: {
    height: CONTROLS.smallButtonHeight,
    paddingHorizontal: 14,
    borderRadius: CONTROLS.smallButtonRadius,
    marginLeft: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontSize: 13, fontWeight: '700' },
  previewRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
    gap: SPACING.sm,
  },
  previewHeader: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  amountPreview: { fontSize: 16, fontWeight: '800' },
  merchantPreview: { fontSize: 13, fontWeight: '500', flex: 1 },
  chipsRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  optionChip: {
    height: CONTROLS.chipHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: CONTROLS.chipRadius,
    borderWidth: 1,
    paddingHorizontal: 10,
  },
  optionChipText: { fontSize: 12, fontWeight: '600' },
  chipEmoji: { fontSize: 12 },
  badgeChip: {
    height: CONTROLS.chipHeight,
    justifyContent: 'center',
    borderRadius: CONTROLS.chipRadius,
    paddingHorizontal: 10,
  },
  badgeChipText: { fontSize: 11, fontWeight: '700' },
  pickerBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    borderRadius: CONTROLS.inputRadius,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.sm,
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: CONTROLS.smallButtonRadius,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pickerOptionText: { fontSize: 12, fontWeight: '600' },
  issueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: CONTROLS.smallButtonRadius,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  issueText: { fontSize: 12, fontWeight: '600', flex: 1 },
  suggestionsRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
    paddingTop: SPACING.sm,
  },
  suggestionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: RADII.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  suggestionText: { fontSize: 12, fontWeight: '600' },
  quickAmtChip: {
    borderRadius: RADII.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  quickAmtText: { fontSize: 12, fontWeight: '700' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
  statusText: { fontSize: 12, fontWeight: '600' },
});
