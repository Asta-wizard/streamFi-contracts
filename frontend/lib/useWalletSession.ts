import { useCallback, useEffect, useRef, useState } from 'react';
import { getNetwork, isConnected as isFreighterAvailable } from '@stellar/freighter-api';
import { Networks } from '@stellar/stellar-sdk/base';

/**
 * Issue #589: WalletConnection.tsx previously had no connect/disconnect or
 * session-expiry handling — only a stream-creation form. This hook owns
 * that half of the flow: it tracks whether a wallet is connected, exposes
 * connect()/disconnect(), and clears the session automatically once it
 * expires so the UI can re-prompt instead of surfacing a stale-session
 * error from a downstream mutation.
 *
 * Issue #1122: it also clears the session when Freighter is on a different
 * network than the app, checked when a session is established and whenever the
 * window regains focus.
 */

const DEFAULT_SESSION_TTL_MS = 15 * 60 * 1000; // 15 minutes

export interface WalletSession {
  address: string;
  expiresAt: number;
}

export interface UseWalletSessionOptions {
  /** Network passphrase the app builds transactions for. */
  networkPassphrase?: string;
}

export interface UseWalletSessionResult {
  session: WalletSession | null;
  isConnected: boolean;
  /** True for one render after the session clock ran out, before the UI re-prompts. */
  didExpire: boolean;
  /** True after a session was cleared because the wallet is on another network. */
  networkMismatch: boolean;
  connect: (address: string, ttlMs?: number) => void;
  disconnect: () => void;
}

/** Returns `null` when the wallet's network cannot be determined. */
async function readWalletPassphrase(): Promise<string | null> {
  // getNetwork() never settles without the extension; isConnected() times out.
  if (!(await isFreighterAvailable()).isConnected) return null;
  const { networkPassphrase, error } = await getNetwork();
  return error ? null : networkPassphrase || null;
}

export function useWalletSession({
  networkPassphrase = Networks.TESTNET,
}: UseWalletSessionOptions = {}): UseWalletSessionResult {
  const [session, setSession] = useState<WalletSession | null>(null);
  const [didExpire, setDidExpire] = useState(false);
  const [networkMismatch, setNetworkMismatch] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const disconnect = useCallback(() => {
    clearTimer();
    setSession(null);
  }, []);

  const connect = useCallback((address: string, ttlMs: number = DEFAULT_SESSION_TTL_MS) => {
    clearTimer();
    setDidExpire(false);
    setNetworkMismatch(false);
    const expiresAt = Date.now() + ttlMs;
    setSession({ address, expiresAt });

    timerRef.current = setTimeout(() => {
      setSession(null);
      setDidExpire(true);
    }, ttlMs);
  }, []);

  useEffect(() => clearTimer, []);

  useEffect(() => {
    if (!session) return;
    let stale = false;

    const verifyNetwork = async () => {
      const walletPassphrase = await readWalletPassphrase().catch(() => null);
      if (stale || walletPassphrase === null || walletPassphrase === networkPassphrase) return;
      disconnect();
      setNetworkMismatch(true);
    };

    void verifyNetwork();
    window.addEventListener('focus', verifyNetwork);
    return () => {
      stale = true;
      window.removeEventListener('focus', verifyNetwork);
    };
  }, [session, networkPassphrase, disconnect]);

  return {
    session,
    isConnected: session !== null,
    didExpire,
    networkMismatch,
    connect,
    disconnect,
  };
}
