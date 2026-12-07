import { router } from 'expo-router';
import { View } from 'react-native';
import { Page, Txt, Card, Button, Section, MenuItem, DataState, Notice, useTheme, ResponsiveGrid, SplitPane } from '@/components/ui';
import { DashboardHeader, DashboardMetric } from '@/components/dashboard';
import { BookingCard } from '@/components/domain';
import { useResponsive } from '@/hooks/useResponsive';
import { useData } from '@/hooks/useData';
import { api } from '@/services/api';
import { useSession } from '@/store/session';
import { money, getPersona } from '@/utils/format';

export default function OwnerDashboard() {
  const c = useTheme();
  const r = useResponsive();
  const { user, preview } = useSession();
  const allowed = preview === 'owner' || getPersona(user) === 'owner' || user?.role === 'admin';
  const query = useData('owner-overview', api.overview, allowed);
  const rides = useData('offered', api.offered, allowed);

  if (!allowed) {
    return (
      <Page title="Your owner workspace" subtitle="Your bikes. Your business.">
        <Card style={{ backgroundColor: c.soft, borderColor: c.line, padding: 26 }}>
          <Txt size={28} weight="display" color={c.deep}>Welcome, {user?.fullname.split(' ')[0] || 'Bike Owner'}.</Txt>
          <Txt color={c.muted}>Your dedicated space to add bikes and manage rental requests.</Txt>
        </Card>
        <Card>
          <Txt size={22} weight="bold">
            {user?.ownerStatus === 'pending'
              ? 'Your application is under review'
              : user?.ownerStatus === 'rejected'
                ? 'Update your owner application'
                : 'Get ready to list your first bike'}
          </Txt>
          <Notice>
            {user?.ownerStatus === 'pending'
              ? 'Our admin team will review your application. Once approved, you can add bikes and manage your listings here.'
              : 'Complete your owner application. An administrator reviews your details before you can add bikes.'}
          </Notice>
          {user?.ownerStatus !== 'pending' && (
            <Button title={user?.ownerStatus === 'rejected' ? 'Update & reapply' : 'Complete owner application'} onPress={() => router.push('/feature/owner-application')} />
          )}
        </Card>
        <ResponsiveGrid compact={1} medium={3} expanded={3}>
          <Button title="Ride sharing" icon="navigation" variant="secondary" onPress={() => router.push('/rides')} />
          <Button title="Memberships" icon="award" variant="secondary" onPress={() => router.push('/feature/subscriptions')} />
          <Button title="My account" icon="user" variant="secondary" onPress={() => router.push('/profile')} />
        </ResponsiveGrid>
      </Page>
    );
  }

  return (
    <Page back={false}>
      <DashboardHeader role="Bike Owner" subtitle="Bike Owner Dashboard" />
      <DataState query={query}>
        <Card style={{ backgroundColor: c.primary, borderColor: c.primary, paddingVertical: 28 }}>
          <Txt size={16} color={c.background}>Approved rental value</Txt>
          <Txt size={r.isCompact ? 38 : 44} weight="display" color={c.background}>{money(query.data?.grossRevenue || 0)}</Txt>
          <Txt size={14} color={c.background}>All time · gross booking value</Txt>
          <Txt size={14} color={c.background}>Payment collection and payouts are not connected.</Txt>
        </Card>
        <ResponsiveGrid compact={2} medium={4} expanded={4}>
          <DashboardMetric title="My Bikes" value={query.data?.bikes.length || 0} icon="key" onPress={() => router.push('/feature/my-bikes')} />
          <DashboardMetric title="Bookings" value={query.data?.bookings.length || 0} icon="calendar" />
          <DashboardMetric title="Pending" value={query.data?.bookings.filter(b => b.status === 'pending').length || 0} icon="clock" />
          <DashboardMetric title="Approved Bikes" value={query.data?.approvedBikes || 0} icon="check-circle" onPress={() => router.push('/feature/my-bikes')} />
        </ResponsiveGrid>
      </DataState>

      <ResponsiveGrid compact={1} medium={2} expanded={4}>
        <Button title="Add New Bike" icon="plus" onPress={() => router.push('/owner/add-bike')} />
        <Button title="Ride sharing" icon="navigation" variant="secondary" onPress={() => router.push('/rides')} />
        {(preview === 'owner' || user?.ownerStatus === 'approved') && (
          <Button title="Offer a Ride" icon="plus" variant="secondary" onPress={() => router.push('/feature/offer-ride')} />
        )}
        <Button title="Memberships" icon="award" variant="secondary" onPress={() => router.push('/feature/subscriptions')} />
      </ResponsiveGrid>

      <SplitPane
        minBreakpoint="expanded"
        leftFlex={1}
        rightFlex={1}
        left={
          <View style={{ gap: 14 }}>
            <Section title="Recent Bookings" />
            <DataState query={query} empty={query.data?.bookings.length === 0}>
              <View style={{ gap: 12 }}>
                {query.data?.bookings.slice(0, 3).map(b => <BookingCard key={b._id} booking={b} />)}
              </View>
            </DataState>
          </View>
        }
        right={
          <View style={{ gap: 14 }}>
            <Section title="Your Business" />
            <Card>
              <MenuItem icon="key" title="Manage My Bikes" onPress={() => router.push('/feature/my-bikes')} />
              <MenuItem icon="navigation" title="Ride sharing" subtitle="Find shared rides" onPress={() => router.push('/rides')} />
              {(preview === 'owner' || user?.ownerStatus === 'approved') && (
                <MenuItem icon="plus" title="Offer a Ride" subtitle="Publish from an approved bike" onPress={() => router.push('/feature/offer-ride')} />
              )}
              <MenuItem icon="award" title="Memberships" subtitle="Manage ride credits and discounts" onPress={() => router.push('/feature/subscriptions')} />
              <MenuItem icon="navigation" title="My Shared Rides" subtitle={rides.isSuccess ? `${rides.data.length} published offers` : 'View your ride offers'} onPress={() => router.push('/feature/my-rides')} />
              <MenuItem icon="users" title="Passenger Requests" onPress={() => router.push('/feature/incoming-requests')} />
              <MenuItem icon="bar-chart-2" title="Earnings Breakdown" onPress={() => router.push('/feature/earnings')} />
              <MenuItem icon="user" title="User Home" onPress={() => router.replace('/')} />
            </Card>
          </View>
        }
      />
    </Page>
  );
}
