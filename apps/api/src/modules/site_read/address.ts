import { BlockList, isIP } from 'node:net';

/**
 * Addresses a website read never connects to: this machine, private networks, link-local (the
 * cloud's metadata address is one), carrier-grade NAT, documentation ranges, multicast and the
 * reserved block. A business's website is a public address.
 */
const refused = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const) {
  refused.addSubnet(net, bits, 'ipv4');
}
for (const [net, bits] of [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96],
  ['100::', 64],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
] as const) {
  refused.addSubnet(net, bits, 'ipv6');
}

const MAPPED_DOTTED = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i;
/** The same, as a URL writes it: `::ffff:7f00:1` is 127.0.0.1. */
const MAPPED_HEX = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i;

/** An IPv4 address written inside IPv6 is judged as the IPv4 address. */
function unmapped(address: string): string {
  const dotted = MAPPED_DOTTED.exec(address);
  if (dotted?.[1]) return dotted[1];
  const hex = MAPPED_HEX.exec(address);
  if (!hex?.[1] || !hex[2]) return address;
  const high = Number.parseInt(hex[1], 16);
  const low = Number.parseInt(hex[2], 16);
  return [high >> 8, high & 255, low >> 8, low & 255].join('.');
}

/** Whether `address` is an IP literal on the public internet. A name, or anything odd, is not. */
export function isPublicAddress(address: string): boolean {
  const literal = unmapped(address.replace(/^\[|\]$/g, ''));
  const family = isIP(literal);
  if (family === 0) return false;
  return !refused.check(literal, family === 4 ? 'ipv4' : 'ipv6');
}
