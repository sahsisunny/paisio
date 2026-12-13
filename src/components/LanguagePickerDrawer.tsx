import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  LANGUAGE_OPTIONS,
  Language,
  detectDeviceLanguage,
  getLanguageDisplayName,
  useT,
} from '../i18n/translations';
import { CONTROLS, SPACING, TYPOGRAPHY, ThemePalette } from '../theme/tokens';
import { BottomDrawer } from './BottomDrawer';

interface LanguagePickerDrawerProps {
  visible: boolean;
  onClose: () => void;
  selectedLanguage: Language;
  onSelect: (lang: Language) => void;
  palette: ThemePalette;
}

/**
 * Searchable bottom-sheet drawer for selecting Automatic, Indian, or Global app languages.
 */
export const LanguagePickerDrawer: React.FC<LanguagePickerDrawerProps> = ({
  visible,
  onClose,
  selectedLanguage,
  onSelect,
  palette,
}) => {
  const t = useT(selectedLanguage);
  const [search, setSearch] = useState('');
  const detectedLang = detectDeviceLanguage();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return LANGUAGE_OPTIONS;
    return LANGUAGE_OPTIONS.filter(
      (opt) =>
        opt.nativeLabel.toLowerCase().includes(q) ||
        opt.englishName.toLowerCase().includes(q) ||
        opt.code.toLowerCase().includes(q)
    );
  }, [search]);

  const handleClose = () => {
    setSearch('');
    onClose();
  };

  return (
    <BottomDrawer visible={visible} onClose={handleClose} palette={palette} maxHeight="85%">
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: palette.text }]}>{t.insights.chooseLanguage}</Text>
        </View>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t.insights.searchLanguages}
          placeholderTextColor={palette.textMuted}
          style={[
            styles.searchInput,
            {
              backgroundColor: palette.surface,
              color: palette.text,
              borderColor: palette.border,
            },
          ]}
        />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: SPACING.lg, paddingBottom: SPACING.lg }}
      >
        {(['system', 'india', 'global'] as const).map((region) => {
          const items = filtered.filter((l) => l.region === region);
          if (items.length === 0) return null;
          const heading =
            region === 'system'
              ? t.insights.automatic
              : region === 'india'
              ? t.insights.india
              : t.insights.global;
          return (
            <View key={region} style={{ marginTop: 8 }}>
              <Text style={[styles.groupLabel, { color: palette.textMuted }]}>{heading}</Text>
              {items.map((opt) => {
                const active = selectedLanguage === opt.code;
                const subtitle =
                  opt.code === 'system'
                    ? `Detected: ${getLanguageDisplayName(detectedLang)}`
                    : opt.englishName;
                return (
                  <Pressable
                    key={opt.code}
                    onPress={() => {
                      onSelect(opt.code);
                      handleClose();
                    }}
                    style={[
                      styles.row,
                      { borderBottomColor: palette.border },
                    ]}
                  >
                    <View>
                      <Text
                        style={{
                          color: active ? palette.primary : palette.text,
                          fontWeight: active ? '700' : '600',
                          fontSize: 15,
                        }}
                      >
                        {opt.nativeLabel}
                      </Text>
                      <Text style={{ color: palette.textMuted, fontSize: 12 }}>{subtitle}</Text>
                    </View>
                    {active ? (
                      <Ionicons name="checkmark-circle" size={20} color={palette.primary} />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          );
        })}
      </ScrollView>
    </BottomDrawer>
  );
};

const styles = StyleSheet.create({
  header: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.sm },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: { ...TYPOGRAPHY.sectionTitle },
  searchInput: {
    minHeight: CONTROLS.inputHeight,
    borderWidth: 1,
    borderRadius: CONTROLS.inputRadius,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
  },
  searchGlassWrap: {
    minHeight: CONTROLS.inputHeight,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  searchInputGlass: {
    paddingVertical: 10,
    fontSize: 14,
  },
  groupLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 4,
    marginTop: 6,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});

