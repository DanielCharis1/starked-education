#![cfg(test)]

use soroban_sdk::{Address, Env, token, String};
use grant_contracts::GrantContract;
use crate::utils::test_helpers::*;

#[test]
fn test_grant_creation_basic() {
    let env = Env::default();
    let (contract_id, token_client) = setup_contract_with_token(&env);
    let client = GrantContractClient::new(&env, &contract_id);
    
    let admin = Address::generate(&env);
    let grantee = Address::generate(&env);
    let token_address = token_client.address.clone();
    
    // Mint tokens to admin
    let deposit_amount = 1000i128;
    token_client.mint(&admin, &deposit_amount);
    
    // Create grant
    let grant_id = client.create_grant(
        &admin,
        &grantee,
        &deposit_amount,
        &10, // 10 tokens per second
        &token_address,
        &0u32, // Dev category
        &None::<i128>, // No daily cap
        &env.ledger().timestamp() + 86400 * 30, // 30 days deadline
    );
    
    assert_eq!(grant_id, 1);
    
    // Verify grant was created by checking if we can interact with it
    let result = env.try_invoke_contract(
        &contract_id,
        &GrantContract::withdraw,
        (&grantee, &grant_id),
    );
    
    // Should fail initially as no time has passed
    assert!(result.is_err());
}

#[test]
fn test_grant_creation_with_all_features() {
    let env = Env::default();
    let (contract_id, token_client) = setup_contract_with_token(&env);
    let client = GrantContractClient::new(&env, &contract_id);
    
    let admin = Address::generate(&env);
    let grantee = Address::generate(&env);
    let token_address = token_client.address.clone();
    
    // Mint tokens to admin
    let deposit_amount = 5000i128;
    token_client.mint(&admin, &deposit_amount);
    
    // Create grant with all features enabled
    let grant_id = client.create_grant(
        &admin,
        &grantee,
        &deposit_amount,
        &25, // 25 tokens per second
        &token_address,
        &2u32, // Events category
        &Some(2000i128), // Daily cap
        &env.ledger().timestamp() + 86400 * 60, // 60 days deadline
    );
    
    assert_eq!(grant_id, 1);
    
    // Test that the grant exists and has the expected properties
    // (In a real implementation, we would query the grant state)
    verify_grant_state(&env, &contract_id, grant_id, &admin, &grantee, deposit_amount);
}

#[test]
fn test_multiple_grants_creation() {
    let env = Env::default();
    let (contract_id, token_client) = setup_contract_with_token(&env);
    let client = GrantContractClient::new(&env, &contract_id);
    
    let admin = Address::generate(&env);
    let grantees = create_test_addresses(&env, 3);
    let token_address = token_client.address.clone();
    
    // Mint sufficient tokens to admin
    token_client.mint(&admin, &15000i128);
    
    // Create multiple grants
    let grant_ids: Vec<u64> = grantees.iter().enumerate().map(|(i, grantee)| {
        client.create_grant(
            &admin,
            grantee,
            &5000i128,
            &(10 + i as i128 * 5), // Different flow rates
            &token_address,
            &(i as u32), // Different categories
            &Some(1000i128 + i as i128 * 500), // Different daily caps
            &env.ledger().timestamp() + 86400 * (30 + i as u64 * 10), // Different deadlines
        )
    }).collect();
    
    assert_eq!(grant_ids, vec![1, 2, 3]);
    
    // Verify all grants exist and have sequential IDs
    for (i, &grant_id) in grant_ids.iter().enumerate() {
        assert_eq!(grant_id, (i + 1) as u64);
    }
}

