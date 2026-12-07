import { router } from 'expo-router';
import { View } from 'react-native';
import { Page, Txt, Card, DataState, MenuItem, Button, Notice, Section, useTheme, ResponsiveGrid, SplitPane } from '@/components/ui';
import { DashboardHeader, DashboardMetric } from '@/components/dashboard';
import { useData } from '@/hooks/useData';
import { api } from '@/services/api';
import { useSession } from '@/store/session';
import { money } from '@/utils/format';

export default function AdminDashboard() {
  const c = useTheme();
  const { user, preview } = useSession();
  const allowed = user?.role === 'admin' || preview === 'admin';
  const query = useData('admin-stats', api.adminStats, allowed);

  if (!allowed) {
    return (
      <Page title="Administrator access">
        <Notice warning>Sign in with an administrator account. This role cannot be selected during registration.</Notice>
        <Button title="Sign in" onPress={() => router.push('/auth')} />
      </Page>
    );
  }

  const stats = query.data;

  return (
    <Page back={false}>
      <DashboardHeader role="Admin" subtitle="Platform Overview" />
      <Card style={{ backgroundColor: c.primary, borderColor: c.primary, padding: 24 }}>
        <Txt size={11} weight="bold" color={c.background}>PLATFORM CONTROL CENTER</Txt>
        <Txt size={28} weight="display" color={c.background}>Keep the community moving.</Txt>
        <Txt color={c.background}>Review owners and bikes, manage bookings and look after your users.</Txt>
      </Card>
      <DataState query={query}>
        <ResponsiveGrid compact={2} medium={4} expanded={4}>
          <DashboardMetric title="Users" value={stats?.users || 0} icon="users" onPress={() => router.push('/feature/admin-users')} />
          <DashboardMetric title="Approved bikes" value={stats?.bikes || 0} icon="key" onPress={() => router.push('/admin/queue?kind=bikes')} />
          <DashboardMetric title="Rides" value={stats?.rides || 0} icon="navigation" onPress={() => router.push('/feature/admin-rides')} />
          <DashboardMetric
            title="Pending"
            value={(stats?.pendingBookings || 0) + (stats?.pendingBikes || 0) + (stats?.pendingJoins || 0) + (stats?.pendingOwners || 0)}
            icon="clock"
            onPress={() => router.push('/admin/queue?kind=bookings')}
          />
        </ResponsiveGrid>
      </DataState>

      <SplitPane
        minBreakpoint="expanded"
        leftFlex={1.2}
        rightFlex={1}
        left={
          <View style={{ gap: 14 }}>
            <Section title="Management" />
            <Card style={{ gap: 0 }}>
              <MenuItem icon="user-check" title="Owner Applications" onPress={() => router.push('/admin/queue?kind=owners')} />
              <MenuItem icon="file-text" title="Document & Bike Verification" subtitle="Review submitted bike listings" onPress={() => router.push('/admin/queue?kind=bikes')} />
              <MenuItem icon="calendar" title="Manage Bookings" onPress={() => router.push('/admin/queue?kind=bookings')} />
              <MenuItem icon="check-square" title="Final Ride Approvals" onPress={() => router.push('/admin/queue?kind=requests')} />
              <MenuItem icon="credit-card" title="Payment records" onPress={() => router.push('/feature/admin-payments')} />
              <MenuItem icon="award" title="Subscriptions" subtitle="Not enabled yet" onPress={() => router.push('/feature/admin-subscriptions')} />
            </Card>
          </View>
        }
        right={
          <View style={{ gap: 14 }}>
            <Section title="Payment Overview" />
            <DataState query={query}>
              <Card>
                <Txt size={15}>Captured payments · all time</Txt>
                <Txt size={34} weight="display">{money(stats?.revenue || 0)}</Txt>
                <Txt size={14}>Verified captured payments only; unpaid bookings are excluded.</Txt>
                <Txt size={15}>{stats?.bookings || 0} total bookings</Txt>
              </Card>
            </DataState>
            <Card style={{ gap: 0 }}>
              <MenuItem icon="bar-chart-2" title="Reports & Analytics" onPress={() => router.push('/feature/admin-reports')} />
              <MenuItem icon="settings" title="Platform Settings" onPress={() => router.push('/feature/admin-settings')} />
              <MenuItem icon="user" title="My account" onPress={() => router.push('/profile')} />
            </Card>
          </View>
        }
      />
    </Page>
  );
}
