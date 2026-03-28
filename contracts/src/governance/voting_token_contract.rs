use soroban_sdk::{contract, contractimpl, contracttype, Address, Env, String, UInt128, Symbol, Vec, Map};

#[contracttype]
pub struct VotingToken {
    pub name: String,
    pub symbol: String,
    pub total_supply: UInt128,
    pub decimals: u8,
    pub governance_weight: UInt128, // Weight for governance voting
    pub transfer_restricted: bool,   // Whether transfers require governance approval
}

#[contracttype]
pub struct TokenLock {
    pub owner: Address,
    pub amount: UInt128,
    pub lock_start: UInt128,
    pub lock_end: UInt128,
    pub reason: String,
    pub released: bool,
}

#[contracttype]
pub struct Delegation {
    pub delegator: Address,
    pub delegatee: Address,
    pub amount: UInt128,
    pub start_time: UInt128,
    pub end_time: UInt128,
    pub active: bool,
}

const TOKEN_INFO: Symbol = Symbol::new(&"TOKEN_INFO");
const BALANCES: Symbol = Symbol::new(&"BALANCES");
const ALLOWANCES: Symbol = Symbol::new(&"ALLOWANCES");
const TOKEN_LOCKS: Symbol = Symbol::new(&"TOKEN_LOCKS");
const DELEGATIONS: Symbol = Symbol::new(&"DELEGATIONS");
const TOTAL_VOTING_POWER: Symbol = Symbol::new(&"TOTAL_VOTING_POWER");

#[contract]
pub struct VotingTokenContract;

#[contractimpl]
impl VotingTokenContract {
    /// Initialize the voting token
    pub fn initialize(
        env: Env,
        admin: Address,
        name: String,
        symbol: String,
        initial_supply: UInt128,
        decimals: u8,
        governance_weight: UInt128,
        transfer_restricted: bool,
    ) {
        if env.storage().instance().has(&TOKEN_INFO) {
            panic!("already initialized");
        }

        let token_info = VotingToken {
            name: name.clone(),
            symbol: symbol.clone(),
            total_supply: initial_supply,
            decimals,
            governance_weight,
            transfer_restricted,
        };

        env.storage().instance().set(&TOKEN_INFO, &token_info);
        env.storage().instance().set(&BALANCES, &Map::new(&env));
        env.storage().instance().set(&ALLOWANCES, &Map::new(&env));
        env.storage().instance().set(&TOKEN_LOCKS, &Vec::new(&env));
        env.storage().instance().set(&DELEGATIONS, &Vec::new(&env));
        env.storage().instance().set(&TOTAL_VOTING_POWER, &initial_supply);

        // Mint initial supply to admin
        let balances: Map<Address, UInt128> = env.storage().instance().get(&BALANCES).unwrap();
        let mut new_balances = balances;
        new_balances.set(admin.clone(), initial_supply);
        env.storage().instance().set(&BALANCES, &new_balances);

        // Emit mint event
        env.events().publish(
            Symbol::new(&"MINT"),
            (admin, initial_supply),
        );
    }

    /// Mint new tokens (only callable by governance)
    pub fn mint(env: Env, to: Address, amount: UInt128) {
        let mut token_info: VotingToken = env.storage().instance().get(&TOKEN_INFO).unwrap();
        
        // In practice, this would check if caller is authorized (governance contract)
        
        token_info.total_supply += amount;
        env.storage().instance().set(&TOKEN_INFO, &token_info);

        // Update balance
        let balances: Map<Address, UInt128> = env.storage().instance().get(&BALANCES).unwrap();
        let current_balance = balances.get(to.clone()).unwrap_or(UInt128::from(0u32));
        let mut new_balances = balances;
        new_balances.set(to.clone(), current_balance + amount);
        env.storage().instance().set(&BALANCES, &new_balances);

        // Update total voting power
        let total_vp = env.storage().instance().get::<_, UInt128>(&TOTAL_VOTING_POWER).unwrap();
        env.storage().instance().set(&TOTAL_VOTING_POWER, &(total_vp + amount));

        // Emit mint event
        env.events().publish(
            Symbol::new(&"MINT"),
            (to, amount),
        );
    }

    /// Transfer tokens
    pub fn transfer(env: Env, from: Address, to: Address, amount: UInt128) {
        let token_info: VotingToken = env.storage().instance().get(&TOKEN_INFO).unwrap();
        
        // Check transfer restrictions
        if token_info.transfer_restricted {
            // In practice, this would check if transfer is approved by governance
            panic!("transfers are restricted");
        }

        // Check if sender has locked tokens
        let locked_amount = Self::get_locked_amount(env, from.clone());
        let balances: Map<Address, UInt128> = env.storage().instance().get(&BALANCES).unwrap();
        let sender_balance = balances.get(from.clone()).unwrap_or(UInt128::from(0u32));
        
        if sender_balance < amount + locked_amount {
            panic!("insufficient balance (considering locked tokens)");
        }

        // Update balances
        let mut new_balances = balances;
        let sender_new_balance = sender_balance - amount;
        let receiver_balance = balances.get(to.clone()).unwrap_or(UInt128::from(0u32));
        let receiver_new_balance = receiver_balance + amount;
        
        new_balances.set(from.clone(), sender_new_balance);
        new_balances.set(to.clone(), receiver_new_balance);
        env.storage().instance().set(&BALANCES, &new_balances);

        // Emit transfer event
        env.events().publish(
            Symbol::new(&"TRANSFER"),
            (from, to, amount),
        );
    }

