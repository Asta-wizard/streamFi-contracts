import { useState, useEffect } from 'react';
import { estimateFee, FeeEstimate } from './estimateFee';

const FEE_DEBOUNCE_MS = 300;

const DEFAULT_RPC_URL = 'https://soroban-testnet.stellar.org';

export interface UseFeeEstimateOptions {
  rpcUrl?: string;
  factoryAddress: string;
  senderAddress: string;
  enabled: boolean;
}

export function useFeeEstimate({
  rpcUrl = DEFAULT_RPC_URL,
  factoryAddress,
  senderAddress,
  enabled,
}: UseFeeEstimateOptions) {
  const [estimate, setEstimate] = useState<FeeEstimate | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !factoryAddress || !senderAddress) {
      setEstimate(null);
      setError(null);
      // An aborted request never clears its own loading flag.
      setLoading(false);
      return;
    }

    // Aborted by the cleanup below, so a superseded response is discarded.
    const controller = new AbortController();

    const timeout = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await estimateFee(
          rpcUrl,
          factoryAddress,
          senderAddress,
          'CreateStream',
        );
        if (!controller.signal.aborted) {
          setEstimate(result);
        }
      } catch (e) {
        if (!controller.signal.aborted) {
          setEstimate(null);
          setError(e instanceof Error ? e.message : 'Failed to estimate fee');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, FEE_DEBOUNCE_MS);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [rpcUrl, factoryAddress, senderAddress, enabled]);

  return { estimate, loading, error };
}
