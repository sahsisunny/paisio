import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatMoney, parseMoneyInput } from '../domain/money';
import { PaymentRail, Transaction, TransactionType } from '../domain/types';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/AppContext';
import { getAccountIcon, getCategoryIcon } from '../theme/icons';
import { RADII, SPACING, useThemePalette } from '../theme/tokens';

const RAILS: PaymentRail[] = ['upi', 'cash', 'card', 'netbanking', 'neft_imps', 'wallet'];

interface TransactionFormModalProps {
  visible: boolean;
  editingTx: Transaction | null;
  onClose: () => void;
}

export const TransactionFormModal: React.FC<TransactionFormModalProps> = ({
  visible,
  editingTx,
  onClose,
}) => {
  const { settings, accounts, categories, addTransaction, updateTransaction, deleteTransaction } =
    useAppStore();
  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);

  const [entryType, setEntryType] = useState<TransactionType>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [merchant, setMerchant] = useState('');
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [toAccountId, setToAccountId] = useState(accounts[1]?.id ?? '');
  const [categoryId, setCategoryId] = useState('cat_food');
  const [rail, setRail] = useState<PaymentRail>('upi');
  const [tagsStr, setTagsStr] = useState('');
  const [note, setNote] = useState('');
  const [dateISO, setDateISO] = useState(new Date().toISOString().slice(0, 10));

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
      setToAccountId(editingTx.toAccountId ?? '');
      setCategoryId(editingTx.categoryId ?? 'cat_other');
      setRail(editingTx.paymentRail);
      setTagsStr(editingTx.tags.join(', '));
      setNote(editingTx.note ?? '');
      setDateISO(editingTx.dateISO.slice(0, 10));
    } else {
      setEntryType('expense');
      setAmountStr('');
      setMerchant('');
      setAccountId(accounts.find((a) => !a.isArchived)?.id ?? '');
      setToAccountId(accounts[1]?.id ?? '');
      setCategoryId('cat_food');
      setRail('upi');
      setTagsStr('');
      setNote('');
      setDateISO(new Date().toISOString().slice(0, 10));
    }
  }, [visible, editingTx, accounts]);

  const handleSave = async (keepOpen: boolean) => {
    const amountMinor = parseMoneyInput(amountStr);
    const chosenAcc = accountId || accounts[0]?.id;
    if (!amountMinor || amountMinor <= 0 || !chosenAcc) {
      Alert.alert('Invalid amount', 'Please enter a valid amount greater than 0.');
      return;
    }

    const tags = tagsStr
      .split(',')
      .map((s) => s.trim().replace(/^#/, '').toLowerCase())
      .filter(Boolean);

    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(dateISO.trim())
      ? dateISO.trim()
      : new Date().toISOString().slice(0, 10);

    if (editingTx) {
      await updateTransaction({
        ...editingTx,
        type: entryType,
        amountMinor,
        accountId: chosenAcc,
        toAccountId: entryType === 'transfer' ? toAccountId : undefined,
        categoryId,
        merchant: merchant.trim() || undefined,
        note: note.trim() || undefined,
        tags,
        dateISO: validDate,
        paymentRail: rail,
      });
      onClose();
      return;
    }

    await addTransaction({
      type: entryType,
      amountMinor,
      accountId: chosenAcc,
      toAccountId: entryType === 'transfer' ? toAccountId : undefined,
      categoryId,
      merchant: merchant.trim() || undefined,
      note: note.trim() || undefined,
      tags,
      dateISO: validDate,
      paymentRail: rail,
      source: 'manual',
    });

    if (keepOpen) {
      setAmountStr('');
      setMerchant('');
      setTagsStr('');
      setNote('');
    } else {
      onClose();
    }
  };

  const handleDelete = () => {
    if (!editingTx) return;
    Alert.alert(
      'Delete Transaction',
      `Delete ${formatMoney(editingTx.amountMinor)} (${editingTx.merchant ?? editingTx.type}) and reverse its balance impact?`,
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

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
      onRequestClose={onClose}
    >
      <SafeAreaView
        style={[styles.modalContainer, { backgroundColor: palette.bg }]}
        edges={Platform.OS === 'ios' ? ['bottom'] : ['top', 'bottom']}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView contentContainerStyle={{ padding: SPACING.xl }}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>
                {editingTx ? 'Edit Entry' : t.ledger.addEntry}
              </Text>
              <Pressable onPress={onClose}>
                <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 15 }}>
                  Close
                </Text>
              </Pressable>
            </View>

            <View style={styles.typeRow}>
              {(['expense', 'income', 'transfer', 'refund'] as TransactionType[]).map((tp) => {
                const active = tp === entryType;
                return (
                  <Pressable
                    key={tp}
                    onPress={() => setEntryType(tp)}
                    style={[
                      styles.typeBtn,
                      {
                        backgroundColor: active ? palette.primary : palette.surface,
                        borderColor: palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? palette.primaryText : palette.text,
                        fontWeight: '700',
                        fontSize: 12,
                        textTransform: 'capitalize',
                      }}
                    >
                      {tp}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.label, { color: palette.textMuted }]}>{t.ledger.amount}</Text>
            <TextInput
              value={amountStr}
              onChangeText={setAmountStr}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: palette.surface,
                  color: palette.text,
                  borderColor: palette.border,
                  fontSize: 22,
                  fontWeight: '700',
                },
              ]}
            />

            <Text style={[styles.label, { color: palette.textMuted }]}>
              Date (Past or Future · YYYY-MM-DD)
              {dateISO > new Date().toISOString().slice(0, 10) ? ' · Scheduled Future' : ''}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              {[
                { label: 'Yesterday', offset: -1 },
                { label: 'Today', offset: 0 },
                { label: 'Tomorrow', offset: 1 },
                { label: '+7 Days', offset: 7 },
                { label: '+1 Month', offset: 30 },
              ].map((opt) => {
                const targetIso = shiftDaysISO(opt.offset);
                const active = dateISO === targetIso;
                return (
                  <Pressable
                    key={opt.label}
                    onPress={() => setDateISO(targetIso)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? palette.primary : palette.surface,
                        borderColor: palette.border,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? palette.primaryText : palette.text, fontWeight: '600', fontSize: 12 }}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <TextInput
              value={dateISO}
              onChangeText={setDateISO}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border },
              ]}
            />

            <Text style={[styles.label, { color: palette.textMuted }]}>{t.ledger.merchant}</Text>
            <TextInput
              value={merchant}
              onChangeText={setMerchant}
              placeholder="e.g. Swiggy, Metro, Salary"
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border },
              ]}
            />

            <Text style={[styles.label, { color: palette.textMuted }]}>{t.ledger.account}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {accounts
                .filter((a) => !a.isArchived)
                .map((acc) => {
                  const active = (accountId || accounts[0]?.id) === acc.id;
                  return (
                    <Pressable
                      key={acc.id}
                      onPress={() => setAccountId(acc.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? palette.primary : palette.surface,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Ionicons
                          name={getAccountIcon(acc.type)}
                          size={14}
                          color={active ? palette.primaryText : palette.primary}
                        />
                        <Text style={{ color: active ? palette.primaryText : palette.text, fontWeight: '600' }}>
                          {acc.name}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
            </ScrollView>

            {entryType === 'transfer' ? (
              <>
                <Text style={[styles.label, { color: palette.textMuted }]}>{t.ledger.toAccount}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                  {accounts
                    .filter((a) => !a.isArchived)
                    .map((acc) => {
                      const active = toAccountId === acc.id;
                      return (
                        <Pressable
                          key={acc.id}
                          onPress={() => setToAccountId(acc.id)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? palette.primary : palette.surface,
                              borderColor: palette.border,
                            },
                          ]}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Ionicons
                              name={getAccountIcon(acc.type)}
                              size={14}
                              color={active ? palette.primaryText : palette.primary}
                            />
                            <Text style={{ color: active ? palette.primaryText : palette.text, fontWeight: '600' }}>
                              {acc.name}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}
                </ScrollView>
              </>
            ) : null}

            <Text style={[styles.label, { color: palette.textMuted }]}>{t.ledger.category}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {categories.map((cat) => {
                const active = categoryId === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setCategoryId(cat.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? palette.primary : palette.surface,
                        borderColor: palette.border,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Ionicons
                        name={getCategoryIcon(cat.id)}
                        size={14}
                        color={active ? palette.primaryText : cat.color}
                      />
                      <Text style={{ color: active ? palette.primaryText : palette.text, fontWeight: '600' }}>
                        {settings.language === 'hi' ? cat.nameHi : cat.name}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={[styles.label, { color: palette.textMuted }]}>{t.ledger.rail}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {RAILS.map((r) => {
                const active = rail === r;
                return (
                  <Pressable
                    key={r}
                    onPress={() => setRail(r)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? palette.primary : palette.surface,
                        borderColor: palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? palette.primaryText : palette.text,
                        fontWeight: '600',
                        textTransform: 'uppercase',
                      }}
                    >
                      {r}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={[styles.label, { color: palette.textMuted }]}>{t.ledger.tags}</Text>
            <TextInput
              value={tagsStr}
              onChangeText={setTagsStr}
              placeholder="travel, work"
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border },
              ]}
            />

            <Text style={[styles.label, { color: palette.textMuted }]}>{t.ledger.note}</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Optional note"
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border },
              ]}
            />

            <View style={styles.saveActions}>
              <Pressable
                onPress={() => handleSave(false)}
                style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: '700', fontSize: 15 }}>
                  {editingTx ? 'Save Changes' : t.ledger.save}
                </Text>
              </Pressable>

              {!editingTx ? (
                <Pressable
                  onPress={() => handleSave(true)}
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
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalContainer: { flex: 1 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.lg },
  modalTitle: { fontSize: 20, fontWeight: '800' },
  typeRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md },
  typeBtn: { flex: 1, borderWidth: 1, borderRadius: RADII.sm, paddingVertical: 10, alignItems: 'center' },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: RADII.md, paddingHorizontal: SPACING.md, paddingVertical: 11, marginBottom: SPACING.md },
  chip: { borderWidth: 1, borderRadius: RADII.pill, paddingHorizontal: 14, paddingVertical: 8, marginRight: SPACING.sm },
  saveActions: { gap: SPACING.sm, marginTop: SPACING.md, marginBottom: SPACING.xxxl },
  primaryBtn: { borderRadius: RADII.md, paddingVertical: 15, alignItems: 'center' },
  secondaryBtn: { borderRadius: RADII.md, paddingVertical: 13, alignItems: 'center', borderWidth: 1.5 },
});
