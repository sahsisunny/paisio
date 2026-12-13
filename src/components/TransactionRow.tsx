import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatMoney } from '../domain/money';
import { convertMinorCurrency } from '../domain/p2Features';
import { Category, CurrencyCode, Transaction } from '../domain/types';
import { getCategoryIcon } from '../theme/icons';
import { CARD_SHADOW, RADII, SPACING, TYPOGRAPHY, ThemePalette } from '../theme/tokens';
import { formatDisplayTime } from './DateTimeField';

interface TransactionRowProps {
  tx: Transaction;
  category?: Category;
  accountName?: string;
  hideBalance?: boolean;
  displayCurrency?: CurrencyCode;
  palette: ThemePalette;
  onPress?: () => void;
  onLongPress?: () => void;
}

export const TransactionRow: React.FC<TransactionRowProps> = ({
  tx,
  category,
  accountName,
  hideBalance = false,
  displayCurrency,
  palette,
  onPress,
  onLongPress,
}) => {
  const isPositive = tx.type === 'income' || tx.type === 'refund';
  const isNeutral = tx.type === 'transfer' || tx.type === 'settlement' || tx.type === 'emi_principal';

  const amountColor = isPositive
    ? palette.income
    : isNeutral
    ? palette.textMuted
    : palette.expense;

  const targetCurr = displayCurrency ?? tx.currency;
  const convertedMinor = convertMinorCurrency(tx.amountMinor, tx.currency, targetCurr);
  const amountStr = hideBalance
    ? '••••'
    : formatMoney(convertedMinor, targetCurr, { showSign: isPositive });

  return (
    <View
      style={[
        styles.rowOuter,
        { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        style={styles.row}
        accessibilityRole="button"
      >
      <View style={[styles.emojiBox, { backgroundColor: palette.surfaceAlt }]}>
        {category && !category.isSystem && category.emoji && category.emoji !== '🏷️' ? (
          <Text style={styles.emoji}>{category.emoji}</Text>
        ) : (
          <Ionicons
            name={getCategoryIcon(category?.id ?? tx.categoryId, category?.iconName)}
            size={20}
            color={category?.color ?? palette.primary}
          />
        )}
      </View>

      <View style={styles.mid}>
        <Text style={[styles.title, { color: palette.text }]} numberOfLines={1}>
          {tx.merchant || tx.note || category?.name || tx.type}
        </Text>
        <Text style={[styles.meta, { color: palette.textMuted }]} numberOfLines={1}>
          {tx.dateISO.includes('T')
            ? `${tx.dateISO.slice(0, 10)} ${formatDisplayTime(tx.dateISO.slice(11, 16))}`
            : tx.dateISO.slice(0, 10)}{' '}
          · {accountName ?? 'Account'} · {tx.paymentRail.toUpperCase()}
          {tx.tags.length > 0 ? ` · #${tx.tags.join(' #')}` : ''}
        </Text>
      </View>

      <View style={styles.right}>
        <Text style={[styles.amount, { color: amountColor, fontVariant: ['tabular-nums'] }]}>
          {amountStr}
        </Text>
        <Text style={[styles.typeBadge, { color: palette.textMuted }]}>
          {tx.type.replace('_', ' ')}
        </Text>
      </View>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  rowOuter: {
    borderRadius: RADII.md,
    marginBottom: SPACING.sm,
    ...CARD_SHADOW,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 13,
  },
  emojiBox: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  emoji: { fontSize: 20 },
  mid: { flex: 1, marginRight: SPACING.sm },
  title: { ...TYPOGRAPHY.cardTitle },
  meta: { ...TYPOGRAPHY.caption, marginTop: 3 },
  right: { alignItems: 'flex-end' },
  amount: { fontSize: 15, fontWeight: '700' },
  typeBadge: { fontSize: 10, fontWeight: '600', textTransform: 'uppercase', marginTop: 3, letterSpacing: 0.4 },
});

