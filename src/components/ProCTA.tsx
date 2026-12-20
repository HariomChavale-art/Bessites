import { Button } from '@/components/ui/button';

const CHECKOUT_URL =
  'https://bessitess.pocketsflow.com/checkout?productId=6b2652664d46642751dbcbf9';

export function ProCTA() {
  return (
    <Button asChild className="w-full h-14 rounded-xl px-5 font-semibold">
      <a href={CHECKOUT_URL} data-pocketsflow-button>
        Unlock access — $29/month
      </a>
    </Button>
  );
}
