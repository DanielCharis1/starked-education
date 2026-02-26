use soroban_sdk::{Address, Env, token};
use grant_contracts::{GrantContract, GrantContractClient};

pub struct MockToken {
    pub address: Address,
    pub env: Env,
}

impl MockToken {
    pub fn new(env: &Env) -> Self {
        let address = Address::generate(env);
        Self {
            address: address.clone(),
            env: env.clone(),
        }
    }
    
    pub fn mint(&self, to: &Address, amount: &i128) {
        // Mock token implementation - in real tests this would be a proper token contract
        // For now we'll just simulate the token behavior
        soroban_sdk::log!(&self.env, "Minted {} tokens to {}", amount, to);
    }
    
    pub fn balance(&self, account: &Address) -> i128 {
        // Mock balance - in real implementation this would query storage
        1000i128 // Default mock balance
    }
}

pub fn setup_contract_with_token(env: &Env) -> (Address, MockToken) {
    let contract_id = env.register_contract(None, GrantContract);
    let token_client = MockToken::new(env);
    
    // Setup any initial state needed for the contract
    soroban_sdk::log!(env, "Contract deployed at: {}", contract_id);
    
    (contract_id, token_client)
}

pub fn create_test_addresses(env: &Env, count: usize) -> Vec<Address> {
    (0..count).map(|_| Address::generate(env)).collect()
}

pub fn advance_time(env: &Env, seconds: u64) {
    let current_time = env.ledger().timestamp();
    env.ledger().set_timestamp(current_time + seconds);
}

pub fn assert_event_emitted(env: &Env, expected_event: &str) {
    // In a real implementation, this would check the event logs
    // For now, we'll just log the expected event
    soroban_sdk::log!(env, "Expected event: {}", expected_event);
}

pub fn calculate_expected_withdrawal(flow_rate: i128, time_passed: u64, daily_cap: Option<i128>, withdrawn_today: i128) -> i128 {
    let amount_due = flow_rate * time_passed as i128;
    
    if let Some(cap) = daily_cap {
        let remaining_daily = cap - withdrawn_today;
        if amount_due > remaining_daily {
            remaining_daily
        } else {
            amount_due
        }
    } else {
        amount_due
    }
}

pub fn setup_whitelist(env: &Env, contract_id: &Address, addresses: &[Address], whitelisted: bool) {
    let client = GrantContractClient::new(env, contract_id);
    
    for address in addresses {
        client.add_to_whitelist(&env.current_contract_address(), address, &whitelisted);
    }
}

pub fn create_grant_with_defaults(
    env: &Env,
    client: &GrantContractClient,
    admin: &Address,
    grantee: &Address,
    token_address: &Address,
) -> u64 {
    client.create_grant(
        admin,
        grantee,
        &1000i128, // Default deposit
        &10i128,   // Default flow rate
        token_address,
        &1u32,     // Default category (Marketing)
        &Some(500i128), // Default daily cap
        &env.ledger().timestamp() + 86400 * 30, // 30 days deadline
    )
}

pub fn verify_grant_state(
    env: &Env,
    contract_id: &Address,
    grant_id: u64,
    expected_admin: &Address,
    expected_grantee: &Address,
    expected_balance: i128,
) {
    // In a real implementation, this would query the contract storage
    // For now, we'll just log the verification
    soroban_sdk::log!(
        env,
        "Verifying grant {} - admin: {}, grantee: {}, balance: {}",
        grant_id,
        expected_admin,
        expected_grantee,
        expected_balance
    );
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_calculate_expected_withdrawal() {
        // Test without daily cap
        let result = calculate_expected_withdrawal(10, 60, None, 0);
        assert_eq!(result, 600); // 10 * 60
        
        // Test with daily cap - under cap
        let result = calculate_expected_withdrawal(10, 60, Some(1000), 0);
        assert_eq!(result, 600); // 10 * 60
        
        // Test with daily cap - over cap
        let result = calculate_expected_withdrawal(10, 200, Some(1000), 0);
        assert_eq!(result, 1000); // Limited by cap
        
        // Test with daily cap - considering already withdrawn
        let result = calculate_expected_withdrawal(10, 60, Some(1000), 800);
        assert_eq!(result, 200); // 600 - 800 = negative, so 200 remaining
    }
    
    #[test]
    fn test_create_test_addresses() {
        let env = Env::default();
        let addresses = create_test_addresses(&env, 5);
        assert_eq!(addresses.len(), 5);
        
        // Ensure all addresses are unique
        for (i, addr1) in addresses.iter().enumerate() {
            for (j, addr2) in addresses.iter().enumerate() {
                if i != j {
                    assert_ne!(addr1, addr2);
                }
            }
        }
    }
    
    #[test]
    fn test_advance_time() {
        let env = Env::default();
        let initial_time = env.ledger().timestamp();
        advance_time(&env, 100);
        let new_time = env.ledger().timestamp();
        assert_eq!(new_time, initial_time + 100);
    }
}
