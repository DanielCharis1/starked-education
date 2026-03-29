use soroban_sdk::{contract, contractimpl, contracttype, Address, Env, String, UInt128, Map, Symbol, Vec};
use soroban_sdk::token::TokenClient;

#[contracttype]
pub struct TreasuryConfig {
    pub authorized_signers: Vec<Address>,
    pub multi_sig_threshold: UInt128, // Number of signatures required
    pub withdrawal_limits: Map<Address, UInt128>, // Per-token limits
    pub time_lock_period: UInt128, // In seconds
    pub emergency_signers: Vec<Address>,
}

#[contracttype]
pub struct WithdrawalRequest {
    pub id: UInt128,
    pub requester: Address,
    pub token: Address,
    pub amount: UInt128,
    pub recipient: Address,
    pub reason: String,
    pub created_at: UInt128,
    pub executable_at: UInt128,
    pub signatures: Vec<Address>,
    pub executed: bool,
}

#[contracttype]
pub struct TokenBalance {
    pub token: Address,
    pub balance: UInt128,
    pub last_updated: UInt128,
}

const TREASURY_CONFIG: Symbol = Symbol::new(&"TREASURY_CONFIG");
const WITHDRAWAL_COUNTER: Symbol = Symbol::new(&"WITHDRAWAL_COUNTER");
const WITHDRAWAL_REQUESTS: Symbol = Symbol::new(&"WITHDRAWAL_REQUESTS");
const TOKEN_BALANCES: Symbol = Symbol::new(&"TOKEN_BALANCES");
const SIGNATURES: Symbol = Symbol::new(&"SIGNATURES");

#[contract]
pub struct TreasuryContract;

#[contractimpl]
impl TreasuryContract {
    /// Initialize the treasury contract
    pub fn initialize(
        env: Env,
        admin: Address,
        authorized_signers: Vec<Address>,
        multi_sig_threshold: UInt128,
        time_lock_period: UInt128,
    ) {
        if env.storage().instance().has(&TREASURY_CONFIG) {
            panic!("already initialized");
        }

        let config = TreasuryConfig {
            authorized_signers: authorized_signers.clone(),
            multi_sig_threshold,
            withdrawal_limits: Map::new(&env),
            time_lock_period,
            emergency_signers: Vec::new(&env),
        };

        env.storage().instance().set(&TREASURY_CONFIG, &config);
        env.storage().instance().set(&WITHDRAWAL_COUNTER, &UInt128::from(0u32));
    }

    /// Deposit tokens into treasury
    pub fn deposit(env: Env, from: Address, token: Address, amount: UInt128) {
        let token_client = TokenClient::new(&env, &token);
        
        // Transfer tokens to treasury
        token_client.transfer(&from, &env.current_contract_address(), amount);

        // Update balance
        Self::update_token_balance(env, token, amount, true);

        // Emit deposit event
        env.events().publish(
            Symbol::new(&"DEPOSIT"),
            (from, token, amount),
        );
    }

    /// Create withdrawal request
    pub fn create_withdrawal_request(
        env: Env,
        requester: Address,
        token: Address,
        amount: UInt128,
        recipient: Address,
        reason: String,
    ) -> UInt128 {
        let config: TreasuryConfig = env.storage().instance().get(&TREASURY_CONFIG).unwrap();
        
        // Verify requester is authorized
        if !config.authorized_signers.contains(&requester) && 
           !config.emergency_signers.contains(&requester) {
            panic!("unauthorized requester");
        }

        // Check withdrawal limit
        if let Some(limit) = config.withdrawal_limits.get(token) {
            if amount > limit {
                panic!("exceeds withdrawal limit");
            }
        }

        // Check sufficient balance
        let current_balance = Self::get_token_balance(env, token.clone());
        if amount > current_balance {
            panic!("insufficient treasury balance");
        }

        let request_id = env.storage().instance().get::<_, UInt128>(&WITHDRAWAL_COUNTER)
            .unwrap_or(UInt128::from(0u32)) + UInt128::from(1u32);

        let current_time = env.ledger().timestamp();
        let withdrawal_request = WithdrawalRequest {
            id: request_id,
            requester: requester.clone(),
            token: token.clone(),
            amount,
            recipient: recipient.clone(),
            reason,
            created_at: current_time,
            executable_at: current_time + config.time_lock_period,
            signatures: Vec::new(&env),
            executed: false,
        };

        env.storage().instance().set(&WITHDRAWAL_COUNTER, &request_id);
        env.storage().instance().set(
            &Symbol::new(&format!("WR_{}", request_id)),
            &withdrawal_request
        );

        // Auto-sign if requester is authorized
        Self::sign_withdrawal_request(env, request_id, requester);

        // Emit request created event
        env.events().publish(
            Symbol::new(&"WITHDRAWAL_REQUEST_CREATED"),
            (request_id, requester, token, amount, recipient),
        );

        request_id
    }

