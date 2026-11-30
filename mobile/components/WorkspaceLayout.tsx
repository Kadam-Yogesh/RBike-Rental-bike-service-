import { Slot, Redirect, router, usePathname, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Txt, useTheme, type IconName } from './ui';
import { useSession } from '@/store/session';
import { getPersona } from '@/utils/format';
export function WorkspaceLayout({ admin = false }: { admin?: boolean }) {
  const c = useTheme(); const path = usePathname(); const insets = useSafeAreaInsets();
  const { user, preview } = useSession();
  if (!user && !preview) return <Redirect href={{ pathname: '/auth', params: { role: admin ? 'admin' : 'owner', mode: 'login' } }} />;
  if (admin && (preview || getPersona(user)) !== 'admin') return <Redirect href="/" />;
  if (!admin && preview !== 'owner' && user?.accountType !== 'owner' && !['pending', 'approved', 'rejected'].includes(user?.ownerStatus || '') && user?.role !== 'admin') return <Redirect href="/" />;
  const tabs: { title: string; href: Href; icon: IconName }[] = admin ? [
    { title: 'Home', href: '/admin', icon: 'home' },
    { title: 'Verify', href: '/admin/queue?kind=bikes', icon: 'shield' },
    { title: 'Reports', href: '/feature/admin-reports', icon: 'bar-chart-2' },
    { title: 'Settings', href: '/feature/admin-settings', icon: 'settings' },
  ] : [
    { title: 'Home', href: '/owner', icon: 'home' },
    { title: 'Bikes', href: '/feature/my-bikes', icon: 'key' },
    { title: 'Rides', href: '/feature/my-rides', icon: 'navigation' },
    { title: 'Earnings', href: '/feature/earnings', icon: 'bar-chart-2' },
    { title: 'Profile', href: '/profile', icon: 'user' },
  ];
  return <View style={{ flex: 1, backgroundColor: c.background }}><Slot /><View style={{ backgroundColor: c.card, borderTopWidth: 1, borderColor: c.line, paddingTop: 14, paddingBottom: Math.max(insets.bottom, 12) }}><View style={{ flexDirection: 'row', width: '100%', maxWidth: 720, alignSelf: 'center' }}>{tabs.map(tab => <Pressable key={tab.title} accessibilityRole="tab" accessibilityState={{ selected: path === tab.href }} onPress={() => router.navigate(tab.href)} style={{ flex: 1, gap: 5, alignItems: 'center', minHeight: 46 }}><Icon name={tab.icon} size={22} color={path === tab.href ? c.primary : c.muted} /><Txt size={12} color={path === tab.href ? c.primary : c.muted}>{tab.title}</Txt></Pressable>)}</View></View></View>;
}
