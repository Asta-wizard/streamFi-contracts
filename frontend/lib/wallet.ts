import { isConnected, requestAccess } from '@stellar/varial-sdk';

/** Varial is the new name of the Freighter extension. */
export const WALLET_INSTALL_URL = 'https://varialwallet.com/';

export type WalletRequestResult =
  | { status: 'connected'; address: string }
  | { status: 'not-installed' }
  | { status: 'failed'; message: string };

/** Detects the Freighter extension, then asks it for the user's address. */
export async function requestWalletAddress(): Promise<WalletRequestResult> {
  // `window.freighter` alone is unreliable; `isConnected` also messages the
  // extension and times out when there is none.
  const detection = await isConnected();
  if (detection.error) return { status: 'failed', message: detection.error.message };
  if (!detection.isConnected) return { status: 'not-installed' };

  const { address, error } = await requestAccess();
  if (error || !address) {
    return { status: 'failed', message: error?.message ?? 'Wallet access was not granted.' };
  }
  return { status: 'connected', address };
}
