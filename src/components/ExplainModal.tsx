import React from 'react';
import { FlatList, StyleSheet, Text, View, Pressable } from 'react-native';
import { formatMoney } from '../domain/money';
import { Category, Transaction } from '../domain/types';
import { ThemePalette } from '../theme/tokens';
import { BottomDrawer } from './BottomDrawer';
import { TransactionRow } from './TransactionRow';

interface ExplainModalProps {
  visible: boolean;
  title: string;
  totalMinor: number;
  ruleExplanation: string;
  transactions: Transaction[];
  categories: Category[];
  palette: ThemePalette;
  onClose: () => void;
}

export const ExplainModal: React.FC<ExplainModalProps> = ({
  visible,
  title,
  totalMinor,
  ruleExplanation,
  transactions,
  categories,
  palette,
  onClose,
}) => {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  return (
    <BottomDrawer visible={visible} onClose={onClose} palette={palette} maxHeight="82%">
      <View style={styles.content}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
            <Text style={[styles.total, { color: palette.primary }]}>
              {formatMoney(totalMinor)}
            </Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Text style={[styles.closeText, { color: palette.primary }]}>Done</Text>
          </Pressable>
        </View>

        <View style={[styles.ruleBox, { backgroundColor: palette.primarySoft }]}>
          <Text style={[styles.ruleText, { color: palette.text }]}>{ruleExplanation}</Text>
        </View>

        <FlatList
          data={transactions}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TransactionRow
              tx={item}
              category={catMap.get(item.categoryId ?? '')}
              palette={palette}
            />
          )}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: palette.textMuted }]}>
              No transactions in this calculation.
            </Text>
          }
        />
      </View>
    </BottomDrawer>
  );
};

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, maxHeight: '100%' },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '700' },
  total: { fontSize: 24, fontWeight: '800', marginTop: 2 },
  closeBtn: { paddingHorizontal: 12, paddingVertical: 6 },
  closeText: { fontSize: 15, fontWeight: '700' },
  ruleBox: { padding: 12, borderRadius: 12, marginBottom: 14 },
  ruleText: { fontSize: 13, lineHeight: 18 },
  empty: { textAlign: 'center', padding: 24, fontSize: 14 },
});

