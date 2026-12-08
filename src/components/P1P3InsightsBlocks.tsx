import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AnimatedSegmentedControl } from './AnimatedSegmentedControl';
import { BottomDrawer } from './BottomDrawer';
import { DateTimeField } from './DateTimeField';
import { LanguagePickerDrawer } from './LanguagePickerDrawer';
import { formatMoney, parseMoneyInput } from '../domain/money';
import {
  computeFullNetWorth,
  convertMinorCurrency,
  detectSubscriptions,
  generateLocalSuggestions,
} from '../domain/p2Features';
import { AssetKind, LoanInstallment, SavingsGoal } from '../domain/types';
import { getLanguageDisplayName, useT } from '../i18n/translations';
import { useAppStore } from '../store/AppContext';
import { getCategoryIcon } from '../theme/icons';
import { CARD_SHADOW, CONTROLS, RADII, SPACING, TYPOGRAPHY, ThemePalette } from '../theme/tokens';
import { GlassSurface } from './GlassSurface';

const SettingActionRow: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  label: string;
  subtitle?: string;
  palette: ThemePalette;
  onPress: () => void;
  isLast?: boolean;
}> = ({ icon, iconBg, label, subtitle, palette, onPress, isLast }) => (
  <Pressable
    onPress={onPress}
    style={[
      styles.actionRow,
      !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
    ]}
  >
    <View style={[styles.iconBadge, { backgroundColor: iconBg }]}>
      <Ionicons name={icon} size={17} color="#FFFFFF" />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={{ color: palette.text, fontSize: 14, fontWeight: '600' }}>{label}</Text>
      {subtitle ? (
        <Text style={{ color: palette.textMuted, fontSize: 11, marginTop: 1 }}>{subtitle}</Text>
      ) : null}
    </View>
    <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
  </Pressable>
);

