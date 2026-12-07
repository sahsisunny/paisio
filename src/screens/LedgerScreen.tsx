import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TransactionFormModal } from '../components/TransactionFormModal';
import { TransactionRow } from '../components/TransactionRow';
import { filterTransactions } from '../domain/ledger';
import { Transaction, TransactionType } from '../domain/types';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/AppContext';
import { RADII, SPACING, useThemePalette } from '../theme/tokens';

const TYPE_FILTERS: Array<TransactionType | 'all' | 'future' | 'past'> = [
  'all',
  'future',
  'past',
  'expense',
  'income',
  'transfer',
  'refund',
];

export const LedgerScreen: React.FC = () => {
  const { settings, accounts, categories, transactions, deleteTransaction } = useAppStore();
  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);
  const insets = useSafeAreaInsets();

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TransactionType | 'all' | 'future' | 'past'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const filtered = useMemo(() => {
    const baseType = typeFilter === 'future' || typeFilter === 'past' ? 'all' : typeFilter;
    const list = filterTransactions(transactions, { query, type: baseType });
    const timeFiltered =
      typeFilter === 'future'
        ? list.filter((tx) => tx.dateISO.slice(0, 10) > today)
        : typeFilter === 'past'
        ? list.filter((tx) => tx.dateISO.slice(0, 10) < today)
        : list;
    return [...timeFiltered].sort((a, b) => b.dateISO.localeCompare(a.dateISO));
  }, [transactions, query, typeFilter, today]);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const confirmDelete = (id: string) => {
    Alert.alert('Delete Entry', 'Remove this transaction and reverse its balance impact?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteTransaction(id) },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <View style={styles.topBar}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t.ledger.searchPlaceholder}
          placeholderTextColor={palette.textMuted}
          style={[
            styles.searchInput,
            { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border },
          ]}
        />
        <Pressable
          onPress={() => {
            setEditingTx(null);
            setModalOpen(true);
          }}
          style={[styles.addBtn, { backgroundColor: palette.primary }]}
        >
          <Text style={[styles.addBtnText, { color: palette.primaryText }]}>{t.ledger.addEntry}</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterBar}
        contentContainerStyle={styles.filterContent}
      >
        {TYPE_FILTERS.map((tf) => {
          const active = tf === typeFilter;
          return (
            <Pressable
              key={tf}
              onPress={() => setTypeFilter(tf)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? palette.primary : palette.surface,
                  borderColor: active ? palette.primary : palette.border,
                },
              ]}
            >
              <Text
                style={{
                  color: active ? palette.primaryText : palette.textMuted,
                  fontSize: 12,
                  fontWeight: '700',
                  textTransform: 'capitalize',
                }}
              >
                {tf}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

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

      <TransactionFormModal
        visible={modalOpen}
        editingTx={editingTx}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: { flexDirection: 'row', padding: SPACING.lg, paddingBottom: SPACING.sm, gap: SPACING.sm },
  searchInput: { flex: 1, borderWidth: 1, borderRadius: RADII.md, paddingHorizontal: SPACING.md, paddingVertical: 11 },
  addBtn: { borderRadius: RADII.md, paddingHorizontal: SPACING.lg, justifyContent: 'center' },
  addBtnText: { fontWeight: '700', fontSize: 14 },
  filterBar: { flexGrow: 0, marginBottom: SPACING.sm },
  filterContent: { paddingHorizontal: SPACING.lg, alignItems: 'center', gap: SPACING.sm },
  chip: {
    height: 34,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: { padding: SPACING.lg, paddingTop: SPACING.xs, paddingBottom: SPACING.xxxl },
  empty: { textAlign: 'center', marginTop: 48, fontSize: 14 },
});
