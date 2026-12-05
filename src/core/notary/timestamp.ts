// Signed-timestamp fallback: Ed25519-sign `{rootHash, at}` with NOTARY_SIGNING_KEY (64-char hex seed).
import { createPrivateKey, createPublicKey, sign, verify, type KeyObject } from "node:crypto";

// PKCS#8 DER prefix for a raw 32-byte Ed25519 seed.
const PKCS8_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");

function privateKey(): KeyObject {
  const hex = process.env.NOTARY_SIGNING_KEY;
  if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error("NOTARY_SIGNING_KEY must be a 64-char hex Ed25519 seed");
  }
  return createPrivateKey({ key: Buffer.concat([PKCS8_PREFIX, Buffer.from(hex, "hex")]), format: "der", type: "pkcs8" });
}

const payload = (rootHash: string, at: string) => Buffer.from(JSON.stringify({ rootHash, at }));

export function signTimestamp(rootHash: string, at: string): string {
  return sign(null, payload(rootHash, at), privateKey()).toString("hex");
}

export function verifyTimestamp(rootHash: string, at: string, signatureHex: string): boolean {
  if (!/^[0-9a-f]{128}$/i.test(signatureHex)) return false;
  try {
    return verify(null, payload(rootHash, at), createPublicKey(privateKey()), Buffer.from(signatureHex, "hex"));
  } catch {
    return false;
  }
}
