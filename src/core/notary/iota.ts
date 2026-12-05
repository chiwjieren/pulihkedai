// TODO(B3, S4 — only after Must haves): notarize rootHash via IOTA Notarization with sponsored gas.
// Return the object id / explorer URL as `ref`. Until then this throws and sealReport falls back to timestamp.
export async function notarizeIota(rootHash: string): Promise<string> {
  void rootHash;
  throw new Error("IOTA notarization not implemented yet");
}
