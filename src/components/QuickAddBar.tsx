import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { formatMoney } from '../domain/money';
import { parseQuickAdd } from '../domain/quickAddParser';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/AppContext';
import { getCategoryIcon } from '../theme/icons';
import { CARD_SHADOW, RADII, SPACING, useThemePalette } from '../theme/tokens';
import { GlassSurface } from './GlassSurface';

export const QuickAddBar: React.FC<{ onSaved?: () => void }> = ({ onSaved }) => {
  const { settings, accounts, categories, addTransaction, groups, addGroupExpense, addGroup } =
    useAppStore();
  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);
  const [text, setText] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const parsed = useMemo(() => (text.trim() ? parseQuickAdd(text) : null), [text]);
  const defaultAccount = accounts.find((a) => !a.isArchived);

  const matchedCat = useMemo(
    () => categories.find((c) => c.id === parsed?.categoryId),
    [categories, parsed]
  );

  const handleSave = async () => {
    if (!parsed || !parsed.amountMinor || !defaultAccount) return;

    // Pick matching account by rail if available
    const railAcc =
      parsed.paymentRail === 'cash'
        ? accounts.find((a) => a.type === 'cash' && !a.isArchived) ?? defaultAccount
        : parsed.paymentRail === 'upi'
        ? accounts.find((a) => a.type === 'upi_wallet' && !a.isArchived) ?? defaultAccount
        : defaultAccount;

    const tx = await addTransaction({
      type: parsed.type,
      amountMinor: parsed.amountMinor,
      accountId: railAcc.id,
      categoryId: parsed.categoryId,
      merchant: parsed.merchant,
      note: parsed.note,
      tags: parsed.tags,
      dateISO: parsed.dateISO,
      paymentRail: parsed.paymentRail,
      source: 'quick_add',
    });

    // If quick-add included "split with Rahul Priya", create/use a group expense automatically
    if (parsed.splitWith.length > 0) {
      let targetGroup = groups[0];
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
        categoryId: parsed.categoryId,
        note: `Quick-add: ${tx.id}`,
      });
    }

    setText('');
    setStatusMsg(`Saved ${formatMoney(parsed.amountMinor)}`);
    setTimeout(() => setStatusMsg(null), 2000);
    onSaved?.();
  };

  return (
    <GlassSurface palette={palette} variant="card" interactive style={styles.wrapper}>
      <View style={styles.inputRow}>
        <Ionicons name="flash" size={18} color={palette.primary} style={{ marginRight: SPACING.sm }} />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t.home.quickAddPlaceholder}
          placeholderTextColor={palette.textMuted}
          style={[styles.input, { color: palette.text }]}
          returnKeyType="done"
          onSubmitEditing={handleSave}
          accessibilityLabel="Quick add transaction"
        />
        {parsed?.amountMinor ? (
          <Pressable
            onPress={handleSave}
            style={[styles.saveBtn, { backgroundColor: palette.primary }]}
            accessibilityRole="button"
          >
            <Text style={[styles.saveBtnText, { color: palette.primaryText }]}>Add</Text>
          </Pressable>
        ) : null}
      </View>

      {parsed && parsed.amountMinor ? (
        <View style={[styles.previewRow, { borderTopColor: palette.border }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name={getCategoryIcon(matchedCat?.id)} size={14} color={palette.primary} />
            <Text style={[styles.previewText, { color: palette.text, flex: 1 }]}>
              {formatMoney(parsed.amountMinor)} · {parsed.type.toUpperCase()} ·{' '}
              {parsed.paymentRail.toUpperCase()} · {parsed.dateISO}
              {parsed.merchant ? ` · ${parsed.merchant}` : ''}
              {parsed.splitWith.length > 0 ? ` · Split(${parsed.splitWith.join(', ')})` : ''}
            </Text>
          </View>
          <Text style={[styles.reasonText, { color: palette.textMuted }]}>
            {parsed.explanation}
          </Text>
        </View>
      ) : null}

      {statusMsg ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 }}>
          <Ionicons name="checkmark-circle" size={14} color={palette.income} />
          <Text style={[styles.statusText, { color: palette.income, marginTop: 0 }]}>{statusMsg}</Text>
        </View>
      ) : null}
    </GlassSurface>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: RADII.lg,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    marginBottom: SPACING.lg,
    ...CARD_SHADOW,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center' },
  sparkle: { fontSize: 16, marginRight: SPACING.sm },
  input: { flex: 1, fontSize: 15, paddingVertical: 6 },
  saveBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADII.sm, marginLeft: SPACING.sm, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { fontSize: 13, fontWeight: '700' },
  previewRow: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: SPACING.sm, paddingTop: SPACING.sm },
  previewText: { fontSize: 13, fontWeight: '600' },
  reasonText: { fontSize: 11, marginTop: 2 },
  statusText: { fontSize: 12, fontWeight: '600', marginTop: 6 },
});

