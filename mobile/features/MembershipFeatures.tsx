import { useState } from 'react';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, Button, Notice, Txt, Row, Badge, Chips, Field, DataState, ResponsiveGrid } from '@/components/ui';
import { useSession } from '@/store/session';
import { client, api, errorMessage } from '@/services/api';
import { openRazorpayCheckout } from '@/services/razorpay';
import { dateLabel, money } from '@/utils/format';

interface Plan { _id: string; name: string; audience: 'rider' | 'passenger'; period: 'monthly' | 'yearly'; price: number; rideLimit: number; discountPercent: number; enabled: boolean }
interface Membership extends Plan { planId: string; status: string; expiresAt?: string; ridesRemaining: number }
interface Catalog { plans: Plan[]; paymentConfigured: boolean; paymentMode?: 'test' | 'live' | 'unconfigured' }

export function Subscriptions({ detail: _detail = false }: { detail?: boolean }) {
  const { user, preview } = useSession(); const cache = useQueryClient();
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const catalog = useQuery({ queryKey: ['membership-plans'], queryFn: async () => (await client.get<Catalog>('/api/subscriptions/plans')).data, enabled: !preview });
  const mine = useQuery({ queryKey: ['memberships', user?._id], queryFn: async () => (await client.get<Membership[]>('/api/subscriptions/mine')).data, enabled: Boolean(user && !preview), refetchInterval: 15000 });
  async function purchase(plan: Plan) {
    if (!user) { router.push('/auth'); return; }
    setBusy(true); setMessage('');
    try {
      const { data: order } = await client.post<{ keyId: string; amount: number; currency: string; orderId: string; name: string; status: string }>('/api/subscriptions/checkout', { planId: plan._id });
      if (order.status === 'captured') {
        await cache.invalidateQueries();
        setMessage('Payment verified. Your membership is active.');
        return;
      }
      if (order.status === 'authorized') {
        setMessage('Payment is awaiting capture. Check again shortly.');
        return;
      }
      const result = await openRazorpayCheckout({ key: order.keyId, amount: String(order.amount), currency: order.currency, name: 'RBiKe', description: order.name, order_id: order.orderId, prefill: { name: user.fullname, email: user.email, contact: user.phone || '' }, theme: { color: '#F15A29' } });
      const verified = await api.verifyPayment(result);
      setMessage(verified.status === 'captured' ? 'Payment verified. Your membership is active.' : verified.status === 'failed' ? 'Payment failed. You can resume checkout.' : 'Payment is awaiting capture. Check again shortly.');
      await cache.invalidateQueries();
    } catch (error) { setMessage(errorMessage(error)); }
    finally { setBusy(false); await mine.refetch(); }
  }
  if (preview) return <Notice>Sign in to view current membership plans and purchase securely.</Notice>;
  return <>
    <Notice>Prepaid monthly and yearly memberships. Renew manually after expiry; no automatic charges. You can hold a User plan and a passenger plan together.</Notice>
    {message ? <Notice>{message}</Notice> : null}
    {mine.isError && <Notice warning>{errorMessage(mine.error)}</Notice>}
    <ResponsiveGrid compact={1} medium={2} expanded={2}>
      {mine.data?.filter(sub => sub.status === 'active').map(sub => <Card key={sub._id} style={{ flex: 1 }}><Badge status="Active" /><Txt size={22} weight="bold">{displayPlanName(sub.name)}</Txt><Txt>Expires {dateLabel(sub.expiresAt!)}</Txt><Txt>{sub.audience === 'rider' ? `${sub.ridesRemaining} of ${sub.rideLimit} publishing credits remaining` : `${sub.discountPercent}% off new bookings and shared ride requests`}</Txt></Card>)}
    </ResponsiveGrid>
    {catalog.data && !catalog.data.paymentConfigured && <Notice warning>Razorpay checkout is disabled because the connected backend has no configured keys. Configure PAYMENT_PROVIDER, RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the backend, then restart or redeploy it.</Notice>}
    {catalog.data?.paymentConfigured && catalog.data.paymentMode === 'test' && <Notice>Razorpay Test Mode is enabled. Test payments will not charge real money.</Notice>}
    {catalog.data?.paymentConfigured && catalog.data.paymentMode === 'live' && <Notice>Razorpay Live Mode is enabled.</Notice>}
    <DataState query={catalog}>
      <ResponsiveGrid compact={1} medium={2} expanded={4}>
        {catalog.data?.plans.filter(plan => plan.enabled !== false).map(plan => {
          const active = mine.data?.some(sub => sub.audience === plan.audience && sub.status === 'active');
          const pending = mine.data?.find(sub => sub.audience === plan.audience && sub.status === 'pending');
          return <Card key={plan._id} style={{ flex: 1, justifyContent: 'space-between' }}>
            <Txt size={22} weight="bold">{displayPlanName(plan.name)}</Txt>
            <Txt size={32} weight="display">{money(plan.price)}</Txt>
            <Txt>One payment per {plan.period === 'monthly' ? 'month' : 'year'}</Txt>
            <Txt style={{ flex: 1 }}>{plan.audience === 'rider' ? `${plan.rideLimit} rides to publish and advertise during this membership term. Users need an approved bike booking; Bike Owners can publish from an approved bike in their collection.` : `${plan.discountPercent}% off new rental bookings and shared ride requests. Discounts are calculated automatically.`}</Txt>
            <Button title={active ? 'Membership active' : !catalog.data?.paymentConfigured ? 'Payments unavailable' : pending?.planId === plan._id ? 'Resume payment' : user ? 'Pay with Razorpay' : 'Sign in to pay'} busy={busy} disabled={busy || Boolean(active) || Boolean(pending && pending.planId !== plan._id) || !catalog.data?.paymentConfigured || Boolean(user && (mine.isPending || mine.isError))} onPress={() => void purchase(plan)} />
          </Card>;
        })}
      </ResponsiveGrid>
    </DataState>
    <Notice>Publishing credits apply across the entire membership term and expire with it. Discounts are saved at booking time. Existing bookings retain their original price.</Notice>
    {mine.data?.length ? <Card><Txt size={20} weight="bold">Membership history</Txt>{mine.data.map(sub => <Row key={sub._id}><Txt style={{ flex: 1 }}>{sub.name}</Txt><Badge status={sub.status} /></Row>)}</Card> : null}
  </>;
}

