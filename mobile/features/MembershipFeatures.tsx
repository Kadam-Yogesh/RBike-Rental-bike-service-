import { useState } from 'react';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, Button, Notice, Txt, Row, Badge, Chips, Field, DataState, ResponsiveGrid } from '@/components/ui';
import { useSession } from '@/store/session';
import { client, api, errorMessage } from '@/services/api';
import { openRazorpayCheckout } from '@/services/razorpay';
import { dateLabel, money } from '@/utils/format';

const ALLOWED_PLAN_IDS = new Set(['rider-monthly', 'rider-yearly', 'owner-monthly', 'owner-yearly']);

interface Plan { _id: string; name: string; audience: 'rider' | 'owner' | 'passenger'; period: 'monthly' | 'yearly'; price: number; rideLimit: number; discountPercent: number; enabled: boolean }
interface Membership extends Plan { planId: string; status: string; expiresAt?: string; ridesRemaining: number }
interface Catalog { plans: Plan[]; paymentConfigured: boolean; paymentMode?: 'test' | 'live' | 'unconfigured' }

function isValidActive(sub: Membership | undefined): boolean {
  return Boolean(sub && sub.status === 'active' && (!sub.expiresAt || new Date(sub.expiresAt).getTime() > Date.now()));
}

export function Subscriptions({ detail: _detail = false }: { detail?: boolean }) {
  const { user, preview } = useSession(); const cache = useQueryClient();
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const isOwner = Boolean(user && (user.accountType === 'owner' || ['pending', 'approved'].includes(user.ownerStatus || '')));
  const isAdmin = user?.role === 'admin';
  const catalog = useQuery({ queryKey: ['membership-plans', user?._id || 'guest'], queryFn: async () => (await client.get<Catalog>('/api/subscriptions/plans')).data, enabled: !preview });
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
      const result = await openRazorpayCheckout({ key: order.keyId, amount: String(order.amount), currency: order.currency, name: 'RBiKe', description: order.name, order_id: order.orderId, prefill: { name: user.fullname, email: user.email, contact: user.phone || '' }, theme: { color: '#0E7A45' } });
      const verified = await api.verifyPayment(result);
      setMessage(verified.status === 'captured' ? 'Payment verified. Your membership is active.' : verified.status === 'failed' ? 'Payment failed. You can resume checkout.' : 'Payment is awaiting capture. Check again shortly.');
      await cache.invalidateQueries();
    } catch (error) { setMessage(errorMessage(error)); }
    finally { setBusy(false); await mine.refetch(); }
  }

  if (preview) return <Notice>Sign in to view current membership plans and purchase securely.</Notice>;

  const visiblePlans = (catalog.data?.plans || []).filter(plan => {
    if (!ALLOWED_PLAN_IDS.has(plan._id) || plan.enabled === false) return false;
    if (!user || isAdmin) return true;
    return plan.audience === (isOwner ? 'owner' : 'rider');
  });

  return <>
    <Notice>Prepaid monthly and yearly memberships for Users and Bike Owners. Renew manually after expiry; no automatic charges.</Notice>
    {message ? <Notice>{message}</Notice> : null}
    {mine.isError && <Notice warning>{errorMessage(mine.error)}</Notice>}
    <ResponsiveGrid compact={1} medium={2} expanded={2}>
      {mine.data?.filter(sub => ALLOWED_PLAN_IDS.has(sub.planId) && isValidActive(sub)).map(sub => <Card key={sub._id} style={{ flex: 1 }}><Badge status="Active" /><Txt size={22} weight="bold">{displayPlanName(sub.name)}</Txt><Txt>Expires {dateLabel(sub.expiresAt!)}</Txt><Txt>{sub.ridesRemaining} of {sub.rideLimit} publishing credits remaining</Txt></Card>)}
    </ResponsiveGrid>
    {catalog.data && !catalog.data.paymentConfigured && <Notice warning>Razorpay checkout is disabled because the connected backend has no configured keys. Configure PAYMENT_PROVIDER, RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the backend, then restart or redeploy it.</Notice>}
    {catalog.data?.paymentConfigured && catalog.data.paymentMode === 'test' && <Notice>Razorpay Test Mode is enabled. Test payments will not charge real money.</Notice>}
    {catalog.data?.paymentConfigured && catalog.data.paymentMode === 'live' && <Notice>Razorpay Live Mode is enabled.</Notice>}
    <DataState query={catalog}>
      <ResponsiveGrid compact={1} medium={2} expanded={visiblePlans.length > 2 ? 4 : 2}>
        {visiblePlans.map(plan => {
          const activeThisPlan = mine.data?.find(sub => sub.planId === plan._id && isValidActive(sub));
          const activeOtherInAudience = mine.data?.find(sub => ALLOWED_PLAN_IDS.has(sub.planId) && sub.audience === plan.audience && sub.planId !== plan._id && isValidActive(sub));
          const pendingThisPlan = mine.data?.find(sub => sub.planId === plan._id && sub.status === 'pending');
          const pendingOtherInAudience = mine.data?.find(sub => ALLOWED_PLAN_IDS.has(sub.planId) && sub.audience === plan.audience && sub.status === 'pending' && sub.planId !== plan._id);

          const title = activeThisPlan
            ? 'Membership Active'
            : pendingThisPlan
              ? 'Resume Payment'
              : !user
                ? 'Subscribe Now'
                : !catalog.data?.paymentConfigured
                  ? 'Payments unavailable'
                  : activeOtherInAudience
                    ? 'Active Plan Exists'
                    : pendingOtherInAudience
                      ? 'Pending Checkout Exists'
                      : 'Subscribe Now';

          const disabled = busy
            || Boolean(activeThisPlan)
            || Boolean(activeOtherInAudience)
            || Boolean(pendingOtherInAudience)
            || (Boolean(user) && !catalog.data?.paymentConfigured)
            || Boolean(user && (mine.isPending || mine.isError));

          return <Card key={plan._id} style={{ flex: 1, justifyContent: 'space-between' }}>
            <Txt size={22} weight="bold">{displayPlanName(plan.name)}</Txt>
            <Txt size={32} weight="display">{money(plan.price)}</Txt>
            <Txt>One payment per {plan.period === 'monthly' ? 'month' : 'year'}</Txt>
            <Txt style={{ flex: 1 }}>{plan.audience === 'owner' ? `${plan.rideLimit} rides to publish from your approved bikes and advertise during this membership term.` : `${plan.rideLimit} rides to publish and advertise during this membership term. Users need an approved bike booking.`}</Txt>
            <Button title={title} variant={activeThisPlan ? 'secondary' : 'primary'} busy={busy} disabled={disabled} onPress={() => void purchase(plan)} />
          </Card>;
        })}
      </ResponsiveGrid>
    </DataState>
    <Notice>Publishing credits apply across the entire membership term and expire with it. Existing membership records and payment history are preserved.</Notice>
    {mine.data?.length ? <Card><Txt size={20} weight="bold">Membership history</Txt>{mine.data.map(sub => <Row key={sub._id}><Txt style={{ flex: 1 }}>{displayPlanName(sub.name)}</Txt><Badge status={sub.status} /></Row>)}</Card> : null}
  </>;
}

