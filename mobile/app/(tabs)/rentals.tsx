import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Page, Field, Chips, Section, DataState, Empty, Notice, Button, ResponsiveGrid } from '@/components/ui';
import { BikeCard } from '@/components/domain';
import { useResponsive } from '@/hooks/useResponsive';
import { useData } from '@/hooks/useData';
import { api } from '@/services/api';

export default function Rentals() {
  const r = useResponsive();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const query = useData('bikes', api.bikes);
  const results = query.data?.filter(
    b =>
      b.isAvailable &&
      b.status === 'approved' &&
      (category === 'All' || b.category === category) &&
      `${b.title} ${b.location}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Page title="Find your freedom" subtitle="A bike for every plan." back={false}>
      <View style={r.isCompact ? { gap: 12 } : { flexDirection: 'row', alignItems: 'flex-end', gap: 14 }}>
        <View style={{ flex: 1 }}>
          <Field
            label="Search bikes & pickup areas"
            placeholder="Try Activa, electric or Alandi"
            value={search}
            onChangeText={setSearch}
          />
        </View>
        <Button
          title="More filters & pickup dates"
          variant="secondary"
          icon="sliders"
          onPress={() => router.push('/feature/rental-filters')}
        />
      </View>
      <Chips values={['All', 'City', 'Electric', 'Road', 'Mountain']} value={category} onChange={setCategory} />
      <Section title={`${results?.length ?? 0} bikes to explore`} />
      <Notice>
        Availability is confirmed by the administrator. Date-based reservations are not yet supported by the legacy backend.
      </Notice>
      <DataState query={query}>
        {results?.length === 0 ? (
          <Empty title="No bikes match your search" body="Try another category or pickup area." />
        ) : (
          <ResponsiveGrid compact={1} medium={2} expanded={3}>
            {results?.map(bike => <BikeCard key={bike._id} bike={bike} />)}
          </ResponsiveGrid>
        )}
      </DataState>
    </Page>
  );
}
