import axios from 'axios';
import { Platform } from 'react-native';
import { useSession } from '@/store/session';
import type { AdminStats, Bike, Booking, JoinRequest, OwnerOverview, PaymentRecord, Ride, User } from '@/types';
import * as fixtures from './fixtures';

const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL || (Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000');
export const API_URL = configuredApiUrl.replace(/\/api\/?$/, '').replace(/\/$/, '');
export const client = axios.create({ baseURL: API_URL, timeout: 12000 });
client.interceptors.request.use(config => {
  const { user, preview } = useSession.getState();
  if (preview) throw new Error('Design preview is read-only. Sign in to use the connected application.');
  if (user?.token) config.headers.Authorization = `Bearer ${user.token}`;
  return config;
});
client.interceptors.response.use(response => response, async error => {
  if (error.response?.status === 401 && useSession.getState().user) await useSession.getState().signOut();
  return Promise.reject(error);
});
export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) return error.response?.data?.message || (error.code === 'ECONNABORTED' ? 'The server took too long. Please retry.' : 'Cannot reach RBiKe. Check your connection and API configuration.');
  return error instanceof Error ? error.message : 'Something went wrong. Please retry.';
}
const preview = () => Boolean(useSession.getState().preview);
export const api = {
  updateProfile: async (body: { fullname: string; phone: string; address: string }): Promise<Omit<User, 'token'>> => (await client.patch('/api/account/profile', body)).data,
  cancelBooking: async (id: string) => (await client.post(`/api/account/bookings/${id}/cancel`)).data,
  setBikeAvailability: async (id: string, isAvailable: boolean) => (await client.patch(`/api/account/bikes/${id}/availability`, { isAvailable })).data,
  login: async (identifier: string, password: string, portal?: 'user' | 'owner' | 'admin') => (await client.post<User>('/api/auth/login', { ...(identifier.includes('@') ? { email: identifier.trim().toLowerCase() } : { phone: identifier.trim() }), password, portal })).data,
  register: async (values: { fullname: string; email: string; phone: string; password: string; address: string; termsAccepted: boolean; accountType: 'user' | 'owner' }) => (await client.post<User>('/api/auth/register', values)).data,
  me: async () => (await client.get<Omit<User, 'token'>>('/api/mobile/me')).data,
  bikes: async (): Promise<Bike[]> => preview() ? fixtures.bikes.filter(b => b.status === 'approved') : (await client.get('/api/bikes')).data,
  bookings: async (): Promise<Booking[]> => preview() ? fixtures.bookings : (await client.get('/api/bookings/my-bookings')).data,
  booking: async (id: string): Promise<Booking> => { if (preview()) { const booking = fixtures.bookings.find(b => b._id === id); if (!booking) throw new Error('Preview booking not found'); return booking; } return (await client.get(`/api/bookings/${id}`)).data; },
  rides: async (params?: { from?: string; to?: string; date?: string }): Promise<Ride[]> => preview() ? fixtures.rides.filter(r => (!params?.from || r.from.toLowerCase().includes(params.from.toLowerCase())) && (!params?.to || r.to.toLowerCase().includes(params.to.toLowerCase())) && (!params?.date || r.date.startsWith(params.date))) : (await client.get('/api/rides', { params })).data.rides,
  requests: async (): Promise<JoinRequest[]> => preview() ? fixtures.requests : (await client.get('/api/rides/my-requests')).data.requests,
  incoming: async (): Promise<JoinRequest[]> => preview() ? fixtures.requests : (await client.get('/api/rides/incoming-requests')).data.requests,
  offered: async (): Promise<Ride[]> => preview() ? fixtures.rides : (await client.get('/api/rides/my-offered')).data.rides,
  overview: async (): Promise<OwnerOverview> => preview() ? fixtures.overview : (await client.get('/api/mobile/owner/overview')).data,
  adminStats: async (): Promise<AdminStats> => preview() ? fixtures.stats : (await client.get('/api/admin/stats')).data,
  adminBikes: async (): Promise<Bike[]> => preview() ? fixtures.bikes : (await client.get('/api/admin/bikes')).data,
  adminBookings: async (): Promise<Booking[]> => preview() ? fixtures.bookings : (await client.get('/api/admin/bookings')).data,
  adminRequests: async (): Promise<JoinRequest[]> => preview() ? fixtures.requests : (await client.get('/api/admin/requests/driver-approved')).data,
  users: async (): Promise<Omit<User, 'token'>[]> => preview() ? [{ _id: 'preview-user', fullname: 'Sample customer', email: 'sample@example.invalid', role: 'user' }] : (await client.get('/api/admin/users')).data,
  createBooking: async (form: FormData): Promise<Booking> => (await client.post('/api/bookings', form)).data,
  createPaymentOrder: async (bookingId: string): Promise<{ paymentId: string; orderId?: string; amount: number; currency: 'INR'; keyId: string; status: string }> =>
    (await client.post('/api/payments/orders', { bookingId })).data,
  bookingPayment: async (bookingId: string): Promise<{ paymentStatus: 'paid' | 'unpaid'; payment: Pick<PaymentRecord, 'status' | 'amount' | 'currency' | 'createdAt'> | null }> =>
    (await client.get(`/api/payments/booking/${encodeURIComponent(bookingId)}`, { params: { refresh: true } })).data,
  verifyPayment: async (payload: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }): Promise<{ status: 'captured' | 'authorized' | 'created' | 'failed'; message?: string }> =>
    (await client.post('/api/payments/verify', payload)).data,
  payments: async (): Promise<PaymentRecord[]> => (await client.get('/api/payments/my-payments')).data,
  adminPayments: async (): Promise<PaymentRecord[]> => (await client.get('/api/payments/admin')).data,
  addBike: async (body: unknown) => (await client.post('/api/bikes/add', body)).data,
  join: async (id: string) => (await client.post(`/api/rides/${id}/request`, { seatsRequested: 1 })).data,
  offerRide: async (body: unknown) => (await client.post('/api/rides', body)).data,
  driverDecision: async (id: string, status: 'approved' | 'rejected') => (await client.put(`/api/rides/requests/${id}`, { status })).data,
  adminDecision: async (kind: 'bikes' | 'bookings' | 'requests', id: string, action: 'approve' | 'reject') => (await client.put(`/api/admin/${kind}/${id}/${action}`)).data,
  applyOwner: async (body: { businessName: string; city: string; experience: string }) => (await client.post('/api/mobile/owner/application', body)).data,
  ownerApplications: async (): Promise<{ _id: string; fullname: string; email: string; ownerApplication?: { businessName: string; city: string } }[]> => preview() ? [{ _id: 'preview-owner', fullname: 'Sample owner', email: 'owner@example.invalid', ownerApplication: { businessName: 'City Wheels', city: 'Pune' } }] : (await client.get('/api/mobile/admin/owner-applications')).data,
  reviewOwner: async (id: string, decision: 'approved' | 'rejected', reason: string) => (await client.put(`/api/mobile/admin/owner-applications/${id}`, { decision, reason })).data,
};