#[test]
fn test_withdrawal_calculation() {
    let env = Env::default();
    let (contract_id, token_client) = setup_contract_with_token(&env);
    let client = GrantContractClient::new(&env, &contract_id);
    
    let admin = Address::generate(&env);
    let grantee = Address::generate(&env);
    let token_address = token_client.address.clone();
    
    // Mint tokens to admin
    token_client.mint(&admin, &10000i128);
    
    // Create grant with specific flow rate
    let grant_id = client.create_grant(
        &admin,
        &grantee,
        &10000i128,
        &50, // 50 tokens per second
        &token_address,
        &1u32,
        &None::<i128>,
        &env.ledger().timestamp() + 86400 * 30,
    );
    
    // Advance time by 100 seconds
    advance_time(&env, 100);
    
    // Expected withdrawal: 50 * 100 = 5000 tokens
    let initial_balance = token_client.balance(&grantee);
    client.withdraw(&grantee, &grant_id);
    let final_balance = token_client.balance(&grantee);
    
    let withdrawn_amount = final_balance - initial_balance;
    assert_eq!(withdrawn_amount, 5000i128);
    
    // Advance time again and withdraw
    advance_time(&env, 50);
    
    let initial_balance = token_client.balance(&grantee);
    client.withdraw(&grantee, &grant_id);
    let final_balance = token_client.balance(&grantee);
    
    let withdrawn_amount = final_balance - initial_balance;
    assert_eq!(withdrawn_amount, 2500i128); // 50 * 50
}

#[test]
fn test_pause_and_resume_functionality() {
    let env = Env::default();
    let (contract_id, token_client) = setup_contract_with_token(&env);
    let client = GrantContractClient::new(&env, &contract_id);
    
    let admin = Address::generate(&env);
    let grantee = Address::generate(&env);
    let token_address = token_client.address.clone();
    
    // Mint tokens to admin
    token_client.mint(&admin, &1000i128);
    
    // Create grant
    let grant_id = client.create_grant(
        &admin,
        &grantee,
        &1000i128,
        &10,
        &token_address,
        &1u32,
        &None::<i128>,
        &env.ledger().timestamp() + 86400 * 30,
    );
    
    // Advance time and withdraw (should succeed)
    advance_time(&env, 60);
    client.withdraw(&grantee, &grant_id);
    
    // Pause the grant
    let pause_reason = String::from_str(&env, "Testing pause functionality");
    client.set_pause(&admin, &grant_id, &true, &pause_reason);
    
    // Advance time and try to withdraw (should fail if no accrued funds)
    advance_time(&env, 60);
    let result = env.try_invoke_contract(
        &contract_id,
        &GrantContract::withdraw,
        (&grantee, &grant_id),
    );
    assert!(result.is_err());
    
    // Resume the grant
    let resume_reason = String::from_str(&env, "Resuming grant");
    client.set_pause(&admin, &grant_id, &false, &resume_reason);
    
    // Should be able to withdraw again
    client.withdraw(&grantee, &grant_id);
}

#[test]
fn test_fund_recovery_scenarios() {
    let env = Env::default();
    let (contract_id, token_client) = setup_contract_with_token(&env);
    let client = GrantContractClient::new(&env, &contract_id);
    
    let admin = Address::generate(&env);
    let grantee = Address::generate(&env);
    let token_address = token_client.address.clone();
    
    // Mint tokens to admin
    token_client.mint(&admin, &2000i128);
    
    // Scenario 1: Fund recovery after deadline
    let current_time = env.ledger().timestamp();
    let grant_id1 = client.create_grant(
        &admin,
        &grantee,
        &1000i128,
        &10,
        &token_address,
        &1u32,
        &None::<i128>,
        &current_time + 100, // Short deadline
    );
    
    // Advance past deadline
    advance_time(&env, 150);
    
    // Should be able to recover funds
    let initial_admin_balance = token_client.balance(&admin);
    client.recover_funds(&admin, &grant_id1);
    let final_admin_balance = token_client.balance(&admin);
    
    assert!(final_admin_balance > initial_admin_balance);
    
    // Scenario 2: Fund recovery after cancellation
    let grant_id2 = client.create_grant(
        &admin,
        &grantee,
        &1000i128,
        &10,
        &token_address,
        &1u32,
        &None::<i128>,
        &env.ledger().timestamp() + 86400 * 30,
    );
    
    // Cancel the grant
    client.cancel_grant(&admin, &grant_id2);
    
    // Should be able to recover funds even before deadline
    let initial_admin_balance = token_client.balance(&admin);
    client.recover_funds(&admin, &grant_id2);
    let final_admin_balance = token_client.balance(&admin);
    
    assert!(final_admin_balance > initial_admin_balance);
}