    /// Sign a withdrawal request
    pub fn sign_withdrawal_request(env: Env, request_id: UInt128, signer: Address) {
        let config: TreasuryConfig = env.storage().instance().get(&TREASURY_CONFIG).unwrap();
        
        // Verify signer is authorized
        if !config.authorized_signers.contains(&signer) && 
           !config.emergency_signers.contains(&signer) {
            panic!("unauthorized signer");
        }

        let request_key = Symbol::new(&format!("WR_{}", request_id));
        let mut request: WithdrawalRequest = env.storage().instance().get(&request_key)
            .unwrap_or_else(|| panic!("withdrawal request not found"));

        if request.executed {
            panic!("request already executed");
        }

        // Check if already signed
        if request.signatures.contains(&signer) {
            panic!("already signed");
        }

        // Add signature
        request.signatures.push_back(signer.clone());
        env.storage().instance().set(&request_key, &request);

        // Emit signature event
        env.events().publish(
            Symbol::new(&"WITHDRAWAL_SIGNED"),
            (request_id, signer, request.signatures.len()),
        );

        // Auto-execute if threshold reached and time lock passed
        if request.signatures.len() >= config.multi_sig_threshold {
            let current_time = env.ledger().timestamp();
            if current_time >= request.executable_at {
                Self::execute_withdrawal(env, request_id);
            }
        }
    }

    /// Execute withdrawal request
    pub fn execute_withdrawal(env: Env, request_id: UInt128) {
        let config: TreasuryConfig = env.storage().instance().get(&TREASURY_CONFIG).unwrap();
        
        let request_key = Symbol::new(&format!("WR_{}", request_id));
        let mut request: WithdrawalRequest = env.storage().instance().get(&request_key)
            .unwrap_or_else(|| panic!("withdrawal request not found"));

        if request.executed {
            panic!("request already executed");
        }

        let current_time = env.ledger().timestamp();
        if current_time < request.executable_at {
            panic!("time lock not passed");
        }

        // Check signature threshold
        if request.signatures.len() < config.multi_sig_threshold {
            panic!("insufficient signatures");
        }

        // Execute withdrawal
        let token_client = TokenClient::new(&env, &request.token);
        token_client.transfer(&env.current_contract_address(), &request.recipient, request.amount);

        // Update balance
        Self::update_token_balance(env, request.token.clone(), request.amount, false);

        // Mark as executed
        request.executed = true;
        env.storage().instance().set(&request_key, &request);

        // Emit execution event
        env.events().publish(
            Symbol::new(&"WITHDRAWAL_EXECUTED"),
            (request_id, request.recipient, request.token, request.amount),
        );
    }

    /// Emergency withdrawal (bypasses time lock)
    pub fn emergency_withdrawal(
        env: Env,
        emergency_signer: Address,
        token: Address,
        amount: UInt128,
        recipient: Address,
        reason: String,
    ) {
        let config: TreasuryConfig = env.storage().instance().get(&TREASURY_CONFIG).unwrap();
        
        // Verify emergency signer
        if !config.emergency_signers.contains(&emergency_signer) {
            panic!("not an emergency signer");
        }

        // Check sufficient balance
        let current_balance = Self::get_token_balance(env, token.clone());
        if amount > current_balance {
            panic!("insufficient treasury balance");
        }

        // Execute withdrawal immediately
        let token_client = TokenClient::new(&env, &token);
        token_client.transfer(&env.current_contract_address(), &recipient, amount);

        // Update balance
        Self::update_token_balance(env, token.clone(), amount, false);

        // Emit emergency withdrawal event
        env.events().publish(
            Symbol::new(&"EMERGENCY_WITHDRAWAL"),
            (emergency_signer, recipient, token, amount, reason),
        );
    }

