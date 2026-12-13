import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedSegmentedControl } from '../components/AnimatedSegmentedControl';
import { BottomDrawer } from '../components/BottomDrawer';
import { FloatingActionPill } from '../components/FloatingActionPill';
import { GlassCluster, GlassSurface } from '../components/GlassSurface';
import { TransactionFormModal } from '../components/TransactionFormModal';
import { TransactionRow } from '../components/TransactionRow';
import { filterTransactions } from '../domain/ledger';
import { Transaction, TransactionType } from '../domain/types';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/AppContext';
import { getAccountIcon, getCategoryIcon } from '../theme/icons';
import { CONTROLS, RADII, SPACING, TYPOGRAPHY, useThemePalette } from '../theme/tokens';
import { animateLayout } from '../utils/motion';

type TypeFilter = 'all' | 'expense' | 'income' | 'transfer' | 'refund';
type PeriodFilter = 'all' | 'today' | '7d' | 'month' | 'future';

function shiftDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export const LedgerScreen: React.FC = () => {
  const { settings, accounts, categories, transactions, deleteTransaction } = useAppStore();
  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);
  const insets = useSafeAreaInsets();

  const [query, setQuery] = useState('');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [modalInitialType, setModalInitialType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (typeFilter !== 'all') count += 1;
    if (periodFilter !== 'all') count += 1;
    if (accountFilter !== 'all') count += 1;
    if (categoryFilter !== 'all') count += 1;
    return count;
  }, [typeFilter, periodFilter, accountFilter, categoryFilter]);

  const resetFilters = () => {
    animateLayout();
    setTypeFilter('all');
    setPeriodFilter('all');
    setAccountFilter('all');
    setCategoryFilter('all');
  };

  const filtered = useMemo(() => {
    let startDateISO: string | undefined;
    let endDateISO: string | undefined;
    if (periodFilter === 'today') {
      startDateISO = today;
      endDateISO = `${today}T23:59:59`;
    } else if (periodFilter === '7d') {
      startDateISO = shiftDaysISO(-7);
      endDateISO = `${today}T23:59:59`;
    } else if (periodFilter === 'month') {
      startDateISO = `${today.slice(0, 7)}-01`;
      endDateISO = `${today}T23:59:59`;
    }

    const baseList = filterTransactions(transactions, {
      query,
      type: typeFilter as TransactionType | 'all',
      accountId: accountFilter === 'all' ? undefined : accountFilter,
      categoryId: categoryFilter === 'all' ? undefined : categoryFilter,
      startDateISO,
      endDateISO,
    });

    const list =
      periodFilter === 'future'
        ? baseList.filter((tx) => tx.dateISO.slice(0, 10) > today)
        : baseList;

    return [...list].sort((a, b) => b.dateISO.localeCompare(a.dateISO));
  }, [transactions, query, typeFilter, periodFilter, accountFilter, categoryFilter, today]);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const activeAccounts = useMemo(() => accounts.filter((a) => !a.isArchived), [accounts]);

  const confirmDelete = (id: string) => {
    Alert.alert('Delete Entry', 'Remove this transaction and reverse its balance impact?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteTransaction(id) },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <View style={styles.topBar}>
        {Platform.OS === 'ios' ? (
          <GlassSurface palette={palette} variant="pill" style={styles.searchWrap}>
            <Ionicons name="search" size={16} color={palette.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t.ledger.searchPlaceholder}
              placeholderTextColor={palette.textMuted}
              style={[styles.searchInput, { color: palette.text }]}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={16} color={palette.textMuted} />
              </Pressable>
            ) : null}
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
              value={query}
              onChangeText={setQuery}
              placeholder={t.ledger.searchPlaceholder}
              placeholderTextColor={palette.textMuted}
              style={[styles.searchInput, { color: palette.text }]}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={16} color={palette.textMuted} />
              </Pressable>
            ) : null}
          </View>
        )}
      </View>

      <GlassCluster spacing={8} style={styles.filterTriggerRow}>
        {Platform.OS === 'ios' ? (
          <GlassSurface
            palette={palette}
            variant="pill"
            interactive
            tintColor={activeFilterCount > 0 ? palette.primarySoft : undefined}
            style={styles.showFilterGlass}
          >
            <Pressable
              onPress={() => setFilterDrawerOpen(true)}
              style={styles.showFilterTouch}
            >
              <Ionicons
                name="options-outline"
                size={16}
                color={activeFilterCount > 0 ? palette.primary : palette.text}
              />
              <Text
                style={{
                  color: activeFilterCount > 0 ? palette.primary : palette.text,
                  fontWeight: '700',
                  fontSize: 13,
                }}
              >
                {t.common.showFilters}
              </Text>
              {activeFilterCount > 0 ? (
                <View style={[styles.filterBadge, { backgroundColor: palette.primary }]}>
                  <Text style={{ color: palette.primaryText, fontSize: 11, fontWeight: '800' }}>
                    {activeFilterCount}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          </GlassSurface>
        ) : (
          <Pressable
            onPress={() => setFilterDrawerOpen(true)}
            style={[
              styles.showFilterBtn,
              {
                backgroundColor: activeFilterCount > 0 ? palette.primarySoft : palette.surface,
                borderColor: activeFilterCount > 0 ? palette.primary : palette.border,
              },
            ]}
          >
            <Ionicons
              name="options-outline"
              size={16}
              color={activeFilterCount > 0 ? palette.primary : palette.text}
            />
            <Text
              style={{
                color: activeFilterCount > 0 ? palette.primary : palette.text,
                fontWeight: '700',
                fontSize: 13,
              }}
            >
              {t.common.showFilters}
            </Text>
            {activeFilterCount > 0 ? (
              <View style={[styles.filterBadge, { backgroundColor: palette.primary }]}>
                <Text style={{ color: palette.primaryText, fontSize: 11, fontWeight: '800' }}>
                  {activeFilterCount}
                </Text>
              </View>
            ) : null}
          </Pressable>
        )}

        <View style={styles.filterMetaRight}>
          <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '600' }}>
            {filtered.length} {filtered.length === 1 ? t.common.entry : t.common.entries}
          </Text>
          {activeFilterCount > 0 || query.trim().length > 0 ? (
            Platform.OS === 'ios' ? (
              <GlassSurface palette={palette} variant="pill" interactive style={styles.clearGlass}>
                <Pressable
                  onPress={() => {
                    resetFilters();
                    setQuery('');
                  }}
                  style={styles.clearTouch}
                >
                  <Text style={{ color: palette.expense, fontSize: 12, fontWeight: '700' }}>
                    {t.common.clear}
                  </Text>
                </Pressable>
              </GlassSurface>
            ) : (
              <Pressable
                onPress={() => {
                  resetFilters();
                  setQuery('');
                }}
                style={[styles.clearBtn, { borderColor: palette.border, backgroundColor: palette.surface }]}
              >
                <Text style={{ color: palette.expense, fontSize: 12, fontWeight: '700' }}>
                  {t.common.clear}
                </Text>
              </Pressable>
            )
          ) : null}
        </View>
      </GlassCluster>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.listContent, { paddingBottom: Math.max(insets.bottom, 16) + 92 }]}
        renderItem={({ item }) => (
          <TransactionRow
            tx={item}
            category={catMap.get(item.categoryId ?? '')}
            accountName={accMap.get(item.accountId)?.name}
            hideBalance={settings.hideBalances}
            displayCurrency={settings.displayCurrency}
            palette={palette}
            onPress={() => {
              setEditingTx(item);
              setModalOpen(true);
            }}
            onLongPress={() => confirmDelete(item.id)}
          />
        )}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: palette.textMuted }]}>{t.ledger.empty}</Text>
        }
      />

      <BottomDrawer
        visible={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        palette={palette}
        maxHeight="88%"
      >
        <View style={styles.drawerHeader}>
          <Text style={[styles.drawerTitle, { color: palette.text }]}>{t.ledger.filterTitle}</Text>
          {activeFilterCount > 0 ? (
            <Pressable onPress={resetFilters}>
              <Text style={{ color: palette.expense, fontWeight: '700', fontSize: 13 }}>
                {t.common.reset}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: SPACING.lg, paddingBottom: SPACING.md }}
        >
          <Text style={[styles.filterLabel, { color: palette.textMuted }]}>{t.ledger.typeLabel}</Text>
          <AnimatedSegmentedControl<TypeFilter>
            options={[
              { value: 'all', label: t.common.all },
              { value: 'expense', label: t.ledger.expense },
              { value: 'income', label: t.ledger.income },
              { value: 'transfer', label: t.ledger.transfer },
              { value: 'refund', label: t.ledger.refund },
            ]}
            value={typeFilter}
            onChange={setTypeFilter}
            palette={palette}
            fontSize={12}
            style={{ marginBottom: SPACING.md }}
          />

          <Text style={[styles.filterLabel, { color: palette.textMuted }]}>{t.ledger.periodLabel}</Text>
          <AnimatedSegmentedControl<PeriodFilter>
            options={[
              { value: 'all', label: t.common.all },
              { value: 'today', label: t.common.today },
              { value: '7d', label: t.common.days7 },
              { value: 'month', label: t.common.month },
              { value: 'future', label: t.common.future },
            ]}
            value={periodFilter}
            onChange={setPeriodFilter}
            palette={palette}
            fontSize={12}
            style={{ marginBottom: SPACING.md }}
          />

          <Text style={[styles.filterLabel, { color: palette.textMuted }]}>{t.ledger.accountLabel}</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, marginBottom: SPACING.md }}
          >
            <Pressable
              onPress={() => setAccountFilter('all')}
              style={[
                styles.optionPill,
                {
                  backgroundColor: accountFilter === 'all' ? palette.primary : palette.surfaceAlt,
                  borderColor: accountFilter === 'all' ? palette.primary : palette.border,
                },
              ]}
            >
              <Text
                style={{
                  color: accountFilter === 'all' ? palette.primaryText : palette.text,
                  fontSize: 12,
                  fontWeight: '700',
                }}
              >
                {t.common.all}
              </Text>
            </Pressable>
            {activeAccounts.map((acc) => {
              const active = accountFilter === acc.id;
              const icon = getAccountIcon(acc.type);
              return (
                <Pressable
                  key={acc.id}
                  onPress={() => setAccountFilter(acc.id)}
                  style={[
                    styles.optionPill,
                    {
                      backgroundColor: active ? palette.primary : palette.surfaceAlt,
                      borderColor: active ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <Ionicons
                    name={icon}
                    size={13}
                    color={active ? palette.primaryText : acc.color}
                  />
                  <Text
                    style={{
                      color: active ? palette.primaryText : palette.text,
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    {acc.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={[styles.filterLabel, { color: palette.textMuted }]}>{t.ledger.categoryLabel}</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, marginBottom: SPACING.sm }}
          >
            <Pressable
              onPress={() => setCategoryFilter('all')}
              style={[
                styles.optionPill,
                {
                  backgroundColor: categoryFilter === 'all' ? palette.primary : palette.surfaceAlt,
                  borderColor: categoryFilter === 'all' ? palette.primary : palette.border,
                },
              ]}
            >
              <Text
                style={{
                  color: categoryFilter === 'all' ? palette.primaryText : palette.text,
                  fontSize: 12,
                  fontWeight: '700',
                }}
              >
                {t.common.all}
              </Text>
            </Pressable>
            {categories.map((cat) => {
              const active = categoryFilter === cat.id;
              const icon = getCategoryIcon(cat.id, cat.kind);
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategoryFilter(cat.id)}
                  style={[
                    styles.optionPill,
                    {
                      backgroundColor: active ? palette.primary : palette.surfaceAlt,
                      borderColor: active ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <Ionicons
                    name={icon}
                    size={13}
                    color={active ? palette.primaryText : cat.color}
                  />
                  <Text
                    style={{
                      color: active ? palette.primaryText : palette.text,
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </ScrollView>

        <View style={[styles.drawerFooter, { borderTopColor: palette.border }]}>
          <Pressable
            onPress={() => setFilterDrawerOpen(false)}
            style={[styles.applyBtn, { backgroundColor: palette.primary }]}
          >
            <Text style={{ color: palette.primaryText, fontWeight: '700', fontSize: 14 }}>
              {t.ledger.showResults} ({filtered.length})
            </Text>
          </Pressable>
        </View>
      </BottomDrawer>

      <TransactionFormModal
        visible={modalOpen}
        editingTx={editingTx}
        initialType={modalInitialType}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
      />

      <FloatingActionPill
        palette={palette}
        accessibilityLabel={t.ledger.addEntry}
        actions={[
          {
            key: 'expense',
            label: t.ledger.expense,
            icon: 'arrow-up-outline',
            color: palette.expense,
            onPress: () => {
              setEditingTx(null);
              setModalInitialType('expense');
              setModalOpen(true);
            },
          },
          {
            key: 'income',
            label: t.ledger.income,
            icon: 'arrow-down-outline',
            color: palette.income,
            onPress: () => {
              setEditingTx(null);
              setModalInitialType('income');
              setModalOpen(true);
            },
          },
          {
            key: 'transfer',
            label: t.ledger.transfer,
            icon: 'swap-horizontal-outline',
            color: palette.primary,
            onPress: () => {
              setEditingTx(null);
              setModalInitialType('transfer');
              setModalOpen(true);
            },
          },
          {
            key: 'refund',
            label: t.ledger.refund,
            icon: 'return-up-back-outline',
            color: '#0EA5E9',
            onPress: () => {
              setEditingTx(null);
              setModalInitialType('refund');
              setModalOpen(true);
            },
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: { flexDirection: 'row', padding: SPACING.lg, paddingBottom: SPACING.sm, gap: SPACING.sm },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: CONTROLS.inputRadius,
    paddingHorizontal: SPACING.md,
    minHeight: CONTROLS.inputHeight,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 14 },
  addBtn: {
    borderRadius: CONTROLS.inputRadius,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: { fontWeight: '700', fontSize: 14 },
  filterTriggerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
    gap: SPACING.sm,
  },
  showFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  showFilterGlass: {
    height: 36,
    borderRadius: RADII.pill,
    justifyContent: 'center',
  },
  showFilterTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    height: 36,
  },
  clearGlass: {
    height: 30,
    borderRadius: RADII.pill,
    justifyContent: 'center',
  },
  clearTouch: {
    paddingHorizontal: 10,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  filterMetaRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  clearBtn: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  drawerTitle: { ...TYPOGRAPHY.sectionTitle },
  filterLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  optionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  drawerFooter: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  applyBtn: {
    height: CONTROLS.buttonHeight,
    borderRadius: CONTROLS.buttonRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: { padding: SPACING.lg, paddingTop: SPACING.xs, paddingBottom: SPACING.xxxl },
  empty: { textAlign: 'center', marginTop: 48, fontSize: 14 },
});
