import { NextResponse } from 'next/server';

export async function GET(_request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
  let response: Response;
  try {
    response = await fetch(`${api}/api/v1/r/${encodeURIComponent(code)}`, { cache: 'no-store' });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
  if (!response.ok) {
    return new NextResponse('Not found', { status: 404 });
  }
  const body = (await response.json()) as { data?: { destination?: string } };
  const destination = body.data?.destination;
  if (!destination || !/^https?:\/\//i.test(destination)) {
    return new NextResponse('Not found', { status: 404 });
  }
  return NextResponse.redirect(destination, 302);
}
