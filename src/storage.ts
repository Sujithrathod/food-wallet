import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AllowancePlan, Entries } from './budget';

const KEY = 'daily250.entries.v1';
const META_KEY = 'daily250.meta.v1';

export async function loadEntries(): Promise<Entries> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Entries) : {};
  } catch {
    return {};
  }
}

export async function saveEntries(entries: Entries): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(entries));
}

export type Meta = {
  /** First day the app was used; days before it are never asked about. */
  since?: string;
  /** Last daily popup shown, as "<day asked about>@<day shown>", so it pops once a day. */
  lastPopup?: string;
  /** The user's daily amount and when each change started. Missing until first set. */
  plan?: AllowancePlan;
};

export async function loadMeta(): Promise<Meta> {
  try {
    const raw = await AsyncStorage.getItem(META_KEY);
    return raw ? (JSON.parse(raw) as Meta) : {};
  } catch {
    return {};
  }
}

export async function saveMeta(meta: Meta): Promise<void> {
  await AsyncStorage.setItem(META_KEY, JSON.stringify(meta));
}
