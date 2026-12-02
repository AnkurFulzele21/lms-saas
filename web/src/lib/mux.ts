import Mux from "@mux/mux-node";

let muxInstance: Mux | null = null;

export function getMux(): Mux {
  if (!muxInstance) {
    const tokenId = process.env.MUX_TOKEN_ID;
    const tokenSecret = process.env.MUX_TOKEN_SECRET;
    if (!tokenId || !tokenSecret) {
      throw new Error("Missing MUX_TOKEN_ID or MUX_TOKEN_SECRET environment variables");
    }
    muxInstance = new Mux({ tokenId, tokenSecret });
  }
  return muxInstance;
}
