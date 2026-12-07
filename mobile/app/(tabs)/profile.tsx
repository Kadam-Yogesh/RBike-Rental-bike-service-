import { router } from 'expo-router';
import { View } from 'react-native';
import { Page, Txt, Row, Card, MenuItem, Button, useTheme, Chips, SplitPane } from '@/components/ui';
import { useSession, previewAllowed } from '@/store/session';
import { getPersona } from '@/utils/format';

export default function Profile() {
  const c = useTheme();
  const { user, preview, theme, setTheme, signOut } = useSession();
  const persona = preview || getPersona(user);

  const accountColumn = (
    <>
      <Card>
        <Row>
          <View style={{ width: 62, height: 62, borderRadius: 31, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}>
            <Txt size={24} weight="bold" color={c.deep}>{user?.fullname.charAt(0) || 'R'}</Txt>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt size={21} weight="bold" lines={1}>{user?.fullname || (preview ? `Sample ${preview}` : 'Hello, explorer')}</Txt>
            <Txt size={12} color={c.muted} lines={1}>{user?.email || 'Your city. Your journey.'}</Txt>
          </View>
        </Row>
        {!user && !preview && <Button title="Sign in / create account" onPress={() => router.push('/auth')} />}
      </Card>
      <Card>
        {persona === 'admin' && <MenuItem icon="shield" title="Admin workspace" onPress={() => router.push('/admin')} />}
        {(persona === 'owner' || user?.accountType === 'owner' || user?.ownerStatus === 'pending') && (
          <MenuItem icon="briefcase" title="Owner workspace" onPress={() => router.push('/owner')} />
        )}
        <MenuItem icon="user" title="Personal information" onPress={() => router.push('/feature/personal-info')} />
        <MenuItem icon="file-text" title="My documents" subtitle="Verification & renewal" onPress={() => router.push('/feature/my-documents')} />
        <MenuItem icon="award" title="Subscriptions" onPress={() => router.push('/feature/subscriptions')} />
        <MenuItem icon="credit-card" title="Payments & invoices" onPress={() => router.push('/feature/payments')} />
      </Card>
    </>
  );

  const preferencesColumn = (
    <>
      <Card>
        <MenuItem icon="shield" title="Safety centre" onPress={() => router.push('/feature/safety')} />
        <MenuItem icon="help-circle" title="Help & support" onPress={() => router.push('/feature/support')} />
        <MenuItem icon="bell" title="Notification preferences" onPress={() => router.push('/feature/notification-settings')} />
        <MenuItem icon="file-text" title="Terms & privacy" onPress={() => router.push('/feature/terms')} />
        <MenuItem icon="trending-up" title="Become an owner" onPress={() => router.push('/feature/owner-application')} />
        <MenuItem icon="settings" title="Account settings" onPress={() => router.push('/feature/settings')} />
      </Card>
      <Card>
        <Txt weight="semibold">Appearance</Txt>
        <Chips values={['system', 'light', 'dark'] as const} value={theme} onChange={setTheme} />
      </Card>
      {previewAllowed && (
        <Button title="Screen gallery & preview roles" variant="secondary" icon="grid" onPress={() => router.push('/gallery')} />
      )}
      {(user || preview) && (
        <Button
          title={preview ? 'Exit design preview' : 'Sign out'}
          variant="ghost"
          icon="log-out"
          onPress={() => {
            void signOut().then(() => router.replace('/auth'));
          }}
        />
      )}
    </>
  );

  return (
    <Page title="Your corner of RBiKe" back={false}>
      <SplitPane left={accountColumn} right={preferencesColumn} leftFlex={1} rightFlex={1} minBreakpoint="medium" />
      <Txt size={10} color={c.muted} style={{ textAlign: 'center' }}>RBiKe · Version 1.0.0 · Rent. Ride. Share. Earn.</Txt>
    </Page>
  );
}
