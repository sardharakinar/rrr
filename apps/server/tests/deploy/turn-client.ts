import { createHash, createHmac, randomBytes } from 'node:crypto';
import { createSocket, type Socket } from 'node:dgram';
import { lookup } from 'node:dns/promises';

const MAGIC_COOKIE = 0x2112a442;

const TYPE = {
  bindingRequest: 0x0001,
  bindingSuccess: 0x0101,
  allocateRequest: 0x0003,
  allocateSuccess: 0x0103,
  allocateError: 0x0113,
  refreshRequest: 0x0004,
} as const;

const ATTR = {
  username: 0x0006,
  messageIntegrity: 0x0008,
  errorCode: 0x0009,
  lifetime: 0x000d,
  realm: 0x0014,
  nonce: 0x0015,
  xorRelayedAddress: 0x0016,
  requestedTransport: 0x0019,
  xorMappedAddress: 0x0020,
} as const;

interface Attribute {
  type: number;
  value: Buffer;
}

interface StunMessage {
  type: number;
  transactionId: Buffer;
  attributes: Map<number, Buffer>;
}

function attribute(type: number, value: Buffer): Attribute {
  return { type, value };
}

function encode(type: number, transactionId: Buffer, attributes: Attribute[], integrityKey?: Buffer): Buffer {
  const parts: Buffer[] = [];
  for (const item of attributes) {
    const header = Buffer.alloc(4);
    header.writeUInt16BE(item.type, 0);
    header.writeUInt16BE(item.value.length, 2);
    const padding = Buffer.alloc((4 - (item.value.length % 4)) % 4);
    parts.push(header, item.value, padding);
  }
  let body = Buffer.concat(parts);
  const header = Buffer.alloc(20);
  header.writeUInt16BE(type, 0);
  header.writeUInt32BE(MAGIC_COOKIE, 4);
  transactionId.copy(header, 8);

  if (integrityKey) {
    header.writeUInt16BE(body.length + 24, 2);
    const hmac = createHmac('sha1', integrityKey).update(Buffer.concat([header, body])).digest();
    const integrityHeader = Buffer.alloc(4);
    integrityHeader.writeUInt16BE(ATTR.messageIntegrity, 0);
    integrityHeader.writeUInt16BE(20, 2);
    body = Buffer.concat([body, integrityHeader, hmac]);
  }
  header.writeUInt16BE(body.length, 2);
  return Buffer.concat([header, body]);
}

function decode(buffer: Buffer): StunMessage | null {
  if (buffer.length < 20 || buffer.readUInt32BE(4) !== MAGIC_COOKIE) {
    return null;
  }
  const length = buffer.readUInt16BE(2);
  const attributes = new Map<number, Buffer>();
  let offset = 20;
  while (offset + 4 <= 20 + length && offset + 4 <= buffer.length) {
    const type = buffer.readUInt16BE(offset);
    const size = buffer.readUInt16BE(offset + 2);
    attributes.set(type, buffer.subarray(offset + 4, offset + 4 + size));
    offset += 4 + size + ((4 - (size % 4)) % 4);
  }
  return { type: buffer.readUInt16BE(0), transactionId: buffer.subarray(8, 20), attributes };
}

function xorAddress(value: Buffer): string {
  const family = value.readUInt8(1);
  const port = value.readUInt16BE(2) ^ (MAGIC_COOKIE >>> 16);
  if (family === 0x01) {
    const ip = (value.readUInt32BE(4) ^ MAGIC_COOKIE) >>> 0;
    return `${ip >>> 24}.${(ip >>> 16) & 255}.${(ip >>> 8) & 255}.${ip & 255}:${port}`;
  }
  return `ipv6:${port}`;
}

function errorCode(value: Buffer | undefined): number | null {
  if (!value || value.length < 4) {
    return null;
  }
  return (value.readUInt8(2) & 0x07) * 100 + value.readUInt8(3);
}

function request(socket: Socket, host: string, port: number, message: Buffer, transactionId: Buffer, timeoutMs: number): Promise<StunMessage> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('message', onMessage);
      reject(new Error(`no response from ${host}:${port} within ${timeoutMs} ms (UDP blocked or server down)`));
    }, timeoutMs);
    const onMessage = (data: Buffer) => {
      const decoded = decode(data);
      if (decoded && decoded.transactionId.equals(transactionId)) {
        clearTimeout(timer);
        socket.off('message', onMessage);
        resolve(decoded);
      }
    };
    socket.on('message', onMessage);
    socket.send(message, port, host);
  });
}

