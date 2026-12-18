// StellarExpert names mainnet "public"; keys are `Network.id` values.
const EXPLORER_SEGMENTS = new Map([
  ['testnet', 'testnet'],
  ['mainnet', 'public'],
]);

const TX_HASH = /^[0-9a-f]{64}$/i;

/** Explorer page for a transaction, or `null` if the network or hash is not valid. */
export function transactionExplorerUrl(networkId: string, hash: string): string | null {
  const segment = EXPLORER_SEGMENTS.get(networkId);
  return segment && TX_HASH.test(hash)
    ? `https://stellar.expert/explorer/${segment}/tx/${hash}`
    : null;
}
