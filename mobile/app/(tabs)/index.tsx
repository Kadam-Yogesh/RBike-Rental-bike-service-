import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Page, Row, Txt, Icon, Section, Card, Button, DataState, useTheme, Notice, Empty, ResponsiveGrid, SplitPane, Badge } from '@/components/ui';
import { DashboardHeader, ServiceTile, ShowcaseBikeCard, type ShowcasePlanKey } from '@/components/dashboard';
import { RideCard } from '@/components/domain';
import { VehicleArt } from '@/components/VehicleArt';
import { useResponsive } from '@/hooks/useResponsive';
import { useSession, previewAllowed } from '@/store/session';
import { useData } from '@/hooks/useData';
import { api, errorMessage } from '@/services/api';
import { dateLabel, getPersona, money } from '@/utils/format';
import { RoleWelcome } from '@/components/RoleWelcome';

const SHOWCASE_PLANS: { key: ShowcasePlanKey; label: string }[] = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'fifteenDays', label: '15 Days' },
  { key: 'monthly', label: 'Monthly' },
];

function recentRidesFirst(left: { createdAt?: string; date: string }, right: { createdAt?: string; date: string }) {
  const leftPublished = Date.parse(left.createdAt || '') || 0;
  const rightPublished = Date.parse(right.createdAt || '') || 0;
  return rightPublished - leftPublished || new Date(left.date).getTime() - new Date(right.date).getTime();
}

