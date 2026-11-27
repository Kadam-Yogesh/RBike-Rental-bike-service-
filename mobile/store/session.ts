import { create } from 'zustand';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { Persona, User } from '@/types';

const KEY = 'rbike.session.v1';
export const previewAllowed = __DEV__ && process.env.EXPO_PUBLIC_DESIGN_PREVIEW !== 'false';
const storage = {
  async read() { return Platform.OS === 'web' ? (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(KEY) : null) : SecureStore.getItemAsync(KEY); },
  async write(value: string) { if (Platform.OS === 'web') sessionStorage.setItem(KEY, value); else await SecureStore.setItemAsync(KEY, value); },
  async clear() { if (Platform.OS === 'web') { if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(KEY); } else await SecureStore.deleteItemAsync(KEY); },
};
interface Session {
  user: User | null; preview: Persona | null; hydrated: boolean; theme: 'light' | 'dark' | 'system'; city: string;
  hydrate: () => Promise<void>; signIn: (user: User) => Promise<void>; signOut: () => Promise<void>;
  enterPreview: (persona: Persona) => void; setTheme: (theme: Session['theme']) => void; setCity: (city: string) => void;
}
export const useSession = create<Session>((set) => ({
  user: null, preview: null, hydrated: false, theme: 'system', city: 'Pune',
  hydrate: async () => { try { const raw = await storage.read(); const user = raw ? JSON.parse(raw) as User : null; set({ user: user?.token && user?._id ? user : null }); } catch { await storage.clear().catch(() => {}); } finally { set({ hydrated: true }); } },
  signIn: async (user) => { await storage.write(JSON.stringify(user)); set({ user, preview: null }); },
  signOut: async () => { await storage.clear(); set({ user: null, preview: null }); },
  enterPreview: (persona) => { if (previewAllowed) set({ preview: persona, user: null }); },
  setTheme: (theme) => set({ theme }), setCity: (city) => set({ city }),
}));