export const AnalyticsExtras: React.FC<{ palette: ThemePalette }> = ({ palette }) => {
  const {
    settings,
    accounts,
    transactions,
    loans,
    loanInstallments,
    goals,
    assets,
    addGoal,
    contributeToGoal,
    deleteGoal,
    addAsset,
    deleteAsset,
  } = useAppStore();

  const [goalModal, setGoalModal] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalInitialSaved, setGoalInitialSaved] = useState('');
  const [goalHasDate, setGoalHasDate] = useState(false);
  const [goalTargetDateISO, setGoalTargetDateISO] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().slice(0, 10);
  });

  const [activeGoalForTx, setActiveGoalForTx] = useState<SavingsGoal | null>(null);
  const [goalTxMode, setGoalTxMode] = useState<'add' | 'withdraw'>('add');
  const [goalTxAmount, setGoalTxAmount] = useState('');

  const [assetModal, setAssetModal] = useState(false);
  const [assetName, setAssetName] = useState('');
  const [assetKind, setAssetKind] = useState<AssetKind>('mutual_funds');
  const [assetVal, setAssetVal] = useState('');

  const installmentsByLoan = useMemo(() => {
    const map: Record<string, LoanInstallment[]> = {};
    for (const i of loanInstallments) {
      if (!map[i.loanId]) map[i.loanId] = [];
      map[i.loanId].push(i);
    }
    return map;
  }, [loanInstallments]);

  const fullNetWorth = useMemo(
    () => computeFullNetWorth(accounts, loans, installmentsByLoan, assets),
    [accounts, loans, installmentsByLoan, assets]
  );

  const subscriptions = useMemo(() => detectSubscriptions(transactions), [transactions]);
  const suggestions = useMemo(
    () => generateLocalSuggestions(transactions, loans, subscriptions),
    [transactions, loans, subscriptions]
  );

  const displayCurr = settings.displayCurrency || 'INR';
  const fmtDisp = (inrMinor: number) =>
    formatMoney(convertMinorCurrency(inrMinor, 'INR', displayCurr), displayCurr);

  return (
    <>
      {/* Fuller Net Worth */}
      <GlassSurface palette={palette} variant="card" style={styles.card}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>
          Full Net Worth (incl. Assets)
        </Text>
        <Text style={{ color: palette.primary, fontSize: 24, fontWeight: '800', marginTop: 4 }}>
          {fmtDisp(fullNetWorth.totalNetWorthWithAssetsMinor)}
        </Text>
        <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 2 }}>
          Manual Assets: {fmtDisp(fullNetWorth.manualAssetsMinor)} · Liquid+Debt:{' '}
          {fmtDisp(fullNetWorth.netWorthMinor)}
        </Text>
      </GlassSurface>

      {/* On-Device Suggestions & Subscriptions */}
      {(suggestions.length > 0 || subscriptions.length > 0) && (
        <GlassSurface palette={palette} variant="card" style={styles.card}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            Smart Insights & Subscriptions
          </Text>
          {suggestions.map((s) => (
            <View key={s.id} style={[styles.tipBox, { backgroundColor: palette.surfaceAlt }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="bulb" size={15} color={palette.warning} />
                <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13, flex: 1 }}>
                  {s.title}
                </Text>
              </View>
              <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 2 }}>{s.detail}</Text>
            </View>
          ))}
          {subscriptions.map((sub, idx) => (
            <View key={`${sub.merchant}_${idx}`} style={styles.rowBetween}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="repeat" size={15} color={palette.primary} />
                <Text style={{ color: palette.text, fontSize: 13, fontWeight: '600' }}>
                  {sub.merchant} (~{sub.cadenceDays}d)
                </Text>
              </View>
              <Text style={{ color: palette.expense, fontSize: 13, fontWeight: '700' }}>
                {formatMoney(sub.amountMinor)}/mo
              </Text>
            </View>
          ))}
        </GlassSurface>
      )}

      {/* Savings Goals */}
      <GlassSurface palette={palette} variant="card" style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Savings Goals</Text>
          <Pressable onPress={() => setGoalModal(true)}>
            <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 13 }}>+ Goal</Text>
          </Pressable>
        </View>
        {goals.filter((g) => !g.isDeleted).length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 4 }}>
            Create a goal for your Emergency Fund, Trip, or Gadget and track monthly progress.
          </Text>
        ) : (
          goals
            .filter((g) => !g.isDeleted)
            .map((g) => {
              const pct =
                g.targetMinor > 0 ? Math.min(100, Math.round((g.savedMinor / g.targetMinor) * 100)) : 0;
              const remaining = Math.max(0, g.targetMinor - g.savedMinor);
              const reached = g.targetMinor > 0 && g.savedMinor >= g.targetMinor;
              let monthlyPaceMinor: number | null = null;
              if (g.targetDateISO && remaining > 0) {
                const msLeft = new Date(g.targetDateISO).getTime() - Date.now();
                const monthsLeft = Math.max(1, Math.ceil(msLeft / (30.4 * 86400000)));
                monthlyPaceMinor = Math.ceil(remaining / monthsLeft);
              }
              return (
                <View
                  key={g.id}
                  style={{
                    marginTop: 12,
                    paddingTop: 10,
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: palette.border,
                  }}
                >
                  <View style={styles.rowBetween}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                      <Ionicons
                        name={reached ? 'checkmark-circle' : 'flag'}
                        size={16}
                        color={reached ? palette.income : palette.primary}
                      />
                      <Text style={{ color: palette.text, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>
                        {g.name}
                      </Text>
                      <View
                        style={{
                          paddingHorizontal: 6,
                          paddingVertical: 2,
                          borderRadius: 6,
                          backgroundColor: reached ? palette.incomeSoft : palette.primarySoft,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: '800',
                            color: reached ? palette.income : palette.primary,
                          }}
                        >
                          {reached ? 'Reached!' : `${pct}%`}
                        </Text>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Pressable
                        onPress={() => {
                          setActiveGoalForTx(g);
                          setGoalTxMode('add');
                          setGoalTxAmount('');
                        }}
                        style={[styles.miniBtn, { backgroundColor: palette.primarySoft }]}
                      >
                        <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 11 }}>
                          + Update
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          Alert.alert('Delete Goal', `Remove "${g.name}"?`, [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Delete',
                              style: 'destructive',
                              onPress: () => void deleteGoal(g.id),
                            },
                          ])
                        }
                        style={{ padding: 4 }}
                      >
                        <Ionicons name="trash-outline" size={16} color={palette.expense} />
                      </Pressable>
                    </View>
                  </View>

                  {/* Visual Progress Bar */}
                  <View
                    style={{
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: palette.surfaceAlt,
                      overflow: 'hidden',
                      marginVertical: 8,
                    }}
                  >
                    <View
                      style={{
                        width: `${pct}%`,
                        height: '100%',
                        borderRadius: 4,
                        backgroundColor: reached ? palette.income : palette.primary,
                      }}
                    />
                  </View>

                  <View style={styles.rowBetween}>
                    <Text style={{ color: palette.text, fontSize: 12, fontWeight: '600' }}>
                      {fmtDisp(g.savedMinor)} / {fmtDisp(g.targetMinor)}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                      {reached ? 'Completed' : `${fmtDisp(remaining)} left`}
                    </Text>
                  </View>

                  {g.targetDateISO ? (
                    <Text style={{ color: palette.textMuted, fontSize: 11, marginTop: 3 }}>
                      Target: {g.targetDateISO}
                      {monthlyPaceMinor ? ` · ~${fmtDisp(monthlyPaceMinor)}/mo needed` : ''}
                    </Text>
                  ) : null}
                </View>
              );
            })
        )}
      </GlassSurface>

      {/* Manual Assets */}
      <GlassSurface palette={palette} variant="card" style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Manual Assets</Text>
          <Pressable onPress={() => setAssetModal(true)}>
            <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 13 }}>+ Asset</Text>
          </Pressable>
        </View>
        {assets.filter((a) => !a.isDeleted).length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 12 }}>
            Add Mutual Funds, Gold, EPF/PPF, or Real Estate.
          </Text>
        ) : (
          assets
            .filter((a) => !a.isDeleted)
            .map((a) => (
              <View key={a.id} style={styles.rowBetween}>
                <Text style={{ color: palette.text, fontSize: 13, fontWeight: '600', flex: 1 }}>
                  {a.name} ({a.kind.replace('_', ' ')})
                </Text>
                <Text style={{ color: palette.income, fontWeight: '700' }}>
                  {formatMoney(a.valueMinor)}
                </Text>
                <Pressable onPress={() => void deleteAsset(a.id)} style={{ paddingLeft: 8 }}>
                  <Text style={{ color: palette.expense, fontSize: 12, fontWeight: '700' }}>
                    Delete
                  </Text>
                </Pressable>
              </View>
            ))
        )}
      </GlassSurface>

      {/* Goal & Asset Drawers */}
      <BottomDrawer visible={goalModal} onClose={() => setGoalModal(false)} palette={palette} maxHeight="80%">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: SPACING.xl }}>
          <Text style={[styles.sectionTitle, { color: palette.text, marginBottom: 8 }]}>
            New Savings Goal
          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            {['Emergency Fund', 'Vacation', 'Bike / Car', 'Gadget', 'Home'].map((preset) => (
              <Pressable
                key={preset}
                onPress={() => setGoalName(preset)}
                style={[
                  styles.pill,
                  {
                    marginRight: 6,
                    backgroundColor: goalName === preset ? palette.primary : palette.surfaceAlt,
                  },
                ]}
              >
                <Text style={{ color: goalName === preset ? palette.primaryText : palette.text, fontSize: 12 }}>
                  {preset}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <TextInput
            value={goalName}
            onChangeText={setGoalName}
            placeholder="Goal Name (e.g. Emergency Fund)"
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { color: palette.text, borderColor: palette.border }]}
          />
          <TextInput
            value={goalTarget}
            onChangeText={setGoalTarget}
            placeholder="Target Amount (₹)"
            keyboardType="decimal-pad"
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { color: palette.text, borderColor: palette.border }]}
          />
          <TextInput
            value={goalInitialSaved}
            onChangeText={setGoalInitialSaved}
            placeholder="Already Saved (₹) — optional"
            keyboardType="decimal-pad"
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { color: palette.text, borderColor: palette.border }]}
          />

          <View style={[styles.rowBetween, { marginBottom: 8 }]}>
            <Text style={{ color: palette.text, fontSize: 13, fontWeight: '600' }}>
              Set Target Date
            </Text>
            <Switch
              value={goalHasDate}
              onValueChange={setGoalHasDate}
              trackColor={{ false: palette.border, true: palette.primary }}
            />
          </View>
          {goalHasDate ? (
            <DateTimeField
              mode="date"
              value={goalTargetDateISO}
              onChange={setGoalTargetDateISO}
              palette={palette}
              label="Target Date"
            />
          ) : null}

          <View style={styles.modalBtns}>
            <Pressable onPress={() => setGoalModal(false)} style={{ padding: 10 }}>
              <Text style={{ color: palette.textMuted }}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={async () => {
                const targetMinor = parseMoneyInput(goalTarget);
                const savedMinor = parseMoneyInput(goalInitialSaved) ?? 0;
                if (goalName.trim() && targetMinor) {
                  await addGoal({
                    name: goalName.trim(),
                    emoji: '🎯',
                    targetMinor,
                    savedMinor,
                    targetDateISO: goalHasDate ? goalTargetDateISO : undefined,
                  });
                  setGoalName('');
                  setGoalTarget('');
                  setGoalInitialSaved('');
                  setGoalHasDate(false);
                  setGoalModal(false);
                }
              }}
              style={[styles.pill, { backgroundColor: palette.primary }]}
            >
              <Text style={{ color: palette.primaryText, fontWeight: '700' }}>Save Goal</Text>
            </Pressable>
          </View>
        </ScrollView>
      </BottomDrawer>

      {/* Update Goal Contribution / Withdraw Drawer */}
      <BottomDrawer
        visible={Boolean(activeGoalForTx)}
        onClose={() => setActiveGoalForTx(null)}
        palette={palette}
        maxHeight="65%"
      >
        {activeGoalForTx ? (
          <View style={{ padding: SPACING.xl }}>
            <Text style={[styles.sectionTitle, { color: palette.text, marginBottom: 4 }]}>
              {activeGoalForTx.name}
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 12, marginBottom: 12 }}>
              Saved: {fmtDisp(activeGoalForTx.savedMinor)} of {fmtDisp(activeGoalForTx.targetMinor)}
            </Text>

            <AnimatedSegmentedControl<'add' | 'withdraw'>
              options={[
                { value: 'add', label: 'Add Savings', icon: 'add-circle-outline' },
                { value: 'withdraw', label: 'Withdraw', icon: 'remove-circle-outline' },
              ]}
              value={goalTxMode}
              onChange={setGoalTxMode}
              palette={palette}
              activeColor={goalTxMode === 'add' ? palette.primary : palette.expense}
              activeTextColor="#FFFFFF"
              style={{ marginBottom: 12 }}
            />

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              {[500, 1000, 5000].map((amt) => (
                <Pressable
                  key={amt}
                  onPress={() => setGoalTxAmount(String(amt))}
                  style={[styles.pill, { backgroundColor: palette.surfaceAlt }]}
                >
                  <Text style={{ color: palette.text, fontWeight: '600', fontSize: 12 }}>
                    ₹{amt.toLocaleString('en-IN')}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInput
              value={goalTxAmount}
              onChangeText={setGoalTxAmount}
              placeholder="Amount (₹)"
              keyboardType="decimal-pad"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />

            <View style={styles.modalBtns}>
              <Pressable onPress={() => setActiveGoalForTx(null)} style={{ padding: 10 }}>
                <Text style={{ color: palette.textMuted }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  const minor = parseMoneyInput(goalTxAmount);
                  if (minor && minor > 0) {
                    await contributeToGoal(
                      activeGoalForTx.id,
                      goalTxMode === 'add' ? minor : -minor
                    );
                    setActiveGoalForTx(null);
                    setGoalTxAmount('');
                  }
                }}
                style={[
                  styles.pill,
                  { backgroundColor: goalTxMode === 'add' ? palette.primary : palette.expense },
                ]}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
                  {goalTxMode === 'add' ? 'Add Money' : 'Withdraw'}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </BottomDrawer>

      <BottomDrawer visible={assetModal} onClose={() => setAssetModal(false)} palette={palette} maxHeight="65%">
        <View style={{ padding: SPACING.xl }}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Add Manual Asset</Text>
            <TextInput
              value={assetName}
              onChangeText={setAssetName}
              placeholder="Asset Name (e.g. Nifty 50 Index Fund)"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              {(['mutual_funds', 'gold', 'epf_ppf', 'stocks', 'real_estate', 'vehicle'] as AssetKind[]).map((k) => (
                <Pressable
                  key={k}
                  onPress={() => setAssetKind(k)}
                  style={[
                    styles.pill,
                    { marginRight: 6, backgroundColor: assetKind === k ? palette.primary : palette.surfaceAlt },
                  ]}
                >
                  <Text style={{ color: assetKind === k ? palette.primaryText : palette.text }}>
                    {k.replace('_', ' ')}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput
              value={assetVal}
              onChangeText={setAssetVal}
              placeholder="Current Value (₹)"
              keyboardType="decimal-pad"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setAssetModal(false)} style={{ padding: 10 }}>
                <Text style={{ color: palette.textMuted }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  const valueMinor = parseMoneyInput(assetVal);
                  if (assetName.trim() && valueMinor) {
                    await addAsset({ name: assetName.trim(), kind: assetKind, valueMinor });
                    setAssetName('');
                    setAssetVal('');
                    setAssetModal(false);
                  }
                }}
                style={[styles.pill, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: '700' }}>Save</Text>
              </Pressable>
            </View>
        </View>
      </BottomDrawer>
    </>
  );
};

export const SettingsExtras: React.FC<{ palette: ThemePalette }> = ({ palette }) => {
  const {
    settings,
    updateSettings,
    categories,
    rules,
    addRule,
    toggleRule,
    deleteRule,
  } = useAppStore();
  const t = useT(settings.language);

  const [langDrawerOpen, setLangDrawerOpen] = useState(false);
  const [ruleModal, setRuleModal] = useState(false);
  const [rulePattern, setRulePattern] = useState('');
  const [ruleCatId, setRuleCatId] = useState('cat_food');
  const [ruleTags, setRuleTags] = useState('');

  return (
    <>
      {/* Language Section */}
      <Text style={[styles.groupLabel, { color: palette.textMuted }]}>
        {t.insights.languageSection}
      </Text>
      <GlassSurface palette={palette} variant="card" style={styles.card}>
        <Pressable onPress={() => setLangDrawerOpen(true)} style={styles.settingRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[styles.iconBadge, { backgroundColor: '#6366F1' }]}>
              <Ionicons name="language" size={16} color="#FFFFFF" />
            </View>
            <View>
              <Text style={{ color: palette.text, fontWeight: '600' }}>
                {t.insights.appLanguage}
              </Text>
              <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                {getLanguageDisplayName(settings.language)}
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
        </Pressable>
      </GlassSurface>

      <LanguagePickerDrawer
        visible={langDrawerOpen}
        onClose={() => setLangDrawerOpen(false)}
        selectedLanguage={settings.language}
        onSelect={(lang) => void updateSettings({ language: lang })}
        palette={palette}
      />

      {/* Auto-Categorization Rules */}
      <Text style={[styles.groupLabel, { color: palette.textMuted }]}>AUTOMATION & RULES</Text>
      <GlassSurface palette={palette} variant="card" style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: palette.text, marginBottom: 0 }]}>
            Auto-Categorization Rules
          </Text>
          <Pressable onPress={() => setRuleModal(true)}>
            <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 13 }}>+ Add Rule</Text>
          </Pressable>
        </View>
        {rules.filter((r) => !r.isDeleted).length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 6 }}>
            Auto-categorize merchants (e.g. "swiggy" → Food & Dining).
          </Text>
        ) : (
          rules
            .filter((r) => !r.isDeleted)
            .map((r) => (
              <View key={r.id} style={[styles.rowBetween, { marginTop: 8 }]}>
                <Text style={{ color: palette.text, fontSize: 13, flex: 1 }}>
                  "{r.matchPattern}" →{' '}
                  {categories.find((c) => c.id === r.assignCategoryId)?.name ?? r.assignCategoryId}
                </Text>
                <Switch value={r.isActive} onValueChange={() => void toggleRule(r.id)} />
                <Pressable onPress={() => void deleteRule(r.id)} style={{ paddingLeft: 6 }}>
                  <Text style={{ color: palette.expense, fontSize: 12, fontWeight: '700' }}>
                    Delete
                  </Text>
                </Pressable>
              </View>
            ))
        )}
      </GlassSurface>

      {/* Rule Drawer */}
      <BottomDrawer visible={ruleModal} onClose={() => setRuleModal(false)} palette={palette} maxHeight="65%">
        <View style={{ padding: SPACING.xl }}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>New Auto-Rule</Text>
            <TextInput
              value={rulePattern}
              onChangeText={setRulePattern}
              placeholder="Merchant keyword (e.g. swiggy)"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              {categories.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => setRuleCatId(c.id)}
                  style={[
                    styles.pill,
                    { marginRight: 6, backgroundColor: ruleCatId === c.id ? palette.primary : palette.surfaceAlt },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Ionicons
                      name={getCategoryIcon(c.id)}
                      size={13}
                      color={ruleCatId === c.id ? palette.primaryText : c.color}
                    />
                    <Text style={{ color: ruleCatId === c.id ? palette.primaryText : palette.text }}>
                      {c.name}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput
              value={ruleTags}
              onChangeText={setRuleTags}
              placeholder="Auto tags (comma separated)"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border }]}
            />
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setRuleModal(false)} style={{ padding: 10 }}>
                <Text style={{ color: palette.textMuted }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  if (rulePattern.trim()) {
                    await addRule({
                      name: rulePattern.trim(),
                      matchPattern: rulePattern.trim(),
                      assignCategoryId: ruleCatId,
                      assignTags: ruleTags.split(',').map((s) => s.trim()).filter(Boolean),
                    });
                    setRulePattern('');
                    setRuleTags('');
                    setRuleModal(false);
                  }
                }}
                style={[styles.pill, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: '700' }}>Save</Text>
              </Pressable>
            </View>
        </View>
      </BottomDrawer>

    </>
  );
};