    /// Update withdrawal limits
    pub fn update_withdrawal_limit(
        env: Env,
        admin: Address,
        token: Address,
        limit: UInt128,
    ) {
        let mut config: TreasuryConfig = env.storage().instance().get(&TREASURY_CONFIG).unwrap();
        
        // Verify admin (this should be checked against governance contract)
        // In practice, this would be called by the governance contract
        
        config.withdrawal_limits.set(token.clone(), limit);
        env.storage().instance().set(&TREASURY_CONFIG, &config);

        // Emit limit update event
        env.events().publish(
            Symbol::new(&"WITHDRAWAL_LIMIT_UPDATED"),
            (token, limit),
        );
    }

    /// Add authorized signer
    pub fn add_authorized_signer(env: Env, admin: Address, signer: Address) {
        let mut config: TreasuryConfig = env.storage().instance().get(&TREASURY_CONFIG).unwrap();
        
        if config.authorized_signers.contains(&signer) {
            panic!("signer already authorized");
        }

        config.authorized_signers.push_back(signer.clone());
        env.storage().instance().set(&TREASURY_CONFIG, &config);

        // Emit signer added event
        env.events().publish(
            Symbol::new(&"SIGNER_ADDED"),
            signer,
        );
    }

    /// Remove authorized signer
    pub fn remove_authorized_signer(env: Env, admin: Address, signer: Address) {
        let mut config: TreasuryConfig = env.storage().instance().get(&TREASURY_CONFIG).unwrap();
        
        if let Some(index) = config.authorized_signers.iter().position(|x| x == signer) {
            config.authorized_signers.remove(index);
            env.storage().instance().set(&TREASURY_CONFIG, &config);

            // Emit signer removed event
            env.events().publish(
                Symbol::new(&"SIGNER_REMOVED"),
                signer,
            );
        } else {
            panic!("signer not found");
        }
    }

    /// Get token balance
    pub fn get_token_balance(env: Env, token: Address) -> UInt128 {
        let balance_key = Symbol::new(&format!("BALANCE_{}", token));
        if let Some(balance) = env.storage().instance().get::<_, UInt128>(&balance_key) {
            balance
        } else {
            UInt128::from(0u32)
        }
    }

    /// Get all token balances
    pub fn get_all_balances(env: Env) -> Vec<TokenBalance> {
        let mut balances = Vec::new(&env);
        
        // This is a simplified version - in practice, you'd want to optimize this
        // by maintaining a list of tracked tokens
        
        balances
    }

    /// Get withdrawal request
    pub fn get_withdrawal_request(env: Env, request_id: UInt128) -> WithdrawalRequest {
        let request_key = Symbol::new(&format!("WR_{}", request_id));
        env.storage().instance().get(&request_key)
            .unwrap_or_else(|| panic!("withdrawal request not found"))
    }

    /// Get pending withdrawal requests
    pub fn get_pending_requests(env: Env) -> Vec<WithdrawalRequest> {
        let mut pending = Vec::new(&env);
        let counter = env.storage().instance().get::<_, UInt128>(&WITHDRAWAL_COUNTER)
            .unwrap_or(UInt128::from(0u32));

        for i in 1..=counter {
            let request_key = Symbol::new(&format!("WR_{}", i));
            if let Some(request) = env.storage().instance().get::<_, WithdrawalRequest>(&request_key) {
                if !request.executed {
                    pending.push_back(request);
                }
            }
        }

        pending
    }

    /// Helper function to update token balance
    fn update_token_balance(env: Env, token: Address, amount: UInt128, is_deposit: bool) {
        let balance_key = Symbol::new(&format!("BALANCE_{}", token));
        let current_balance = env.storage().instance().get::<_, UInt128>(&balance_key)
            .unwrap_or(UInt128::from(0u32));

        let new_balance = if is_deposit {
            current_balance + amount
        } else {
            current_balance - amount
        };

        env.storage().instance().set(&balance_key, &new_balance);
    }

    /// Get treasury configuration
    pub fn get_config(env: Env) -> TreasuryConfig {
        env.storage().instance().get(&TREASURY_CONFIG).unwrap()
    }

    /// Get total treasury value (in base token)
    pub fn get_total_value(env: Env, base_token: Address) -> UInt128 {
        let base_balance = Self::get_token_balance(env, base_token);
        
        // In practice, you'd want to calculate the value of all tokens
        // based on some price oracle, but for simplicity we'll just return the base token balance
        base_balance
    }
}
