import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase-admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_AGE_SECONDS = 5 * 60;
const MAX_BODY_BYTES = 1_000_000;

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getString(...values: unknown[]): string | null {
  const value = values.find((candidate) => typeof candidate === 'string' && candidate.trim());
  return typeof value === 'string' ? value.trim() : null;
}

function getEventType(payload: JsonRecord): string | null {
  return getString(payload.type, payload.event, payload.eventType);
}

function getClientReferenceId(payload: JsonRecord): string | null {
  const data = isRecord(payload.data) ? payload.data : {};
  const dataObject = isRecord(data.object) ? data.object : {};
  const order = isRecord(payload.order) ? payload.order : {};
  const dataOrder = isRecord(data.order) ? data.order : {};

  return getString(
    payload.clientReferenceId,
    data.clientReferenceId,
    dataObject.clientReferenceId,
    order.clientReferenceId,
    dataOrder.clientReferenceId,
  );
}

function verifySignature(rawBody: string, header: string, secret: string): boolean {
  const match = header.match(/^t=(\d+),v1=([a-f\d]{64})$/i);
  if (!match) return false;

  const timestamp = Number(match[1]);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(timestamp) || timestamp < now - MAX_AGE_SECONDS || timestamp > now + MAX_AGE_SECONDS) {
    return false;
  }

  const received = Buffer.from(match[2], 'hex');
  const expected = createHmac('sha256', secret).update(`${match[1]}.${rawBody}`).digest();
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export async function POST(req: NextRequest) {
  const secret = process.env.POCKETFLOW_WEBHOOK_SECRET;
  if (!secret) {
    console.error('[Pocketsflow Webhook] POCKETFLOW_WEBHOOK_SECRET is not configured.');
    return NextResponse.json({ message: 'Webhook is not configured.' }, { status: 500 });
  }

  const signature = req.headers.get('X-Pocketsflow-Signature-V2');
  if (!signature) {
    return NextResponse.json({ message: 'Missing webhook signature.' }, { status: 401 });
  }

  const contentLength = Number(req.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ message: 'Webhook payload is too large.' }, { status: 413 });
  }

  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ message: 'Could not read webhook body.' }, { status: 400 });
  }
  if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
    return NextResponse.json({ message: 'Webhook payload is too large.' }, { status: 413 });
  }

  if (!verifySignature(rawBody, signature, secret)) {
    return NextResponse.json({ message: 'Invalid or expired webhook signature.' }, { status: 401 });
  }

  let payload: JsonRecord;
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (!isRecord(parsed)) {
      return NextResponse.json({ message: 'Invalid webhook payload.' }, { status: 400 });
    }
    payload = parsed;
  } catch {
    return NextResponse.json({ message: 'Invalid webhook JSON.' }, { status: 400 });
  }

  const eventType = getEventType(payload);
  if (eventType !== 'order.completed' && eventType !== 'order.refunded') {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const eventId = req.headers.get('X-Pocketsflow-Event-Id')?.trim();
  const clientReferenceId = getClientReferenceId(payload);
  if (!eventId || eventId.length > 256 || !clientReferenceId || clientReferenceId.length > 128 || clientReferenceId.includes('/')) {
    return NextResponse.json({ message: 'Missing or invalid event identity.' }, { status: 400 });
  }

  if (!adminDb) {
    console.error('[Pocketsflow Webhook] Firebase Admin is not configured.');
    return NextResponse.json({ message: 'Webhook storage is unavailable.' }, { status: 503 });
  }

  const eventDocId = createHash('sha256').update(eventId).digest('hex');
  const eventRef = adminDb.collection('pocketsflowWebhookEvents').doc(eventDocId);
  const userRef = adminDb.collection('users').doc(clientReferenceId);

  try {
    const result = await adminDb.runTransaction(async (transaction) => {
      const eventSnapshot = await transaction.get(eventRef);
      if (eventSnapshot.exists) return 'duplicate';

      const userSnapshot = await transaction.get(userRef);
      if (!userSnapshot.exists) return 'user_not_found';

      transaction.set(userRef, {
        pocketsflowAccessActive: eventType === 'order.completed',
        pocketsflowLastEventId: eventId,
        pocketsflowLastEventType: eventType,
        pocketsflowAccessUpdatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      transaction.create(eventRef, {
        eventId,
        eventType,
        userId: clientReferenceId,
        receivedAt: FieldValue.serverTimestamp(),
      });

      return 'processed';
    });

    if (result === 'user_not_found') {
      return NextResponse.json({ message: 'No matching user was found.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, duplicate: result === 'duplicate' });
  } catch (error) {
    console.error('[Pocketsflow Webhook] Failed to apply event:', error);
    return NextResponse.json({ message: 'Could not apply webhook event.' }, { status: 500 });
  }
}
