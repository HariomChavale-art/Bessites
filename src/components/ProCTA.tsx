import { Button } from '@/components/ui/button';

const CHECKOUT_URL =
  'https://bessites.pocketsflow.com/checkout/clientSecret/ch_9Iz1QXK226iNIEx?productId=6b19697096aa42eb0fc354c3&variantId=undefined&pw=29&c=USD';

export function ProCTA() {
  return (
    <Button
      type="button"
      onClick={() => window.location.assign(CHECKOUT_URL)}
      className="w-full h-14 rounded-xl px-5 font-semibold"
    >
      Unlock access — $29/year
    </Button>
  );
}
