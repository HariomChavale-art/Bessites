'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const CHECKOUT_URL =
  'https://bessites.pocketsflow.com/checkout/clientSecret/ch_9Iz1QXK226iNIEx?productId=6b19697096aa42eb0fc354c3&variantId=undefined&pw=29&c=USD';

export function ProCTA() {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleCheckout = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const numericAmount = Number(amount);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter an amount greater than $0.');
      return;
    }

    const checkoutUrl = new URL(CHECKOUT_URL);
    checkoutUrl.searchParams.set('pw', numericAmount.toFixed(2));
    window.location.assign(checkoutUrl.toString());
  };

  return (
    <form onSubmit={handleCheckout} className="space-y-3">
      <label htmlFor="access-amount" className="block text-sm font-medium text-white">
        Choose your price (USD)
      </label>
      <div className="flex items-center gap-3">
        <div className="flex h-14 min-w-0 flex-1 items-center rounded-xl border border-white/10 bg-white/5 px-4 focus-within:ring-2 focus-within:ring-primary/40">
          <span aria-hidden="true" className="mr-2 text-zinc-400">$</span>
          <Input
            id="access-amount"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            required
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setError(null);
            }}
            placeholder="Enter any amount"
            aria-describedby={error ? 'access-amount-error' : 'access-amount-help'}
            className="h-full border-0 bg-transparent p-0 text-base text-white shadow-none focus-visible:ring-0"
          />
        </div>
        <Button type="submit" className="h-14 rounded-xl px-5 font-semibold">
          Continue
        </Button>
      </div>
      <p id="access-amount-help" className="text-xs text-zinc-500">
        Pay any amount above $0.00.
      </p>
      {error && (
        <p id="access-amount-error" role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
    </form>
  );
}
