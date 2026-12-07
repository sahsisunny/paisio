import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { generateId } from '../domain/ledger';

const KEY_DEDUPE_SECRET = 'paisio_dedupe_secret';
const KEY_PIN_HASH = 'paisio_pin_hash';

const memoryFallback = new Map<string, string>();

async function getSecureItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return memoryFallback.get(key) ?? null;
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return memoryFallback.get(key) ?? null;
  }
}

async function setSecureItem(key: string, value: string): Promise<void> {
  memoryFallback.set(key, value);
  if (Platform.OS === 'web') return;
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Fallback already saved in memory
  }
}

export async function getOrCreateDedupeSecret(): Promise<string> {
  const existing = await getSecureItem(KEY_DEDUPE_SECRET);
  if (existing) return existing;
  const fresh = generateId('sec') + '_' + Math.random().toString(36).slice(2, 10);
  await setSecureItem(KEY_DEDUPE_SECRET, fresh);
  return fresh;
}

export async function setDedupeSecret(secret: string): Promise<void> {
  await setSecureItem(KEY_DEDUPE_SECRET, secret);
}

export function hashPin(pin: string): string {
  let h = 0x811c9dc5;
  const salted = `paisio_pin_v1:${pin}`;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

export async function savePin(pin: string): Promise<void> {
  await setSecureItem(KEY_PIN_HASH, hashPin(pin));
}

export async function verifyPin(pin: string): Promise<boolean> {
  const stored = await getSecureItem(KEY_PIN_HASH);
  if (!stored) return false;
  return stored === hashPin(pin);
}

export async function hasPinConfigured(): Promise<boolean> {
  const stored = await getSecureItem(KEY_PIN_HASH);
  return Boolean(stored);
}

