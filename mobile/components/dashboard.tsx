import { API_URL } from '@/services/api';
import { Pressable, View, Image } from 'react-native';
import { router } from 'expo-router';
import { Card, Icon, Row, Txt, useTheme, type IconName } from './ui';
import { VehicleArt } from './VehicleArt';
import { useResponsive } from '@/hooks/useResponsive';
import { useSession } from '@/store/session';
import { money } from '@/utils/format';
import type { Bike } from '@/types';

export function DashboardHeader({ role = '', subtitle }: { role?: string; subtitle?: string }) {
  const c = useTheme();
  const user = useSession(s => s.user);
  const r = useResponsive();
  return (
    <View style={{ gap: 6 }}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Row style={{ gap: 8, flex: 1, minWidth: 0 }}>
          <Txt size={r.isVerySmall ? 26 : 30} weight="display" color={c.deep} style={{ fontStyle: 'italic' }}>
            RBiKe
          </Txt>
          {role ? <Txt size={r.isVerySmall ? 20 : 25} weight="bold">{role}</Txt> : null}
        </Row>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Your profile"
          onPress={() => router.push('/profile')}
          style={{
            height: 42,
            width: 42,
            borderRadius: 21,
            backgroundColor: c.soft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Txt weight="bold" color={c.deep}>{user?.fullname.charAt(0).toUpperCase() || 'R'}</Txt>
        </Pressable>
      </Row>
      {subtitle && <Txt size={r.isCompact ? 15 : 16} color={c.muted}>{subtitle}</Txt>}
    </View>
  );
}

export function DashboardMetric({ title, value, icon, onPress }: { title: string; value: number; icon: IconName; onPress?: () => void }) {
  const c = useTheme();
  const content = (
    <Row style={{ alignItems: 'flex-start' }}>
      <Icon name={icon} size={26} color={c.primary} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt size={13} weight="semibold">{title}</Txt>
        <Txt size={28} weight="bold">{value.toLocaleString('en-IN')}</Txt>
      </View>
    </Row>
  );
  const style = {
    width: '100%' as const,
    flex: 1,
    minWidth: 0,
    backgroundColor: c.soft,
    borderRadius: 18,
    padding: 18,
    minHeight: 108,
    justifyContent: 'center' as const,
  };
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}: ${value}`} onPress={onPress} style={style}>
      {content}
    </Pressable>
  ) : (
    <View style={style}>{content}</View>
  );
}

export function ServiceTile({ title, subtitle, icon, onPress }: { title: string; subtitle: string; icon: IconName; onPress: () => void }) {
  const c = useTheme();
  const r = useResponsive();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        width: '100%',
        flex: 1,
        minWidth: 0,
        padding: r.isVerySmall ? 14 : 18,
        minHeight: 122,
        backgroundColor: c.soft,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={28} color={c.primary} />
      <Txt size={r.isVerySmall ? 15 : 17} weight="bold" style={{ textAlign: 'center' }}>{title}</Txt>
      <Txt size={13} color={c.muted} style={{ textAlign: 'center' }}>{subtitle}</Txt>
    </Pressable>
  );
}

export function BikeListRow({ bike }: { bike: Bike }) {
  const c = useTheme();
  const r = useResponsive();
  const thumbWidth = r.isVerySmall ? 84 : 105;
  return (
    <Card onPress={() => router.push(`/bike/${bike._id}`)} style={{ padding: 12, borderRadius: 18, flex: 1 }}>
      <Row>
        <View style={{ width: thumbWidth }}>
          {bike.imageUrl ? (
            <Image
              source={{ uri: bike.imageUrl.startsWith('/') ? API_URL + bike.imageUrl : bike.imageUrl }}
              accessibilityLabel={bike.title}
              style={{ height: 82, width: thumbWidth, borderRadius: 12 }}
              resizeMode="contain"
            />
          ) : (
            <VehicleArt compact />
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Txt size={16} weight="bold" lines={1}>{bike.title}</Txt>
          <Txt size={14} color={c.muted} lines={1}>{bike.location}</Txt>
          <Txt size={18} weight="bold" color={c.deep}>
            {money(bike.pricing.daily)}
            <Txt size={14} color={c.muted}> / day</Txt>
          </Txt>
        </View>
        <Icon name="chevron-right" size={20} />
      </Row>
    </Card>
  );
}

const PLAN_UNITS = { hourly: 'hour', daily: 'day', weekly: 'week', monthly: 'month' } as const;

export function ShowcaseBikeCard({
  bike,
  plan,
}: {
  bike: Bike;
  plan: 'hourly' | 'daily' | 'weekly' | 'monthly';
}) {
  const c = useTheme();
  const rate = bike.pricing[plan] || bike.pricing.daily;
  const unit = PLAN_UNITS[plan];
  return (
    <Card
      onPress={() => router.push(`/bike/${bike._id}`)}
      style={{ padding: 0, borderRadius: 18, overflow: 'hidden', flex: 1, justifyContent: 'space-between' }}
    >
      <View style={{ paddingTop: 22, paddingHorizontal: 14, paddingBottom: 8, backgroundColor: c.card, position: 'relative', alignItems: 'center' }}>
        <View
          style={{
            position: 'absolute',
            top: 12,
            right: 0,
            backgroundColor: '#F6ECCD',
            paddingHorizontal: 12,
            paddingVertical: 4,
            borderTopLeftRadius: 999,
            borderBottomLeftRadius: 999,
          }}
        >
          <Txt size={10} weight="bold" color="#6E510B">{bike.category || 'Bike'}</Txt>
        </View>
        {bike.imageUrl ? (
          <Image
            source={{ uri: bike.imageUrl.startsWith('/') ? API_URL + bike.imageUrl : bike.imageUrl }}
            accessibilityLabel={bike.title}
            style={{ height: 132, width: '100%', borderRadius: 10 }}
            resizeMode="contain"
          />
        ) : (
          <VehicleArt color={c.primary} />
        )}
      </View>
      <View style={{ padding: 16, paddingTop: 6, gap: 4, flex: 1, justifyContent: 'space-between' }}>
        <View style={{ gap: 2 }}>
          <Txt size={16} weight="bold" lines={1}>{bike.title}</Txt>
          <Txt size={12} color={c.muted} lines={1}>{bike.location}</Txt>
        </View>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10, gap: 8 }}>
          <View style={{ minWidth: 0, flex: 1 }}>
            <Txt size={10} color={c.muted}>Starts From</Txt>
            <Txt size={16} weight="bold" color={c.primary} lines={1}>
              {money(rate)}/{unit}
            </Txt>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Book ${bike.title}`}
            onPress={() => router.push(`/bike/${bike._id}`)}
            style={({ pressed }) => ({
              backgroundColor: c.primary,
              paddingHorizontal: 14,
              paddingVertical: 10,
              borderRadius: 9,
              minHeight: 38,
              justifyContent: 'center',
              alignItems: 'center',
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Txt size={12} weight="bold" color={c.background}>Book Now</Txt>
          </Pressable>
        </Row>
      </View>
    </Card>
  );
}
