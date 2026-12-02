import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Card, Field, Button, Chips, Notice, Txt, DataState, Empty, Row, Badge, useTheme, Section } from '@/components/ui';
import { BikeCard, RideCard } from '@/components/domain';
import { useSession } from '@/store/session';
import { api, client, errorMessage } from '@/services/api';
import { useData } from '@/hooks/useData';
import { money } from '@/utils/format';
import type { Ride } from '@/types';

export function OwnerApplication() { const { user, preview } = useSession(); const [businessName, setName] = useState(''); const [city, setCity] = useState(''); const [experience, setExperience] = useState(''); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false); async function submit() { if (!user) { router.push('/auth'); return; } if (businessName.trim().length < 2 || city.trim().length < 2) { setMessage('Enter your business name and city.'); return; } setBusy(true); try { const result = await api.applyOwner({ businessName, city, experience }); setMessage(result.message); const fresh = await api.me(); await useSession.getState().signIn({ ...fresh, token: user.token }); } catch (e) { setMessage(errorMessage(e)); } finally { setBusy(false); } } return <><Card><Txt size={22} weight="bold">A new way to put your bike to work.</Txt><Txt>Apply for listing management access. An administrator will review your application.</Txt><Badge status={user?.ownerStatus || 'Not applied'} /></Card><Field label="Business / owner display name" value={businessName} onChangeText={setName} maxLength={100} /><Field label="Operating city" value={city} onChangeText={setCity} maxLength={100} /><Field label="Tell us about your experience" value={experience} onChangeText={setExperience} multiline maxLength={1000} /><Notice>Owner approval does not authorize paid passenger transport. Captain licensing and vehicle eligibility require a separate operational review.</Notice>{Boolean(message) && <Notice>{message}</Notice>}<Button title="Submit owner application" disabled={Boolean(preview) || ['pending','approved'].includes(user?.ownerStatus || '')} busy={busy} onPress={() => void submit()} /></>; }
export function OfferRide() {
  const [form, setForm] = useState<Record<string, string>>({});
  const [selectedBikeId, setSelectedBikeId] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const { user, preview } = useSession();
  const cache = useQueryClient();
  const isOwnerAccount = Boolean(user && (user.accountType === 'owner' || ['approved', 'pending'].includes(user.ownerStatus || '')));
  const isApprovedOwner = Boolean(user && user.ownerStatus === 'approved');
  const ownerQuery = useData('owner-overview', api.overview, isApprovedOwner || preview === 'owner');
  const approvedBikes = (ownerQuery.data?.bikes || []).filter(bike => bike.status === 'approved');
  const selectedBike = approvedBikes.find(bike => bike._id === selectedBikeId) || approvedBikes[0];

  async function submit() {
    if (!user) { router.push('/auth'); return; }
    if (isOwnerAccount && !isApprovedOwner) {
      setMessage('Administrator-approved Bike Owner access is required to publish a ride.');
      return;
    }
    if (isOwnerAccount && !selectedBike) {
      setMessage('You need an approved bike before you can publish a ride.');
      return;
    }
    const price = form.price?.trim() || '';
    const from = form.from?.trim() || '';
    const to = form.to?.trim() || '';
    const departureDate = new Date(`${form.date || ''}T00:00:00.000Z`);
    if (!from || !to || from.toLocaleLowerCase() === to.toLocaleLowerCase() ||
        !/^\d{4}-\d{2}-\d{2}$/.test(form.date || '') || !Number.isFinite(departureDate.getTime()) || departureDate.toISOString().slice(0, 10) !== form.date ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(form.time || '') ||
        price === '' || !Number.isFinite(Number(price)) || Number(price) < 0) {
      setMessage('Choose different start and destination locations, a valid date and 24-hour time, and a fare of zero or more.');
      return;
    }

    setBusy(true);
    try {
      const result = await api.offerRide({ from, to, date: form.date, time: form.time, seats: 1, pricePerSeat: Number(price), ...(isOwnerAccount ? { bikeId: selectedBike?._id } : {}) });
      await cache.invalidateQueries();
      if (isOwnerAccount) setMessage(result.message || 'Ride submitted for operational review. It will appear to passengers after approval.');
      else router.replace('/(tabs)');
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return <>
    {isOwnerAccount ? <Notice>Bike Owners publish from an approved bike in their collection. An operational review is required before passengers can see the offer. One passenger only. An active User membership with publishing credits is required.</Notice> : <Notice>Users need an approved bike booking to publish one passenger seat. An active User membership with publishing credits is required.</Notice>}
    <Button title="Memberships & publishing credits" variant="secondary" onPress={() => router.push('/feature/subscriptions')} />
    {isOwnerAccount && <>
      <Txt size={12} weight="semibold">Choose an approved bike</Txt>
      {ownerQuery.isPending ? (
        <Notice>Loading your approved bikes…</Notice>
      ) : ownerQuery.isError ? (
        <Notice warning>{errorMessage(ownerQuery.error)}</Notice>
      ) : selectedBike ? (
        <Chips
          values={approvedBikes.map(bike => bike.bikeNumber)}
          value={selectedBike.bikeNumber}
          onChange={number => setSelectedBikeId(approvedBikes.find(bike => bike.bikeNumber === number)?._id || '')}
        />
      ) : (
        <>
          <Notice warning>{isApprovedOwner ? 'No approved bikes are available for ride sharing yet.' : 'Only approved Bike Owners can publish rides.'}</Notice>
          {isApprovedOwner && <Button title="Add a bike" variant="secondary" onPress={() => router.push('/owner/add-bike')} />}
        </>
      )}
    </>}
    {[
      { key: 'from', label: 'Starting location', hint: 'Alandi' },
      { key: 'to', label: 'Destination', hint: 'Hadapsar' },
      { key: 'date', label: 'Departure date', hint: 'YYYY-MM-DD' },
      { key: 'time', label: 'Departure time', hint: '09:30' },
      { key: 'price', label: 'Contribution per passenger (₹)', hint: '89' }
    ].map(field => <Field key={field.key} label={field.label} placeholder={field.hint} value={form[field.key] || ''} keyboardType={field.key === 'price' ? 'decimal-pad' : 'default'} onChangeText={value => setForm({ ...form, [field.key]: value })} />)}
    <Card><Txt weight="bold">Passenger capacity</Txt><Txt>1 passenger · standard two-wheeler</Txt></Card>
    <Notice warning>Publishing must follow your operating area&apos;s rules. Payment and route geometry matching are not part of the current API.</Notice>
    {Boolean(message) && <Notice warning>{message}</Notice>}
    <Button title="Publish scheduled ride" disabled={Boolean(preview) || (isOwnerAccount && (!isApprovedOwner || !selectedBike))} busy={busy} onPress={() => void submit()} />
  </>;
}
export function RequestList({ incoming = false }: { incoming?: boolean }) { const { user, preview } = useSession(); const c = useTheme(); const cache = useQueryClient(); const query = useData(incoming ? 'incoming' : 'requests', incoming ? api.incoming : api.requests, Boolean(user || preview)); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false); async function decide(id: string, status: 'approved' | 'rejected') { setBusy(true); try { await api.driverDecision(id, status); await cache.invalidateQueries(); setMessage(status === 'approved' ? 'Driver approved. Administrator review is next.' : 'Request rejected.'); } catch (e) { setMessage(errorMessage(e)); } finally { setBusy(false); } } if (!user && !preview) return <Button title="Sign in to view requests" onPress={() => router.push('/auth')} />; return <>{Boolean(message) && <Notice>{message}</Notice>}<DataState query={query} empty={query.data?.length === 0}>{query.data?.map(item => <Card key={item._id}><Badge status={item.status} /><Txt size={19} weight="bold">{item.ride ? `${item.ride.from} → ${item.ride.to}` : 'Ride no longer available'}</Txt><Txt size={12} color={c.muted}>{incoming ? item.passenger?.fullname : item.ride?.driver?.fullname} · {item.seatsRequested} seat</Txt>{item.totalPrice !== undefined && <Txt>Total: {money(item.totalPrice)}{item.discountAmount ? ` ? Membership savings ${money(item.discountAmount)} (${item.discountPercent}%)` : ''}</Txt>}{incoming && item.status === 'pending' && <><Button title="Approve passenger" disabled={Boolean(preview)} busy={busy} onPress={() => void decide(item._id, 'approved')} /><Button title="Reject" variant="danger" disabled={Boolean(preview)} busy={busy} onPress={() => void decide(item._id, 'rejected')} /></>}{!incoming && <Txt size={12} color={c.muted}>Confirmation requires driver approval followed by administrator approval.</Txt>}</Card>)}</DataState></>; }
export function Inventory() {
  const { user, preview } = useSession(); const cache = useQueryClient();
  const query = useData('owner-overview', api.overview, Boolean(user || preview));
  const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  return <><Button title="Add a bike" icon="plus" onPress={() => router.push('/owner/add-bike')} />{message ? <Notice>{message}</Notice> : null}<DataState query={query} empty={query.data?.bikes.length === 0}>{query.data?.bikes.map(b => <Card key={b._id}><Badge status={b.status} /><Txt size={21} weight="bold">{b.title}</Txt><Txt>{b.model} · {b.bikeNumber}</Txt><Txt>{b.location}</Txt><Txt>{b.isAvailable ? 'Available for requests' : 'Availability paused'}</Txt><Button title={b.isAvailable ? 'Pause availability' : 'Make available'} variant="secondary" busy={busy} disabled={Boolean(preview)} onPress={async () => { setBusy(true); try { await api.setBikeAvailability(b._id, !b.isAvailable); await cache.invalidateQueries(); setMessage('Availability updated.'); } catch (error) { setMessage(errorMessage(error)); } finally { setBusy(false); } }} /><Button title="Verification details" variant="ghost" onPress={() => router.push('/feature/verification')} /></Card>)}</DataState></>;
}
export function PublishedRides({ admin = false }: { admin?: boolean }) { const { user, preview } = useSession(); const query = useData(admin ? 'admin-rides' : 'offered', async () => admin ? preview ? (await api.rides()) : (await client.get<Ride[]>('/api/admin/rides')).data : api.offered(), Boolean(user || preview)); return <><DataState query={query} empty={query.data?.length === 0}>{query.data?.map(ride => <RideCard key={ride._id} ride={ride} />)}</DataState>{!admin && <Button title="Publish a shared ride" onPress={() => router.push('/feature/offer-ride')} />}</>; }
export function Earnings() { const { user, preview } = useSession(); const c = useTheme(); const query = useData('owner-overview', api.overview, Boolean(user || preview)); return <DataState query={query}><Card style={{ backgroundColor: '#14532D', borderColor: '#14532D' }}><Txt color="#BBF7D0">Approved rental value</Txt><Txt size={40} weight="display" color="#FFF">{money(query.data?.grossRevenue || 0)}</Txt><Txt size={11} color="#BBF7D0">Gross booking value, not a withdrawable balance.</Txt></Card><Section title="Booking value by rental" /><Card>{query.data?.bookings.filter(b => ['approved','completed'].includes(b.status)).map(b => <View key={b._id} style={{ gap: 8 }}><Row style={{ justifyContent: 'space-between' }}><Txt size={12}>{b.bikeTitle || b.bike?.title || 'Rental'}</Txt><Txt size={12} weight="semibold">{money(b.totalPrice)}</Txt></Row><View style={{ height: 10, borderRadius: 5, backgroundColor: c.line }}><View style={{ width: `${Math.min(100, b.totalPrice / (query.data?.grossRevenue || 1) * 100)}%`, height: 10, borderRadius: 5, backgroundColor: c.primary }} /></View></View>)}{query.data?.grossRevenue === 0 && <Txt>No approved rental value yet.</Txt>}</Card><Notice>Commission, taxes, processor fees and settlement amounts require configured financial records. No payout balance is inferred.</Notice><Button title="Settlements & commission" variant="secondary" onPress={() => router.push('/feature/settlements')} /></DataState>; }
export function Community() { const { user, preview } = useSession(); const [search, setSearch] = useState(''); const query = useData('admin-users', api.users, user?.role === 'admin' || preview === 'admin'); if (user?.role !== 'admin' && preview !== 'admin') return <Notice warning>Administrator access is required.</Notice>; const users = query.data?.filter(u => `${u.fullname} ${u.email}`.toLowerCase().includes(search.toLowerCase())); return <><Field label="Search community" value={search} onChangeText={setSearch} placeholder="Name or email" /><DataState query={query} empty={users?.length === 0}>{users?.map(u => <Card key={u._id}><Txt weight="bold">{u.fullname}</Txt><Txt size={12}>{u.email}</Txt><Badge status={u.role} /></Card>)}</DataState><Notice>Account suspension, role editing and CSV export need dedicated audited management APIs.</Notice></>; }