function PlanEditor({ plan }: { plan: Plan }) {
  const cache = useQueryClient(); const [name, setName] = useState(plan.name); const [price, setPrice] = useState(String(plan.price));
  const [limit, setLimit] = useState(String(plan.rideLimit));
  const [enabled, setEnabled] = useState(plan.enabled ? 'Enabled' : 'Disabled'); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  async function save() {
    setBusy(true); setMessage('');
    try { await client.put(`/api/subscriptions/admin/plans/${plan._id}`, { name, price: Number(price), rideLimit: Number(limit), discountPercent: 0, enabled: enabled === 'Enabled' }); setMessage('Saved. Existing purchases retain their benefits.'); await cache.invalidateQueries({ queryKey: ['membership-plans'] }); }
    catch (error) { setMessage(errorMessage(error)); } finally { setBusy(false); }
  }
  return <Card style={{ flex: 1 }}><Txt size={20} weight="bold">{plan.audience === 'owner' ? 'Bike Owner' : 'User'} / {plan.period}</Txt><Field label="Plan name" value={name} onChangeText={setName} /><Field label="Price (INR)" keyboardType="numeric" value={price} onChangeText={setPrice} /><Field label="Publishing allowance per membership term" keyboardType="numeric" value={limit} onChangeText={setLimit} /><Chips values={['Enabled', 'Disabled']} value={enabled} onChange={setEnabled} />{message ? <Notice>{message}</Notice> : null}<Button title="Save plan" busy={busy} onPress={() => void save()} /></Card>;
}
function displayPlanName(name: string) { return name.replace(/\bRider\b/gi, 'User').replace(/\bPartner\b/gi, 'Bike Owner'); }
export function AdminSubscriptions() {
  const { user, preview } = useSession();
  const query = useQuery({ queryKey: ['membership-plans', 'admin'], queryFn: async () => (await client.get<Catalog>('/api/subscriptions/admin/plans')).data, enabled: Boolean(user?.role === 'admin' && !preview) });
  if (user?.role !== 'admin' || preview) return <Notice>Sign in as an administrator to manage memberships.</Notice>;
  return <><Notice>Plan changes apply to future purchases. Active memberships and pending purchases keep their original price and benefits.</Notice><DataState query={query}><ResponsiveGrid compact={1} medium={2} expanded={2}>{query.data?.plans.filter(p => ALLOWED_PLAN_IDS.has(p._id)).map(plan => <PlanEditor key={plan._id} plan={plan} />)}</ResponsiveGrid></DataState></>;
}
