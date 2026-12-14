import { router } from 'expo-router';
import { View, Pressable } from 'react-native';
import { Icon, ResponsiveGrid, Txt, useTheme, type IconName } from './ui';
import { useResponsive } from '@/hooks/useResponsive';

export type Portal = 'user' | 'owner' | 'admin';
const roles: { portal: Portal; title: string; description: string; action: string; icon: IconName }[] = [
  { portal: 'user', title: 'User', description: 'Find bikes, book a ride and manage your journeys.', action: 'Register as a user', icon: 'navigation' },
  { portal: 'owner', title: 'Bike Owner', description: 'Add your bikes, manage availability and track rentals.', action: 'Register as a Bike Owner', icon: 'key' },
  { portal: 'admin', title: 'Admin', description: 'Review owners and bikes. Manage users and bookings.', action: 'Sign in as admin', icon: 'shield' },
];

export function RoleWelcome({ onChoose }: { onChoose?: (portal: Portal) => void }) {
  const c = useTheme();
  const r = useResponsive();
  return (
    <View style={{ gap: 20 }}>
      <View style={{ gap: 10, maxWidth: 680 }}>
        <Txt size={12} weight="bold" color={c.muted}>YOUR CITY. YOUR JOURNEY.</Txt>
        <Txt size={r.isCompact ? 32 : 42} weight="display">One platform.{`\n`}Choose your way.</Txt>
        <Txt size={r.isCompact ? 14 : 16} color={c.muted}>Book a journey, put your bike to work, or keep the community moving.</Txt>
      </View>
      <ResponsiveGrid compact={1} medium={2} expanded={3}>
        {roles.map(role => (
          <Pressable
            key={role.portal}
            accessibilityRole="button"
            accessibilityLabel={role.action}
            onPress={() => onChoose ? onChoose(role.portal) : router.push({ pathname: '/auth', params: { role: role.portal, mode: role.portal === 'admin' ? 'login' : 'register' } })}
            style={({ pressed }) => ({
              flex: 1,
              borderRadius: 22,
              padding: 22,
              borderWidth: 1,
              borderColor: c.line,
              backgroundColor: c.card,
              gap: 12,
              justifyContent: 'space-between',
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
                <View style={{ backgroundColor: c.soft, padding: 14, borderRadius: 16 }}>
                  <Icon name={role.icon} color={c.primary} size={24} />
                </View>
                <Txt size={21} weight="bold" style={{ flex: 1 }}>{role.title}</Txt>
              </View>
              <Txt color={c.muted}>{role.description}</Txt>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderColor: c.line, paddingTop: 16 }}>
              <Txt color={c.primary} weight="bold" style={{ flex: 1 }}>{role.action}</Txt>
              <Icon name="arrow-right" color={c.primary} />
            </View>
          </Pressable>
        ))}
      </ResponsiveGrid>
      <Txt size={12} color={c.muted} style={{ textAlign: 'center' }}>Already registered? Choose your portal to sign in.</Txt>
    </View>
  );
}
