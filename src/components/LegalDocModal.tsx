import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { RADII, SPACING, ThemePalette } from '../theme/tokens';
import { BottomDrawer } from './BottomDrawer';

export type LegalDocId = 'privacy' | 'terms' | 'data_safety' | 'licenses';

interface LegalSection {
  heading: string;
  body: string;
}

interface LegalDocument {
  title: string;
  subtitle: string;
  sections: LegalSection[];
}

const LEGAL_DOCS: Record<LegalDocId, LegalDocument> = {
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'Last updated: December 2026 · Paisio (com.sunnysahsi.paisio)',
    sections: [
      {
        heading: '1. 100% Offline-First Privacy',
        body: 'Paisio is designed as an offline-first personal finance application. All transactions, accounts, budgets, group splits, loans, and settings are stored exclusively on your device inside a local SQLite database.',
      },
      {
        heading: '2. Zero Data Collection or Tracking',
        body: 'We do not collect, transmit, sell, or share any personal or financial data. Paisio does not run third-party ad networks, analytics SDKs, or cloud telemetry servers.',
      },
      {
        heading: '3. Biometric & PIN Security',
        body: 'If you enable App Lock, your 4-digit PIN hash is stored locally using encrypted device storage (Expo SecureStore / Keychain / Keystore). Biometric verification (Face ID / Fingerprint) is handled solely by your operating system; Paisio never receives or stores biometric data.',
      },
      {
        heading: '4. Backups & Exports',
        body: 'Backup files (.paisio, .json, .csv, and HTML statements) are generated locally only when you explicitly tap Export or Backup. You control where those files are saved or shared.',
      },
      {
        heading: '5. Contact & Privacy Requests',
        body: 'For any privacy questions, contact Sunny Sahsi at sahsisunny@gmail.com or visit sunnysahsi.com.',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    subtitle: 'Effective: December 2026 · Paisio',
    sections: [
      {
        heading: '1. Acceptance of Terms',
        body: 'By installing or using Paisio, you agree to these Terms & Conditions. If you do not agree, please discontinue use and uninstall the application.',
      },
      {
        heading: '2. Financial & EMI Disclaimer',
        body: 'Paisio provides personal bookkeeping, group expense splitting, and loan/EMI amortization estimates for informational purposes only. It does not constitute financial, tax, accounting, or legal advice. Always verify critical calculations with your bank or financial advisor.',
      },
      {
        heading: '3. User Responsibility & Backups',
        body: 'Because Paisio operates offline with no cloud account, you are solely responsible for maintaining regular backups of your data and keeping your device and App Lock PIN secure. Uninstalling the app or erasing device storage permanently deletes local records unless you have an exported backup.',
      },
      {
        heading: '4. Intellectual Property & License',
        body: 'Paisio is developed by Sunny Sahsi. Portions of the application are built on open-source software licensed under MIT and Apache 2.0 terms.',
      },
      {
        heading: '5. Limitation of Liability',
        body: 'Paisio is provided "as is" without warranties of any kind. To the maximum extent permitted by law, the developer shall not be liable for any indirect, incidental, or consequential damages arising from app usage or data loss.',
      },
    ],
  },
  data_safety: {
    title: 'Data Safety & Permissions',
    subtitle: 'Google Play Store & App Store Disclosure Summary',
    sections: [
      {
        heading: 'Data Collected & Shared',
        body: '• Data collected by developer: None\n• Data shared with third parties: None\n• Data encrypted in transit: Not applicable (no network sync)',
      },
      {
        heading: 'Device Permissions Used',
        body: '• Biometrics / Face ID (USE_BIOMETRIC, USE_FINGERPRINT): Optional App Lock authentication.\n• Notifications: Optional local reminders for upcoming loan EMIs and recurring bills.\n• Files / Document Picker & Sharing: Used only when you manually import or export a backup or report.',
      },
      {
        heading: 'Account & Data Deletion',
        body: 'Paisio does not require an account. You can permanently delete all local financial records at any time from Settings → Recovery → Erase All Data, or by uninstalling the app.',
      },
    ],
  },
  licenses: {
    title: 'Open Source & App Info',
    subtitle: `Paisio v${Constants.expoConfig?.version ?? '1.2.0'} · Package: com.sunnysahsi.paisio`,
    sections: [
      {
        heading: 'Application Details',
        body: `• App Name: Paisio\n• Version: ${Constants.expoConfig?.version ?? '1.2.0'}\n• Package ID: com.sunnysahsi.paisio\n• Developer: Sunny Sahsi\n• Website: paisio.sunnysahsi.com\n• Repository: github.com/sahsisunny/paisio`,
      },
      {
        heading: 'Core Open Source Libraries',
        body: '• Expo SDK & Expo Router (MIT)\n• React & React Native (MIT)\n• Expo SQLite, SecureStore, LocalAuthentication, Notifications & FileSystem (MIT)\n• @react-native-community/datetimepicker (MIT)\n• react-native-svg & @expo/vector-icons (MIT)',
      },
    ],
  },
};

interface LegalDocModalProps {
  docId: LegalDocId | null;
  onClose: () => void;
  palette: ThemePalette;
}

export const LegalDocModal: React.FC<LegalDocModalProps> = ({ docId, onClose, palette }) => {
  const doc = docId ? LEGAL_DOCS[docId] : null;

  return (
    <BottomDrawer visible={Boolean(doc)} onClose={onClose} palette={palette} maxHeight="88%">
      {doc ? (
        <>
          <View style={[styles.header, { borderBottomColor: palette.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: palette.text }]}>{doc.title}</Text>
              <Text style={[styles.subtitle, { color: palette.textMuted }]}>{doc.subtitle}</Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: palette.surfaceAlt }]}
            >
              <Ionicons name="close" size={18} color={palette.text} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.scrollBody}>
            {doc.sections.map((sec) => (
              <View
                key={sec.heading}
                style={[
                  styles.sectionBox,
                  { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.secHeading, { color: palette.text }]}>{sec.heading}</Text>
                <Text style={[styles.secBody, { color: palette.textMuted }]}>{sec.body}</Text>
              </View>
            ))}

            {docId === 'licenses' ? (
              <>
                <Pressable
                  onPress={() =>
                    void Linking.openURL('https://paisio.sunnysahsi.com').catch(() => {})
                  }
                  style={[styles.contactBtn, { borderColor: palette.primary, backgroundColor: palette.primarySoft }]}
                >
                  <Ionicons name="globe-outline" size={16} color={palette.primary} />
                  <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 13 }}>
                    Visit Website (paisio.sunnysahsi.com)
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    void Linking.openURL('https://github.com/sahsisunny/paisio').catch(() => {})
                  }
                  style={[styles.contactBtn, { borderColor: palette.border, backgroundColor: palette.surface }]}
                >
                  <Ionicons name="logo-github" size={16} color={palette.text} />
                  <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>
                    View Source on GitHub (sahsisunny/paisio)
                  </Text>
                </Pressable>
              </>
            ) : null}

            <Pressable
              onPress={() =>
                void Linking.openURL('mailto:sahsisunny@gmail.com?subject=Paisio%20Legal%20Inquiry').catch(
                  () => { }
                )
              }
              style={[styles.contactBtn, { borderColor: palette.border, backgroundColor: palette.surface }]}
            >
              <Ionicons name="mail-outline" size={16} color={palette.primary} />
              <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 13 }}>
                Contact Developer (sahsisunny@gmail.com)
              </Text>
            </Pressable>
          </ScrollView>
        </>
      ) : null}
    </BottomDrawer>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxl,
    gap: SPACING.sm,
  },
  sectionBox: {
    borderRadius: RADII.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.md,
  },
  secHeading: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  secBody: {
    fontSize: 13,
    lineHeight: 19,
  },
  contactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginTop: SPACING.xs,
  },
});