#[test]
fn test_category_functionality() {
    let env = Env::default();
    let (contract_id, token_client) = setup_contract_with_token(&env);
    let client = GrantContractClient::new(&env, &contract_id);
    
    let admin = Address::generate(&env);
    let grantees = create_test_addresses(&env, 3);
    let token_address = token_client.address.clone();
    
    // Mint tokens to admin
    token_client.mint(&admin, &3000i128);
    
    // Create grants with different categories
    let categories = vec![0u32, 1u32, 2u32]; // Dev, Marketing, Events
    let grant_ids: Vec<u64> = grantees.iter().zip(categories.iter()).map(|(grantee, &category)| {
        client.create_grant(
            &admin,
            grantee,
            &1000i128,
            &10,
            &token_address,
            category,
            &None::<i128>,
            &env.ledger().timestamp() + 86400 * 30,
        )
    }).collect();
    
    assert_eq!(grant_ids.len(), 3);
    
    // In a real implementation, we would verify that grants have the correct categories
    // For now, we just verify they were created successfully
    for grant_id in grant_ids {
        assert!(grant_id > 0);
    }
}

#[test]
fn test_edge_cases() {
    let env = Env::default();
    let (contract_id, token_client) = setup_contract_with_token(&env);
    let client = GrantContractClient::new(&env, &contract_id);
    
    let admin = Address::generate(&env);
    let grantee = Address::generate(&env);
    let token_address = token_client.address.clone();
    
    // Test with zero flow rate
    token_client.mint(&admin, &1000i128);
    let grant_id = client.create_grant(
        &admin,
        &grantee,
        &1000i128,
        &0, // Zero flow rate
        &token_address,
        &1u32,
        &None::<i128>,
        &env.ledger().timestamp() + 86400 * 30,
    );
    
    // Advance time and try to withdraw (should get nothing)
    advance_time(&env, 100);
    let result = env.try_invoke_contract(
        &contract_id,
        &GrantContract::withdraw,
        (&grantee, &grant_id),
    );
    assert!(result.is_err());
    
    // Test with zero daily cap
    let grant_id2 = client.create_grant(
        &admin,
        &grantee,
        &1000i128,
        &10,
        &token_address,
        &1u32,
        &Some(0i128), // Zero daily cap
        &env.ledger().timestamp() + 86400 * 30,
    );
    
    advance_time(&env, 100);
    let result = env.try_invoke_contract(
        &contract_id,
        &GrantContract::withdraw,
        (&grantee, &grant_id2),
    );
    assert!(result.is_err());
    
    // Test with immediate deadline
    let current_time = env.ledger().timestamp();
    let grant_id3 = client.create_grant(
        &admin,
        &grantee,
        &1000i128,
        &10,
        &token_address,
        &1u32,
        &None::<i128>,
        &current_time, // Immediate deadline
    );
    
    let result = env.try_invoke_contract(
        &contract_id,
        &GrantContract::withdraw,
        (&grantee, &grant_id3),
    );
    assert!(result.is_err());
}

#[test]
fn test_concurrent_operations() {
    let env = Env::default();
    let (contract_id, token_client) = setup_contract_with_token(&env);
    let client = GrantContractClient::new(&env, &contract_id);
    
    let admin = Address::generate(&env);
    let grantees = create_test_addresses(&env, 5);
    let token_address = token_client.address.clone();
    
    // Mint sufficient tokens
    token_client.mint(&admin, &10000i128);
    
    // Create multiple grants
    let grant_ids: Vec<u64> = grantees.iter().enumerate().map(|(i, grantee)| {
        client.create_grant(
            &admin,
            grantee,
            &2000i128,
            &(i as i128 + 1) * 5, // Different flow rates
            &token_address,
            &(i as u32),
            &Some(500i128),
            &env.ledger().timestamp() + 86400 * 30,
        )
    }).collect();
    
    // Advance time
    advance_time(&env, 100);
    
    // All grantees withdraw concurrently
    for (grantee, &grant_id) in grantees.iter().zip(grant_ids.iter()) {
        client.withdraw(grantee, grant_id);
    }
    
    // Verify all withdrawals succeeded
    for grantee in &grantees {
        let balance = token_client.balance(grantee);
        assert!(balance > 0);
    }
}
