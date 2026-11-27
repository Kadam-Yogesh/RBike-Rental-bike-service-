import type { AdminStats, Bike, Booking, JoinRequest, OwnerOverview, Ride } from '@/types';
// Synthetic design data. Never returned for connected sessions or written to the backend.
export const bikes: Bike[] = [
  { _id: 'preview-bike-1', title: 'Honda Activa 6G', model: 'Activa 6G', category: 'City', location: 'Alandi, Pune', imageUrl: '', bikeNumber: 'DEMO 001', pricing: { hourly: 49, daily: 499, weekly: 2799, monthly: 7999 }, status: 'approved', isAvailable: true, specs: { feature1: '110 cc · Petrol', feature2: 'Automatic' }, owner: { _id: 'preview-owner', fullname: 'Sample owner' } },
  { _id: 'preview-bike-2', title: 'Ather 450X', model: '450X', category: 'Electric', location: 'Baner, Pune', imageUrl: '', bikeNumber: 'DEMO 002', pricing: { hourly: 79, daily: 699, weekly: 3999, monthly: 11999 }, status: 'approved', isAvailable: true, specs: { feature1: 'Electric · 90 km range', feature2: 'Automatic' } },
  { _id: 'preview-bike-3', title: 'Royal Enfield Hunter', model: 'Hunter 350', category: 'Road', location: 'Hadapsar, Pune', imageUrl: '', bikeNumber: 'DEMO 003', pricing: { hourly: 99, daily: 999, weekly: 5499, monthly: 15999 }, status: 'pending', isAvailable: false, specs: { feature1: '350 cc · Petrol', feature2: 'Manual' } },
];
export const bookings: Booking[] = [
  { _id: 'preview-booking-1', bike: bikes[0], bikeTitle: 'Honda Activa 6G', status: 'approved', pricingType: 'daily', duration: 2, totalPrice: 998, bookingDate: '2026-11-25T08:00:00Z', user: { fullname: 'Sample customer' } },
  { _id: 'preview-booking-2', bike: bikes[1], bikeTitle: 'Ather 450X', status: 'pending', pricingType: 'hourly', duration: 3, totalPrice: 237, bookingDate: '2026-11-26T08:00:00Z', user: { fullname: 'Sample customer' } },
];
export const rides: Ride[] = [
  { _id: 'preview-ride-1', from: 'Alandi', to: 'Hadapsar', date: '2026-11-26T00:00:00Z', time: '09:30', pricePerSeat: 89, seatsAvailable: 1, seatsTotal: 1, status: 'open', driver: { fullname: 'Sample captain' }, bikeDetails: { model: 'Honda Activa', number: 'DEMO 001' }, passengers: [], totalEarnings: 0 },
  { _id: 'preview-ride-2', from: 'Baner', to: 'Pune Railway Station', date: '2026-11-26T00:00:00Z', time: '10:15', pricePerSeat: 65, seatsAvailable: 1, seatsTotal: 1, status: 'open', driver: { fullname: 'Sample captain' }, bikeDetails: { model: 'Ather 450X', number: 'DEMO 002' }, passengers: [], totalEarnings: 0 },
];
export const requests: JoinRequest[] = [{ _id: 'preview-request-1', status: 'driver_approved', seatsRequested: 1, ride: rides[0]!, passenger: { fullname: 'Sample passenger' }, driver: { fullname: 'Sample captain' } }];
export const stats: AdminStats = { users: 248, bikes: 32, bookings: 76, pendingBookings: 4, pendingBikes: 3, pendingJoins: 2, revenue: 38240 };
export const overview: OwnerOverview = { bikes, bookings, grossRevenue: 998, approvedBikes: 2, pendingBikes: 1 };
