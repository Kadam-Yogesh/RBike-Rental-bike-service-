import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Page, Card, Txt, Row, Badge, DataState, Button, Notice, Divider, useTheme } from '@/components/ui';
import { VehicleArt } from '@/components/VehicleArt';
import { Unavailable } from '@/components/domain';
import { useData } from '@/hooks/useData';
import { api, errorMessage } from '@/services/api';
import { openRazorpayCheckout } from '@/services/razorpay';
import { useSession } from '@/store/session';
import { useQueryClient } from '@tanstack/react-query';
import { dateLabel, money } from '@/utils/format';
export default function BookingDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, preview } = useSession();
  const c = useTheme();
  const cache = useQueryClient();
  const [paymentMessage, setPaymentMessage] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const [paying, setPaying] = useState(false);
  const query = useData(`booking-${id}`, () => api.booking(id), Boolean(user || preview));

  async function pay() {
    if (!user || !query.data || preview) return;
    setPaying(true);
    setPaymentMessage('');
    setPaymentError('');
    try {
      const order = await api.createPaymentOrder(id);
      if (order.status === 'captured') {
        await cache.invalidateQueries();
        setPaymentMessage('This booking is already paid.');
        return;
      }
      if (order.status === 'authorized') {
        setPaymentMessage('Payment is awaiting capture. Check the payment status shortly.');
        return;
      }
      if (!order.orderId) throw new Error('Razorpay did not return a payment order.');

      const checkout = await openRazorpayCheckout({
        key: order.keyId,
        amount: String(order.amount),
        currency: order.currency,
        name: 'RBiKe',
        description: `Rental booking ${id.slice(-8).toUpperCase()}`,
        order_id: order.orderId,
        prefill: {
          name: user.fullname,
          email: user.email,
          contact: user.phone || ''
        },
        theme: { color: c.primary }
      });
      const result = await api.verifyPayment(checkout);
      await cache.invalidateQueries();
      if (result.status === 'captured') {
        setPaymentMessage('Payment captured and verified.');
      } else if (result.status === 'failed') {
        setPaymentError('Payment failed. You can try again.');
      } else {
        setPaymentMessage('Payment is awaiting capture. Check the payment status shortly.');
      }
    } catch (error) {
      setPaymentError(errorMessage(error));
    } finally {
      setPaying(false);
    }
  }

  async function checkPayment() {
    setPaying(true);
    setPaymentMessage('');
    setPaymentError('');
    try {
      const status = await api.bookingPayment(id);
      if (status.paymentStatus === 'paid') {
        await cache.invalidateQueries();
        setPaymentMessage('Payment captured and verified.');
      } else if (status.payment?.status === 'authorized') {
        setPaymentMessage('Payment is awaiting capture.');
      } else {
        setPaymentMessage('There is no captured payment for this booking yet.');
      }
    } catch (error) {
      setPaymentError(errorMessage(error));
    } finally {
      setPaying(false);
    }
  }

  return (
    <Page title="Booking details">
      {!user && !preview
        ? <Button title="Sign in to view booking" onPress={() => router.push('/auth')} />
        : <DataState query={query}>
          {query.data && <>
            <Card>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt size={11} color={c.muted}>#{id.slice(-8).toUpperCase()}</Txt>
                <Badge status={query.data.status} />
              </Row>
              <View style={{ backgroundColor: c.soft, borderRadius: 15 }}><VehicleArt /></View>
              <Txt size={23} weight="bold">{query.data.bikeTitle || query.data.bike?.title || 'Rental booking'}</Txt>
              <Txt color={c.muted}>{query.data.bike?.location || 'Pickup details from owner'}</Txt>
              <Divider />
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt color={c.muted}>Rental plan</Txt>
                <Txt weight="semibold">{query.data.duration} × {query.data.pricingType}</Txt>
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt color={c.muted}>Requested on</Txt>
                <Txt size={12}>{dateLabel(query.data.bookingDate)}</Txt>
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt weight="bold">Rental amount</Txt>
                <Txt size={25} weight="bold" color={c.deep}>{money(query.data.totalPrice)}</Txt>
              </Row>
              {Boolean(query.data.discountAmount) && <Row style={{ justifyContent: 'space-between' }}><Txt>Membership savings ({query.data.discountPercent}%)</Txt><Txt weight="bold">{money(query.data.discountAmount!)}</Txt></Row>}
            </Card>
            {query.data.status === 'approved' && query.data.paymentStatus !== 'paid' && !preview
              ? <>
                <Button title="Pay securely with Razorpay" icon="lock" busy={paying} onPress={() => void pay()} />
                <Button title="Check payment status" variant="secondary" disabled={paying} onPress={() => void checkPayment()} />
              </>
              : null}
            {query.data.paymentStatus === 'paid' && <Notice>Payment has been captured for this booking.</Notice>}
            {paymentError ? <Notice warning>{paymentError}</Notice> : null}
            {paymentMessage ? <Notice>{paymentMessage}</Notice> : null}
            {query.data.status === 'pending' && query.data.paymentStatus !== 'paid' && !preview && <Button title="Cancel pending booking" variant="danger" busy={paying} onPress={async () => { setPaying(true); try { await api.cancelBooking(id); setPaymentMessage('Booking cancelled.'); await cache.invalidateQueries(); } catch (error) { setPaymentError(errorMessage(error)); } finally { setPaying(false); } }} />}
            <Notice>
              {query.data.status === 'approved'
                ? 'Your rental request has been approved. Payment is confirmed only after Razorpay verification.'
                : 'The booking must be approved by an administrator before you can pay.'}
            </Notice>
            <Unavailable title="Handover & return" body="Rental start OTP and return inspection are not enabled. Cancellation is available for pending unpaid bookings; contact the owner about approved or paid rentals." />
            <Button title="View agreement instructions" variant="secondary" onPress={() => router.push('/feature/agreement')} />
            <Button title="Get help with this booking" variant="ghost" onPress={() => router.push('/feature/support')} />
          </>}
        </DataState>}
    </Page>
  );
}
