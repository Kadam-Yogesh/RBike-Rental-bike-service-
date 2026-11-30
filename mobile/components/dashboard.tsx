import { API_URL } from '@/services/api';
import { Pressable, View, Image } from 'react-native';
import { router } from 'expo-router';
import { Card, Icon, Row, Txt, useTheme, type IconName } from './ui';
import { VehicleArt } from './VehicleArt';
import { useSession } from '@/store/session';
import { money } from '@/utils/format';
import type { Bike } from '@/types';

export function DashboardHeader({ role = '', subtitle }: { role?: string; subtitle?: string }) {
  const c = useTheme(); const user = useSession(s => s.user);
  return <View style={{ gap: 6 }}><Row style={{ justifyContent: 'space-between' }}><Row style={{ gap: 6 }}><Txt size={30} weight="display" color={c.deep} style={{ fontStyle: 'italic' }}>RBiKe</Txt>{role ? <Txt size={25} weight="bold">{role}</Txt> : null}</Row><Row><Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={() => router.push('/feature/notifications')} style={{ padding: 8 }}><Icon name="bell" size={24} /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Your profile" onPress={() => router.push('/profile')} style={{ height: 40, width: 40, borderRadius: 20, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}><Txt weight="bold" color={c.deep}>{user?.fullname.charAt(0).toUpperCase() || 'R'}</Txt></Pressable></Row></Row>{subtitle && <Txt size={16}>{subtitle}</Txt>}</View>;
}
export function DashboardMetric({ title, value, icon, onPress }: { title: string; value: number; icon: IconName; onPress?: () => void }) {
  const c = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`${title}: ${value}`} disabled={!onPress} onPress={onPress} style={{ width: '47%', flexGrow: 1, backgroundColor: c.soft, borderRadius: 18, padding: 18, minHeight: 110 }}><Row style={{ alignItems: 'flex-start' }}><Icon name={icon} size={27} color={c.primary} /><View style={{ flex: 1 }}><Txt size={14} weight="semibold">{title}</Txt><Txt size={29} weight="bold">{value.toLocaleString('en-IN')}</Txt></View></Row></Pressable>;
}
export function ServiceTile({ title, subtitle, icon, onPress }: { title: string; subtitle: string; icon: IconName; onPress: () => void }) {
  const c = useTheme(); return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ width: '47%', flexGrow: 1, padding: 18, minHeight: 124, backgroundColor: c.soft, borderRadius: 17, alignItems: 'center', justifyContent: 'center', gap: 4, opacity: pressed ? 0.7 : 1 })}><Icon name={icon} size={30} color={c.primary} /><Txt size={17} weight="bold">{title}</Txt><Txt size={14} color={c.muted} style={{ textAlign: 'center' }}>{subtitle}</Txt></Pressable>;
}
export function BikeListRow({ bike }: { bike: Bike }) {
  const c = useTheme(); return <Card onPress={() => router.push(`/bike/${bike._id}`)} style={{ padding: 12, borderRadius: 18 }}><Row><View style={{ width: 105 }}>{bike.imageUrl ? <Image source={{ uri: bike.imageUrl.startsWith('/') ? API_URL + bike.imageUrl : bike.imageUrl }} accessibilityLabel={bike.title} style={{ height: 85, width: 105, borderRadius: 12 }} resizeMode="contain" /> : <VehicleArt compact />}</View><View style={{ flex: 1, gap: 3 }}><Txt size={16} weight="bold">{bike.title}</Txt><Txt size={14} color={c.muted}>{bike.location}</Txt><Txt size={18} weight="bold" color={c.deep}>{money(bike.pricing.daily)}<Txt size={14} color={c.muted}> / day</Txt></Txt></View><Icon name="chevron-right" size={20} /></Row></Card>;
}
