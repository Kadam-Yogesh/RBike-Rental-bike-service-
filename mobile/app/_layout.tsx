import { useEffect } from 'react';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ActivityIndicator, View } from 'react-native';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from '@expo-google-fonts/inter';
import { useSession } from '@/store/session';
import { useTheme, Button, Txt } from '@/components/ui';

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });
export { ErrorBoundary } from 'expo-router';
export default function RootLayout() {
  const [loaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  const hydrated = useSession(s => s.hydrated); const c = useTheme();
  useEffect(() => { void useSession.getState().hydrate(); }, []);
  useEffect(() => useSession.subscribe((state, previous) => { if (state.user?._id !== previous.user?._id || state.preview !== previous.preview) queryClient.clear(); }), []);
  if ((!loaded && !fontError) || !hydrated) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, backgroundColor: '#14532D' }}><Txt size={42} weight="display" color="#FFF">RBiKe.</Txt><Txt color="#BBF7D0">Rent. Ride. Share. Earn.</Txt><ActivityIndicator color="#86EFAC" /></View>;
  return <QueryClientProvider client={queryClient}><SafeAreaProvider><StatusBar style={c.background === '#0B1410' ? 'light' : 'dark'} /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background }, animation: 'slide_from_right' }}><Stack.Screen name="(tabs)" /><Stack.Screen name="auth" options={{ presentation: 'modal' }} /></Stack></SafeAreaProvider></QueryClientProvider>;
}
