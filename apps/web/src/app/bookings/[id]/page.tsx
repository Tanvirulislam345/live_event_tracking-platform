import { ProtectedPage } from '@/features/auth/protected-page';
import { BookingScreen } from '@/features/bookings/booking-screen';
import { BookingSkeleton } from '@/features/bookings/booking-skeleton';

export default async function BookingPage({ params }: PageProps<'/bookings/[id]'>) {
  const { id } = await params;

  return (
    <ProtectedPage loading={<BookingSkeleton />}>
      <BookingScreen id={id} />
    </ProtectedPage>
  );
}
