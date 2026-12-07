import { API_URL } from '@/services/api';
import { useState } from 'react';
import { Image, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Page, Txt, Row, Card, Badge, DataState, Chips, Field, Button, Icon, Notice, useTheme, Empty, SplitPane, ResponsiveGrid } from '@/components/ui';
import { VehicleArt } from '@/components/VehicleArt';
import { useResponsive } from '@/hooks/useResponsive';
import { api } from '@/services/api';
import { useData } from '@/hooks/useData';
import { money, resolveBikeImageUri, validateDuration } from '@/utils/format';

export default function BikeDetails() {
  const { id, plan: initialPlan, duration: initialDuration } = useLocalSearchParams<{ id: string; plan?: string; duration?: string }>();
  const c = useTheme();
  const r = useResponsive();
  const query = useData('bikes', api.bikes);
  const bike = query.data?.find(b => b._id === id);
  const validInitialPlan = initialPlan === 'hourly' || initialPlan === 'daily' || initialPlan === 'weekly' || initialPlan === 'monthly' ? initialPlan : 'daily';
  const [plan, setPlan] = useState<'hourly' | 'daily' | 'weekly' | 'monthly'>(validInitialPlan);
  const [duration, setDuration] = useState(initialDuration && /^\d+$/.test(initialDuration) ? initialDuration : '1');
  const [error, setError] = useState('');
  const imageUri = resolveBikeImageUri(bike?.imageUrl, API_URL);

  return (
    <Page title="Your next ride" subtitle="BIKE DETAILS">
      <DataState query={query}>
        {!bike ? (
          <Empty title="Bike unavailable" body="This listing may have been removed or is awaiting approval." />
        ) : (
          <SplitPane
            leftFlex={1.2}
            rightFlex={1}
            minBreakpoint="expanded"
            left={
              <>
                <View style={{ backgroundColor: c.soft, borderRadius: 24, padding: 20 }}>
                  {imageUri ? (
                    <Image
                      source={{ uri: imageUri }}
                      accessibilityLabel={bike.title}
                      style={{ height: r.isCompact ? 220 : 280, width: '100%', borderRadius: 15 }}
                      resizeMode="cover"
                    />
                  ) : (
                    <VehicleArt />
                  )}
                </View>
                <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <Badge status={bike.category} />
                  <Badge status={bike.isAvailable ? 'available' : 'unavailable'} />
                </Row>
                <Txt size={r.isCompact ? 28 : 34} weight="display">{bike.title}</Txt>
                <Row>
                  <Icon name="map-pin" size={15} color={c.deep} />
                  <Txt color={c.muted}>{bike.location}</Txt>
                </Row>
                {[bike.specs?.feature1, bike.specs?.feature2].filter(Boolean).length > 0 && (
                  <ResponsiveGrid compact={1} medium={2} expanded={2}>
                    {[bike.specs?.feature1, bike.specs?.feature2].filter(Boolean).map(text => (
                      <Card key={text} style={{ flex: 1 }}>
                        <Txt size={12}>{text}</Txt>
                      </Card>
                    ))}
                  </ResponsiveGrid>
                )}
                <Card>
                  <Txt size={18} weight="bold">About this bike</Txt>
                  <Txt>{bike.details?.description || `${bike.model} available for rental at ${bike.location}.`}</Txt>
                  {bike.details?.year ? <Txt>Model year: {bike.details.year}</Txt> : null}
                  {bike.details?.odometer !== undefined ? <Txt>Odometer: {bike.details.odometer.toLocaleString()} km</Txt> : null}
                  {bike.pickup?.hours ? <Txt>Pickup hours: {bike.pickup.hours}</Txt> : null}
                  {bike.rentalPolicy?.deposit !== undefined ? <Txt>Security deposit: {money(bike.rentalPolicy.deposit)}</Txt> : null}
                  {bike.rentalPolicy?.kilometres !== undefined ? <Txt>Included distance: {bike.rentalPolicy.kilometres} km</Txt> : null}
                  {bike.rentalPolicy?.extraKm !== undefined ? <Txt>Extra distance: {money(bike.rentalPolicy.extraKm)} / km</Txt> : null}
                  {bike.rentalPolicy?.lateCharge !== undefined ? <Txt>Late return charge: {money(bike.rentalPolicy.lateCharge)}</Txt> : null}
                </Card>
              </>
            }
            right={
              <>
                <Card>
                  <Txt size={18} weight="bold">Make it your kind of day</Txt>
                  <Chips values={['hourly', 'daily', 'weekly', 'monthly'] as const} value={plan} onChange={setPlan} />
                  <Field label="Duration (whole plan units)" value={duration} onChangeText={setDuration} keyboardType="number-pad" />
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Txt color={c.muted}>Estimated rental amount</Txt>
                    <Txt size={25} weight="bold" color={c.deep}>{money(bike.pricing[plan] * (Number(duration) || 0))}</Txt>
                  </Row>
                  <Txt size={11} color={c.muted}>{money(bike.pricing[plan])} per {plan} unit. Final price calculated by the server.</Txt>
                </Card>
                <Card>
                  <Txt weight="bold">Before you book</Txt>
                  <Txt size={12} color={c.muted}>
                    A driving licence and Aadhaar image are required by the current rental process. The owner confirms handover, helmet availability, deposit and fuel policy.
                  </Txt>
                  <Button title="Read renter terms" variant="ghost" onPress={() => router.push('/feature/terms')} />
                </Card>
                {Boolean(error) && <Notice warning>{error}</Notice>}
                <Button
                  title="Continue to booking"
                  icon="arrow-right"
                  onPress={() => {
                    try {
                      validateDuration(duration);
                      router.push({ pathname: '/checkout', params: { bikeId: bike._id, plan, duration } });
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                />
              </>
            }
          />
        )}
      </DataState>
    </Page>
  );
}
