import { Slot } from 'expo-router';
import { ResponsiveNavShell, type NavItem } from '@/components/ResponsiveNavShell';

const tabs: NavItem[] = [
  { title: 'Home', href: '/', icon: 'home' },
  { title: 'Rentals', href: '/rentals', icon: 'compass' },
  { title: 'Rides', href: '/rides', icon: 'navigation' },
  { title: 'Bookings', href: '/bookings', icon: 'calendar' },
  { title: 'Profile', href: '/profile', icon: 'user' },
];

export default function TabsLayout() {
  return (
    <ResponsiveNavShell items={tabs} roleLabel="User space">
      <Slot />
    </ResponsiveNavShell>
  );
}
