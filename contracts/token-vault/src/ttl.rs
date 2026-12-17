//! Instance and persistent TTL management for `TokenVault`.
//!
//! The threshold/extend-to values are protocol-wide policy and live in
//! [`drip_common::ttl`], so every contract renews storage on the same
//! schedule.

pub use drip_common::ttl::bump_instance;

/// Renew all still-live persistent token-vault keys recorded in the index.
pub fn bump_all_vault_keys(env: &soroban_sdk::Env) -> u32 {
    let keys = crate::storage::tracked_vault_keys(env);
    let mut refreshed = 0u32;
    for key in keys.iter() {
        // An expired persistent entry cannot be restored by extend_ttl.
        if env.storage().persistent().has(&key) {
            drip_common::ttl::bump_persistent(env, &key);
            refreshed += 1;
        }
    }
    refreshed
}

/// Extend persistent storage TTL for token vault balance entries on balance updates (Issue #759).
pub fn extend_balance_ttl(
    env: &soroban_sdk::Env,
    token: &soroban_sdk::Address,
    account: &soroban_sdk::Address,
) {
    let acc_key = crate::storage::DataKey::TokenAccountBalance(token.clone(), account.clone());
    if env.storage().persistent().has(&acc_key) {
        drip_common::ttl::bump_persistent(env, &acc_key);
    }

    let dep_key = crate::storage::DataKey::DepositorTokens(account.clone(), token.clone());
    if env.storage().persistent().has(&dep_key) {
        drip_common::ttl::bump_persistent(env, &dep_key);
    }

    bump_token_reserve(env, token);
}

/// Renew every live reserve key for `token` on each balance mutation, so the
/// reserves of long vesting streams that nobody touches for years stay live
/// while the token is still in use.
pub fn bump_token_reserve(env: &soroban_sdk::Env, token: &soroban_sdk::Address) {
    use crate::storage::DataKey;

    for key in crate::storage::tracked_vault_keys(env).iter() {
        let for_token = match &key {
            DataKey::TokenAccountBalance(key_token, _) | DataKey::TokenMaxLimit(key_token) => {
                key_token == token
            }
            _ => false,
        };
        if for_token && env.storage().persistent().has(&key) {
            drip_common::ttl::bump_persistent(env, &key);
        }
    }

    let min_key = DataKey::TokenMinDeposit(token.clone());
    if env.storage().persistent().has(&min_key) {
        drip_common::ttl::bump_persistent(env, &min_key);
    }
}