export interface StunResult {
  mappedAddress: string;
}

export async function stunBinding(hostname: string, port: number, timeoutMs = 4000): Promise<StunResult> {
  const { address } = await lookup(hostname, { family: 4 });
  const socket = createSocket('udp4');
  try {
    const transactionId = randomBytes(12);
    const response = await request(socket, address, port, encode(TYPE.bindingRequest, transactionId, []), transactionId, timeoutMs);
    const mapped = response.attributes.get(ATTR.xorMappedAddress);
    if (response.type !== TYPE.bindingSuccess || !mapped) {
      throw new Error(`unexpected STUN response type 0x${response.type.toString(16)}`);
    }
    return { mappedAddress: xorAddress(mapped) };
  } finally {
    socket.close();
  }
}

export interface AllocateResult {
  relayedAddress: string;
  realm: string;
}

export async function turnAllocate(
  hostname: string,
  port: number,
  username: string,
  password: string,
  timeoutMs = 4000,
): Promise<AllocateResult> {
  const { address } = await lookup(hostname, { family: 4 });
  const socket = createSocket('udp4');
  const transport = attribute(ATTR.requestedTransport, Buffer.from([17, 0, 0, 0]));
  try {
    const firstId = randomBytes(12);
    const challenge = await request(socket, address, port, encode(TYPE.allocateRequest, firstId, [transport]), firstId, timeoutMs);
    const realmValue = challenge.attributes.get(ATTR.realm);
    const nonceValue = challenge.attributes.get(ATTR.nonce);
    if (challenge.type !== TYPE.allocateError || errorCode(challenge.attributes.get(ATTR.errorCode)) !== 401 || !realmValue || !nonceValue) {
      throw new Error(`expected a 401 challenge, got type 0x${challenge.type.toString(16)}`);
    }
    const realm = realmValue.toString('utf8');
    const key = createHash('md5').update(`${username}:${realm}:${password}`).digest();
    const authAttributes = [
      attribute(ATTR.username, Buffer.from(username, 'utf8')),
      attribute(ATTR.realm, realmValue),
      attribute(ATTR.nonce, nonceValue),
    ];

    const secondId = randomBytes(12);
    const response = await request(
      socket,
      address,
      port,
      encode(TYPE.allocateRequest, secondId, [transport, ...authAttributes], key),
      secondId,
      timeoutMs,
    );
    if (response.type !== TYPE.allocateSuccess) {
      const code = errorCode(response.attributes.get(ATTR.errorCode));
      throw new Error(code === 401 ? 'TURN rejected the credentials (401): secret mismatch or clock skew' : `allocation failed (code ${code ?? 'unknown'})`);
    }
    const relayed = response.attributes.get(ATTR.xorRelayedAddress);
    if (!relayed) {
      throw new Error('allocation succeeded without a relayed address');
    }

    const refreshId = randomBytes(12);
    const lifetime = Buffer.alloc(4);
    await request(
      socket,
      address,
      port,
      encode(TYPE.refreshRequest, refreshId, [attribute(ATTR.lifetime, lifetime), ...authAttributes], key),
      refreshId,
      timeoutMs,
    ).catch(() => undefined);

    return { relayedAddress: xorAddress(relayed), realm };
  } finally {
    socket.close();
  }
}

export function parseIceUrl(url: string): { scheme: string; host: string; port: number; transport: string } | null {
  const match = /^(stuns?|turns?):([^:?]+)(?::(\d+))?(?:\?transport=(udp|tcp))?$/i.exec(url.trim());
  if (!match) {
    return null;
  }
  const scheme = (match[1] ?? '').toLowerCase();
  const defaultPort = scheme === 'turns' || scheme === 'stuns' ? 5349 : 3478;
  return {
    scheme,
    host: match[2] ?? '',
    port: match[3] ? Number(match[3]) : defaultPort,
    transport: (match[4] ?? (scheme.endsWith('s') ? 'tcp' : 'udp')).toLowerCase(),
  };
}
