import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, { DateTimePickerChangeEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { ThemePalette, RADII } from '../theme/tokens';

interface Props {
  mode: 'date' | 'time';
  value: string; // YYYY-MM-DD for date, HH:MM for time
  onChange: (nextValue: string) => void;
  palette: ThemePalette;
  label?: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseDateValue(dateISO: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateISO.trim());
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]) - 1;
    const day = Number(m[3]);
    const d = new Date(year, month, day, 12, 0, 0, 0);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

function formatDateISO(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseTimeValue(hhmm: string): Date {
  const d = new Date();
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (m) {
    const h = Math.min(23, Math.max(0, Number(m[1])));
    const min = Math.min(59, Math.max(0, Number(m[2])));
    d.setHours(h, min, 0, 0);
    return d;
  }
  return d;
}

function formatTimeHHMM(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function formatDisplayDate(dateISO: string): string {
  const d = parseDateValue(dateISO);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDisplayTime(hhmm: string): string {
  const d = parseTimeValue(hhmm);
  return d.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const DateTimeField: React.FC<Props> = ({
  mode,
  value,
  onChange,
  palette,
  label,
}) => {
  const [androidOpen, setAndroidOpen] = useState(false);

  const dateObj = useMemo(
    () => (mode === 'date' ? parseDateValue(value) : parseTimeValue(value)),
    [mode, value]
  );

  const handlePickerValueChange = (_event: DateTimePickerChangeEvent, selected: Date) => {
    if (Platform.OS === 'android') {
      setAndroidOpen(false);
    }
    if (!selected) return;
    onChange(mode === 'date' ? formatDateISO(selected) : formatTimeHHMM(selected));
  };

  const handlePickerDismiss = () => {
    setAndroidOpen(false);
  };

  const iconName = mode === 'date' ? 'calendar-outline' : 'time-outline';
  const displayLabel = label ?? (mode === 'date' ? 'Date' : 'Time');

  if (Platform.OS === 'web') {
    return (
      <View
        style={[
          styles.fieldRow,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <View style={styles.leftLabel}>
          <Ionicons name={iconName} size={16} color={palette.primary} />
          <Text style={[styles.labelText, { color: palette.textMuted }]}>{displayLabel}</Text>
        </View>
        {React.createElement('input', {
          type: mode,
          value,
          onChange: (e: { target: { value: string } }) => {
            if (e.target?.value) onChange(e.target.value);
          },
          style: {
            backgroundColor: palette.surfaceAlt,
            color: palette.text,
            border: `1px solid ${palette.border}`,
            borderRadius: 8,
            padding: '6px 10px',
            fontSize: 14,
            fontWeight: '600',
            fontFamily: 'inherit',
            colorScheme: palette.isDark ? 'dark' : 'light',
          },
        })}
      </View>
    );
  }

  if (Platform.OS === 'ios') {
    return (
      <View
        style={[
          styles.fieldRow,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <View style={styles.leftLabel}>
          <Ionicons name={iconName} size={16} color={palette.primary} />
          <Text style={[styles.labelText, { color: palette.textMuted }]}>{displayLabel}</Text>
        </View>
        <DateTimePicker
          value={dateObj}
          mode={mode}
          display="compact"
          onValueChange={handlePickerValueChange}
          onDismiss={handlePickerDismiss}
          accentColor={palette.primary}
          themeVariant={palette.isDark ? 'dark' : 'light'}
        />
      </View>
    );
  }

  // Android: tap row to open native material date/time dialog
  return (
    <View>
      <Pressable
        onPress={() => setAndroidOpen(true)}
        style={[
          styles.fieldRow,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <View style={styles.leftLabel}>
          <Ionicons name={iconName} size={16} color={palette.primary} />
          <Text style={[styles.labelText, { color: palette.textMuted }]}>{displayLabel}</Text>
        </View>
        <View style={styles.valuePill}>
          <Text style={[styles.valueText, { color: palette.text }]}>
            {mode === 'date' ? formatDisplayDate(value) : formatDisplayTime(value)}
          </Text>
          <Ionicons name="chevron-down" size={14} color={palette.textMuted} />
        </View>
      </Pressable>

      {androidOpen ? (
        <DateTimePicker
          value={dateObj}
          mode={mode}
          display="default"
          onValueChange={handlePickerValueChange}
          onDismiss={handlePickerDismiss}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
    minHeight: 46,
  },
  leftLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  labelText: {
    fontSize: 13,
    fontWeight: '600',
  },
  valuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  valueText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
