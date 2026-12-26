import { ProtectedPage } from '@/features/auth/protected-page';
import { BookingList } from '@/features/bookings/booking-list';
import { BookingListSkeleton } from '@/features/bookings/booking-list-skeleton';

export default function BookingsPage() {
  return (
    <ProtectedPage loading={<BookingListSkeleton />}>
      <h1 className="mb-5 text-3xl font-bold sm:text-4xl">My bookings</h1>
      <BookingList />
    </ProtectedPage>
  );
}
