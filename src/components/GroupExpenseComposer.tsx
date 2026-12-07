import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatMoney, parseMoneyInput } from '../domain/money';
import { calculateSplitShares } from '../domain/splits';
import { Group, GroupExpense, SplitMethod } from '../domain/types';
import { useAppStore } from '../store/AppContext';
import { getCategoryIcon, getGroupIcon } from '../theme/icons';
import { CARD_SHADOW, RADII, SPACING, useThemePalette } from '../theme/tokens';
import { GlassSurface } from './GlassSurface';

interface GroupExpenseComposerProps {
  visible: boolean;
  group: Group;
  editingExpense: GroupExpense | null;
  onClose: () => void;
}

const SPLIT_TABS: Array<{ id: SplitMethod; symbol: string; title: string; subtitle: string }> = [
  { id: 'equal', symbol: '=', title: 'Split equally', subtitle: 'Select which people owe an equal share.' },
  { id: 'exact', symbol: '1.23', title: 'Split by exact amounts', subtitle: 'Specify exactly how much each person owes.' },
  { id: 'percentage', symbol: '%', title: 'Split by percentages', subtitle: 'Enter the percentage share for each person.' },
  { id: 'shares', symbol: '‖', title: 'Split by shares', subtitle: 'Great for splitting uneven weights (e.g. 2x, 1x).' },
];

