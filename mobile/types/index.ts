export type Persona = 'customer' | 'owner' | 'admin';
export type Status = 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled' | 'driver_approved' | 'open' | 'full';
export interface User { _id: string; fullname: string; email: string; phone?: string; address?: string; accountType?: 'user' | 'owner'; role: 'user' | 'owner' | 'admin'; ownerStatus?: 'none' | 'pending' | 'approved' | 'rejected'; token: string }
export interface Bike { details?: { brand?: string; year?: number; odometer?: number; description?: string; fuel?: string; transmission?: string }; rentalPolicy?: { deposit?: number; kilometres?: number; extraKm?: number; lateCharge?: number }; pickup?: { city?: string; hours?: string }; _id: string; title: string; model: string; category: string; location: string; imageUrl: string; bikeNumber: string; pricing: Record<'hourly' | 'daily' | 'weekly' | 'monthly', number>; specs?: { feature1?: string; feature2?: string }; status: Status; isAvailable: boolean; owner?: { _id: string; fullname: string; phone?: string } }
export interface Booking { _id: string; bike?: Bike | null; bikeTitle?: string; status: Status; paymentStatus?: 'unpaid' | 'paid'; pricingType: 'hourly' | 'daily' | 'weekly' | 'monthly'; duration: number; subtotal?: number; discountAmount?: number; discountPercent?: number; totalPrice: number; bookingDate: string; user?: { fullname: string; phone?: string } }
export interface RideRoute { encodedPolyline: string; distanceMeters: number; durationSeconds: number; origin: { latitude: number; longitude: number }; destination: { latitude: number; longitude: number } }
export interface Ride { _id: string; from: string; to: string; date: string; time: string; createdAt?: string; pricePerSeat: number; seatsAvailable: number; seatsTotal: number; status: Status; adminStatus?: 'pending' | 'approved' | 'rejected'; driver: { fullname: string; phone?: string }; bikeDetails: { model: string; number: string }; passengers: string[]; totalEarnings: number; route?: RideRoute }
export interface JoinRequest { _id: string; status: Status; seatsRequested: number; totalPrice?: number; discountAmount?: number; discountPercent?: number; ride: Ride | null; passenger?: { fullname: string; phone?: string }; driver?: { fullname: string } }
export interface AdminStats { users: number; bikes: number; rides?: number; pendingOwners?: number; bookings: number; pendingBookings: number; pendingBikes: number; pendingJoins: number; revenue: number }
export interface OwnerOverview { bikes: Bike[]; bookings: Booking[]; grossRevenue: number; approvedBikes: number; pendingBikes: number }
export interface PaymentRecord {
  _id: string;
  amount: number;
  currency: 'INR';
  status: 'creating' | 'created' | 'authorized' | 'captured' | 'failed' | 'refunded';
  createdAt: string;
  subscription?: { name: string; status: string } | null;
  booking?: { bikeTitle?: string; bikeModel?: string; totalPrice?: number; pricingType?: string; duration?: number; status?: string } | null;
  user?: { fullname: string; email: string } | null;
}
export interface PickedFile { uri: string; name: string; mimeType: string; size?: number; file?: File }
