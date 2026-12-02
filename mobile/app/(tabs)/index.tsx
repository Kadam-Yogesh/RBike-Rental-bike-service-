import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Page, Row, Txt, Icon, Section, Card, Button, DataState, useTheme, Notice, Empty } from '@/components/ui';
import { DashboardHeader, ServiceTile, BikeListRow } from '@/components/dashboard';
import { RideCard } from '@/components/domain';
import { VehicleArt } from '@/components/VehicleArt';
import { useSession, previewAllowed } from '@/store/session';
import { useData } from '@/hooks/useData';
import { api, errorMessage } from '@/services/api';
import { getPersona, money } from '@/utils/format';
import { RoleWelcome } from '@/components/RoleWelcome';

function recentRidesFirst(left: { createdAt?: string; date: string }, right: { createdAt?: string; date: string }) {
  const leftPublished = Date.parse(left.createdAt || '') || 0;
  const rightPublished = Date.parse(right.createdAt || '') || 0;
  return rightPublished - leftPublished || new Date(left.date).getTime() - new Date(right.date).getTime();
}

export default function Home() {
  const c = useTheme();
  const { user, preview, city } = useSession();
  const persona = preview || getPersona(user);
  const canPublishRide = Boolean(user && user.role === 'user' && user.accountType !== 'owner' && !['pending', 'approved'].includes(user.ownerStatus || ''));
  const cache = useQueryClient();
  const [joiningRide, setJoiningRide] = useState<string | null>(null);
  const [rideMessage, setRideMessage] = useState<{ text: string; warning?: boolean } | null>(null);
  const bikes = useData('bikes', api.bikes, Boolean(user || preview));
  const rides = useData('home-rides', () => api.rides(), Boolean(user || preview));
  const offeredRides = useData('home-offered-rides', api.offered, canPublishRide);
  const ridesToBook = [...(rides.data || [])].sort(recentRidesFirst).slice(0, 3);
  const available = bikes.data?.filter(b => b.isAvailable && b.status === 'approved') || [];
  const dailyPrices = available.map(b => b.pricing.daily).filter(p => Number.isFinite(p) && p > 0);

  async function joinRide(id: string) {
    if (!user) {
      router.push('/auth');
      return;
    }
    if (preview) {
      setRideMessage({ text: 'Preview is read-only. Sign in to request a ride.', warning: true });
      return;
    }
    setJoiningRide(id);
    setRideMessage(null);
    try {
      await api.join(id);
      await cache.invalidateQueries();
      setRideMessage({ text: 'Request sent. The driver and administrator must approve it.' });
    } catch (error) {
      setRideMessage({ text: errorMessage(error), warning: true });
    } finally {
      setJoiningRide(null);
    }
  }

  if (!user && !preview) return <Page back={false}><Txt size={32} weight="display">RBiKe.</Txt><RoleWelcome /></Page>;

  return <Page back={false}>
    <DashboardHeader />
    <Pressable accessibilityRole="button" onPress={() => router.push('/feature/location')}><Row style={{ gap: 7 }}><Icon name="map-pin" size={18} color={c.primary} /><Txt size={15} weight="semibold">{city}</Txt><Icon name="chevron-down" size={16} /></Row></Pressable>
    <View><Txt size={26} weight="bold">Hi{user ? `, ${user.fullname.split(' ')[0]}` : ', there'}</Txt><Txt size={22}>Where to today?</Txt></View>
    <Pressable accessibilityRole="button" onPress={() => router.push('/rentals')} style={{ borderWidth: 1, borderColor: c.line, backgroundColor: c.card, padding: 17, borderRadius: 28 }}><Row><Icon name="search" size={23} /><Txt size={14} color={c.muted}>Search destination, bikes or rides</Txt></Row></Pressable>
    <Card onPress={() => router.push('/rentals')} style={{ backgroundColor: c.primary, borderColor: c.primary, overflow: 'hidden', padding: 20 }}><Row style={{ gap: 0 }}><View style={{ flex: 1, gap: 9 }}><Txt size={22} weight="display" color={c.background}>Rent a Bike{'\n'}& Explore {city.split(',')[0]}</Txt><Txt size={14} color={c.background}>{dailyPrices.length ? `Starting at ${money(Math.min(...dailyPrices))}/day` : 'Find your next ride'}</Txt><Txt size={14} weight="bold" color={c.background}>Browse rentals</Txt></View><View style={{ width: '44%', marginRight: -15 }}><VehicleArt color={c.background} /></View></Row></Card>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      <ServiceTile title="Rent a Bike" subtitle="Self-drive rental" icon="key" onPress={() => router.push('/rentals')} />
      <ServiceTile title="Book a Ride" subtitle="Bike taxi · coming soon" icon="navigation" onPress={() => router.push('/feature/instant-ride')} />
      <ServiceTile title="Share a Ride" subtitle="Travel & save" icon="users" onPress={() => router.push('/rides')} />
      <ServiceTile title="Subscription" subtitle="Explore future plans" icon="award" onPress={() => router.push('/feature/subscriptions')} />
    </View>
    {persona !== 'customer' && <Button title={`Open ${persona === 'admin' ? 'Admin' : 'Bike Owner'} Dashboard`} variant="secondary" onPress={() => router.push(persona === 'admin' ? '/admin' : '/owner')} />}
    <Section title="Shared rides to book" action="See all" onPress={() => router.push('/rides')} />
    <DataState query={rides}>
      {ridesToBook.length ? ridesToBook.map(ride => <RideCard key={ride._id} ride={ride} onJoin={preview || joiningRide ? undefined : () => void joinRide(ride._id)} />) : <Empty title="No shared rides available" body="New User offers will appear here when they are published." action="Browse shared rides" onPress={() => router.push('/rides')} />}
    </DataState>
    {rideMessage && <Notice warning={rideMessage.warning}>{rideMessage.text}</Notice>}
    {canPublishRide && <><Section title="Your published rides" action="Manage" onPress={() => router.push('/feature/my-rides')} /><DataState query={offeredRides}>{offeredRides.data?.length ? offeredRides.data.slice(0, 3).map(ride => <RideCard key={ride._id} ride={ride} />) : <Empty title="No rides published yet" body="Your ride offers will appear here after publication." />}</DataState></>}
    {canPublishRide && <><Button title="Publish a shared ride" variant="secondary" icon="plus" onPress={() => router.push('/feature/offer-ride')} /><Notice>Publishing requires an approved bike booking and an active User membership with credits.</Notice></>}
    <Section title="Available Bikes" action="See all" onPress={() => router.push('/rentals')} />
    <DataState query={bikes} empty={!available.length}>{available.slice(0, 4).map(bike => <BikeListRow key={bike._id} bike={bike} />)}</DataState>
    <Card style={{ backgroundColor: c.soft, borderColor: c.soft }}><Txt size={20} weight="bold">Your bike. A new opportunity.</Txt><Txt size={15} color={c.muted}>Apply to list your bike and manage rental requests.</Txt><Button title="Become a Bike Owner" variant="secondary" onPress={() => router.push('/feature/owner-application')} /></Card>
    {previewAllowed && <Button title="View dashboard designs" variant="ghost" onPress={() => router.push('/gallery')} />}
  </Page>;
}
