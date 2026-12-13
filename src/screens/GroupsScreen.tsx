import { Ionicons } from '@expo/vector-icons';
import { pickDocumentSafe } from '../utils/documentPicker';
import * as FileSystem from 'expo-file-system/legacy';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedSegmentedControl } from '../components/AnimatedSegmentedControl';
import { BottomDrawer } from '../components/BottomDrawer';
import { GlassCluster, GlassSurface } from '../components/GlassSurface';
import { animateLayout } from '../utils/motion';
import { FloatingActionPill } from '../components/FloatingActionPill';
import { GroupExpenseComposer } from '../components/GroupExpenseComposer';
import { generateId } from '../domain/ledger';
import { formatMoney, parseMoneyInput } from '../domain/money';
import { parseSplitwiseCsv } from '../domain/p2Features';
import {
  computeGroupBalances,
  computePairwiseGroupDebts,
  computeSelfGroupSpendMetrics,
  simplifyGroupDebts,
} from '../domain/splits';
import { Group, GroupCategory, GroupExpense, GroupMember, SplitMethod } from '../domain/types';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/AppContext';
import { getCategoryIcon, getGroupIcon } from '../theme/icons';
import { CARD_SHADOW, CONTROLS, RADII, SPACING, TYPOGRAPHY, useThemePalette } from '../theme/tokens';

const GROUP_CATEGORIES: Array<{ id: GroupCategory; label: string; emoji: string }> = [
  { id: 'trip', label: 'Trip', emoji: '🏖️' },
  { id: 'home', label: 'Home', emoji: '🏠' },
  { id: 'couple', label: 'Couple', emoji: '❤️' },
  { id: 'event', label: 'Event', emoji: '🎉' },
  { id: 'other', label: 'Other', emoji: '👥' },
];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatMonthHeader(dateISO: string): string {
  const [y, m] = dateISO.split('-');
  const monthIdx = Math.max(0, Math.min(11, (parseInt(m, 10) || 1) - 1));
  return `${MONTH_NAMES[monthIdx]} ${y}`;
}

