import { useState } from 'react';
import { router } from 'expo-router';
import { Page, Chips, DataState, Empty, Button, ResponsiveGrid } from '@/components/ui';
import { BookingCard } from '@/components/domain';
import { useSession } from '@/store/session';
import { useData } from '@/hooks/useData';
import { api } from '@/services/api';

export default function Bookings() {
  const { user, preview } = useSession();
  const [filter, setFilter] = useState('All');
  const query = useData('bookings', api.bookings, Boolean(user || preview));
  const bookings = query.data?.filter(
    b =>
      filter === 'All' ||
      (filter === 'Upcoming' && ['pending', 'approved'].includes(b.status)) ||
      (filter === 'Past' && ['completed', 'cancelled', 'rejected'].includes(b.status))
  );

  return (
    <Page title="Your journeys" subtitle="All your plans, in one place." back={false}>
      <Chips values={['All', 'Upcoming', 'Past']} value={filter} onChange={setFilter} />
      {!user && !preview ? (
        <Empty
          title="Your next journey is waiting"
          body="Sign in to view and manage your bookings."
          action="Sign in"
          onPress={() => router.push('/auth')}
        />
      ) : (
        <DataState query={query} empty={bookings?.length === 0}>
          <ResponsiveGrid compact={1} medium={2} expanded={2}>
            {bookings?.map(b => <BookingCard key={b._id} booking={b} />)}
          </ResponsiveGrid>
        </DataState>
      )}
      <Button title="Shared ride requests" variant="secondary" onPress={() => router.push('/feature/my-requests')} />
    </Page>
  );
}
