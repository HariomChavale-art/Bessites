import { NextRequest, NextResponse } from 'next/server';
import { adminAuth } from '@/lib/firebase-admin';

export const dynamic = 'force-dynamic';

const PRODUCT_IDS = {
  one_time: process.env.NEXT_PUBLIC_PRODUCT_ID,
  monthly: '6b276e13afd65fdbaade5b0c',
  yearly: '6b27cba206779d1ca8ff7478',
} as const;

type ProductPlan = keyof typeof PRODUCT_IDS;

function isProductPlan(value: unknown): value is ProductPlan {
  return typeof value === 'string' && Object.hasOwn(PRODUCT_IDS, value);
}

export async function POST(req: NextRequest) {
  if (!adminAuth) {
    return NextResponse.json({ message: 'Authentication service is unavailable.' }, { status: 500 });
  }

  const authorization = req.headers.get('authorization');
  const token = authorization?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) {
    return NextResponse.json({ message: 'Please sign in before checkout.' }, { status: 401 });
  }

  let userId: string;
  try {
    ({ uid: userId } = await adminAuth.verifyIdToken(token, true));
  } catch {
    return NextResponse.json({ message: 'Your session has expired. Please sign in again.' }, { status: 401 });
  }

  let plan: ProductPlan;
  try {
    const body = await req.json();
    if (!body || !isProductPlan(body.plan)) {
      return NextResponse.json({ message: 'Choose a valid subscription plan.' }, { status: 400 });
    }
    plan = body.plan;
  } catch {
    return NextResponse.json({ message: 'Invalid checkout request.' }, { status: 400 });
  }

  const apiKey = process.env.POCKETFLOW_API_KEY;
  const productId = PRODUCT_IDS[plan];
  if (!apiKey || !productId) {
    console.error('[Pocketsflow Checkout] API key or product ID is not configured.');
    return NextResponse.json({ message: 'Checkout is temporarily unavailable.' }, { status: 503 });
  }

  const apiBase = (process.env.POCKETFLOW_API_URL || 'https://api.pocketsflow.com').replace(/\/+$/, '');
  let apiUrl: URL;
  try {
    apiUrl = new URL(`${apiBase}/checkout/sessions`);
  } catch {
    console.error('[Pocketsflow Checkout] Invalid POCKETFLOW_API_URL.');
    return NextResponse.json({ message: 'Checkout is temporarily unavailable.' }, { status: 503 });
  }
  if (apiUrl.protocol !== 'https:' && process.env.NODE_ENV !== 'development') {
    console.error('[Pocketsflow Checkout] Checkout API must use HTTPS.');
    return NextResponse.json({ message: 'Checkout is temporarily unavailable.' }, { status: 503 });
  }

  let providerResponse: Response;
  try {
    providerResponse = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ productId, clientReferenceId: userId }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error('[Pocketsflow Checkout] Provider request failed:', error);
    return NextResponse.json({ message: 'Could not connect to checkout. Please try again.' }, { status: 502 });
  }

  if (!providerResponse.ok) {
    console.error('[Pocketsflow Checkout] Provider returned status:', providerResponse.status);
    return NextResponse.json({ message: 'Checkout could not be started. Please try again.' }, { status: 502 });
  }

  let checkoutUrl: unknown;
  try {
    const responseBody = await providerResponse.json();
    checkoutUrl = responseBody?.url;
  } catch {
    console.error('[Pocketsflow Checkout] Provider returned invalid JSON.');
    return NextResponse.json({ message: 'Checkout returned an invalid response.' }, { status: 502 });
  }

  if (typeof checkoutUrl !== 'string') {
    console.error('[Pocketsflow Checkout] Provider response is missing its checkout URL.');
    return NextResponse.json({ message: 'Checkout returned an invalid response.' }, { status: 502 });
  }

  try {
    if (new URL(checkoutUrl).protocol !== 'https:') {
      throw new Error('Checkout URL must use HTTPS.');
    }
  } catch {
    console.error('[Pocketsflow Checkout] Provider returned an invalid checkout URL.');
    return NextResponse.json({ message: 'Checkout returned an invalid link.' }, { status: 502 });
  }

  return NextResponse.json({ url: checkoutUrl });
}