function PlanEditor({ plan }: { plan: Plan }) {
  const cache = useQueryClient(); const [name, setName] = useState(plan.name); const [price, setPrice] = useState(String(plan.price));
  const [limit, setLimit] = useState(String(plan.rideLimit)); const [discount, setDiscount] = useState(String(plan.discountPercent));
  const [enabled, setEnabled] = useState(plan.enabled ? 'Enabled' : 'Disabled'); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  async function save() {
    setBusy(true); setMessage('');
    try { await client.put(`/api/subscriptions/admin/plans/${plan._id}`, { name, price: Number(price), rideLimit: Number(limit), discountPercent: Number(discount), enabled: enabled === 'Enabled' }); setMessage('Saved. Existing purchases retain their benefits.'); await cache.invalidateQueries({ queryKey: ['membership-plans'] }); }
    catch (error) { setMessage(errorMessage(error)); } finally { setBusy(false); }
  }
  return <Card style={{ flex: 1 }}><Txt size={20} weight="bold">{plan.audience === 'rider' ? 'User' : 'Passenger'} / {plan.period}</Txt><Field label="Plan name" value={name} onChangeText={setName} /><Field label="Price (INR)" keyboardType="numeric" value={price} onChangeText={setPrice} />{plan.audience === 'rider' ? <Field label="Publishing allowance per membership term" keyboardType="numeric" value={limit} onChangeText={setLimit} /> : <Field label="Booking discount (%)" keyboardType="numeric" value={discount} onChangeText={setDiscount} />}<Chips values={['Enabled', 'Disabled']} value={enabled} onChange={setEnabled} />{message ? <Notice>{message}</Notice> : null}<Button title="Save plan" busy={busy} onPress={() => void save()} /></Card>;
}
function displayPlanName(name: string) { return name.replace(/\bRider\b/gi, 'User').replace(/\bPartner\b/gi, 'Bike Owner'); }
export function AdminSubscriptions() {
  const { user, preview } = useSession();
  const query = useQuery({ queryKey: ['membership-plans', 'admin'], queryFn: async () => (await client.get<Catalog>('/api/subscriptions/admin/plans')).data, enabled: Boolean(user?.role === 'admin' && !preview) });
  if (user?.role !== 'admin' || preview) return <Notice>Sign in as an administrator to manage memberships.</Notice>;
  return <><Notice>Plan changes apply to future purchases. Active memberships and pending purchases keep their original price and benefits.</Notice><DataState query={query}><ResponsiveGrid compact={1} medium={2} expanded={2}>{query.data?.plans.map(plan => <PlanEditor key={plan._id} plan={plan} />)}</ResponsiveGrid></DataState></>;
}
