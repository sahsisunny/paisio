import * as DocumentPicker from 'expo-document-picker';

let isPicking = false;

/**
 * Guards expo-document-picker against concurrent calls (e.g. rapid double-taps)
 * which otherwise throw "Different document picking in progress".
 */
export async function pickDocumentSafe(
  options: DocumentPicker.DocumentPickerOptions
): Promise<DocumentPicker.DocumentPickerResult | null> {
  if (isPicking) return null;
  isPicking = true;
  try {
    return await DocumentPicker.getDocumentAsync(options);
  } catch {
    return null;
  } finally {
    isPicking = false;
  }
}