const styles = StyleSheet.create({
  groupLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 6,
    marginTop: 6,
    marginLeft: 4,
  },
  card: {
    borderRadius: CONTROLS.cardRadius,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    ...CARD_SHADOW,
  },
  sectionTitle: { ...TYPOGRAPHY.sectionTitle, marginBottom: SPACING.sm },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.xs,
    gap: SPACING.sm,
  },
  pill: { height: CONTROLS.smallButtonHeight, borderRadius: CONTROLS.smallButtonRadius, paddingHorizontal: SPACING.md, alignItems: 'center', justifyContent: 'center' },
  miniBtn: { height: CONTROLS.smallButtonHeight - 4, borderRadius: CONTROLS.smallButtonRadius, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  tipBox: { borderRadius: CONTROLS.inputRadius, padding: SPACING.md, marginBottom: SPACING.sm },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    gap: SPACING.md,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: CONTROLS.iconBoxRadius,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: SPACING.xl },
  modalCard: { borderRadius: CONTROLS.modalRadius, padding: SPACING.xl, ...CARD_SHADOW },
  input: {
    minHeight: CONTROLS.inputHeight,
    borderWidth: 1,
    borderRadius: CONTROLS.inputRadius,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
    marginBottom: SPACING.md,
  },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: SPACING.sm, marginTop: SPACING.xs },
});
