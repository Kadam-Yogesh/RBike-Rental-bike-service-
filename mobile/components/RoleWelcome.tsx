import { router } from 'expo-router';
import { View, Pressable } from 'react-native';
import { Icon, Txt, useTheme, type IconName } from './ui';

export type Portal = 'user' | 'owner' | 'admin';
const roles: { portal: Portal; title: string; description: string; action: string; icon: IconName }[] = [
  { portal: 'user', title: 'User', description: 'Find bikes, book a ride and manage your journeys.', action: 'Register as a user', icon: 'navigation' },
  { portal: 'owner', title: 'Bike Rider / Owner', description: 'Add your bikes, manage availability and track rentals.', action: 'Register as an owner', icon: 'key' },
  { portal: 'admin', title: 'Admin', description: 'Review owners and bikes. Manage users and bookings.', action: 'Sign in as admin', icon: 'shield' },
];
export function RoleWelcome({ onChoose }: { onChoose?: (portal: Portal) => void }) {
  const c = useTheme();
  return <View style={{ gap: 18 }}>
    <Txt size={12} weight="bold" color={c.muted}>YOUR CITY. YOUR JOURNEY.</Txt>
    <Txt size={36} weight="display">One platform.{`\n`}Choose your way.</Txt>
    <Txt color={c.muted}>Book a journey, put your bike to work, or keep the community moving.</Txt>
    {roles.map(role => <Pressable key={role.portal} accessibilityRole="button" accessibilityLabel={role.action} onPress={() => onChoose ? onChoose(role.portal) : router.push({ pathname: '/auth', params: { role: role.portal, mode: role.portal === 'admin' ? 'login' : 'register' } })} style={({ pressed }) => ({ borderRadius: 22, padding: 22, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, gap: 12, opacity: pressed ? .7 : 1 })}>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><View style={{ backgroundColor: c.soft, padding: 14, borderRadius: 16 }}><Icon name={role.icon} color={c.primary} size={25} /></View><Txt size={22} weight="bold">{role.title}</Txt></View>
      <Txt color={c.muted}>{role.description}</Txt>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderColor: c.line, paddingTop: 16 }}><Txt color={c.primary} weight="bold">{role.action}</Txt><Icon name="arrow-right" color={c.primary} /></View>
    </Pressable>)}
    <Txt size={12} color={c.muted} style={{ textAlign: 'center' }}>Already registered? Choose your portal to sign in.</Txt>
  </View>;
}
