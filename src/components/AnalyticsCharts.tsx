import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';
import { CategorySpendItem, TrendBucket } from '../domain/insights';
import { formatMoney } from '../domain/money';
import { convertMinorCurrency } from '../domain/p2Features';
import { CurrencyCode } from '../domain/types';
import { CARD_SHADOW, RADII, SPACING, TYPOGRAPHY, ThemePalette } from '../theme/tokens';

export const IncomeExpenseBarChart: React.FC<{
  buckets: TrendBucket[];
  displayCurrency: CurrencyCode;
  palette: ThemePalette;
  title: string;
}> = ({ buckets, displayCurrency, palette, title }) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const maxVal = Math.max(
    100,
    ...buckets.map((b) => Math.max(b.incomeMinor, b.spendingMinor))
  );

  const chartW = 320;
  const chartH = 140;
  const padBottom = 22;
  const usableH = chartH - padBottom - 8;
  const groupW = buckets.length > 0 ? chartW / buckets.length : chartW;
  const barW = Math.min(12, Math.max(5, groupW * 0.28));

  const fmt = (minor: number) =>
    formatMoney(convertMinorCurrency(minor, 'INR', displayCurrency), displayCurrency, {
      compact: true,
    });

  const selected = selectedIdx !== null ? buckets[selectedIdx] : null;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: palette.income }]} />
            <Text style={{ color: palette.textMuted, fontSize: 11 }}>Income</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: palette.expense }]} />
            <Text style={{ color: palette.textMuted, fontSize: 11 }}>Spend</Text>
          </View>
        </View>
      </View>

      {selected ? (
        <View style={[styles.tooltip, { backgroundColor: palette.surfaceAlt }]}>
          <Text style={{ color: palette.text, fontSize: 12, fontWeight: '700' }}>
            {selected.label}:{' '}
            <Text style={{ color: palette.income }}>+{fmt(selected.incomeMinor)}</Text> ·{' '}
            <Text style={{ color: palette.expense }}>-{fmt(selected.spendingMinor)}</Text>
          </Text>
        </View>
      ) : null}

      <View style={styles.svgWrap}>
        <Svg width="100%" height={chartH} viewBox={`0 0 ${chartW} ${chartH}`}>
          {[0.25, 0.5, 0.75, 1].map((frac) => {
            const y = 8 + usableH * (1 - frac);
            return (
              <Line
                key={frac}
                x1={0}
                y1={y}
                x2={chartW}
                y2={y}
                stroke={palette.border}
                strokeWidth={0.7}
                strokeDasharray="3,3"
              />
            );
          })}

          {buckets.map((b, i) => {
            const centerX = i * groupW + groupW / 2;
            const incH = Math.max(2, (b.incomeMinor / maxVal) * usableH);
            const expH = Math.max(2, (b.spendingMinor / maxVal) * usableH);
            const yBase = 8 + usableH;

            return (
              <React.Fragment key={b.key}>
                <Rect
                  x={centerX - barW - 1.5}
                  y={yBase - incH}
                  width={barW}
                  height={incH}
                  rx={3}
                  fill={palette.income}
                  onPress={() => setSelectedIdx(i)}
                />
                <Rect
                  x={centerX + 1.5}
                  y={yBase - expH}
                  width={barW}
                  height={expH}
                  rx={3}
                  fill={palette.expense}
                  onPress={() => setSelectedIdx(i)}
                />
                <SvgText
                  x={centerX}
                  y={chartH - 5}
                  fontSize="9"
                  fontWeight="600"
                  fill={selectedIdx === i ? palette.primary : palette.textMuted}
                  textAnchor="middle"
                >
                  {b.label}
                </SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
      </View>
    </View>
  );
};

export const CategoryDonutChart: React.FC<{
  items: CategorySpendItem[];
  displayCurrency: CurrencyCode;
  palette: ThemePalette;
  onSelectCategory?: (item: CategorySpendItem) => void;
}> = ({ items, displayCurrency, palette, onSelectCategory }) => {
  const totalMinor = items.reduce((s, i) => s + i.amountMinor, 0);
  const size = 148;
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const fmt = (minor: number) =>
    formatMoney(convertMinorCurrency(minor, 'INR', displayCurrency), displayCurrency, {
      compact: true,
    });

  let cumulativeFraction = 0;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <Text style={[styles.title, { color: palette.text, marginBottom: SPACING.md }]}>
        Spending Breakdown
      </Text>

      {items.length === 0 || totalMinor === 0 ? (
        <Text style={{ color: palette.textMuted, fontSize: 13 }}>
          No expenses recorded in this period.
        </Text>
      ) : (
        <View style={styles.donutRow}>
          <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
            <Svg width={size} height={size}>
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={palette.surfaceAlt}
                strokeWidth={strokeWidth}
                fill="none"
              />
              {items.slice(0, 8).map((item) => {
                const frac = item.amountMinor / totalMinor;
                const dashLen = frac * circumference;
                const dashOffset = -cumulativeFraction * circumference;
                cumulativeFraction += frac;
                return (
                  <Circle
                    key={item.categoryId}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={item.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${dashLen} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="butt"
                    fill="none"
                    rotation="-90"
                    origin={`${size / 2}, ${size / 2}`}
                  />
                );
              })}
            </Svg>
            <View style={styles.donutCenter}>
              <Text style={{ color: palette.textMuted, fontSize: 10, fontWeight: '600' }}>
                TOTAL
              </Text>
              <Text style={{ color: palette.text, fontSize: 15, fontWeight: '800' }}>
                {fmt(totalMinor)}
              </Text>
            </View>
          </View>

          <View style={styles.donutLegend}>
            {items.slice(0, 6).map((item) => (
              <Pressable
                key={item.categoryId}
                onPress={() => onSelectCategory?.(item)}
                style={styles.donutLegendRow}
              >
                <View style={[styles.dot, { backgroundColor: item.color }]} />
                <Text
                  style={{ color: palette.text, fontSize: 12, fontWeight: '600', flex: 1 }}
                  numberOfLines={1}
                >
                  {item.categoryName}
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '700' }}>
                  {item.percentage}%
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    ...CARD_SHADOW,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  title: { ...TYPOGRAPHY.sectionTitle },
  legendRow: { flexDirection: 'row', gap: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  tooltip: { borderRadius: RADII.sm, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 8 },
  svgWrap: { alignItems: 'center' },
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  donutCenter: { position: 'absolute', alignItems: 'center' },
  donutLegend: { flex: 1, gap: 8 },
  donutLegendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});

