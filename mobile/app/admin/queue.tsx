import { useState } from 'react';
import { Image, View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Page, Card, Txt, Badge, Button, Notice, DataState, Field, Chips, useTheme, ResponsiveGrid } from '@/components/ui';
import { useResponsive } from '@/hooks/useResponsive';
import { useData } from '@/hooks/useData';
import { api, client, errorMessage } from '@/services/api';
import { useSession } from '@/store/session';
import { money } from '@/utils/format';

type Item = { _id: string; title: string; detail: string; status: string };

export default function ReviewQueue() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind = ['bikes', 'bookings', 'requests', 'owners'].includes(params.kind || '') ? params.kind! : 'bikes';
  const c = useTheme();
  const r = useResponsive();
  const { user, preview } = useSession();
  const allowed = user?.role === 'admin' || preview === 'admin';
  const cache = useQueryClient();
  const [message, setMessage] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [document, setDocument] = useState('');

  const query = useData<Item[]>(`admin-${kind}`, async () => {
    if (kind === 'owners') return (await api.ownerApplications()).map(x => ({ _id: x._id, title: x.fullname, detail: `${x.ownerApplication?.businessName || ''} · ${x.ownerApplication?.city || ''}`, status: 'pending' }));
    if (kind === 'bikes') return (await api.adminBikes()).filter(x => x.status === 'pending').map(x => ({ _id: x._id, title: x.title, detail: `${x.model} · ${x.location} · ${x.bikeNumber}`, status: x.status }));
    if (kind === 'bookings') return (await api.adminBookings()).filter(x => x.status === 'pending').map(x => ({ _id: x._id, title: x.bikeTitle || x.bike?.title || 'Rental', detail: `${x.user?.fullname || 'Customer'} · ${money(x.totalPrice)} · ${x.duration} ${x.pricingType}`, status: x.status }));
    return (await api.adminRequests()).map(x => ({ _id: x._id, title: x.passenger?.fullname || 'Passenger', detail: `${x.ride?.from || 'Unknown'} → ${x.ride?.to || 'Unknown'}`, status: x.status }));
  }, allowed);

  async function decide(id: string, action: 'approve' | 'reject') {
    setMessage('');
    if (preview) { setMessage('Preview approvals are disabled. No database records are changed.'); return; }
    if (action === 'reject' && !reason.trim()) { setMessage('Enter a rejection reason before rejecting an application.'); return; }
    setBusy(true);
    try {
      if (kind === 'owners') await api.reviewOwner(id, action === 'approve' ? 'approved' : 'rejected', reason);
      else await api.adminDecision(kind as 'bikes' | 'bookings' | 'requests', id, action);
      setMessage(`The ${kind === 'owners' ? 'owner application' : 'request'} was ${action === 'approve' ? 'approved' : 'rejected'}.`);
      await cache.invalidateQueries();
    } catch (error) { setMessage(errorMessage(error)); } finally { setBusy(false); }
  }

  async function viewDocument(id: string, type: 'license' | 'identity') {
    if (preview) { setMessage('Real identity documents are never included in the design preview.'); return; }
    setBusy(true);
    try {
      const { data } = await client.get<{ mime: string; base64: string }>(`/api/mobile/bookings/${id}/documents/${type}`);
      setDocument(`data:${data.mime};base64,${data.base64}`);
    } catch (error) { setMessage(errorMessage(error)); } finally { setBusy(false); }
  }

  return (
    <Page title="Review queue" subtitle="ADMINISTRATOR REVIEW">
      <Chips values={['bikes', 'bookings', 'requests', 'owners']} value={kind} onChange={v => { setMessage(''); setDocument(''); router.setParams({ kind: v }); }} />
      {!allowed ? (
        <Notice warning>Administrator sign-in is required.</Notice>
      ) : (
        <>
          <Notice>Review the complete application before deciding. Individual vehicle-document verification is a separate service and is not implemented by legacy listing approval.</Notice>
          <Field label="Rejection reason (required for owner rejection)" value={reason} onChangeText={setReason} multiline />
          {kind !== 'owners' && <Notice warning>The legacy API does not persist rejection reasons. Full verification history requires the document workflow phase.</Notice>}
          {Boolean(message) && <Notice warning>{message}</Notice>}
          {Boolean(document) && (
            <Card>
              <Image accessibilityLabel="Authorized booking document" source={{ uri: document }} resizeMode="contain" style={{ width: '100%', height: 350 }} />
              <Button title="Close document" variant="ghost" onPress={() => setDocument('')} />
            </Card>
          )}
          <DataState query={query} empty={query.data?.length === 0}>
            <ResponsiveGrid compact={1} medium={2} expanded={2}>
              {query.data?.map(item => (
                <Card key={item._id} style={{ flex: 1 }}>
                  <Badge status={item.status} />
                  <Txt size={19} weight="bold">{item.title}</Txt>
                  <Txt size={12} color={c.muted}>{item.detail}</Txt>
                  {kind === 'bookings' && (
                    <View style={r.isCompact ? { gap: 8 } : { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      <Button title="View driving licence" variant="secondary" onPress={() => void viewDocument(item._id, 'license')} busy={busy} style={!r.isCompact ? { flex: 1 } : undefined} />
                      <Button title="View identity document" variant="secondary" onPress={() => void viewDocument(item._id, 'identity')} busy={busy} style={!r.isCompact ? { flex: 1 } : undefined} />
                    </View>
                  )}
                  <View style={r.isCompact ? { gap: 8, marginTop: 'auto' } : { flexDirection: 'row', gap: 10, marginTop: 'auto' }}>
                    <Button title="Approve" icon="check" disabled={Boolean(preview)} busy={busy} onPress={() => void decide(item._id, 'approve')} style={!r.isCompact ? { flex: 1 } : undefined} />
                    <Button title="Reject" variant="danger" disabled={Boolean(preview)} busy={busy} onPress={() => void decide(item._id, 'reject')} style={!r.isCompact ? { flex: 1 } : undefined} />
                  </View>
                </Card>
              ))}
            </ResponsiveGrid>
          </DataState>
        </>
      )}
    </Page>
  );
}
