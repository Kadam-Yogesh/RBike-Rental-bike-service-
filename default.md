
I understand. Since this is for your real-world startup, I have refactored the system to ensure data persistence and real-world logic:

1. Data Persistence (Real-World Setup)
I have completely redesigned the 

seeder.js
 file.

No more data wiping: I removed all commands that were deleting your bikes and bookings. Your real data will now persist in the database even after server restarts.
No dummy revenue: I removed the sample bookings. The "Total Revenue" will now start at ₹0.00 and will only increase when you, as the Admin, approve real bookings.
Default Admin: The seeder now only checks if an admin exists. If not, it creates a default one (credentials supplied through ADMIN_EMAIL and ADMIN_PASSWORD) so you can log in and start managing your startup.
2. Real Revenue Logic
I updated the 

adminController.js
 to handle revenue more professionally:

Admin Approval Trigger: Revenue is now calculated dynamically from the database. It only counts bookings that have a status of approved or completed.
The Flow: When a user books a bike, it appears in your "Bookings Queue" as pending. The revenue will not change yet. Once you click Approve in the Admin Panel, the booking's totalPrice is added to the "Total Revenue" stat automatically.
3. Bike Management
Storage: When you or a rider adds a bike, it is stored in the MongoDB database immediately.
Display:
Pending Queue: User-submitted bikes appear in your "Bike Submissions" section.
Inventory: Once approved, they move to your "Inventory" and become visible to all users on the main site.
The project is now a clean, empty canvas ready for your real startup data. You can start by adding your first real bike through the Admin Panel or the "Add My Bike" page.

seeder.js
adminController.js
11:50 AM
