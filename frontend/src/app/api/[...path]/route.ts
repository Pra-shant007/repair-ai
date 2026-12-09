import type { NextRequest } from 'next/server';

async function forward(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (!/^\/api\/(?:auth|repairs|ai)\//.test(path)) {
    return Response.json({ message: 'Endpoint not found.' }, { status: 404 });
  }
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (request.method !== 'GET' && (
    request.headers.get('sec-fetch-site') === 'cross-site' ||
    (origin && (!host || !['https://', 'http://'].some(scheme => origin === scheme + host)))
  )) {
    return Response.json({ message: 'Request origin is not allowed.' }, { status: 403 });
  }
  const headers = new Headers();
  for (const name of ['content-type', 'cookie', 'authorization']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const upstream = (process.env.REPAIR_API_URL || 'http://127.0.0.1:5000').replace(/\/$/, '');
  try {
    const init: RequestInit & { duplex?: 'half' } = {
      method: request.method,
      headers,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(35_000)]),
      redirect: 'error',
      cache: 'no-store',
    };
    if (request.body) {
      init.body = request.body;
      init.duplex = 'half';
    }
    const response = await fetch(upstream + path, init);
    const output = new Headers({ 'Cache-Control': 'no-store' });
    for (const name of ['content-type', 'retry-after']) {
      const value = response.headers.get(name);
      if (value) output.set(name, value);
    }
    for (const cookie of response.headers.getSetCookie()) output.append('Set-Cookie', cookie);
    return new Response(response.body, { status: response.status, headers: output });
  } catch {
    return Response.json({ message: 'The repair service is unavailable. Try again shortly.' }, { status: 503 });
  }
}

export { forward as GET, forward as POST, forward as PATCH };
