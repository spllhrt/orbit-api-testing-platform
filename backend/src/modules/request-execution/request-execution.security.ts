import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";
import { ApiError } from "../../utils/api-error.js";

export type PinnedAddress = { address: string; family: 4 | 6 };
export type AddressResolver = (hostname: string) => Promise<PinnedAddress[]>;

// ipaddr.js classifies these IANA special-purpose ranges as ordinary unicast in its current release.
const ADDITIONAL_BLOCKED_RANGES = [
  "198.18.0.0/15",
  "64:ff9b::/96", "64:ff9b:1::/48", "100::/64", "100:0:0:1::/64",
  "2001::/23", "2001:db8::/32", "2002::/16", "3fff::/20", "5f00::/16",
].map((range) => ipaddr.parseCIDR(range));

export const resolveHostAddresses: AddressResolver = async (hostname) => {
  const records = await lookup(hostname, { all: true, verbatim: true });
  return records.map((record) => ({ address: record.address, family: record.family as 4 | 6 }));
};

export function isPublicAddress(address: string): boolean {
  let parsed: ReturnType<typeof ipaddr.parse>;
  try {
    parsed = ipaddr.parse(address);
  } catch {
    return false;
  }

  if (parsed.kind() === "ipv6") {
    const ipv6 = parsed as ipaddr.IPv6;
    if (ipv6.isIPv4MappedAddress()) parsed = ipv6.toIPv4Address();
    else if (!ipv6.match(ipaddr.IPv6.parseCIDR("2000::/3"))) return false;
  }
  if (parsed.range() !== "unicast") return false;
  if (ADDITIONAL_BLOCKED_RANGES.some(([network, prefix]) => {
    if (parsed.kind() !== network.kind()) return false;
    return parsed.kind() === "ipv4"
      ? (parsed as ipaddr.IPv4).match(network as ipaddr.IPv4, prefix)
      : (parsed as ipaddr.IPv6).match(network as ipaddr.IPv6, prefix);
  })) return false;
  return true;
}

export async function resolveAndPinPublicAddress(
  hostname: string,
  resolver: AddressResolver = resolveHostAddresses,
): Promise<PinnedAddress> {
  const unwrapped = hostname.startsWith("[") && hostname.endsWith("]")
    ? hostname.slice(1, -1)
    : hostname;
  const literalFamily = isIP(unwrapped);
  const records = literalFamily
    ? [{ address: unwrapped, family: literalFamily as 4 | 6 }]
    : await resolver(unwrapped);

  if (records.length === 0 || records.some((record) => !isPublicAddress(record.address))) {
    throw new ApiError(403, "TARGET_ADDRESS_BLOCKED", "The target resolves to a restricted network address.");
  }
  return records[0];
}

export function parseTargetUrl(value: string): URL {
  let target: URL;
  try {
    target = new URL(value);
  } catch {
    throw new ApiError(400, "INVALID_URL", "Enter a valid absolute HTTP or HTTPS URL.");
  }
  if ((target.protocol !== "http:" && target.protocol !== "https:") || !target.hostname || target.username || target.password) {
    throw new ApiError(400, "INVALID_URL", "Only HTTP and HTTPS URLs without embedded credentials are allowed.");
  }
  target.hash = "";
  return target;
}
