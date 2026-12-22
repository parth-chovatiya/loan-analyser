import { NextResponse } from 'next/server';
import { parseLoanPayload } from '@/utils/validation';
import { getRecommendations } from '@/services/recommendations';

export const POST = async (request: Request) => {
  try {
    const parsed = parseLoanPayload(await request.json());
    if (parsed.error !== null) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { loan, prePayments, rateChanges } = parsed.data;
    const result = getRecommendations(loan, prePayments, rateChanges);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
};
