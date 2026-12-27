import { ProtectedPage } from '@/features/auth/protected-page';
import { BookingList } from '@/features/bookings/booking-list';
import { BookingListSkeleton } from '@/features/bookings/booking-list-skeleton';

export default function BookingsPage() {
  return (
    <ProtectedPage loading={<BookingListSkeleton />}>
      <BookingList />
    </ProtectedPage>
  );
}