export const GroupExpenseComposer: React.FC<GroupExpenseComposerProps> = ({
  visible,
  group,
  editingExpense,
  onClose,
}) => {
  const {
    settings,
    accounts,
    categories,
    addGroupExpense,
    updateGroupExpense,
    deleteGroupExpense,
  } = useAppStore();
  const palette = useThemePalette(settings.themeMode);

  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [dateISO, setDateISO] = useState(new Date().toISOString().slice(0, 10));
  const [categoryId, setCategoryId] = useState('cat_food');
  const [note, setNote] = useState('');
  const [paidByMemberId, setPaidByMemberId] = useState('');
  const [splitMethod, setSplitMethod] = useState<SplitMethod>('equal');
  const [included, setIncluded] = useState<Record<string, boolean>>({});
  const [memberInputs, setMemberInputs] = useState<Record<string, string>>({});
  const [recordInLedger, setRecordInLedger] = useState(true);
  const [ledgerAccountId, setLedgerAccountId] = useState(
    accounts.find((a) => !a.isArchived && !a.isDeleted)?.id ?? ''
  );

  // Sub-modals inside composer
  const [splitSheetOpen, setSplitSheetOpen] = useState(false);
  const [payerSheetOpen, setPayerSheetOpen] = useState(false);
  const [dateSheetOpen, setDateSheetOpen] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (editingExpense) {
      setTitle(editingExpense.title);
      setAmountStr((editingExpense.totalMinor / 100).toString());
      setDateISO(editingExpense.dateISO.slice(0, 10));
      setCategoryId(editingExpense.categoryId || 'cat_food');
      setNote(editingExpense.note ?? '');
      setPaidByMemberId(editingExpense.paidByMemberId);
      setSplitMethod(editingExpense.splitMethod);
      const inc: Record<string, boolean> = {};
      const vals: Record<string, string> = {};
      for (const m of group.members) {
        const sh = editingExpense.shares.find((s) => s.memberId === m.id);
        inc[m.id] = Boolean(sh);
        if (sh) {
          vals[m.id] =
            editingExpense.splitMethod === 'exact'
              ? (sh.shareMinor / 100).toFixed(2)
              : String(sh.inputValue);
        }
      }
      setIncluded(inc);
      setMemberInputs(vals);
      setRecordInLedger(Boolean(editingExpense.linkedTransactionId));
    } else {
      setTitle('');
      setAmountStr('');
      setDateISO(new Date().toISOString().slice(0, 10));
      setCategoryId('cat_food');
      setNote('');
      setPaidByMemberId(group.members.find((m) => m.isSelf)?.id ?? group.members[0]?.id ?? '');
      setSplitMethod(group.defaultSplitMethod);
      const inc: Record<string, boolean> = {};
      for (const m of group.members) inc[m.id] = true;
      setIncluded(inc);
      setMemberInputs({});
      setRecordInLedger(true);
    }
  }, [visible, editingExpense, group]);

  const totalMinor = parseMoneyInput(amountStr) ?? 0;
  const payerName =
    group.members.find((m) => m.id === paidByMemberId)?.isSelf
      ? 'you'
      : group.members.find((m) => m.id === paidByMemberId)?.name ?? 'you';

  // Live split validation & remaining tracker (like Image 3 footer)
  const splitSummary = useMemo(() => {
    const selected = group.members.filter((m) => included[m.id]);
    if (splitMethod === 'equal') {
      const perPerson = selected.length > 0 && totalMinor > 0 ? Math.round(totalMinor / selected.length) : 0;
      return {
        allocatedMinor: totalMinor,
        leftMinor: 0,
        isValid: selected.length > 0 && totalMinor > 0,
        label: selected.length > 0 ? `${formatMoney(perPerson)}/person (${selected.length})` : 'Select people',
      };
    }
    if (splitMethod === 'exact') {
      const sum = selected.reduce(
        (acc, m) => acc + (parseMoneyInput(memberInputs[m.id] || '0') ?? 0),
        0
      );
      const left = totalMinor - sum;
      return {
        allocatedMinor: sum,
        leftMinor: left,
        isValid: totalMinor > 0 && left === 0,
        label: `${formatMoney(sum)} of ${formatMoney(totalMinor)}`,
      };
    }
    if (splitMethod === 'percentage') {
      const pct = selected.reduce((acc, m) => acc + (parseFloat(memberInputs[m.id] || '0') || 0), 0);
      const leftPct = Math.round((100 - pct) * 100) / 100;
      return {
        allocatedMinor: Math.round((totalMinor * pct) / 100),
        leftMinor: leftPct,
        isValid: Math.abs(leftPct) < 0.05 && totalMinor > 0,
        label: `${pct}% of 100%`,
      };
    }
    // shares
    const totalShares = selected.reduce(
      (acc, m) => acc + Math.max(0, parseFloat(memberInputs[m.id] || '0') || 0),
      0
    );
    return {
      allocatedMinor: totalMinor,
      leftMinor: 0,
      isValid: totalShares > 0 && totalMinor > 0,
      label: `${totalShares} total shares`,
    };
  }, [group.members, included, memberInputs, splitMethod, totalMinor]);

  const handleSave = async () => {
    if (!title.trim() || totalMinor <= 0) {
      Alert.alert('Missing details', 'Enter a description and valid amount.');
      return;
    }
    const selected = group.members.filter((m) => included[m.id]);
    if (selected.length === 0) {
      Alert.alert('No participants', 'Select at least one person.');
      return;
    }

    try {
      const participantInputs = selected.map((m) => {
        if (splitMethod === 'exact') {
          return { memberId: m.id, value: parseMoneyInput(memberInputs[m.id] || '0') ?? 0 };
        }
        return { memberId: m.id, value: parseFloat(memberInputs[m.id] || '0') || 0 };
      });
      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(dateISO.trim())
        ? dateISO.trim()
        : new Date().toISOString().slice(0, 10);

      if (editingExpense) {
        await updateGroupExpense({
          ...editingExpense,
          title: title.trim(),
          totalMinor,
          dateISO: validDate,
          categoryId,
          note: note.trim() || undefined,
          paidByMemberId,
          splitMethod,
          shares: calculateSplitShares(totalMinor, splitMethod, participantInputs),
        });
      } else {
        await addGroupExpense({
          groupId: group.id,
          title: title.trim(),
          totalMinor,
          dateISO: validDate,
          paidByMemberId,
          splitMethod,
          participantInputs,
          categoryId,
          note: note.trim() || undefined,
          recordInLedger: recordInLedger && Boolean(ledgerAccountId),
          accountId: ledgerAccountId,
        });
      }
      onClose();
    } catch (e) {
      Alert.alert('Split Error', (e as Error).message);
    }
  };

  const handleDelete = () => {
    if (!editingExpense) return;
    Alert.alert('Delete Expense', `Delete "${editingExpense.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteGroupExpense(editingExpense.id);
          onClose();
        },
      },
    ]);
  };

  const shiftDaysISO = (days: number) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const activeTabMeta = SPLIT_TABS.find((t) => t.id === splitMethod) ?? SPLIT_TABS[0];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
      onRequestClose={onClose}
    >
      <SafeAreaView
        style={[styles.container, { backgroundColor: palette.bg }]}
        edges={Platform.OS === 'ios' ? ['bottom'] : ['top', 'bottom']}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Top Bar: X | Title | Check */}
          <View style={[styles.topBar, { borderBottomColor: palette.border }]}>
            <Pressable
              onPress={onClose}
              style={[styles.circleBtn, { backgroundColor: palette.surfaceAlt }]}
            >
              <Ionicons name="close" size={20} color={palette.text} />
            </Pressable>
            <Text style={[styles.topTitle, { color: palette.text }]}>
              {editingExpense ? 'Edit expense' : 'Add expense'}
            </Text>
            <Pressable
              onPress={handleSave}
              style={[styles.circleBtn, { backgroundColor: palette.income }]}
            >
              <Ionicons name="checkmark" size={20} color="#FFFFFF" />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {/* Context Pill: With you and [Group] */}
            <View style={styles.contextRow}>
              <Text style={{ color: palette.textMuted, fontSize: 13 }}>With </Text>
              <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>you</Text>
              <Text style={{ color: palette.textMuted, fontSize: 13 }}> and: </Text>
              <GlassSurface palette={palette} variant="pill" style={styles.groupBadge}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Ionicons name={getGroupIcon(group.category)} size={13} color={palette.primary} />
                  <Text style={{ color: palette.text, fontWeight: '700', fontSize: 12 }}>
                    {group.name}
                  </Text>
                </View>
              </GlassSurface>
            </View>

            {/* Clean Description & Large Amount Inputs */}
            <GlassSurface palette={palette} variant="card" style={styles.mainCard}>
              <View style={styles.inputRow}>
                <View style={[styles.iconBox, { backgroundColor: palette.surfaceAlt }]}>
                  <Ionicons name={getCategoryIcon(categoryId)} size={20} color={palette.primary} />
                </View>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Enter a description"
                  placeholderTextColor={palette.textMuted}
                  style={[styles.descInput, { color: palette.text, borderBottomColor: palette.border }]}
                />
              </View>

              <View style={[styles.inputRow, { marginTop: 14 }]}>
                <View style={[styles.iconBox, { backgroundColor: palette.surfaceAlt }]}>
                  <Text style={{ color: palette.text, fontWeight: '800', fontSize: 18 }}>₹</Text>
                </View>
                <TextInput
                  value={amountStr}
                  onChangeText={setAmountStr}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={palette.textMuted}
                  style={[styles.amtInput, { color: palette.text, borderBottomColor: palette.primary }]}
                />
              </View>

              {/* Natural Sentence Row: Paid by [you] and split [equally / unequally] */}
              <View style={styles.sentenceRow}>
                <Text style={{ color: palette.textMuted, fontSize: 14 }}>Paid by </Text>
                <Pressable
                  onPress={() => setPayerSheetOpen(true)}
                  style={[styles.inlineChip, { borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}
                >
                  <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>
                    {payerName}
                  </Text>
                </Pressable>
                <Text style={{ color: palette.textMuted, fontSize: 14 }}> and split </Text>
                <Pressable
                  onPress={() => setSplitSheetOpen(true)}
                  style={[styles.inlineChip, { borderColor: palette.primary, backgroundColor: palette.primarySoft }]}
                >
                  <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 13 }}>
                    {splitMethod === 'equal' ? 'equally' : `${splitMethod}`}
                  </Text>
                </Pressable>
              </View>
            </GlassSurface>

            {/* Category Strip */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              {categories
                .filter((c) => c.kind !== 'income')
                .map((cat) => {
                  const active = categoryId === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setCategoryId(cat.id)}
                      style={[
                        styles.pillChip,
                        {
                          backgroundColor: active ? palette.primary : palette.surface,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <Ionicons
                          name={getCategoryIcon(cat.id)}
                          size={13}
                          color={active ? palette.primaryText : cat.color}
                        />
                        <Text style={{ color: active ? palette.primaryText : palette.text, fontSize: 12, fontWeight: '600' }}>
                          {cat.name}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
            </ScrollView>

            {/* Note & Ledger Sync */}
            <GlassSurface palette={palette} variant="card" style={styles.metaCard}>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Add a note (optional)"
                placeholderTextColor={palette.textMuted}
                style={{ color: palette.text, fontSize: 14, paddingVertical: 6 }}
              />
              {!editingExpense ? (
                <View style={[styles.ledgerToggleRow, { borderTopColor: palette.border }]}>
                  <Text style={{ color: palette.text, fontSize: 13, fontWeight: '600' }}>
                    Record in Personal Ledger
                  </Text>
                  <Switch value={recordInLedger} onValueChange={setRecordInLedger} />
                </View>
              ) : null}
            </GlassSurface>

            {editingExpense ? (
              <Pressable
                onPress={handleDelete}
                style={[styles.deleteBtn, { borderColor: palette.expense }]}
              >
                <Text style={{ color: palette.expense, fontWeight: '700', fontSize: 14 }}>
                  Delete Expense
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>

          {/* Bottom Toolbar: Date | Group | Split Options */}
          <GlassSurface
            palette={palette}
            variant="bar"
            style={[styles.bottomToolbar, { borderTopColor: palette.border }]}
          >
            <Pressable onPress={() => setDateSheetOpen(true)} style={styles.toolbarBtn}>
              <Ionicons name="calendar-outline" size={18} color={palette.primary} />
              <Text style={{ color: palette.text, fontSize: 12, fontWeight: '600' }}>{dateISO}</Text>
            </Pressable>
            <Pressable onPress={() => setSplitSheetOpen(true)} style={styles.toolbarBtn}>
              <Ionicons name="options-outline" size={18} color={palette.income} />
              <Text style={{ color: palette.text, fontSize: 12, fontWeight: '600' }}>
                {splitSummary.label}
              </Text>
            </Pressable>
          </GlassSurface>
        </KeyboardAvoidingView>

        {/* Nested Modal 1: Split Options Sheet (= | 1.23 | % | ‖) */}
        <Modal
          visible={splitSheetOpen}
          animationType="slide"
          presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
          onRequestClose={() => setSplitSheetOpen(false)}
        >
          <SafeAreaView
            style={[styles.container, { backgroundColor: palette.bg }]}
            edges={Platform.OS === 'ios' ? ['bottom'] : ['top', 'bottom']}
          >
            <View style={[styles.topBar, { borderBottomColor: palette.border }]}>
              <Pressable
                onPress={() => setSplitSheetOpen(false)}
                style={[styles.circleBtn, { backgroundColor: palette.surfaceAlt }]}
              >
                <Ionicons name="close" size={20} color={palette.text} />
              </Pressable>
              <Text style={[styles.topTitle, { color: palette.text }]}>Split options</Text>
              <Pressable
                onPress={() => setSplitSheetOpen(false)}
                style={[styles.circleBtn, { backgroundColor: palette.income }]}
              >
                <Ionicons name="checkmark" size={20} color="#FFFFFF" />
              </Pressable>
            </View>

            <View style={{ padding: SPACING.lg, alignItems: 'center' }}>
              <Text style={{ color: palette.text, fontWeight: '700', fontSize: 16 }}>
                {activeTabMeta.title}
              </Text>
              <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 4, textAlign: 'center' }}>
                {activeTabMeta.subtitle}
              </Text>

              {/* Visual Split Mode Bar */}
              <View style={styles.splitSymbolBar}>
                {SPLIT_TABS.map((tab) => {
                  const active = splitMethod === tab.id;
                  return (
                    <Pressable
                      key={tab.id}
                      onPress={() => setSplitMethod(tab.id)}
                      style={[
                        styles.symbolTab,
                        {
                          backgroundColor: active ? palette.income : palette.surface,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? '#FFFFFF' : palette.text,
                          fontWeight: '800',
                          fontSize: 15,
                        }}
                      >
                        {tab.symbol}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <ScrollView contentContainerStyle={{ paddingHorizontal: SPACING.lg, paddingBottom: 32 }}>
              {group.members.map((m) => {
                const isChecked = Boolean(included[m.id]);
                const initial = m.name.slice(0, 1).toUpperCase();
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => {
                      if (splitMethod === 'equal') {
                        setIncluded((prev) => ({ ...prev, [m.id]: !prev[m.id] }));
                      }
                    }}
                    style={[
                      styles.memberRow,
                      { borderBottomColor: palette.border },
                    ]}
                  >
                    <View style={[styles.avatar, { backgroundColor: palette.primarySoft }]}>
                      <Text style={{ color: palette.primary, fontWeight: '800' }}>{initial}</Text>
                    </View>
                    <Text style={{ color: palette.text, fontWeight: '600', flex: 1, fontSize: 15 }}>
                      {m.name} {m.isSelf ? '(You)' : ''}
                    </Text>

                    {splitMethod === 'equal' ? (
                      <Ionicons
                        name={isChecked ? 'checkmark-circle' : 'ellipse-outline'}
                        size={24}
                        color={isChecked ? palette.income : palette.textMuted}
                      />
                    ) : (
                      <View style={styles.exactInputWrap}>
                        <Text style={{ color: palette.textMuted, marginRight: 4 }}>
                          {splitMethod === 'exact' ? '₹' : splitMethod === 'percentage' ? '%' : '×'}
                        </Text>
                        <TextInput
                          value={memberInputs[m.id] ?? ''}
                          onChangeText={(val) => {
                            setIncluded((prev) => ({ ...prev, [m.id]: true }));
                            setMemberInputs((prev) => ({ ...prev, [m.id]: val }));
                          }}
                          keyboardType="decimal-pad"
                          placeholder="0.00"
                          placeholderTextColor={palette.textMuted}
                          style={[
                            styles.exactInput,
                            { color: palette.text, borderBottomColor: palette.border },
                          ]}
                        />
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Live Allocation Footer */}
            <View style={[styles.splitFooter, { borderTopColor: palette.border, backgroundColor: palette.surface }]}>
              <Text style={{ color: palette.text, fontWeight: '700', fontSize: 14 }}>
                {splitSummary.label}
              </Text>
              <Text
                style={{
                  color: splitSummary.isValid ? palette.income : palette.expense,
                  fontSize: 12,
                  fontWeight: '700',
                  marginTop: 2,
                }}
              >
                {splitMethod === 'exact'
                  ? `${formatMoney(splitSummary.leftMinor)} left`
                  : splitMethod === 'percentage'
                  ? `${splitSummary.leftMinor}% left`
                  : splitSummary.isValid
                  ? 'Balanced'
                  : 'Check selection'}
              </Text>
            </View>
          </SafeAreaView>
        </Modal>

        {/* Nested Modal 2: Paid By Picker */}
        <Modal visible={payerSheetOpen} transparent animationType="fade" onRequestClose={() => setPayerSheetOpen(false)}>
          <View style={styles.dialogBackdrop}>
            <View style={[styles.dialogCard, { backgroundColor: palette.surface }]}>
              <Text style={[styles.topTitle, { color: palette.text, marginBottom: 12 }]}>Who paid?</Text>
              {group.members.map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => {
                    setPaidByMemberId(m.id);
                    setPayerSheetOpen(false);
                  }}
                  style={[styles.memberRow, { borderBottomColor: palette.border }]}
                >
                  <Text style={{ color: palette.text, fontWeight: '600', flex: 1 }}>
                    {m.name} {m.isSelf ? '(You)' : ''}
                  </Text>
                  {paidByMemberId === m.id ? (
                    <Ionicons name="checkmark" size={20} color={palette.income} />
                  ) : null}
                </Pressable>
              ))}
            </View>
          </View>
        </Modal>

        {/* Nested Modal 3: Date Picker (Past & Future) */}
        <Modal visible={dateSheetOpen} transparent animationType="fade" onRequestClose={() => setDateSheetOpen(false)}>
          <View style={styles.dialogBackdrop}>
            <View style={[styles.dialogCard, { backgroundColor: palette.surface }]}>
              <Text style={[styles.topTitle, { color: palette.text, marginBottom: 12 }]}>
                Expense Date
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                {[
                  { label: 'Yesterday', offset: -1 },
                  { label: 'Today', offset: 0 },
                  { label: 'Tomorrow', offset: 1 },
                  { label: '+7 Days', offset: 7 },
                ].map((opt) => (
                  <Pressable
                    key={opt.label}
                    onPress={() => setDateISO(shiftDaysISO(opt.offset))}
                    style={[
                      styles.pillChip,
                      {
                        backgroundColor:
                          dateISO === shiftDaysISO(opt.offset) ? palette.primary : palette.surfaceAlt,
                        borderColor: palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: dateISO === shiftDaysISO(opt.offset) ? palette.primaryText : palette.text,
                        fontWeight: '600',
                        fontSize: 12,
                      }}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                value={dateISO}
                onChangeText={setDateISO}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={palette.textMuted}
                style={[styles.dateInput, { color: palette.text, borderColor: palette.border }]}
              />
              <Pressable
                onPress={() => setDateSheetOpen(false)}
                style={[styles.saveDateBtn, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: '700' }}>Done</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topTitle: { fontSize: 17, fontWeight: '700' },
  circleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  body: { padding: SPACING.lg },
  contextRow: { flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.lg, flexWrap: 'wrap' },
  groupBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADII.pill },
  mainCard: { borderRadius: RADII.lg, padding: SPACING.lg, marginBottom: SPACING.lg, ...CARD_SHADOW },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  iconBox: { width: 42, height: 42, borderRadius: RADII.sm, justifyContent: 'center', alignItems: 'center' },
  descInput: { flex: 1, fontSize: 17, paddingVertical: 8, borderBottomWidth: 1 },
  amtInput: { flex: 1, fontSize: 28, fontWeight: '800', paddingVertical: 6, borderBottomWidth: 2 },
  sentenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginTop: SPACING.xl,
    gap: 4,
  },
  inlineChip: { borderWidth: 1, borderRadius: RADII.sm, paddingHorizontal: 10, paddingVertical: 5 },
  pillChip: { borderWidth: 1, borderRadius: RADII.pill, paddingHorizontal: 12, paddingVertical: 7, marginRight: 8 },
  metaCard: { borderRadius: RADII.lg, padding: SPACING.md, marginBottom: SPACING.md, ...CARD_SHADOW },
  ledgerToggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
  },
  deleteBtn: {
    borderWidth: 1.5,
    borderRadius: RADII.md,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  bottomToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  toolbarBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  splitSymbolBar: { flexDirection: 'row', gap: 8, marginTop: SPACING.lg, width: '100%' },
  symbolTab: { flex: 1, borderWidth: 1, borderRadius: RADII.sm, paddingVertical: 10, alignItems: 'center' },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  avatar: { width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },
  exactInputWrap: { flexDirection: 'row', alignItems: 'center' },
  exactInput: { width: 88, borderBottomWidth: 1, textAlign: 'right', fontSize: 16, fontWeight: '700', paddingVertical: 4 },
  splitFooter: {
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  dialogBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: SPACING.xl },
  dialogCard: { borderRadius: RADII.xl, padding: SPACING.xl, ...CARD_SHADOW },
  dateInput: { borderWidth: 1, borderRadius: RADII.md, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12 },
  saveDateBtn: { borderRadius: RADII.md, paddingVertical: 12, alignItems: 'center' },
});
