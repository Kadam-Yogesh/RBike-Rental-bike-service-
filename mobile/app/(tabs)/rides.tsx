import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Page, Chips, Field, Button, Notice, DataState, Section, ResponsiveGrid, Card } from '@/components/ui';
import { RideCard } from '@/components/domain';
import { useResponsive } from '@/hooks/useResponsive';
import { api, errorMessage } from '@/services/api';
import { useData } from '@/hooks/useData';
import { useSession } from '@/store/session';

export default function Rides() {
  const r = useResponsive();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState('');
  const [filters, setFilters] = useState({ from: '', to: '', date: '' });
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const cache = useQueryClient();
  const { user, preview } = useSession();
  const isApprovedOwner = Boolean(
    user && user.role !== 'admin' && (user.accountType === 'owner' || user.ownerStatus === 'approved') && user.ownerStatus === 'approved'
  );
  const canPublishRide =
    isApprovedOwner ||
    Boolean(user && user.role === 'user' && user.accountType !== 'owner' && !['pending', 'approved'].includes(user.ownerStatus || ''));
  const query = useData(`rides-${JSON.stringify(filters)}`, () => api.rides(filters));

  async function join(id: string) {
    if (!user && !preview) {
      router.push('/auth');
      return;
    }
    if (preview) {
      setMessage('Preview is read-only. Sign in to send a real request.');
      return;
    }
    setPending(true);
    try {
      await api.join(id);
      await cache.invalidateQueries();
      setMessage('Request sent. Driver and administrator approval are required.');
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <Page title="Better together" subtitle="Find someone going your way." back={false}>
      <Chips
        values={['Shared rides', 'Instant rides']}
        value="Shared rides"
        onChange={value => {
          if (value === 'Instant rides') router.push('/feature/instant-ride');
        }}
      />
      <Card>
        <ResponsiveGrid compact={1} medium={3} expanded={3}>
          <Field label="Leaving from" placeholder="Alandi" value={from} onChangeText={setFrom} />
          <Field label="Going to" placeholder="Hadapsar" value={to} onChangeText={setTo} />
          <Field label="Travel date (optional, YYYY-MM-DD)" value={date} onChangeText={setDate} placeholder="2026-11-26" />
        </ResponsiveGrid>
        <View style={r.isCompact ? undefined : { alignSelf: 'flex-start' }}>
          <Button
            title="Find shared rides"
            icon="search"
            onPress={() => {
              if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)))) {
                setMessage('Enter a valid date in YYYY-MM-DD format.');
                return;
              }
              setFilters({ from, to, date });
            }}
          />
        </View>
      </Card>
      <Notice>Search matches departure and destination names. One passenger seat is available per ride.</Notice>
      {Boolean(message) && <Notice warning>{message}</Notice>}
      <Section title="Rides along your way" />
      <DataState query={query} empty={query.data?.length === 0}>
        <ResponsiveGrid compact={1} medium={2} expanded={2}>
          {query.data?.map(ride => (
            <RideCard key={ride._id} ride={ride} onJoin={preview || pending ? undefined : () => void join(ride._id)} />
          ))}
        </ResponsiveGrid>
      </DataState>
      {canPublishRide && (
        <>
          <View style={r.isCompact ? { gap: 10 } : { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <Button
              title={isApprovedOwner ? 'Offer a Ride' : 'Publish a shared ride'}
              variant="secondary"
              icon="plus"
              onPress={() => router.push('/feature/offer-ride')}
            />
            <Button title="Memberships" variant="ghost" icon="award" onPress={() => router.push('/feature/subscriptions')} />
          </View>
          <Notice>
            {isApprovedOwner
              ? 'Choose an approved bike from your collection and use an active User membership with publishing credits.'
              : 'Publishing requires an approved bike booking and an active User membership with credits.'}
          </Notice>
        </>
      )}
      <Button title="My requests & upcoming rides" variant="ghost" onPress={() => router.push('/feature/my-requests')} />
    </Page>
  );
}
