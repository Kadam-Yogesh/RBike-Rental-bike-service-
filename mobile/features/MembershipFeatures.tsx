import { useState } from 'react';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, Button, Notice, Txt, Row, Badge, Chips, Field, DataState } from '@/components/ui';
import { useSession } from '@/store/session';
import { client, api, errorMessage } from '@/services/api';
import { openRazorpayCheckout } from '@/services/razorpay';
import { dateLabel, money } from '@/utils/format';

interface Plan { _id: string; name: string; audience: 'rider' | 'passenger'; period: 'monthly' | 'yearly'; price: number; rideLimit: number; discountPercent: number; enabled: boolean }
interface Membership extends Plan { planId: string; status: string; expiresAt?: string; ridesRemaining: number }
interface Catalog { plans: Plan[]; paymentConfigured: boolean }

export function Subscriptions({ detail: _detail = false }: { detail?: boolean }) {
  const { user, preview } = useSession(); const cache = useQueryClient();
  const [audience, setAudience] = useState('Rider'); const [period, setPeriod] = useState('Monthly');
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const catalog = useQuery({ queryKey: ['membership-plans'], queryFn: async () => (await client.get<Catalog>('/api/subscriptions/plans')).data, enabled: !preview });
  const mine = useQuery({ queryKey: ['memberships', user?._id], queryFn: async () => (await client.get<Membership[]>('/api/subscriptions/mine')).data, enabled: Boolean(user && !preview), refetchInterval: 15000 });
  async function purchase(plan: Plan) {
    if (!user) { router.push('/auth'); return; }
    setBusy(true); setMessage('');
    try {
      const { data: order } = await client.post<{ keyId: string; amount: number; currency: string; orderId: string; name: string }>('/api/subscriptions/checkout', { planId: plan._id });
      const result = await openRazorpayCheckout({ key: order.keyId, amount: String(order.amount), currency: order.currency, name: 'RBiKe', description: order.name, order_id: order.orderId, prefill: { name: user.fullname, email: user.email, contact: user.phone || '' }, theme: { color: '#F15A29' } });
      const verified = await api.verifyPayment(result);
      setMessage(verified.status === 'captured' ? 'Payment verified. Your membership is active.' : 'Payment is awaiting capture. Your membership will update after confirmation.');
      await cache.invalidateQueries();
    } catch (error) { setMessage(errorMessage(error)); }
    finally { setBusy(false); await mine.refetch(); }
  }
  if (preview) return <Notice>Sign in to view current membership plans and purchase securely.</Notice>;
  return <>
    <Notice>Prepaid monthly and yearly memberships. Renew manually after expiry; no automatic charges. You can hold a rider plan and a passenger plan together.</Notice>
    {message ? <Notice>{message}</Notice> : null}
    {mine.isError && <Notice warning>{errorMessage(mine.error)}</Notice>}
    {mine.data?.filter(sub => sub.status === 'active').map(sub => <Card key={sub._id}><Badge status="Active" /><Txt size={22} weight="bold">{sub.name}</Txt><Txt>Expires {dateLabel(sub.expiresAt!)}</Txt><Txt>{sub.audience === 'rider' ? `${sub.ridesRemaining} of ${sub.rideLimit} publishing credits remaining` : `${sub.discountPercent}% off new bookings and shared ride requests`}</Txt></Card>)}
    <Chips values={['Rider', 'Passenger']} value={audience} onChange={setAudience} />
    <Chips values={['Monthly', 'Yearly']} value={period} onChange={setPeriod} />
    {catalog.data && !catalog.data.paymentConfigured && <Notice>Plans are ready to review. Checkout opens once the payment gateway is configured.</Notice>}
    <DataState query={catalog}>
      {catalog.data?.plans.filter(plan => plan.audience === audience.toLowerCase() && plan.period === period.toLowerCase()).map(plan => {
        const active = mine.data?.some(sub => sub.audience === plan.audience && sub.status === 'active');
        const pending = mine.data?.find(sub => sub.audience === plan.audience && sub.status === 'pending');
        return <Card key={plan._id}><Txt size={24} weight="bold">{plan.name}</Txt><Txt size={36} weight="display">{money(plan.price)}</Txt><Txt>One payment per {plan.period === 'monthly' ? 'month' : 'year'}</Txt><Txt>{plan.audience === 'rider' ? `${plan.rideLimit} rides to publish and advertise during this membership term. An approved bike rental is required.` : `${plan.discountPercent}% off new rental bookings and shared ride requests. Discounts are calculated automatically.`}</Txt><Button title={active ? 'Membership active' : pending?.planId === plan._id ? 'Resume checkout' : user ? 'Subscribe securely' : 'Sign in to subscribe'} busy={busy} disabled={busy || Boolean(active) || Boolean(pending && pending.planId !== plan._id) || !catalog.data?.paymentConfigured || Boolean(user && (mine.isPending || mine.isError))} onPress={() => void purchase(plan)} /></Card>;
      })}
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
  return <Card><Txt size={20} weight="bold">{plan.audience} / {plan.period}</Txt><Field label="Plan name" value={name} onChangeText={setName} /><Field label="Price (INR)" keyboardType="numeric" value={price} onChangeText={setPrice} />{plan.audience === 'rider' ? <Field label="Publishing allowance per membership term" keyboardType="numeric" value={limit} onChangeText={setLimit} /> : <Field label="Booking discount (%)" keyboardType="numeric" value={discount} onChangeText={setDiscount} />}<Chips values={['Enabled', 'Disabled']} value={enabled} onChange={setEnabled} />{message ? <Notice>{message}</Notice> : null}<Button title="Save plan" busy={busy} onPress={() => void save()} /></Card>;
}
export function AdminSubscriptions() {
  const { user, preview } = useSession();
  const query = useQuery({ queryKey: ['membership-plans', 'admin'], queryFn: async () => (await client.get<Catalog>('/api/subscriptions/admin/plans')).data, enabled: Boolean(user?.role === 'admin' && !preview) });
  if (user?.role !== 'admin' || preview) return <Notice>Sign in as an administrator to manage memberships.</Notice>;
  return <><Notice>Plan changes apply to future purchases. Active memberships and pending purchases keep their original price and benefits.</Notice><DataState query={query}>{query.data?.plans.map(plan => <PlanEditor key={plan._id} plan={plan} />)}</DataState></>;
}
