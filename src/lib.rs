#![no_std]
use soroban_sdk::{contract, contracttype, contractimpl, Address, Env, token};

#[contracttype]
#[derive(Clone, Debug)]
pub struct GrantCreated {
    pub grant_id: u64,
    pub admin: Address,
    pub grantee: Address,
    pub category_id: u32,
    pub deadline: u64,
}

#[contracttype]
#[derive(Clone)]
pub struct Grant {
    pub admin: Address,
    pub grantee: Address,
    pub flow_rate: i128,
    pub balance: i128,
    pub last_claim_time: u64,
    pub is_paused: bool,
    pub token: Address,
    pub category_id: u32,
    pub daily_cap: Option<i128>,
    pub withdrawn_today: i128,
    pub last_withdrawal_day: u64,
    pub deadline: u64,
}

#[contracttype]
pub enum DataKey {
    Grant(u64),
    Count,
    Whitelist(Address),
}

#[contract]
pub struct GrantContract;

#[contractimpl]
impl GrantContract {
    pub fn create_grant(env: Env, admin: Address, grantee: Address, deposit: i128, flow_rate: i128, token: Address, category_id: u32, daily_cap: Option<i128>, deadline: u64) -> u64 {
        admin.require_auth();
        
        // Check if grantee is whitelisted (if whitelist exists)
        if let Some(_whitelisted) = env.storage().instance().get::<DataKey, bool>(&DataKey::Whitelist(grantee.clone())) {
            // Whitelist exists, check if grantee is whitelisted
            if !_whitelisted {
                panic!("Grantee is not whitelisted");
            }
        }
        
        let mut count: u64 = env.storage().instance().get(&DataKey::Count).unwrap_or(0);
        count += 1;
        let client = token::Client::new(&env, &token);
        client.transfer(&admin, &env.current_contract_address(), &deposit);
        
        let current_time = env.ledger().timestamp();
        let grant = Grant { 
            admin: admin.clone(), 
            grantee: grantee.clone(), 
            flow_rate, 
            balance: deposit, 
            last_claim_time: current_time, 
            is_paused: false, 
            token: token.clone(),
            category_id,
            daily_cap,
            withdrawn_today: 0,
            last_withdrawal_day: current_time / 86400, // Current day in seconds since epoch
            deadline,
        };
        
        env.storage().instance().set(&DataKey::Grant(count), &grant);
        env.storage().instance().set(&DataKey::Count, &count);
        
        // Emit GrantCreated event using soroban_sdk::log!
        soroban_sdk::log!(
            &env,
            "GrantCreated: id={}, admin={}, grantee={}, category={}, deadline={}",
            count, admin, grantee, category_id, deadline
        );
        
        count
    }

    pub fn withdraw(env: Env, grant_id: u64) {
        let mut grant: Grant = env.storage().instance().get(&DataKey::Grant(grant_id)).unwrap();
        grant.grantee.require_auth();
        if grant.is_paused { panic!("Grant PAUSED by admin"); }
        
        let current_time = env.ledger().timestamp();
        
        // Check deadline
        if current_time >= grant.deadline {
            panic!("Grant deadline has passed");
        }
        
        let seconds_passed = current_time - grant.last_claim_time;
        let amount_due = grant.flow_rate * seconds_passed as i128;
        let payout = if grant.balance >= amount_due { amount_due } else { grant.balance };
        
        if payout > 0 {
            // Check daily cap
            if let Some(daily_cap) = grant.daily_cap {
                let current_day = current_time / 86400;
                
                // Reset daily tracking if new day
                if current_day != grant.last_withdrawal_day {
                    grant.withdrawn_today = 0;
                    grant.last_withdrawal_day = current_day;
                }
                
                // Check if withdrawal would exceed daily cap
                if grant.withdrawn_today + payout > daily_cap {
                    panic!("Withdrawal would exceed daily cap");
                }
                
                grant.withdrawn_today += payout;
            }
            
            let client = token::Client::new(&env, &grant.token);
            client.transfer(&env.current_contract_address(), &grant.grantee, &payout);
            grant.balance -= payout;
            grant.last_claim_time = current_time;
            env.storage().instance().set(&DataKey::Grant(grant_id), &grant);
        }
    }

    pub fn set_pause(env: Env, grant_id: u64, pause_state: bool) {
        let mut grant: Grant = env.storage().instance().get(&DataKey::Grant(grant_id)).unwrap();
        grant.admin.require_auth();
        grant.is_paused = pause_state;
        env.storage().instance().set(&DataKey::Grant(grant_id), &grant);
    }
    
    pub fn add_to_whitelist(env: Env, address: Address, whitelisted: bool) {
        // Only contract deployer can manage whitelist
        env.current_contract_address().require_auth();
        env.storage().instance().set(&DataKey::Whitelist(address), &whitelisted);
    }
    
    pub fn recover_funds(env: Env, grant_id: u64) {
        let grant: Grant = env.storage().instance().get(&DataKey::Grant(grant_id)).unwrap();
        grant.admin.require_auth();
        
        let current_time = env.ledger().timestamp();
        if current_time < grant.deadline {
            panic!("Grant deadline has not passed yet");
        }
        
        if grant.balance > 0 {
            let client = token::Client::new(&env, &grant.token);
            client.transfer(&env.current_contract_address(), &grant.admin, &grant.balance);
            
            // Update grant to show funds recovered
            let mut updated_grant = grant;
            updated_grant.balance = 0;
            env.storage().instance().set(&DataKey::Grant(grant_id), &updated_grant);
        }
    }
}
