import * as DocumentPicker from 'expo-document-picker';
import { Alert } from 'react-native';

let isPicking = false;

/**
 * Guards expo-document-picker against concurrent calls (e.g. rapid double-taps)
 * and surfaces native picker errors instead of failing silently.
 */
export async function pickDocumentSafe(
  options: DocumentPicker.DocumentPickerOptions
): Promise<DocumentPicker.DocumentPickerResult | null> {
  if (isPicking) {
    Alert.alert('File Picker Busy', 'Please finish or dismiss the active file picker first.');
    return null;
  }
  isPicking = true;
  try {
    return await DocumentPicker.getDocumentAsync(options);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('different document picking in progress')) {
      Alert.alert(
        'File Picker Stuck',
        'A previous iOS document picker session did not close cleanly. Please restart the app and try again.'
      );
    } else {
      Alert.alert('Could Not Open File Picker', msg);
    }
    return null;
  } finally {
    isPicking = false;
  }
}