export const GroupsScreen: React.FC = () => {
  const {
    settings,
    updateSettings,
    accounts,
    categories,
    groups,
    groupExpenses,
    groupSettlements,
    addGroup,
    updateGroup,
    deleteGroup,
    settleGroupDebt,
    importSplitwiseGroup,
  } = useAppStore();

  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);
  const insets = useSafeAreaInsets();

  const visibleGroups = useMemo(() => groups.filter((g) => !g.isDeleted), [groups]);

  const [viewMode, setViewMode] = useState<'list' | 'detail'>('list');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(
    visibleGroups[0]?.id ?? null
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [listFilter, setListFilter] = useState<'all' | 'owed' | 'owe'>('all');
  const [showSettledGroups, setShowSettledGroups] = useState(false);
  const [balancesExpanded, setBalancesExpanded] = useState(true);

  // Modals
  const [newGroupModal, setNewGroupModal] = useState(false);
  const [addMemberModal, setAddMemberModal] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<GroupExpense | null>(null);
  const [settleModal, setSettleModal] = useState(false);
  const [pendingSplitwise, setPendingSplitwise] = useState<{
    csvText: string;
    groupName: string;
    members: GroupMember[];
    itemCount: number;
    selectedSelfId: string;
  } | null>(null);

  // New group / member form
  const [groupName, setGroupName] = useState('');
  const [groupCategory, setGroupCategory] = useState<GroupCategory>('trip');
  const [friendsText, setFriendsText] = useState('');
  const [newMemberName, setNewMemberName] = useState('');
  const [editingGroupName, setEditingGroupName] = useState('');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editingMemberName, setEditingMemberName] = useState('');

  // Custom Settle-Up form
  const [settleFromId, setSettleFromId] = useState('');
  const [settleToId, setSettleToId] = useState('');
  const [settleAmountStr, setSettleAmountStr] = useState('');
  const [settleNote, setSettleNote] = useState('');

  const defaultAccountId = accounts.find((a) => !a.isArchived && !a.isDeleted)?.id;

  // Compute summary for every group (Image 1)
  const groupSummaries = useMemo(() => {
    return visibleGroups.map((g) => {
      const bals = computeGroupBalances(g, groupExpenses, groupSettlements);
      const debts =
        g.simplifyDebts === false
          ? computePairwiseGroupDebts(g, groupExpenses, groupSettlements)
          : simplifyGroupDebts(bals);
      const selfMember = g.members.find((m) => m.isSelf);
      const selfNetMinor = bals.find((b) => b.memberId === selfMember?.id)?.netBalanceMinor ?? 0;

      // Build human-readable debt lines involving "You"
      const selfDebts = debts.filter(
        (d) => d.fromMemberId === selfMember?.id || d.toMemberId === selfMember?.id
      );

      return {
        group: g,
        balances: bals,
        debts,
        selfNetMinor,
        selfDebts,
        isSettled: debts.length === 0,
      };
    });
  }, [visibleGroups, groupExpenses, groupSettlements]);

  const overallNetMinor = useMemo(
    () => groupSummaries.reduce((sum, gs) => sum + gs.selfNetMinor, 0),
    [groupSummaries]
  );

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groupSummaries.filter((gs) => {
      if (q && !gs.group.name.toLowerCase().includes(q)) return false;
      if (listFilter === 'owed' && gs.selfNetMinor <= 0) return false;
      if (listFilter === 'owe' && gs.selfNetMinor >= 0) return false;
      return true;
    });
  }, [groupSummaries, searchQuery, listFilter]);

  const activeGroupCards = useMemo(
    () => filteredSummaries.filter((gs) => !gs.isSettled),
    [filteredSummaries]
  );
  const settledGroupCards = useMemo(
    () => filteredSummaries.filter((gs) => gs.isSettled),
    [filteredSummaries]
  );

  const activeGroup: Group | undefined = useMemo(
    () => visibleGroups.find((g) => g.id === selectedGroupId) ?? visibleGroups[0],
    [visibleGroups, selectedGroupId]
  );

  const activeSummary = useMemo(
    () => groupSummaries.find((gs) => gs.group.id === activeGroup?.id),
    [groupSummaries, activeGroup]
  );

  const activeBalances = useMemo(
    () =>
      activeGroup
        ? computeGroupBalances(activeGroup, groupExpenses, groupSettlements)
        : [],
    [activeGroup, groupExpenses, groupSettlements]
  );

  const selfMetrics = useMemo(() => {
    if (!activeGroup) return { myShareMinor: 0, cashPaidMinor: 0 };
    return computeSelfGroupSpendMetrics(activeGroup, groupExpenses);
  }, [activeGroup, groupExpenses]);

  const expensesByMonth = useMemo(() => {
    if (!activeGroup) return [];
    const sorted = groupExpenses
      .filter((e) => !e.isDeleted && e.groupId === activeGroup.id)
      .sort((a, b) => b.dateISO.localeCompare(a.dateISO));

    const grouped = new Map<string, GroupExpense[]>();
    for (const exp of sorted) {
      const monthKey = formatMonthHeader(exp.dateISO);
      const list = grouped.get(monthKey) ?? [];
      list.push(exp);
      grouped.set(monthKey, list);
    }
    return Array.from(grouped.entries());
  }, [activeGroup, groupExpenses]);

  const groupStls = useMemo(
    () =>
      activeGroup
        ? groupSettlements.filter((s) => !s.isDeleted && s.groupId === activeGroup.id)
        : [],
    [activeGroup, groupSettlements]
  );

  const handleCreateGroup = async () => {
    if (!groupName.trim()) return;
    const catMeta = GROUP_CATEGORIES.find((c) => c.id === groupCategory);
    const names = friendsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const created = await addGroup({
      name: groupName.trim(),
      emoji: catMeta?.emoji ?? '👥',
      category: groupCategory,
      defaultSplitMethod: 'equal',
      memberNames: names,
    });
    setSelectedGroupId(created.id);
    animateLayout();
    setViewMode('detail');
    setGroupName('');
    setFriendsText('');
    setNewGroupModal(false);
  };

  const handleAddMemberToGroup = async () => {
    if (!activeGroup || !newMemberName.trim()) return;
    await updateGroup({
      ...activeGroup,
      members: [
        ...activeGroup.members,
        { id: generateId('mem'), name: newMemberName.trim(), isSelf: false },
      ],
    });
    setNewMemberName('');
  };

  const openGroupSettings = () => {
    if (!activeGroup) return;
    setEditingGroupName(activeGroup.name);
    setEditingMemberId(null);
    setEditingMemberName('');
    setAddMemberModal(true);
  };

  const handleRenameGroup = async () => {
    const trimmed = editingGroupName.trim();
    if (!activeGroup || !trimmed || trimmed === activeGroup.name) return;
    await updateGroup({
      ...activeGroup,
      name: trimmed,
    });
  };

  const handleRenameMember = async (memberId: string) => {
    if (!activeGroup || !editingMemberName.trim()) return;
    await updateGroup({
      ...activeGroup,
      members: activeGroup.members.map((m) =>
        m.id === memberId ? { ...m, name: editingMemberName.trim() } : m
      ),
    });
    setEditingMemberId(null);
    setEditingMemberName('');
  };

  const handleSetSelfMember = async (memberId: string) => {
    if (!activeGroup) return;
    await updateGroup({
      ...activeGroup,
      members: activeGroup.members.map((m) => ({ ...m, isSelf: m.id === memberId })),
    });
  };

  const handleRemoveMember = (memberId: string, memberName: string) => {
    if (!activeGroup) return;
    const netMinor =
      activeBalances.find((b) => b.memberId === memberId)?.netBalanceMinor ?? 0;
    if (netMinor !== 0) {
      Alert.alert(
        'Cannot Remove Member',
        `${memberName} still has an unsettled balance of ${formatMoney(Math.abs(netMinor))}. Settle up before removing them.`
      );
      return;
    }
    Alert.alert('Remove Member', `Remove ${memberName} from "${activeGroup.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          await updateGroup({
            ...activeGroup,
            members: activeGroup.members.filter((m) => m.id !== memberId),
          });
        },
      },
    ]);
  };

  const openSettleModal = (fromId?: string, toId?: string, amountMinor?: number) => {
    if (!activeGroup) return;
    setSettleFromId(fromId ?? activeGroup.members[0]?.id ?? '');
    setSettleToId(toId ?? activeGroup.members[1]?.id ?? activeGroup.members[0]?.id ?? '');
    setSettleAmountStr(amountMinor ? (amountMinor / 100).toString() : '');
    setSettleNote('');
    setSettleModal(true);
  };

  const handleConfirmSettle = async () => {
    if (!activeGroup) return;
    const amt = parseMoneyInput(settleAmountStr);
    if (!amt || amt <= 0 || !settleFromId || !settleToId || settleFromId === settleToId) {
      Alert.alert('Invalid settlement', 'Choose two different members and a valid amount.');
      return;
    }
    await settleGroupDebt({
      groupId: activeGroup.id,
      fromMemberId: settleFromId,
      toMemberId: settleToId,
      amountMinor: amt,
      accountId: defaultAccountId,
      note: settleNote.trim() || undefined,
    });
    setSettleModal(false);
  };

  const renderGroupCard = (gs: (typeof groupSummaries)[number]) => {
    const selfId = gs.group.members.find((m) => m.isSelf)?.id;
    const previewDebts = gs.selfDebts.slice(0, 2);
    const extraCount = Math.max(0, gs.selfDebts.length - 2);

    return (
      <GlassSurface key={gs.group.id} palette={palette} variant="card" interactive style={styles.groupListCard}>
        <Pressable
          onPress={() => {
            setSelectedGroupId(gs.group.id);
            animateLayout();
            setViewMode('detail');
          }}
        >
          <View style={styles.groupCardTop}>
            <View style={[styles.groupIconBox, { backgroundColor: palette.primarySoft }]}>
              <Ionicons name={getGroupIcon(gs.group.category)} size={22} color={palette.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.groupName, { color: palette.text }]} numberOfLines={1}>
                {gs.group.name}
              </Text>
              <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                {gs.group.members.length} people
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              {gs.selfNetMinor === 0 ? (
                <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '600' }}>
                  settled up
                </Text>
              ) : (
                <>
                  <Text
                    style={{
                      color: gs.selfNetMinor > 0 ? palette.income : palette.expense,
                      fontSize: 11,
                      fontWeight: '600',
                    }}
                  >
                    {gs.selfNetMinor > 0 ? 'you are owed' : 'you owe'}
                  </Text>
                  <Text
                    style={{
                      color: gs.selfNetMinor > 0 ? palette.income : palette.expense,
                      fontSize: 15,
                      fontWeight: '800',
                    }}
                  >
                    {formatMoney(Math.abs(gs.selfNetMinor), 'INR', { showDecimals: true })}
                  </Text>
                </>
              )}
            </View>
          </View>

          {previewDebts.length > 0 ? (
            <View style={[styles.inlineDebts, { borderLeftColor: palette.border }]}>
              {previewDebts.map((d, idx) => {
                const isOwedToSelf = d.toMemberId === selfId;
                return (
                  <Text key={idx} style={{ color: palette.textMuted, fontSize: 12, marginTop: 3 }}>
                    {isOwedToSelf
                      ? `${d.fromMemberName} owes you `
                      : `You owe ${d.toMemberName} `}
                    <Text
                      style={{
                        color: isOwedToSelf ? palette.income : palette.expense,
                        fontWeight: '700',
                      }}
                    >
                      {formatMoney(d.amountMinor, 'INR', { showDecimals: true })}
                    </Text>
                  </Text>
                );
              })}
              {extraCount > 0 ? (
                <Text style={{ color: palette.textMuted, fontSize: 11, marginTop: 3 }}>
                  Plus {extraCount} more balance{extraCount > 1 ? 's' : ''}
                </Text>
              ) : null}
            </View>
          ) : null}
        </Pressable>
      </GlassSurface>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      {viewMode === 'list' ? (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 140 }]}>
          {/* Top Search & Create Group Bar */}
          <GlassCluster spacing={8} style={styles.topActionsRow}>
            {Platform.OS === 'ios' ? (
              <GlassSurface palette={palette} variant="pill" style={styles.searchWrap}>
                <Ionicons name="search" size={16} color={palette.textMuted} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search groups..."
                  placeholderTextColor={palette.textMuted}
                  style={[styles.searchInput, { color: palette.text }]}
                />
              </GlassSurface>
            ) : (
              <View
                style={[
                  styles.searchWrap,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Ionicons name="search" size={16} color={palette.textMuted} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search groups..."
                  placeholderTextColor={palette.textMuted}
                  style={[styles.searchInput, { color: palette.text }]}
                />
              </View>
            )}
            {Platform.OS === 'ios' ? (
              <GlassSurface palette={palette} variant="pill" interactive style={styles.createPillGlass}>
                <Pressable onPress={() => setNewGroupModal(true)} style={styles.createPillTouch}>
                  <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>
                    + Create group
                  </Text>
                </Pressable>
              </GlassSurface>
            ) : (
              <Pressable
                onPress={() => setNewGroupModal(true)}
                style={[styles.createPill, { backgroundColor: palette.surface, borderColor: palette.border }]}
              >
                <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>
                  + Create group
                </Text>
              </Pressable>
            )}
          </GlassCluster>

          {/* Overall Balance Summary + Filter */}
          <View style={styles.overallRow}>
            <Text style={{ color: palette.text, fontSize: 15, fontWeight: '700', flex: 1 }}>
              {overallNetMinor === 0
                ? 'Overall, you are settled up'
                : overallNetMinor > 0
                ? 'Overall, you are owed '
                : 'Overall, you owe '}
              {overallNetMinor !== 0 ? (
                <Text
                  style={{
                    color: overallNetMinor > 0 ? palette.income : palette.expense,
                    fontWeight: '800',
                  }}
                >
                  {formatMoney(Math.abs(overallNetMinor), 'INR', { showDecimals: true })}
                </Text>
              ) : null}
            </Text>

            <Pressable
              onPress={() =>
                setListFilter((f) => (f === 'all' ? 'owed' : f === 'owed' ? 'owe' : 'all'))
              }
              style={[styles.filterPill, { backgroundColor: palette.surfaceAlt }]}
            >
              <Ionicons name="options-outline" size={15} color={palette.text} />
              <Text style={{ color: palette.text, fontSize: 11, fontWeight: '700', textTransform: 'capitalize' }}>
                {listFilter}
              </Text>
            </Pressable>
          </View>

          {/* Active Groups */}
          {activeGroupCards.map(renderGroupCard)}

          {visibleGroups.length === 0 ? (
            <GlassSurface palette={palette} variant="card" style={styles.card}>
              <Text style={{ color: palette.textMuted, textAlign: 'center' }}>
                Create a group or import a Splitwise CSV to get started.
              </Text>
            </GlassSurface>
          ) : null}

          {/* Collapsible Settled-Up Groups */}
          {settledGroupCards.length > 0 ? (
            <View style={{ marginTop: 8 }}>
              <Pressable
                onPress={() => setShowSettledGroups((s) => !s)}
                style={[styles.settledToggleBtn, { borderColor: palette.income }]}
              >
                <Text style={{ color: palette.income, fontWeight: '700', fontSize: 13 }}>
                  {showSettledGroups
                    ? `Hide ${settledGroupCards.length} settled-up group${settledGroupCards.length > 1 ? 's' : ''}`
                    : `Show ${settledGroupCards.length} settled-up group${settledGroupCards.length > 1 ? 's' : ''}`}
                </Text>
              </Pressable>
              {showSettledGroups ? (
                <View style={{ marginTop: 10 }}>{settledGroupCards.map(renderGroupCard)}</View>
              ) : null}
            </View>
          ) : null}

          {/* Import Splitwise CSV Button */}
          <Pressable
            onPress={async () => {
              const res = await pickDocumentSafe({
                type: [
                  'text/csv',
                  'text/comma-separated-values',
                  'public.comma-separated-values-text',
                  'text/plain',
                  '*/*',
                ],
                copyToCacheDirectory: true,
              });
              if (!res || res.canceled || !res.assets?.[0]) return;
              try {
                const text = await FileSystem.readAsStringAsync(res.assets[0].uri);
                const fileGroupName = res.assets[0].name.replace(/\.csv$/i, '') || 'Splitwise Import';
                const preview = parseSplitwiseCsv(text, fileGroupName);
                const totalItems = preview.expenses.length + preview.settlements.length;
                if (totalItems === 0) {
                  Alert.alert('Nothing to Import', 'No valid expenses or payments were found in this CSV.');
                  return;
                }
                if (preview.group.members.length > 1) {
                  const preferredName = (settings.userName ?? '').trim().toLowerCase();
                  const matched = preview.group.members.find(
                    (m) =>
                      (preferredName && m.name.toLowerCase().includes(preferredName)) ||
                      m.name.toLowerCase() === 'you'
                  );
                  setPendingSplitwise({
                    csvText: text,
                    groupName: fileGroupName,
                    members: preview.group.members,
                    itemCount: totalItems,
                    selectedSelfId: matched?.id ?? preview.group.members[0].id,
                  });
                } else {
                  const count = await importSplitwiseGroup(text, fileGroupName);
                  Alert.alert('Splitwise Imported', `Imported ${count} group entries.`);
                }
              } catch (err) {
                Alert.alert('Import Failed', err instanceof Error ? err.message : 'Could not read CSV file.');
              }
            }}
            style={[styles.importCsvBtn, { backgroundColor: palette.surfaceAlt }]}
          >
            <Ionicons name="document-text-outline" size={16} color={palette.text} />
            <Text style={{ color: palette.text, fontWeight: '600', fontSize: 13 }}>
              Import Splitwise CSV
            </Text>
          </Pressable>
        </ScrollView>
      ) : activeGroup && activeSummary ? (
        /* Group Detail View (Image 2) */
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 140 }]}>
          {/* Detail Top Bar */}
          <View style={styles.detailHeader}>
            <Pressable
              onPress={() => {
                animateLayout();
                setViewMode('list');
              }}
              style={[styles.circleBtn, { backgroundColor: palette.surfaceAlt }]}
            >
              <Ionicons name="chevron-back" size={20} color={palette.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Pressable
                onPress={openGroupSettings}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
              >
                <Ionicons name={getGroupIcon(activeGroup.category)} size={22} color={palette.primary} />
                <Text style={[styles.groupName, { color: palette.text, fontSize: 22, fontWeight: '800', flexShrink: 1 }]} numberOfLines={1}>
                  {activeGroup.name}
                </Text>
                <Ionicons name="pencil-outline" size={16} color={palette.textMuted} />
              </Pressable>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                <Pressable
                  onPress={openGroupSettings}
                  style={[styles.metaPill, { backgroundColor: palette.surface, borderColor: palette.border }]}
                >
                  <Ionicons name="people-outline" size={13} color={palette.text} />
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: '600' }}>
                    {activeGroup.members.length} members · Manage
                  </Text>
                </Pressable>
              </View>
            </View>
            <Pressable
              onPress={openGroupSettings}
              style={[styles.circleBtn, { backgroundColor: palette.surfaceAlt }]}
            >
              <Ionicons name="settings-outline" size={18} color={palette.text} />
            </Pressable>
          </View>

          {/* Collapsible Overall Group Balance Summary */}
          <GlassSurface palette={palette} variant="card" style={styles.card}>
            <Pressable
              onPress={() => setBalancesExpanded((b) => !b)}
              style={styles.rowBetween}
            >
              <Text style={{ color: palette.text, fontSize: 15, fontWeight: '700' }}>
                {activeSummary.selfNetMinor === 0
                  ? 'You are settled up'
                  : activeSummary.selfNetMinor > 0
                  ? 'You are owed '
                  : 'You owe '}
                {activeSummary.selfNetMinor !== 0 ? (
                  <Text
                    style={{
                      color: activeSummary.selfNetMinor > 0 ? palette.income : palette.expense,
                      fontWeight: '800',
                    }}
                  >
                    {formatMoney(Math.abs(activeSummary.selfNetMinor), 'INR', { showDecimals: true })}
                  </Text>
                ) : null}{' '}
                overall
              </Text>
              <Ionicons
                name={balancesExpanded ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={palette.textMuted}
              />
            </Pressable>

            {balancesExpanded ? (
              <View style={[styles.inlineDebts, { borderLeftColor: palette.border, marginTop: 10 }]}>
                {activeSummary.debts.length === 0 ? (
                  <Text style={{ color: palette.income, fontSize: 13, fontWeight: '600' }}>
                    ✓ Everyone in this group is settled up.
                  </Text>
                ) : (
                  activeSummary.debts.map((d, i) => {
                    const selfId = activeGroup.members.find((m) => m.isSelf)?.id;
                    const isOwedToSelf = d.toMemberId === selfId;
                    return (
                      <View key={i} style={[styles.rowBetween, { marginTop: 6 }]}>
                        <Text style={{ color: palette.textMuted, fontSize: 13, flex: 1 }}>
                          {d.fromMemberName} owes {d.toMemberName}{' '}
                          <Text
                            style={{
                              color: isOwedToSelf ? palette.income : palette.expense,
                              fontWeight: '700',
                            }}
                          >
                            {formatMoney(d.amountMinor, 'INR', { showDecimals: true })}
                          </Text>
                        </Text>
                        <Pressable
                          onPress={() =>
                            openSettleModal(d.fromMemberId, d.toMemberId, d.amountMinor)
                          }
                          style={[styles.miniSettleBtn, { backgroundColor: palette.incomeSoft }]}
                        >
                          <Text style={{ color: palette.income, fontSize: 11, fontWeight: '700' }}>
                            Settle
                          </Text>
                        </Pressable>
                      </View>
                    );
                  })
                )}
              </View>
            ) : null}
          </GlassSurface>

          {/* Horizontal Action Pills: Settle up | My Share / Cash Paid */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
            <Pressable
              onPress={() => openSettleModal()}
              style={[styles.actionPill, { backgroundColor: '#EA580C' }]}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>Settle up</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                updateSettings({
                  groupAnalyticsMode:
                    settings.groupAnalyticsMode === 'my_share' ? 'cash_paid' : 'my_share',
                })
              }
              style={[styles.actionPill, { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border }]}
            >
              <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>
                {settings.groupAnalyticsMode === 'my_share'
                  ? `My Share: ${formatMoney(selfMetrics.myShareMinor)}`
                  : `Cash Paid: ${formatMoney(selfMetrics.cashPaidMinor)}`}
              </Text>
            </Pressable>
          </ScrollView>

          {/* Month-Grouped Expense Timeline */}
          {expensesByMonth.length === 0 ? (
            <GlassSurface palette={palette} variant="card" style={styles.card}>
              <Text style={{ color: palette.textMuted, textAlign: 'center' }}>
                No expenses in this group yet. Tap "+ Add expense" below.
              </Text>
            </GlassSurface>
          ) : (
            expensesByMonth.map(([monthTitle, items]) => (
              <View key={monthTitle} style={{ marginBottom: 14 }}>
                <Text style={[styles.monthHeader, { color: palette.text }]}>{monthTitle}</Text>
                {items.map((exp) => {
                  const payer = activeGroup.members.find((m) => m.id === exp.paidByMemberId);
                  const selfMember = activeGroup.members.find((m) => m.isSelf);
                  const selfShare =
                    exp.shares.find((s) => s.memberId === selfMember?.id)?.shareMinor ?? 0;
                  const selfPaid = exp.paidByMemberId === selfMember?.id;
                  const lentMinor = selfPaid ? exp.totalMinor - selfShare : 0;
                  const borrowedMinor = !selfPaid ? selfShare : 0;

                  const cat = categories.find((c) => c.id === exp.categoryId);
                  const monthShort = MONTH_NAMES[Math.max(0, (parseInt(exp.dateISO.slice(5, 7), 10) || 1) - 1)].slice(0, 3);
                  const dayNum = exp.dateISO.slice(8, 10);

                  return (
                    <GlassSurface key={exp.id} palette={palette} variant="card" interactive style={styles.timelineCard}>
                      <Pressable
                        onPress={() => {
                          setEditingExpense(exp);
                          setComposerOpen(true);
                        }}
                        style={styles.timelineRow}
                      >
                        <View style={styles.dateCol}>
                          <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
                            {monthShort}
                          </Text>
                          <Text style={{ color: palette.text, fontSize: 16, fontWeight: '700' }}>
                            {dayNum}
                          </Text>
                        </View>

                        <View style={[styles.catBox, { backgroundColor: palette.surfaceAlt }]}>
                          <Ionicons name={getCategoryIcon(cat?.id)} size={20} color={cat?.color ?? palette.primary} />
                        </View>

                        <View style={{ flex: 1 }}>
                          <Text style={{ color: palette.text, fontWeight: '700', fontSize: 15 }} numberOfLines={1}>
                            {exp.title}
                          </Text>
                          <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 2 }}>
                            {selfPaid ? 'You' : payer?.name ?? 'Member'} paid{' '}
                            {formatMoney(exp.totalMinor, 'INR', { showDecimals: true })}
                          </Text>
                        </View>

                        <View style={{ alignItems: 'flex-end' }}>
                          {lentMinor > 0 ? (
                            <>
                              <Text style={{ color: palette.income, fontSize: 11, fontWeight: '600' }}>
                                you lent
                              </Text>
                              <Text style={{ color: palette.income, fontSize: 14, fontWeight: '800' }}>
                                {formatMoney(lentMinor, 'INR', { showDecimals: true })}
                              </Text>
                            </>
                          ) : borrowedMinor > 0 ? (
                            <>
                              <Text style={{ color: palette.expense, fontSize: 11, fontWeight: '600' }}>
                                you borrowed
                              </Text>
                              <Text style={{ color: palette.expense, fontSize: 14, fontWeight: '800' }}>
                                {formatMoney(borrowedMinor, 'INR', { showDecimals: true })}
                              </Text>
                            </>
                          ) : (
                            <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                              not involved
                            </Text>
                          )}
                        </View>
                      </Pressable>
                    </GlassSurface>
                  );
                })}
              </View>
            ))
          )}

          {/* Settlements History */}
          {groupStls.length > 0 ? (
            <View style={{ marginTop: 6 }}>
              <Text style={[styles.monthHeader, { color: palette.text }]}>Settlements</Text>
              {groupStls.map((stl) => {
                const fromName =
                  activeGroup.members.find((m) => m.id === stl.fromMemberId)?.name ?? 'Member';
                const toName =
                  activeGroup.members.find((m) => m.id === stl.toMemberId)?.name ?? 'Member';
                return (
                  <GlassSurface key={stl.id} palette={palette} variant="card" style={styles.timelineCard}>
                    <View style={styles.rowBetween}>
                      <Text style={{ color: palette.income, fontWeight: '600', flex: 1 }}>
                        ✓ {fromName} paid {toName} ({stl.dateISO})
                      </Text>
                      <Text style={{ color: palette.income, fontWeight: '800' }}>
                        {formatMoney(stl.amountMinor, 'INR', { showDecimals: true })}
                      </Text>
                    </View>
                  </GlassSurface>
                );
              })}
            </View>
          ) : null}
        </ScrollView>
      ) : null}

      {/* Floating + button with Split Expense & Create Group */}
      <FloatingActionPill
        palette={palette}
        backgroundColor={palette.income}
        accessibilityLabel={t.groups.addExpense}
        actions={[
          ...(activeGroup
            ? [
                {
                  key: 'split_expense',
                  label: t.groups.addExpense,
                  icon: 'receipt-outline' as const,
                  color: palette.income,
                  onPress: () => {
                    setEditingExpense(null);
                    setComposerOpen(true);
                  },
                },
              ]
            : []),
          {
            key: 'create_group',
            label: t.groups.createGroup,
            icon: 'people-outline' as const,
            color: palette.primary,
            onPress: () => setNewGroupModal(true),
          },
        ]}
      />

      {/* Modern Splitwise-style Add/Edit Expense Composer */}
      {activeGroup ? (
        <GroupExpenseComposer
          visible={composerOpen}
          group={activeGroup}
          editingExpense={editingExpense}
          onClose={() => {
            setComposerOpen(false);
            setEditingExpense(null);
          }}
        />
      ) : null}

      {/* New Group Drawer */}
      <BottomDrawer
        visible={newGroupModal}
        onClose={() => setNewGroupModal(false)}
        palette={palette}
        maxHeight="70%"
      >
        <View style={{ padding: SPACING.lg }}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>{t.groups.createGroup}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {GROUP_CATEGORIES.map((gc) => {
                const active = groupCategory === gc.id;
                return (
                  <Pressable
                    key={gc.id}
                    onPress={() => setGroupCategory(gc.id)}
                    style={[
                      styles.groupChip,
                      {
                        backgroundColor: active ? palette.primary : palette.surfaceAlt,
                        borderColor: palette.border,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Ionicons
                        name={getGroupIcon(gc.id)}
                        size={14}
                        color={active ? palette.primaryText : palette.primary}
                      />
                      <Text style={{ color: active ? palette.primaryText : palette.text, fontWeight: '600' }}>
                        {gc.label}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
            <TextInput
              value={groupName}
              onChangeText={setGroupName}
              placeholder={t.groups.groupName}
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <TextInput
              value={friendsText}
              onChangeText={setFriendsText}
              placeholder={t.groups.membersLabel}
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setNewGroupModal(false)} style={styles.cancelBtn}>
                <Text style={{ color: palette.textMuted }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleCreateGroup}
                style={[styles.saveBtn, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: '700' }}>Create</Text>
              </Pressable>
            </View>
        </View>
      </BottomDrawer>

      {/* Group Settings Drawer */}
      <BottomDrawer
        visible={addMemberModal}
        onClose={() => {
          setAddMemberModal(false);
          setEditingMemberId(null);
          setEditingMemberName('');
          setEditingGroupName('');
        }}
        palette={palette}
        maxHeight="88%"
      >
        <View style={{ padding: SPACING.lg }}>
          <View style={[styles.rowBetween, { marginBottom: SPACING.md }]}>
            <Text style={[styles.modalTitle, { color: palette.text, marginBottom: 0 }]}>
              Group settings
            </Text>
            <Pressable
              onPress={() => {
                setAddMemberModal(false);
                setEditingMemberId(null);
                setEditingMemberName('');
                setEditingGroupName('');
              }}
            >
              <Text style={{ color: palette.primary, fontWeight: '700' }}>Done</Text>
            </Pressable>
          </View>

          <ScrollView style={{ maxHeight: 520 }} showsVerticalScrollIndicator={false}>
            <Text style={[styles.label, { color: palette.textMuted, marginBottom: 8 }]}>
              {t.groups.groupName}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: SPACING.lg }}>
              <TextInput
                value={editingGroupName}
                onChangeText={setEditingGroupName}
                placeholder={t.groups.groupName}
                placeholderTextColor={palette.textMuted}
                returnKeyType="done"
                onSubmitEditing={() => void handleRenameGroup()}
                style={[
                  styles.input,
                  { flex: 1, marginBottom: 0, color: palette.text, borderColor: palette.border },
                ]}
              />
              <Pressable
                onPress={() => void handleRenameGroup()}
                disabled={!editingGroupName.trim() || editingGroupName.trim() === activeGroup?.name}
                style={[
                  styles.saveBtn,
                  {
                    backgroundColor:
                      !editingGroupName.trim() || editingGroupName.trim() === activeGroup?.name
                        ? palette.surfaceAlt
                        : palette.primary,
                    justifyContent: 'center',
                  },
                ]}
              >
                <Text
                  style={{
                    color:
                      !editingGroupName.trim() || editingGroupName.trim() === activeGroup?.name
                        ? palette.textMuted
                        : palette.primaryText,
                    fontWeight: '700',
                  }}
                >
                  Save
                </Text>
              </Pressable>
            </View>

            <Text style={[styles.label, { color: palette.textMuted, marginBottom: 8 }]}>
              Group members ({activeGroup?.members.length ?? 0})
            </Text>

            {/* Add new member row */}
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: SPACING.sm }}>
              <TextInput
                value={newMemberName}
                onChangeText={setNewMemberName}
                placeholder="Add friend's name..."
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.input,
                  { flex: 1, marginBottom: 0, color: palette.text, borderColor: palette.border },
                ]}
              />
              <Pressable
                onPress={handleAddMemberToGroup}
                style={[styles.saveBtn, { backgroundColor: palette.primary, justifyContent: 'center' }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: '700' }}>Add</Text>
              </Pressable>
            </View>

            {/* Member list */}
            {(activeGroup?.members ?? []).map((m) => {
              const balMinor =
                activeBalances.find((b) => b.memberId === m.id)?.netBalanceMinor ?? 0;
              const isEditing = editingMemberId === m.id;
              return (
                <View
                  key={m.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    paddingVertical: 10,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: palette.border,
                  }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      backgroundColor: m.isSelf ? palette.primarySoft : palette.surfaceAlt,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text
                      style={{
                        color: m.isSelf ? palette.primary : palette.text,
                        fontWeight: '700',
                        fontSize: 14,
                      }}
                    >
                      {m.name.slice(0, 1).toUpperCase()}
                    </Text>
                  </View>

                  {isEditing ? (
                    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <TextInput
                        value={editingMemberName}
                        onChangeText={setEditingMemberName}
                        autoFocus
                        style={[
                          styles.input,
                          {
                            flex: 1,
                            marginBottom: 0,
                            paddingVertical: 6,
                            color: palette.text,
                            borderColor: palette.primary,
                          },
                        ]}
                      />
                      <Pressable onPress={() => void handleRenameMember(m.id)} style={{ padding: 6 }}>
                        <Ionicons name="checkmark-circle" size={22} color={palette.primary} />
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          setEditingMemberId(null);
                          setEditingMemberName('');
                        }}
                        style={{ padding: 6 }}
                      >
                        <Ionicons name="close-circle" size={22} color={palette.textMuted} />
                      </Pressable>
                    </View>
                  ) : (
                    <>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={{ color: palette.text, fontWeight: '700', fontSize: 14 }}>
                            {m.name}
                          </Text>
                          {m.isSelf ? (
                            <View
                              style={{
                                backgroundColor: palette.primarySoft,
                                paddingHorizontal: 6,
                                paddingVertical: 2,
                                borderRadius: 6,
                              }}
                            >
                              <Text style={{ color: palette.primary, fontSize: 10, fontWeight: '700' }}>
                                YOU
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text
                          style={{
                            fontSize: 12,
                            color:
                              balMinor > 0
                                ? palette.income
                                : balMinor < 0
                                ? palette.expense
                                : palette.textMuted,
                          }}
                        >
                          {balMinor > 0
                            ? `gets back ${formatMoney(balMinor)}`
                            : balMinor < 0
                            ? `owes ${formatMoney(Math.abs(balMinor))}`
                            : 'settled up'}
                        </Text>
                      </View>

                      {!m.isSelf ? (
                        <Pressable
                          onPress={() => void handleSetSelfMember(m.id)}
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                            borderRadius: 6,
                            backgroundColor: palette.primarySoft,
                          }}
                        >
                          <Text style={{ color: palette.primary, fontSize: 11, fontWeight: '700' }}>
                            Set as You
                          </Text>
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={() => {
                          setEditingMemberId(m.id);
                          setEditingMemberName(m.name);
                        }}
                        style={{ padding: 6 }}
                      >
                        <Ionicons name="pencil-outline" size={18} color={palette.textMuted} />
                      </Pressable>
                      {!m.isSelf ? (
                        <Pressable
                          onPress={() => handleRemoveMember(m.id, m.name)}
                          style={{ padding: 6 }}
                        >
                          <Ionicons name="trash-outline" size={18} color={palette.expense} />
                        </Pressable>
                      ) : null}
                    </>
                  )}
                </View>
              );
            })}

            {/* Advanced Settings */}
            <Text style={[styles.label, { color: palette.textMuted, marginTop: SPACING.lg, marginBottom: 8 }]}>
              Advanced settings
            </Text>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 10,
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: palette.border,
              }}
            >
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={{ color: palette.text, fontWeight: '700', fontSize: 14 }}>
                  Simplify group debts
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 2, lineHeight: 16 }}>
                  Automatically combines debts to reduce the total number of repayments between group members.
                </Text>
              </View>
              <Switch
                value={activeGroup?.simplifyDebts !== false}
                onValueChange={(val) => {
                  if (!activeGroup) return;
                  void updateGroup({ ...activeGroup, simplifyDebts: val });
                }}
                trackColor={{ false: palette.border, true: palette.primary }}
              />
            </View>

            <View style={{ paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border }}>
              <Text style={{ color: palette.text, fontWeight: '700', fontSize: 14, marginBottom: 8 }}>
                Default split
              </Text>
              <AnimatedSegmentedControl<SplitMethod>
                options={[
                  { value: 'equal', label: '= Equal' },
                  { value: 'exact', label: '1.23 Exact' },
                  { value: 'percentage', label: '% Percent' },
                  { value: 'shares', label: '‖ Shares' },
                ]}
                value={activeGroup?.defaultSplitMethod ?? 'equal'}
                onChange={(method) => {
                  if (!activeGroup) return;
                  void updateGroup({ ...activeGroup, defaultSplitMethod: method });
                }}
                palette={palette}
                fontSize={12}
              />
            </View>

            {/* Delete Group */}
            <Pressable
              onPress={() => {
                if (!activeGroup) return;
                Alert.alert('Delete group', `Delete "${activeGroup.name}"?`, [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                      setAddMemberModal(false);
                      await deleteGroup(activeGroup.id);
                      animateLayout();
                      setViewMode('list');
                    },
                  },
                ]);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingVertical: 14,
                marginTop: 4,
              }}
            >
              <Ionicons name="trash-outline" size={19} color={palette.expense} />
              <Text style={{ color: palette.expense, fontWeight: '700', fontSize: 15 }}>
                Delete group
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </BottomDrawer>

      {/* Custom Settle-Up Drawer */}
      <BottomDrawer
        visible={settleModal}
        onClose={() => setSettleModal(false)}
        palette={palette}
        maxHeight="75%"
      >
        <ScrollView contentContainerStyle={{ padding: SPACING.lg }}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>{t.groups.settleUp}</Text>
            <Text style={[styles.label, { color: palette.textMuted }]}>Payer (Who paid)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              {activeGroup?.members.map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => setSettleFromId(m.id)}
                  style={[
                    styles.groupChip,
                    {
                      backgroundColor: settleFromId === m.id ? palette.primary : palette.surfaceAlt,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text style={{ color: settleFromId === m.id ? palette.primaryText : palette.text }}>
                    {m.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text style={[styles.label, { color: palette.textMuted }]}>Receiver (Who received)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              {activeGroup?.members.map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => setSettleToId(m.id)}
                  style={[
                    styles.groupChip,
                    {
                      backgroundColor: settleToId === m.id ? palette.primary : palette.surfaceAlt,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text style={{ color: settleToId === m.id ? palette.primaryText : palette.text }}>
                    {m.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <TextInput
              value={settleAmountStr}
              onChangeText={setSettleAmountStr}
              keyboardType="decimal-pad"
              placeholder="Amount (₹)"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <TextInput
              value={settleNote}
              onChangeText={setSettleNote}
              placeholder="Optional note (e.g. Paid via UPI)"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setSettleModal(false)} style={styles.cancelBtn}>
                <Text style={{ color: palette.textMuted }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirmSettle}
                style={[styles.saveBtn, { backgroundColor: palette.income }]}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Record Settlement</Text>
              </Pressable>
            </View>
        </ScrollView>
      </BottomDrawer>

      {/* Splitwise Import: Select "You" / Self Member Drawer */}
      <BottomDrawer
        visible={Boolean(pendingSplitwise)}
        onClose={() => setPendingSplitwise(null)}
        palette={palette}
        maxHeight="75%"
      >
        {pendingSplitwise ? (
          <View style={{ padding: SPACING.lg }}>
            <Text style={[styles.modalTitle, { color: palette.text, marginBottom: 4 }]}>
              Who are you in "{pendingSplitwise.groupName}"?
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 13, marginBottom: SPACING.md }}>
              Found {pendingSplitwise.itemCount} entries across {pendingSplitwise.members.length} people. Select your name so balances show what you owe or are owed:
            </Text>

            <ScrollView style={{ maxHeight: 300, marginBottom: SPACING.md }}>
              {pendingSplitwise.members.map((m) => {
                const selected = pendingSplitwise.selectedSelfId === m.id;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() =>
                      setPendingSplitwise((prev) =>
                        prev ? { ...prev, selectedSelfId: m.id } : null
                      )
                    }
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      paddingVertical: 10,
                      paddingHorizontal: 12,
                      marginBottom: 8,
                      borderRadius: RADII.sm,
                      borderWidth: 1,
                      borderColor: selected ? palette.primary : palette.border,
                      backgroundColor: selected ? palette.primarySoft : palette.surface,
                    }}
                  >
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 16,
                        backgroundColor: selected ? palette.primary : palette.surfaceAlt,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text
                        style={{
                          color: selected ? palette.primaryText : palette.text,
                          fontWeight: '700',
                          fontSize: 13,
                        }}
                      >
                        {m.name.slice(0, 1).toUpperCase()}
                      </Text>
                    </View>
                    <Text
                      style={{
                        color: palette.text,
                        fontWeight: selected ? '700' : '600',
                        fontSize: 15,
                        flex: 1,
                      }}
                    >
                      {m.name}
                    </Text>
                    {selected ? (
                      <Ionicons name="checkmark-circle" size={22} color={palette.primary} />
                    ) : (
                      <Ionicons name="ellipse-outline" size={22} color={palette.border} />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.modalBtns}>
              <Pressable onPress={() => setPendingSplitwise(null)} style={styles.cancelBtn}>
                <Text style={{ color: palette.textMuted }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  const data = pendingSplitwise;
                  setPendingSplitwise(null);
                  const count = await importSplitwiseGroup(
                    data.csvText,
                    data.groupName,
                    data.selectedSelfId
                  );
                  Alert.alert('Splitwise Imported', `Imported ${count} group entries.`);
                }}
                style={[styles.saveBtn, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: '700' }}>
                  Import Group
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </BottomDrawer>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: SPACING.lg, paddingBottom: 96 },
  topActionsRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.md },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 2 },
  createPill: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  createPillGlass: {
    borderRadius: RADII.pill,
  },
  createPillTouch: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  overallRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  groupListCard: {
    borderRadius: RADII.lg,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    ...CARD_SHADOW,
  },
  groupCardTop: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  groupIconBox: { width: 46, height: 46, borderRadius: RADII.md, justifyContent: 'center', alignItems: 'center' },
  groupName: { fontSize: 16, fontWeight: '700' },
  inlineDebts: {
    borderLeftWidth: 2,
    marginLeft: 22,
    paddingLeft: 14,
    marginTop: 8,
  },
  settledToggleBtn: {
    borderWidth: 1.5,
    borderRadius: RADII.pill,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  importCsvBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADII.pill,
    paddingVertical: 11,
    marginTop: 14,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  card: { borderRadius: CONTROLS.cardRadius, padding: SPACING.lg, marginBottom: SPACING.md, ...CARD_SHADOW },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACING.sm },
  miniSettleBtn: { height: CONTROLS.smallButtonHeight - 4, borderRadius: CONTROLS.smallButtonRadius, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  actionPill: {
    height: CONTROLS.chipHeight + 4,
    borderRadius: CONTROLS.chipRadius,
    paddingHorizontal: 16,
    marginRight: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthHeader: { fontSize: 14, fontWeight: '700', marginBottom: 8, marginLeft: 2 },
  timelineCard: { borderRadius: CONTROLS.inputRadius, padding: SPACING.md, marginBottom: SPACING.sm, ...CARD_SHADOW },
  timelineRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  dateCol: { width: 34, alignItems: 'center' },
  catBox: { width: 42, height: 42, borderRadius: CONTROLS.iconBoxRadius, justifyContent: 'center', alignItems: 'center' },
  fab: {
    position: 'absolute',
    right: SPACING.lg,
    bottom: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: CONTROLS.chipRadius,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  groupChip: { height: CONTROLS.chipHeight + 4, borderWidth: 1, borderRadius: CONTROLS.chipRadius, paddingHorizontal: 14, marginRight: SPACING.sm, alignItems: 'center', justifyContent: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: SPACING.xl },
  modalCard: { borderRadius: CONTROLS.modalRadius, padding: SPACING.xl, ...CARD_SHADOW },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: SPACING.md },
  label: { ...TYPOGRAPHY.caption, marginBottom: 6 },
  input: { minHeight: CONTROLS.inputHeight, borderWidth: 1, borderRadius: CONTROLS.inputRadius, paddingHorizontal: SPACING.md, paddingVertical: 11, marginBottom: SPACING.md },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: SPACING.sm },
  cancelBtn: { height: CONTROLS.smallButtonHeight + 4, paddingHorizontal: 14, borderRadius: CONTROLS.smallButtonRadius, alignItems: 'center', justifyContent: 'center' },
  saveBtn: { height: CONTROLS.smallButtonHeight + 4, borderRadius: CONTROLS.smallButtonRadius, paddingHorizontal: SPACING.lg, alignItems: 'center', justifyContent: 'center' },
});