    /// Approve spending
    pub fn approve(env: Env, owner: Address, spender: Address, amount: UInt128) {
        let allowances: Map<Address, Map<Address, UInt128>> = env.storage().instance().get(&ALLOWANCES).unwrap();
        
        let owner_allowances = allowances.get(owner.clone()).unwrap_or(Map::new(&env));
        let mut new_owner_allowances = owner_allowances;
        new_owner_allowances.set(spender.clone(), amount);
        
        let mut new_allowances = allowances;
        new_allowances.set(owner.clone(), new_owner_allowances);
        env.storage().instance().set(&ALLOWANCES, &new_allowances);

        // Emit approval event
        env.events().publish(
            Symbol::new(&"APPROVAL"),
            (owner, spender, amount),
        );
    }

    /// Transfer from (allowance-based)
    pub fn transfer_from(env: Env, spender: Address, from: Address, to: Address, amount: UInt128) {
        let token_info: VotingToken = env.storage().instance().get(&TOKEN_INFO).unwrap();
        
        if token_info.transfer_restricted {
            panic!("transfers are restricted");
        }

        // Check allowance
        let allowances: Map<Address, Map<Address, UInt128>> = env.storage().instance().get(&ALLOWANCES).unwrap();
        let owner_allowances = allowances.get(from.clone()).unwrap_or(Map::new(&env));
        let allowance = owner_allowances.get(spender.clone()).unwrap_or(UInt128::from(0u32));
        
        if allowance < amount {
            panic!("insufficient allowance");
        }

        // Check locked tokens
        let locked_amount = Self::get_locked_amount(env, from.clone());
        let balances: Map<Address, UInt128> = env.storage().instance().get(&BALANCES).unwrap();
        let sender_balance = balances.get(from.clone()).unwrap_or(UInt128::from(0u32));
        
        if sender_balance < amount + locked_amount {
            panic!("insufficient balance (considering locked tokens)");
        }

        // Update balances
        let mut new_balances = balances;
        let sender_new_balance = sender_balance - amount;
        let receiver_balance = balances.get(to.clone()).unwrap_or(UInt128::from(0u32));
        let receiver_new_balance = receiver_balance + amount;
        
        new_balances.set(from.clone(), sender_new_balance);
        new_balances.set(to.clone(), receiver_new_balance);
        env.storage().instance().set(&BALANCES, &new_balances);

        // Update allowance
        let mut new_owner_allowances = owner_allowances;
        new_owner_allowances.set(spender.clone(), allowance - amount);
        let mut new_allowances = allowances;
        new_allowances.set(from.clone(), new_owner_allowances);
        env.storage().instance().set(&ALLOWANCES, &new_allowances);

        // Emit transfer event
        env.events().publish(
            Symbol::new(&"TRANSFER"),
            (from, to, amount),
        );
    }

    /// Lock tokens for governance participation
    pub fn lock_tokens(
        env: Env,
        owner: Address,
        amount: UInt128,
        lock_duration: UInt128,
        reason: String,
    ) -> UInt128 {
        let balances: Map<Address, UInt128> = env.storage().instance().get(&BALANCES).unwrap();
        let current_balance = balances.get(owner.clone()).unwrap_or(UInt128::from(0u32));
        
        if current_balance < amount {
            panic!("insufficient balance");
        }

        let current_time = env.ledger().timestamp();
        let token_lock = TokenLock {
            owner: owner.clone(),
            amount,
            lock_start: current_time,
            lock_end: current_time + lock_duration,
            reason,
            released: false,
        };

        // Store lock
        let locks: Vec<TokenLock> = env.storage().instance().get(&TOKEN_LOCKS).unwrap();
        let mut new_locks = locks;
        new_locks.push_back(token_lock);
        env.storage().instance().set(&TOKEN_LOCKS, &new_locks);

        // Emit lock event
        env.events().publish(
            Symbol::new(&"TOKENS_LOCKED"),
            (owner, amount, current_time + lock_duration),
        );

        current_time
    }

    /// Release locked tokens
    pub fn release_locked_tokens(env: Env, owner: Address, lock_id: UInt128) {
        let locks: Vec<TokenLock> = env.storage().instance().get(&TOKEN_LOCKS).unwrap();
        let current_time = env.ledger().timestamp();
        
        // Find the lock
        let mut found = false;
        let mut new_locks = Vec::new(&env);
        
        for lock in locks.iter() {
            if lock.owner == owner && lock.lock_start == lock_id && !lock.released {
                if current_time < lock.lock_end {
                    panic!("tokens are still locked");
                }
                
                // Mark as released
                let mut released_lock = lock.clone();
                released_lock.released = true;
                new_locks.push_back(released_lock);
                found = true;
            } else {
                new_locks.push_back(lock.clone());
            }
        }

        if !found {
            panic!("lock not found");
        }

        env.storage().instance().set(&TOKEN_LOCKS, &new_locks);

        // Emit release event
        env.events().publish(
            Symbol::new(&"TOKENS_RELEASED"),
            (owner, lock_id),
        );
    }

