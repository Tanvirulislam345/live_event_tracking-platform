import { ProtectedPage } from '@/features/auth/protected-page';
import { BookingSkeleton } from '@/features/bookings/booking-skeleton';
import { CheckoutScreen } from '@/features/checkout/checkout-screen';

export default async function CheckoutPage({ params }: PageProps<'/checkout/[id]'>) {
  const { id } = await params;

  return (
    <ProtectedPage loading={<BookingSkeleton />}>
      <CheckoutScreen id={id} />
    </ProtectedPage>
  );
}
