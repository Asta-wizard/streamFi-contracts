import React, { useState, useEffect } from 'react';
import { gql } from '@apollo/client';
import { useQuery, useMutation } from '@apollo/client/react';
import { transactionExplorerUrl } from '../lib/explorer';
import type { Network } from '../lib/types';

const MUTATION_TIMEOUT_MS = 10_000;
const TRANSACTION_TIMEOUT_MS = 10_000;

export const GET_TRANSACTIONS = gql`
  query GetTransactions {
    transactions {
      id
      amount
      date
      status
      hash
    }
  }
`;

const TRIGGER_ACTION = gql`
  mutation TriggerAction($amount: Float!) {
    triggerAction(amount: $amount) {
      id
      amount
      date
      status
      hash
    }
  }
`;

interface TransactionHistoryProps {
  onRefreshNeeded?: () => void;
  /** Network the transactions were submitted on; selects the explorer. */
  networkId?: Network['id'];
}

interface Transaction {
  id: string;
  amount: number;
  date: string;
  status: string;
  /** On-chain transaction hash; absent until the transaction is submitted. */
  hash?: string | null;
}

interface TransactionsData {
  transactions: Transaction[];
}

export const TransactionHistory: React.FC<TransactionHistoryProps> = ({
  onRefreshNeeded,
  networkId = 'testnet',
}) => {
  const { data, loading, error } = useQuery<TransactionsData>(GET_TRANSACTIONS);
  const [timedOut, setTimedOut] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading) {
      setTimedOut(false);
      return;
    }
    const timer = setTimeout(() => setTimedOut(true), TRANSACTION_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [loading]);

  const [triggerAction, { loading: mutationLoading }] = useMutation(TRIGGER_ACTION, {
    refetchQueries: [{ query: GET_TRANSACTIONS }],
    awaitRefetchQueries: true,
    onCompleted: () => {
      onRefreshNeeded?.();
    },
  });

  if (timedOut) return <p>Error loading transactions: Request timed out.</p>;
  if (loading) return <p>Loading transaction history...</p>;
  if (error) return <p>Error loading transactions: {error.message}</p>;

  const handleAction = async () => {
    setActionError(null);

    const timeout = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Action timed out. Please try again.')), MUTATION_TIMEOUT_MS);
    });

    try {
      await Promise.race([triggerAction({ variables: { amount: 100 } }), timeout]);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Action failed. Please try again.');
    }
  };

  return (
    <div className="transaction-history">
      <h2>Transaction History</h2>
      <button onClick={handleAction} disabled={mutationLoading}>
        {mutationLoading ? 'Processing...' : 'Trigger Action'}
      </button>

      {actionError && <p className="action-error">{actionError}</p>}

      <ul className="transaction-list">
        {data?.transactions?.map((tx: Transaction) => {
          const explorerUrl = tx.hash ? transactionExplorerUrl(networkId, tx.hash) : null;
          return (
            <li key={tx.id} className="transaction-item">
              <span>{tx.date}</span>
              <span>${tx.amount}</span>
              <span>Status: {tx.status}</span>
              {explorerUrl && (
                <a href={explorerUrl} target="_blank" rel="noopener noreferrer">
                  View on Stellar Expert
                </a>
              )}
            </li>
          );
        })}
        {(!data?.transactions || data.transactions.length === 0) && (
          <p>No transactions found.</p>
        )}
      </ul>
    </div>
  );
};
