/**
 * Shared domain types for wallet/network-facing components (`TokenSelector`,
 * `NetworkSwitcher`, ...). Kept here rather than inline in each component so
 * the shape doesn't drift as more components need the same `Token`/`Network`
 * concept.
 */

import type { StreamOperation } from './estimateFee';
import type { StreamPayload } from './validateStreamPayload';

/** A token selectable in `TokenSelector` — a Soroban contract ID plus a display label. */
export interface Token {
  label: string;
  address: string;
  symbol?: string;
  name?: string;
}

/** A Stellar/Soroban network selectable in `NetworkSwitcher`. */
export interface Network {
  id: string;
  name: string;
  rpcUrl: string;
}

/**
 * Lifecycle status of a stream, mirroring `StreamStatus` in
 * `contracts/stream/src/storage.rs`. Timestamps are u64 Unix seconds carried as
 * decimal strings.
 */
export type StreamStatus =
  | { kind: 'pending'; startTime: string }
  | { kind: 'active' }
  | { kind: 'paused'; pausedAt: string }
  | { kind: 'cancelled' }
  | { kind: 'completed' };

type NoArguments = Record<never, never>;

/** Arguments of each operation; amounts and durations are decimal strings. */
interface StreamActionArguments {
  CreateStream: { payload: StreamPayload };
  CancelStream: NoArguments;
  Withdraw: { amount: string };
  PauseStream: NoArguments;
  ResumeStream: NoArguments;
  SetOperator: { operator: string };
  RevokeOperator: NoArguments;
  ExtendDuration: { extraTimeSeconds: string };
  TopUp: { amount: string };
  TopUpAndExtend: { amount: string; extraTimeSeconds: string };
  Clawback: NoArguments;
  ForceCancel: NoArguments;
  TransferRecipient: { newRecipient: string };
}

/**
 * An action on a stream, discriminated by `type`. Built from `StreamOperation`,
 * so adding an operation without its arguments fails to compile.
 */
export type StreamAction = {
  [T in StreamOperation]: { type: T } & StreamActionArguments[T];
}[StreamOperation];