    /// Delegate voting power
    pub fn delegate_voting_power(
        env: Env,
        delegator: Address,
        delegatee: Address,
        amount: UInt128,
        delegation_period: UInt128,
    ) {
        let balances: Map<Address, UInt128> = env.storage().instance().get(&BALANCES).unwrap();
        let delegator_balance = balances.get(delegator.clone()).unwrap_or(UInt128::from(0u32));
        
        if delegator_balance < amount {
            panic!("insufficient balance for delegation");
        }

        let current_time = env.ledger().timestamp();
        let delegation = Delegation {
            delegator: delegator.clone(),
            delegatee: delegatee.clone(),
            amount,
            start_time: current_time,
            end_time: current_time + delegation_period,
            active: true,
        };

        // Store delegation
        let delegations: Vec<Delegation> = env.storage().instance().get(&DELEGATIONS).unwrap();
        let mut new_delegations = delegations;
        new_delegations.push_back(delegation);
        env.storage().instance().set(&DELEGATIONS, &new_delegations);

        // Emit delegation event
        env.events().publish(
            Symbol::new(&"VOTING_POWER_DELEGATED"),
            (delegator, delegatee, amount),
        );
    }

    /// Get balance
    pub fn balance_of(env: Env, account: Address) -> UInt128 {
        let balances: Map<Address, UInt128> = env.storage().instance().get(&BALANCES).unwrap();
        balances.get(account).unwrap_or(UInt128::from(0u32))
    }

    /// Get voting power (including delegations)
    pub fn get_voting_power(env: Env, account: Address) -> UInt128 {
        let balances: Map<Address, UInt128> = env.storage().instance().get(&BALANCES).unwrap();
        let base_balance = balances.get(account.clone()).unwrap_or(UInt128::from(0u32));
        
        // Subtract locked tokens
        let locked_amount = Self::get_locked_amount(env, account.clone());
        let available_balance = base_balance - locked_amount;

        // Add delegated power
        let delegated_to_me = Self::get_delegated_power(env, account.clone());
        
        available_balance + delegated_to_me
    }

    /// Get total supply
    pub fn total_supply(env: Env) -> UInt128 {
        let token_info: VotingToken = env.storage().instance().get(&TOKEN_INFO).unwrap();
        token_info.total_supply
    }

    /// Get token info
    pub fn get_token_info(env: Env) -> VotingToken {
        env.storage().instance().get(&TOKEN_INFO).unwrap()
    }

    /// Get allowance
    pub fn allowance(env: Env, owner: Address, spender: Address) -> UInt128 {
        let allowances: Map<Address, Map<Address, UInt128>> = env.storage().instance().get(&ALLOWANCES).unwrap();
        let owner_allowances = allowances.get(owner).unwrap_or(Map::new(&env));
        owner_allowances.get(spender).unwrap_or(UInt128::from(0u32))
    }

    /// Helper function to get locked amount for an account
    fn get_locked_amount(env: Env, account: Address) -> UInt128 {
        let locks: Vec<TokenLock> = env.storage().instance().get(&TOKEN_LOCKS).unwrap();
        let current_time = env.ledger().timestamp();
        let mut locked_amount = UInt128::from(0u32);

        for lock in locks.iter() {
            if lock.owner == account && !lock.released && current_time < lock.lock_end {
                locked_amount += lock.amount;
            }
        }

        locked_amount
    }

    /// Helper function to get delegated power to an account
    fn get_delegated_power(env: Env, account: Address) -> UInt128 {
        let delegations: Vec<Delegation> = env.storage().instance().get(&DELEGATIONS).unwrap();
        let current_time = env.ledger().timestamp();
        let mut delegated_power = UInt128::from(0u32);

        for delegation in delegations.iter() {
            if delegation.delegatee == account && 
               delegation.active && 
               current_time >= delegation.start_time && 
               current_time <= delegation.end_time {
                delegated_power += delegation.amount;
            }
        }

        delegated_power
    }

    /// Get locked tokens for an account
    pub fn get_locked_tokens(env: Env, account: Address) -> Vec<TokenLock> {
        let locks: Vec<TokenLock> = env.storage().instance().get(&TOKEN_LOCKS).unwrap();
        let mut account_locks = Vec::new(&env);

        for lock in locks.iter() {
            if lock.owner == account {
                account_locks.push_back(lock.clone());
            }
        }

        account_locks
    }

    /// Get delegations for an account
    pub fn get_delegations(env: Env, account: Address) -> Vec<Delegation> {
        let delegations: Vec<Delegation> = env.storage().instance().get(&DELEGATIONS).unwrap();
        let mut account_delegations = Vec::new(&env);

        for delegation in delegations.iter() {
            if delegation.delegator == account || delegation.delegatee == account {
                account_delegations.push_back(delegation.clone());
            }
        }

        account_delegations
    }
}
