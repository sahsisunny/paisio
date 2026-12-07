import React from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatMoney } from '../domain/money';
import { Category, Transaction } from '../domain/types';
import { ThemePalette } from '../theme/tokens';
import { GlassSurface } from './GlassSurface';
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
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <GlassSurface
          palette={palette}
          variant="hero"
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20) }]}
        >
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
        </GlassSurface>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '82%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    borderTopWidth: 1,
  },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '700' },
  total: { fontSize: 24, fontWeight: '800', marginTop: 2 },
  closeBtn: { paddingHorizontal: 12, paddingVertical: 6 },
  closeText: { fontSize: 15, fontWeight: '700' },
  ruleBox: { padding: 12, borderRadius: 12, marginBottom: 14 },
  ruleText: { fontSize: 13, lineHeight: 18 },
  empty: { textAlign: 'center', padding: 24, fontSize: 14 },
});

