import { API_URL } from '@/services/api';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import type { Bike, Booking, Ride } from '@/types';
import { Badge, Button, Card, Icon, Row, Txt, useTheme } from './ui';
import { VehicleArt } from './VehicleArt';
import { GoogleRouteMap } from './GoogleRouteMap';
import { dateLabel, money } from '@/utils/format';
export function BikeCard({ bike }: { bike: Bike }) { const c = useTheme(); return <Card onPress={() => router.push(`/bike/${bike._id}`)} style={{ padding: 0, overflow: 'hidden' }}><View style={{ backgroundColor: c.soft, padding: 14 }}><Row style={{ justifyContent: 'space-between' }}><Badge status={bike.category === 'Electric' ? 'Electric' : 'City favourite'} /><Icon name="arrow-up-right" size={18} color={c.deep} /></Row>{bike.imageUrl ? <Image accessibilityLabel={bike.title} source={{ uri: bike.imageUrl.startsWith('/') ? API_URL + bike.imageUrl : bike.imageUrl }} style={{ height: 145, width: '100%', borderRadius: 10 }} resizeMode="cover" /> : <VehicleArt color={bike.category === 'Electric' ? '#64748B' : '#16A34A'} />}</View><View style={{ padding: 17, paddingTop: 3, gap: 9 }}><Row style={{ justifyContent: 'space-between' }}><Txt size={17} weight="bold" style={{ flex: 1 }}>{bike.title}</Txt><Txt size={11} color={c.muted}>{bike.category}</Txt></Row><Row><Icon name="map-pin" size={13} color={c.muted} /><Txt size={12} color={c.muted}>{bike.location}</Txt></Row><Row style={{ justifyContent: 'space-between' }}><Txt size={21} weight="bold">{money(bike.pricing.hourly)}<Txt size={12} color={c.muted}> / hour</Txt></Txt><View style={{ backgroundColor: c.soft, borderRadius: 10, padding: 9 }}><Icon name="arrow-right" color={c.deep} size={17} /></View></Row></View></Card>; }
export function RideCard({ ride, onJoin }: { ride: Ride; onJoin?: () => void }) {
  const c = useTheme();
  const [showRoute, setShowRoute] = useState(false);
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}><Badge status="open" /><Txt size={11} color={c.muted}>{dateLabel(ride.date)} · {ride.time}</Txt></Row>
      <Row>
        <View style={{ alignItems: 'center', gap: 3 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, borderWidth: 2, borderColor: c.primary }} />
          <View style={{ height: 22, borderLeftWidth: 1, borderColor: c.muted, borderStyle: 'dashed' }} />
          <Icon name="map-pin" size={12} color={c.deep} />
        </View>
        <View style={{ flex: 1, gap: 15 }}><Txt weight="semibold">{ride.from}</Txt><Txt weight="semibold">{ride.to}</Txt></View>
        <View><Txt size={23} weight="bold" color={c.deep}>{money(ride.pricePerSeat)}</Txt><Txt size={10} color={c.muted}>per passenger</Txt></View>
      </Row>
      {ride.route
        ? <>
          <Button title={showRoute ? 'Hide Google Maps route' : 'View Google Maps route'} variant="secondary" icon="map" onPress={() => setShowRoute(!showRoute)} />
          {showRoute && <GoogleRouteMap route={ride.route} from={ride.from} to={ride.to} />}
        </>
        : <Txt size={11} color={c.muted}>Map preview unavailable for this ride.</Txt>}
      <Row style={{ justifyContent: 'space-between', paddingTop: 10, borderTopWidth: 1, borderColor: c.line }}>
        <Row>
          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="user" color={c.deep} size={17} /></View>
          <View><Txt size={12} weight="semibold">{ride.driver?.fullname || 'Driver unavailable'}</Txt><Txt size={10} color={c.muted}>{ride.bikeDetails.model} · {ride.seatsAvailable} seat</Txt></View>
        </Row>
        {onJoin && <Pressable accessibilityRole="button" onPress={onJoin} style={{ padding: 9, backgroundColor: c.deep, borderRadius: 10 }}><Icon name="arrow-right" color={c.background} size={17} /></Pressable>}
      </Row>
    </Card>
  );
}
export function BookingCard({ booking }: { booking: Booking }) { const c = useTheme(); return <Card onPress={() => router.push(`/booking/${booking._id}`)}><Row style={{ justifyContent: 'space-between' }}><Txt size={10} color={c.muted}>#{booking._id.slice(-8).toUpperCase()}</Txt><Badge status={booking.status} /></Row><Row><View style={{ width: 100, backgroundColor: c.soft, borderRadius: 12 }}><VehicleArt compact /></View><View style={{ flex: 1, gap: 5 }}><Txt size={16} weight="bold">{booking.bikeTitle || booking.bike?.title || 'Bike unavailable'}</Txt><Txt size={12} color={c.muted}>{booking.duration} × {booking.pricingType} plan</Txt><Txt size={17} weight="bold">{money(booking.totalPrice)}</Txt></View><Icon name="chevron-right" color={c.muted} size={18} /></Row></Card>; }
export function FeatureTile({ title, subtitle, icon, onPress, dark }: { title: string; subtitle: string; icon: React.ComponentProps<typeof Icon>['name']; onPress: () => void; dark?: boolean }) { const c = useTheme(); return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ width: '48%', flexGrow: 1, minHeight: 135, padding: 17, borderRadius: 20, backgroundColor: dark ? '#14532D' : c.card, borderWidth: 1, borderColor: dark ? '#14532D' : c.line, gap: 8, opacity: pressed ? 0.7 : 1 })}><Row style={{ justifyContent: 'space-between' }}><View style={{ padding: 8, borderRadius: 10, backgroundColor: dark ? '#FFFFFF18' : c.soft }}><Icon name={icon} color={dark ? '#86EFAC' : c.deep} size={20} /></View><Icon name="arrow-up-right" size={15} color={dark ? '#86EFAC' : c.muted} /></Row><Txt size={15} weight="bold" color={dark ? '#FFF' : c.ink}>{title}</Txt><Txt size={10} color={dark ? '#BBF7D0' : c.muted}>{subtitle}</Txt></Pressable>; }
export function Unavailable({ title = 'Not connected yet', body }: { title?: string; body: string }) { const c = useTheme(); return <Card><Row><Icon name="lock" color={c.warning} /><Txt weight="bold">{title}</Txt></Row><Txt size={12} color={c.muted}>{body}</Txt><Button title="Available after service configuration" disabled variant="secondary" /></Card>; }