export default function Home() {
  const c = useTheme();
  const r = useResponsive();
  const { user, preview, city } = useSession();
  const persona = preview || getPersona(user);
  const canPublishRide = Boolean(user && user.role === 'user' && user.accountType !== 'owner' && !['pending', 'approved'].includes(user.ownerStatus || ''));
  const cache = useQueryClient();
  const [joiningRide, setJoiningRide] = useState<string | null>(null);
  const [rideMessage, setRideMessage] = useState<{ text: string; warning?: boolean } | null>(null);
  const [showcasePlan, setShowcasePlan] = useState<ShowcasePlanKey>('daily');
  const [showcasePage, setShowcasePage] = useState(0);
  const bikes = useData('bikes', api.bikes, Boolean(user || preview));
  const rides = useData('home-rides', () => api.rides(), Boolean(user || preview));
  const joinedRides = useData('home-joined-rides', api.requests, Boolean(user || preview));
  const offeredRides = useData('home-offered-rides', api.offered, canPublishRide);
  const ridesToBook = [...(rides.data || [])].sort(recentRidesFirst).slice(0, 3);
  const available = bikes.data?.filter(b => b.isAvailable && b.status === 'approved') || [];
  const dailyPrices = available.map(b => b.pricing.daily).filter(p => Number.isFinite(p) && p > 0);
  const pageSize = r.isExpanded ? 3 : r.isMedium ? 2 : 1;
  const totalPages = Math.max(1, Math.ceil(available.length / pageSize));
  const safePage = Math.min(showcasePage, totalPages - 1);
  const visibleBikes = available.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const compactCardWidth = Math.round(Math.max(240, (r.width - r.pagePadding * 2) * 0.8));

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

  const greetingBlock = (
    <View style={{ gap: 14 }}>
      <Pressable accessibilityRole="button" onPress={() => router.push('/feature/location')}>
        <Row style={{ gap: 7 }}>
          <Icon name="map-pin" size={18} color={c.primary} />
          <Txt size={15} weight="semibold">{city}</Txt>
          <Icon name="chevron-down" size={16} />
        </Row>
      </Pressable>
      <View>
        <Txt size={r.isCompact ? 26 : 32} weight="bold">Hi{user ? `, ${user.fullname.split(' ')[0]}` : ', there'}</Txt>
        <Txt size={r.isCompact ? 21 : 24}>Where to today?</Txt>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/rentals')}
        style={{ borderWidth: 1, borderColor: c.line, backgroundColor: c.card, padding: 17, borderRadius: 28 }}
      >
        <Row>
          <Icon name="search" size={22} />
          <Txt size={14} color={c.muted} style={{ flex: 1 }}>Search destination, bikes or rides</Txt>
        </Row>
      </Pressable>
    </View>
  );

  const promoBanner = (
    <Card onPress={() => router.push('/rentals')} style={{ backgroundColor: c.primary, borderColor: c.primary, overflow: 'hidden', padding: 22 }}>
      <Row style={{ gap: 0 }}>
        <View style={{ flex: 1, gap: 9 }}>
          <Txt size={r.isCompact ? 22 : 24} weight="display" color={c.background}>Rent a Bike{'\n'}& Explore {city.split(',')[0]}</Txt>
          <Txt size={14} color={c.background}>{dailyPrices.length ? `Starting at ${money(Math.min(...dailyPrices))}/day` : 'Find your next ride'}</Txt>
          <Txt size={14} weight="bold" color={c.background}>Browse rentals</Txt>
        </View>
        <View style={{ width: r.isCompact ? '44%' : '38%', marginRight: -15 }}>
          <VehicleArt color={c.background} />
        </View>
      </Row>
    </Card>
  );

  return (
    <Page back={false}>
      <DashboardHeader />
      <ResponsiveGrid compact={1} medium={2} expanded={2}>
        <Card
          onPress={() => router.push('/rides')}
          style={{ flex: 1, backgroundColor: c.soft, borderColor: c.soft, justifyContent: 'space-between' }}
        >
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Txt size={11} weight="bold" color={c.deep}>SHARED MOBILITY</Txt>
              <Txt size={20} weight="bold" color={c.deep}>Join Bike</Txt>
              <Txt size={13} color={c.muted}>Find a shared bike ride going your way and request a seat.</Txt>
            </View>
            <View style={{ padding: 10, borderRadius: 12, backgroundColor: c.card }}>
              <Icon name="users" size={22} color={c.primary} />
            </View>
          </Row>
          <Button title="Join Bike" icon="arrow-right" onPress={() => router.push('/rides')} />
        </Card>
        <Card
          onPress={() => router.push('/feature/offer-ride')}
          style={{ flex: 1, justifyContent: 'space-between' }}
        >
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Txt size={11} weight="bold" color={c.primary}>SHARE YOUR ROUTE</Txt>
              <Txt size={20} weight="bold">Publish Ride</Txt>
              <Txt size={13} color={c.muted}>Offer a seat on your trip and split ride costs with fellow riders.</Txt>
            </View>
            <View style={{ padding: 10, borderRadius: 12, backgroundColor: c.soft }}>
              <Icon name="plus-circle" size={22} color={c.primary} />
            </View>
          </Row>
          <Button title="Publish Ride" variant="secondary" icon="plus" onPress={() => router.push('/feature/offer-ride')} />
        </Card>
      </ResponsiveGrid>

      <SplitPane
        minBreakpoint="medium"
        leftFlex={1}
        rightFlex={1}
        left={
          <View style={{ gap: 10 }}>
            <Section title="Rides you joined" action="Find a ride" onPress={() => router.push('/rides')} />
            <DataState query={joinedRides}>
              {joinedRides.data?.length ? (
                <View style={{ gap: 10 }}>
                  {joinedRides.data.slice(0, 3).map(req => (
                    <Card key={req._id} onPress={() => router.push('/feature/my-requests')}>
                      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                          <Txt size={16} weight="bold" lines={1}>
                            {req.ride ? `${req.ride.from} to ${req.ride.to}` : 'Ride unavailable'}
                          </Txt>
                          <Txt size={12} color={c.muted} lines={1}>
                            Driver: {req.ride?.driver?.fullname || req.driver?.fullname || 'Driver'}
                          </Txt>
                          <Txt size={12} color={c.muted}>
                            {req.ride?.date ? `${dateLabel(req.ride.date)} at ${req.ride.time}` : 'Date unavailable'}
                          </Txt>
                        </View>
                        <Badge status={req.status} />
                      </Row>
                    </Card>
                  ))}
                </View>
              ) : (
                <Empty title="No joined rides yet" body="Find a shared ride going your way and request a seat." action="Find a ride" onPress={() => router.push('/rides')} />
              )}
            </DataState>
          </View>
        }
        right={
          <View style={{ gap: 10 }}>
            <Section title="Rides you published" action="Publish a ride" onPress={() => router.push('/feature/offer-ride')} />
            {canPublishRide ? (
              <DataState query={offeredRides}>
                {offeredRides.data?.length ? (
                  <View style={{ gap: 10 }}>
                    {offeredRides.data.slice(0, 3).map(ride => (
                      <RideCard key={ride._id} ride={ride} />
                    ))}
                  </View>
                ) : (
                  <Empty title="You have not published a ride yet" body="Share your route when you have an approved booking and active membership." action="Publish a ride" onPress={() => router.push('/feature/offer-ride')} />
                )}
              </DataState>
            ) : (
              <Empty title="You have not published a ride yet" body="Publish a ride from your approved booking or collection." action="Publish a ride" onPress={() => router.push('/feature/offer-ride')} />
            )}
          </View>
        }
      />

      <SplitPane left={greetingBlock} right={promoBanner} leftFlex={1} rightFlex={1.1} minBreakpoint="expanded" />

      <ResponsiveGrid compact={2} medium={4} expanded={4}>
        <ServiceTile title="Rent a Bike" subtitle="Self-drive rental" icon="key" onPress={() => router.push('/rentals')} />
        <ServiceTile title="Book a Ride" subtitle="Bike taxi · coming soon" icon="navigation" onPress={() => router.push('/feature/instant-ride')} />
        <ServiceTile title="Share a Ride" subtitle="Travel & save" icon="users" onPress={() => router.push('/rides')} />
        <ServiceTile title="Subscription" subtitle="Explore future plans" icon="award" onPress={() => router.push('/feature/subscriptions')} />
      </ResponsiveGrid>
      {persona !== 'customer' && (
        <Button
          title={`Open ${persona === 'admin' ? 'Admin' : 'Bike Owner'} Dashboard`}
          variant="secondary"
          onPress={() => router.push(persona === 'admin' ? '/admin' : '/owner')}
        />
      )}

      <View style={{ gap: 14, marginTop: 6 }}>
        <View style={{ gap: 12 }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
            <Txt size={r.isCompact ? 21 : 28} weight="display">
              Popular Bikes & Scooters in {city.split(',')[0]}
            </Txt>
            <Pressable accessibilityRole="button" onPress={() => router.push('/rentals')}>
              <Txt size={13} weight="bold" color={c.primary}>See all bikes →</Txt>
            </Pressable>
          </Row>
          <Row style={{ flexWrap: 'wrap', gap: 8 }}>
            {SHOWCASE_PLANS.map(item => {
              const active = showcasePlan === item.key;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setShowcasePlan(item.key)}
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 9,
                    borderRadius: 10,
                    backgroundColor: active ? c.soft : c.card,
                    borderWidth: 1,
                    borderColor: active ? c.primary : c.line,
                  }}
                >
                  <Txt size={13} weight={active ? 'bold' : 'medium'} color={active ? c.deep : c.muted}>
                    {item.label}
                  </Txt>
                </Pressable>
              );
            })}
          </Row>
        </View>

        <DataState query={bikes} empty={!available.length}>
          {r.isCompact ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={compactCardWidth + 14}
              decelerationRate="fast"
              contentContainerStyle={{ gap: 14, paddingVertical: 4, paddingRight: 16 }}
            >
              {available.map(bike => (
                <View key={bike._id} style={{ width: available.length === 1 ? r.width - r.pagePadding * 2 : compactCardWidth }}>
                  <ShowcaseBikeCard bike={bike} plan={showcasePlan} />
                </View>
              ))}
            </ScrollView>
          ) : (
            <>
              <ResponsiveGrid compact={1} medium={2} expanded={3}>
                {visibleBikes.map(bike => <ShowcaseBikeCard key={bike._id} bike={bike} plan={showcasePlan} />)}
              </ResponsiveGrid>
              {totalPages > 1 && (
                <Row style={{ justifyContent: 'center', gap: 14, marginTop: 4 }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Previous bikes"
                    disabled={safePage <= 0}
                    onPress={() => setShowcasePage(p => Math.max(0, p - 1))}
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: c.line,
                      backgroundColor: c.card,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: safePage <= 0 ? 0.4 : 1,
                    }}
                  >
                    <Icon name="chevron-left" size={18} color={c.muted} />
                  </Pressable>
                  <Row style={{ gap: 6 }}>
                    {Array.from({ length: totalPages }, (_, index) => {
                      const active = index === safePage;
                      return (
                        <Pressable
                          key={index}
                          accessibilityRole="button"
                          accessibilityLabel={`Page ${index + 1}`}
                          onPress={() => setShowcasePage(index)}
                          style={{
                            width: active ? 20 : 7,
                            height: 7,
                            borderRadius: 4,
                            backgroundColor: active ? c.primary : c.line,
                          }}
                        />
                      );
                    })}
                  </Row>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Next bikes"
                    disabled={safePage >= totalPages - 1}
                    onPress={() => setShowcasePage(p => Math.min(totalPages - 1, p + 1))}
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      backgroundColor: c.primary,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: safePage >= totalPages - 1 ? 0.4 : 1,
                    }}
                  >
                    <Icon name="chevron-right" size={18} color={c.background} />
                  </Pressable>
                </Row>
              )}
            </>
          )}
        </DataState>
      </View>

      <Section title="Shared rides to book" action="See all" onPress={() => router.push('/rides')} />
      <DataState query={rides}>
        {ridesToBook.length ? (
          <ResponsiveGrid compact={1} medium={2} expanded={3}>
            {ridesToBook.map(ride => (
              <RideCard key={ride._id} ride={ride} onJoin={preview || joiningRide ? undefined : () => void joinRide(ride._id)} />
            ))}
          </ResponsiveGrid>
        ) : (
          <Empty title="No shared rides available" body="New User offers will appear here when they are published." action="Browse shared rides" onPress={() => router.push('/rides')} />
        )}
      </DataState>
      {rideMessage && <Notice warning={rideMessage.warning}>{rideMessage.text}</Notice>}
      {canPublishRide && (
        <Notice>Publishing requires an approved bike booking and an active User membership with credits.</Notice>
      )}
      <Card style={{ backgroundColor: c.soft, borderColor: c.soft }}>
        <Txt size={20} weight="bold">Your bike. A new opportunity.</Txt>
        <Txt size={15} color={c.muted}>Apply to list your bike and manage rental requests.</Txt>
        <Button title="Become a Bike Owner" variant="secondary" onPress={() => router.push('/feature/owner-application')} />
      </Card>
      {previewAllowed && <Button title="View dashboard designs" variant="ghost" onPress={() => router.push('/gallery')} />}
    </Page>
  );
}
