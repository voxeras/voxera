import { createHash, createPrivateKey, generateKeyPairSync, randomBytes, sign, type JsonWebKey } from 'crypto';

export interface DpopKey {
  privateJwk: JsonWebKey;
  publicJwk: JsonWebKey;
  jkt: string;
}

function b64url(input: Buffer | string) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  return buf.toString('base64url');
}

export function createDpopKey(): DpopKey {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const privateJwk = privateKey.export({ format: 'jwk' }) as JsonWebKey;
  const publicJwk = publicKey.export({ format: 'jwk' }) as JsonWebKey;
  return { privateJwk, publicJwk, jkt: jwkThumbprint(publicJwk) };
}

export function jwkThumbprint(jwk: JsonWebKey) {
  const canonical = JSON.stringify({ crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y });
  return createHash('sha256').update(canonical).digest('base64url');
}

export function dpopProof(options: {
  privateJwk: JsonWebKey;
  publicJwk: JsonWebKey;
  method: string;
  url: string;
  accessToken?: string;
  nonce?: string;
}) {
  const header = {
    typ: 'dpop+jwt',
    alg: 'ES256',
    jwk: { kty: options.publicJwk.kty, crv: options.publicJwk.crv, x: options.publicJwk.x, y: options.publicJwk.y },
  };
  const payload: Record<string, string | number> = {
    jti: randomBytes(16).toString('hex'),
    htm: options.method.toUpperCase(),
    htu: options.url.split('?')[0],
    iat: Math.floor(Date.now() / 1000),
  };
  if (options.nonce) payload.nonce = options.nonce;
  if (options.accessToken) {
    payload.ath = createHash('sha256').update(options.accessToken).digest('base64url');
  }
  const signingInput = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const signature = sign('sha256', Buffer.from(signingInput), {
    key: createPrivateKey({ key: options.privateJwk, format: 'jwk' }),
    dsaEncoding: 'ieee-p1363',
  });
  return `${signingInput}.${b64url(signature)}`;
}

export async function dpopFetch(
  url: string,
  key: { privateJwk: JsonWebKey; publicJwk: JsonWebKey },
  init: RequestInit & { accessToken?: string } = {}
) {
  const method = init.method || 'GET';
  const send = async (nonce?: string) => {
    const headers = new Headers(init.headers);
    headers.set('DPoP', dpopProof({ ...key, method, url, accessToken: init.accessToken, nonce }));
    if (init.accessToken) headers.set('Authorization', `DPoP ${init.accessToken}`);
    return fetch(url, { ...init, method, headers });
  };
  let response = await send();
  const nonce = response.headers.get('dpop-nonce');
  if (nonce && (response.status === 400 || response.status === 401)) {
    response = await send(nonce);
  }
  return response;
}
