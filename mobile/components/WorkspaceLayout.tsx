import { Slot, Redirect } from 'expo-router';
import { ResponsiveNavShell, type NavItem } from './ResponsiveNavShell';
import { useSession } from '@/store/session';
import { getPersona } from '@/utils/format';

export function WorkspaceLayout({ admin = false }: { admin?: boolean }) {
  const { user, preview } = useSession();
  if (!user && !preview) return <Redirect href={{ pathname: '/auth', params: { role: admin ? 'admin' : 'owner', mode: 'login' } }} />;
  if (admin && (preview || getPersona(user)) !== 'admin') return <Redirect href="/" />;
  if (!admin && preview !== 'owner' && user?.accountType !== 'owner' && !['pending', 'approved', 'rejected'].includes(user?.ownerStatus || '') && user?.role !== 'admin') return <Redirect href="/" />;

  const tabs: NavItem[] = admin
    ? [
        { title: 'Home', href: '/admin', icon: 'home' },
        { title: 'Verify', href: '/admin/queue?kind=bikes', icon: 'shield', matchPath: '/admin/queue' },
        { title: 'Reports', href: '/feature/admin-reports', icon: 'bar-chart-2' },
        { title: 'Settings', href: '/feature/admin-settings', icon: 'settings' },
      ]
    : [
        { title: 'Home', href: '/owner', icon: 'home' },
        { title: 'Bikes', href: '/feature/my-bikes', icon: 'key' },
        { title: 'Rides', href: '/feature/my-rides', icon: 'navigation' },
        { title: 'Earnings', href: '/feature/earnings', icon: 'bar-chart-2' },
        { title: 'Profile', href: '/profile', icon: 'user' },
      ];

  return (
    <ResponsiveNavShell items={tabs} roleLabel={admin ? 'Admin space' : 'Bike Owner space'}>
      <Slot />
    </ResponsiveNavShell>
  );
}
