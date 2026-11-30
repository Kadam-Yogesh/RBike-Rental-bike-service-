import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Page, Row, Txt, Icon, Section, Card, Button, DataState, useTheme } from '@/components/ui';
import { DashboardHeader, ServiceTile, BikeListRow } from '@/components/dashboard';
import { VehicleArt } from '@/components/VehicleArt';
import { useSession, previewAllowed } from '@/store/session';
import { useData } from '@/hooks/useData';
import { api } from '@/services/api';
import { getPersona, money } from '@/utils/format';
import { RoleWelcome } from '@/components/RoleWelcome';

export default function Home() {
  const c = useTheme(); const { user, preview, city } = useSession(); const persona = preview || getPersona(user);
  const bikes = useData('bikes', api.bikes, Boolean(user || preview));
  const available = bikes.data?.filter(b => b.isAvailable && b.status === 'approved') || [];
  const dailyPrices = available.map(b => b.pricing.daily).filter(p => Number.isFinite(p) && p > 0);
  if (!user && !preview) return <Page back={false}><Txt size={32} weight="display">RBiKe.</Txt><RoleWelcome /></Page>;
  return <Page back={false}>
    <DashboardHeader />
    <Pressable accessibilityRole="button" onPress={() => router.push('/feature/location')}><Row style={{ gap: 7 }}><Icon name="map-pin" size={18} color={c.primary} /><Txt size={15} weight="semibold">{city}</Txt><Icon name="chevron-down" size={16} /></Row></Pressable>
    <View><Txt size={26} weight="bold">Hi{user ? `, ${user.fullname.split(' ')[0]}` : ', there'} 👋</Txt><Txt size={22}>Where to today?</Txt></View>
    <Pressable accessibilityRole="button" onPress={() => router.push('/rentals')} style={{ borderWidth: 1, borderColor: c.line, backgroundColor: c.card, padding: 17, borderRadius: 28 }}><Row><Icon name="search" size={23} /><Txt size={14} color={c.muted}>Search destination, bikes or rides</Txt></Row></Pressable>
    <Card onPress={() => router.push('/rentals')} style={{ backgroundColor: '#075425', borderColor: '#075425', overflow: 'hidden', padding: 20 }}><Row style={{ gap: 0 }}><View style={{ flex: 1, gap: 9 }}><Txt size={22} weight="display" color="#FFFFFF">Rent a Bike{`\n`}& Explore {city.split(',')[0]}</Txt><Txt size={14} color="#D1FAE5">{dailyPrices.length ? `Starting at ${money(Math.min(...dailyPrices))}/day` : 'Find your next ride'}</Txt><Txt size={14} weight="bold" color="#FFFFFF">Browse rentals</Txt></View><View style={{ width: '44%', marginRight: -15 }}><VehicleArt color="#E2E8F0" /></View></Row></Card>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      <ServiceTile title="Rent a Bike" subtitle="Self-drive rental" icon="key" onPress={() => router.push('/rentals')} />
      <ServiceTile title="Book a Ride" subtitle="Bike taxi · coming soon" icon="navigation" onPress={() => router.push('/feature/instant-ride')} />
      <ServiceTile title="Share a Ride" subtitle="Travel & save" icon="users" onPress={() => router.push('/rides')} />
      <ServiceTile title="Subscription" subtitle="Explore future plans" icon="award" onPress={() => router.push('/feature/subscriptions')} />
    </View>
    {persona !== 'customer' && <Button title={`Open ${persona === 'admin' ? 'Admin' : 'Partner'} Dashboard`} variant="secondary" onPress={() => router.push(persona === 'admin' ? '/admin' : '/owner')} />}
    <Section title="Available Bikes" action="See all" onPress={() => router.push('/rentals')} />
    <DataState query={bikes} empty={!available.length}>{available.slice(0, 4).map(bike => <BikeListRow key={bike._id} bike={bike} />)}</DataState>
    <Card style={{ backgroundColor: c.soft, borderColor: c.soft }}><Txt size={20} weight="bold">Your bike. A new opportunity.</Txt><Txt size={15} color={c.muted}>Apply to list your bike and manage rental requests.</Txt><Button title="Become a Partner" variant="secondary" onPress={() => router.push('/feature/owner-application')} /></Card>
    {!user && !preview && <Button title="Sign in or create an account" onPress={() => router.push('/auth')} />}
    {previewAllowed && <Button title="View dashboard designs" variant="ghost" onPress={() => router.push('/gallery')} />}
  </Page>;
}
