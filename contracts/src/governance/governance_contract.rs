use soroban_sdk::{contract, contractimpl, contracttype, Address, Env, String, Vec, Map, Symbol, UInt128, IntoVal};
use soroban_sdk::token::TokenClient;

// Contract state
#[contracttype]
pub struct Proposal {
    pub id: UInt128,
    pub proposer: Address,
    pub title: String,
    pub description: String,
    pub proposal_type: ProposalType,
    pub start_time: UInt128,
    pub end_time: UInt128,
    pub quorum: UInt128,
    pub yes_votes: UInt128,
    pub no_votes: UInt128,
    pub abstain_votes: UInt128,
    pub executed: bool,
    pub metadata: Map<Symbol, String>,
}

#[contracttype]
pub enum ProposalType {
    TokenTransfer {
        token: Address,
        to: Address,
        amount: UInt128,
    },
    ParameterChange {
        parameter: Symbol,
        value: String,
    },
    ContractUpgrade {
        new_contract: Address,
    },
    TreasuryWithdrawal {
        amount: UInt128,
        reason: String,
    },
    Custom {
        action_hash: String,
    },
}

#[contracttype]
pub struct VotingPower {
    pub address: Address,
    pub power: UInt128,
    pub last_updated: UInt128,
    pub delegated_to: Option<Address>,
    pub delegated_from: Vec<Address>,
}

#[contracttype]
pub struct GovernanceConfig {
    pub voting_token: Address,
    pub quorum_percentage: UInt128, // Basis points (10000 = 100%)
    pub voting_period: UInt128,      // In seconds
    pub execution_delay: UInt128,    // In seconds
    pub proposal_threshold: UInt128, // Minimum tokens required to propose
    pub max_proposals: UInt128,     // Maximum active proposals
    pub delegation_enabled: bool,
    pub quadratic_voting: bool,
}

#[contracttype]
pub struct Treasury {
    pub tokens: Map<Address, UInt128>,
    pub total_value: UInt128,
    pub last_updated: UInt128,
    pub authorized_withdrawers: Vec<Address>,
}

const PROPOSAL_COUNTER: Symbol = Symbol::new(&"PROPOSAL_COUNTER");
const PROPOSALS: Symbol = Symbol::new(&"PROPOSALS");
const VOTING_POWER: Symbol = Symbol::new(&"VOTING_POWER");
const CONFIG: Symbol = Symbol::new(&"CONFIG");
const TREASURY: Symbol = Symbol::new(&"TREASURY");
const DELEGATIONS: Symbol = Symbol::new(&"DELEGATIONS");

#[contract]
pub struct GovernanceContract;

#[contractimpl]
impl GovernanceContract {
    /// Initialize the governance contract
    pub fn initialize(
        env: Env,
        admin: Address,
        voting_token: Address,
        quorum_percentage: UInt128,
        voting_period: UInt128,
        execution_delay: UInt128,
        proposal_threshold: UInt128,
    ) {
        // Only allow initialization once
        if env.storage().instance().has(&CONFIG) {
            panic!("already initialized");
        }

        let config = GovernanceConfig {
            voting_token,
            quorum_percentage,
            voting_period,
            execution_delay,
            proposal_threshold,
            max_proposals: 100,
            delegation_enabled: true,
            quadratic_voting: false,
        };

        env.storage().instance().set(&CONFIG, &config);
        env.storage().instance().set(&PROPOSAL_COUNTER, &UInt128::from(0u32));
        
        // Initialize treasury
        let treasury = Treasury {
            tokens: Map::new(&env),
            total_value: UInt128::from(0u32),
            last_updated: env.ledger().timestamp(),
            authorized_withdrawers: Vec::new(&env),
        };
        env.storage().instance().set(&TREASURY, &treasury);
    }

    /// Create a new proposal
    pub fn create_proposal(
        env: Env,
        proposer: Address,
        title: String,
        description: String,
        proposal_type: ProposalType,
        metadata: Map<Symbol, String>,
    ) -> UInt128 {
        let config: GovernanceConfig = env.storage().instance().get(&CONFIG).unwrap();
        
        // Check if proposer has enough tokens
        let proposer_power = Self::get_voting_power(env, proposer.clone());
        if proposer_power < config.proposal_threshold {
            panic!("insufficient tokens to propose");
        }

        // Check maximum active proposals
        let active_proposals = Self::get_active_proposals(env);
        if active_proposals.len() >= config.max_proposals {
            panic!("maximum active proposals reached");
        }

        let proposal_id = env.storage().instance().get::<_, UInt128>(&PROPOSAL_COUNTER)
            .unwrap_or(UInt128::from(0u32)) + UInt128::from(1u32);
        
        let current_time = env.ledger().timestamp();
        let proposal = Proposal {
            id: proposal_id,
            proposer: proposer.clone(),
            title,
            description,
            proposal_type,
            start_time: current_time,
            end_time: current_time + config.voting_period,
            quorum: (Self::get_total_voting_power(env) * config.quorum_percentage) / 10000u32.into(),
            yes_votes: UInt128::from(0u32),
            no_votes: UInt128::from(0u32),
            abstain_votes: UInt128::from(0u32),
            executed: false,
            metadata,
        };

        env.storage().instance().set(&PROPOSAL_COUNTER, &proposal_id);
        env.storage().instance().set(&Symbol::new(&format!("PROPOSAL_{}", proposal_id)), &proposal);

        // Emit proposal created event
        env.events().publish(
            (Symbol::new(&"PROPOSAL_CREATED"), proposal_id),
            (proposer, proposal.title, proposal.start_time, proposal.end_time),
        );

        proposal_id
    }

    /// Vote on a proposal
    pub fn vote(
        env: Env,
        voter: Address,
        proposal_id: UInt128,
        vote_type: VoteType,
        voting_power: Option<UInt128>,
    ) {
        let proposal_key = Symbol::new(&format!("PROPOSAL_{}", proposal_id));
        let mut proposal: Proposal = env.storage().instance().get(&proposal_key)
            .unwrap_or_else(|| panic!("proposal not found"));

        let current_time = env.ledger().timestamp();
        if current_time < proposal.start_time || current_time > proposal.end_time {
            panic!("voting period not active");
        }

        if proposal.executed {
            panic!("proposal already executed");
        }

        let config: GovernanceConfig = env.storage().instance().get(&CONFIG).unwrap();
        let voter_power = voting_power.unwrap_or(Self::get_voting_power(env, voter.clone()));

        if voter_power == 0u32.into() {
            panic!("no voting power");
        }

        // Check if already voted
        let vote_key = Symbol::new(&format!("VOTE_{}_{}", proposal_id, voter));
        if env.storage().instance().has(&vote_key) {
            panic!("already voted");
        }

        // Apply quadratic voting if enabled
        let final_power = if config.quadratic_voting {
            Self::calculate_quadratic_voting_power(voter_power)
        } else {
            voter_power
        };

        match vote_type {
            VoteType::Yes => proposal.yes_votes += final_power,
            VoteType::No => proposal.no_votes += final_power,
            VoteType::Abstain => proposal.abstain_votes += final_power,
        }

        // Record vote
        env.storage().instance().set(&vote_key, &final_power);

        // Update proposal
        env.storage().instance().set(&proposal_key, &proposal);

        // Emit vote event
        env.events().publish(
            (Symbol::new(&"VOTE_CAST"), proposal_id),
            (voter, vote_type, final_power),
        );
    }

    /// Execute a successful proposal
    pub fn execute_proposal(env: Env, executor: Address, proposal_id: UInt128) {
        let proposal_key = Symbol::new(&format!("PROPOSAL_{}", proposal_id));
        let mut proposal: Proposal = env.storage().instance().get(&proposal_key)
            .unwrap_or_else(|| panic!("proposal not found"));

        if proposal.executed {
            panic!("proposal already executed");
        }

        let current_time = env.ledger().timestamp();
        if current_time <= proposal.end_time {
            panic!("voting period not ended");
        }

        // Check if proposal passed
        let total_votes = proposal.yes_votes + proposal.no_votes + proposal.abstain_votes;
        if total_votes < proposal.quorum {
            panic!("quorum not reached");
        }

        if proposal.yes_votes <= proposal.no_votes {
            panic!("proposal did not pass");
        }

        // Execute proposal based on type
        match &proposal.proposal_type {
            ProposalType::TokenTransfer { token, to, amount } => {
                let token_client = TokenClient::new(&env, token);
                token_client.transfer(&env.storage().instance().get(&TREASURY).unwrap().tokens.get(token).unwrap_or(UInt128::from(0u32)), to, amount);
            },
            ProposalType::ParameterChange { parameter, value } => {
                Self::update_parameter(env, *parameter, value.clone());
            },
            ProposalType::ContractUpgrade { new_contract } => {
                Self::upgrade_contract(env, new_contract);
            },
            ProposalType::TreasuryWithdrawal { amount, reason } => {
                Self::withdraw_from_treasury(env, executor, *amount, reason.clone());
            },
            ProposalType::Custom { action_hash } => {
                Self::execute_custom_action(env, action_hash.clone());
            },
        }

        proposal.executed = true;
        env.storage().instance().set(&proposal_key, &proposal);

        // Emit execution event
        env.events().publish(
            (Symbol::new(&"PROPOSAL_EXECUTED"), proposal_id),
            (executor, current_time),
        );
    }

    /// Delegate voting power
    pub fn delegate(env: Env, delegator: Address, delegatee: Address) {
        let config: GovernanceConfig = env.storage().instance().get(&CONFIG).unwrap();
        
        if !config.delegation_enabled {
            panic!("delegation not enabled");
        }

        if delegator == delegatee {
            panic!("cannot delegate to self");
        }

        // Update delegation records
        let delegator_key = Symbol::new(&format!("VP_{}", delegator));
        let mut delegator_vp: VotingPower = env.storage().instance().get(&delegator_key)
            .unwrap_or_else(|| VotingPower {
                address: delegator.clone(),
                power: UInt128::from(0u32),
                last_updated: env.ledger().timestamp(),
                delegated_to: None,
                delegated_from: Vec::new(&env),
            });

        let delegatee_key = Symbol::new(&format!("VP_{}", delegatee));
        let mut delegatee_vp: VotingPower = env.storage().instance().get(&delegatee_key)
            .unwrap_or_else(|| VotingPower {
                address: delegatee.clone(),
                power: UInt128::from(0u32),
                last_updated: env.ledger().timestamp(),
                delegated_to: None,
                delegated_from: Vec::new(&env),
            });

        // Remove previous delegation if exists
        if let Some(previous_delegatee) = &delegator_vp.delegated_to {
            let prev_key = Symbol::new(&format!("VP_{}", previous_delegatee));
            let mut prev_vp: VotingPower = env.storage().instance().get(&prev_key).unwrap();
            prev_vp.delegated_from.remove(delegator_vp.delegated_from.iter().position(|x| x == delegator).unwrap());
            env.storage().instance().set(&prev_key, &prev_vp);
        }

        // Set new delegation
        delegator_vp.delegated_to = Some(delegatee.clone());
        delegatee_vp.delegated_from.push_back(delegator);

        // Update storage
        env.storage().instance().set(&delegator_key, &delegator_vp);
        env.storage().instance().set(&delegatee_key, &delegatee_vp);

        // Emit delegation event
        env.events().publish(
            Symbol::new(&"DELEGATED"),
            (delegator, delegatee),
        );
    }

    /// Update voting power based on token holdings
    pub fn update_voting_power(env: Env, address: Address) {
        let config: GovernanceConfig = env.storage().instance().get(&CONFIG).unwrap();
        let token_client = TokenClient::new(&env, &config.voting_token);
        let balance = token_client.balance(&address);

        let vp_key = Symbol::new(&format!("VP_{}", address));
        let mut vp: VotingPower = env.storage().instance().get(&vp_key)
            .unwrap_or_else(|| VotingPower {
                address: address.clone(),
                power: UInt128::from(0u32),
                last_updated: env.ledger().timestamp(),
                delegated_to: None,
                delegated_from: Vec::new(&env),
            });

        vp.power = balance;
        vp.last_updated = env.ledger().timestamp();

        env.storage().instance().set(&vp_key, &vp);
    }

    /// Get voting power for an address (including delegations)
    pub fn get_voting_power(env: Env, address: Address) -> UInt128 {
        let vp_key = Symbol::new(&format!("VP_{}", address));
        let vp: VotingPower = env.storage().instance().get(&vp_key)
            .unwrap_or_else(|| VotingPower {
                address: address.clone(),
                power: UInt128::from(0u32),
                last_updated: env.ledger().timestamp(),
                delegated_to: None,
                delegated_from: Vec::new(&env),
            });

        let mut total_power = vp.power;

        // Add delegated power from others
        for delegator in vp.delegated_from.iter() {
            let delegator_key = Symbol::new(&format!("VP_{}", delegator));
            let delegator_vp: VotingPower = env.storage().instance().get(&delegator_key).unwrap();
            total_power += delegator_vp.power;
        }

        total_power
    }

    /// Get total voting power in the system
    pub fn get_total_voting_power(env: Env) -> UInt128 {
        let config: GovernanceConfig = env.storage().instance().get(&CONFIG).unwrap();
        let token_client = TokenClient::new(&env, &config.voting_token);
        token_client.total_supply()
    }

    /// Get proposal details
    pub fn get_proposal(env: Env, proposal_id: UInt128) -> Proposal {
        let proposal_key = Symbol::new(&format!("PROPOSAL_{}", proposal_id));
        env.storage().instance().get(&proposal_key)
            .unwrap_or_else(|| panic!("proposal not found"))
    }

    /// Get active proposals
    pub fn get_active_proposals(env: Env) -> Vec<Proposal> {
        let current_time = env.ledger().timestamp();
        let mut active_proposals = Vec::new(&env);
        
        // This is a simplified version - in practice, you'd want to optimize this
        let counter = env.storage().instance().get::<_, UInt128>(&PROPOSAL_COUNTER)
            .unwrap_or(UInt128::from(0u32));

        for i in 1..=counter {
            let proposal_key = Symbol::new(&format!("PROPOSAL_{}", i));
            if let Some(proposal) = env.storage().instance().get::<_, Proposal>(&proposal_key) {
                if current_time >= proposal.start_time && current_time <= proposal.end_time && !proposal.executed {
                    active_proposals.push_back(proposal);
                }
            }
        }

        active_proposals
    }

    /// Helper function to calculate quadratic voting power
    fn calculate_quadratic_voting_power(power: UInt128) -> UInt128 {
        // For quadratic voting, power = sqrt(tokens * 1000000) to maintain precision
        let power_u128: u128 = power.into();
        let sqrt_power = (power_u128 * 1000000).checked_sqrt().unwrap_or(0);
        UInt128::from(sqrt_power)
    }

    /// Helper function to update parameters
    fn update_parameter(env: Env, parameter: Symbol, value: String) {
        // Implementation depends on specific parameters
        env.events().publish(
            Symbol::new(&"PARAMETER_UPDATED"),
            (parameter, value),
        );
    }

    /// Helper function to upgrade contract
    fn upgrade_contract(env: Env, new_contract: Address) {
        // Implementation for contract upgrade
        env.events().publish(
            Symbol::new(&"CONTRACT_UPGRADED"),
            new_contract,
        );
    }

    /// Helper function to withdraw from treasury
    fn withdraw_from_treasury(env: Env, to: Address, amount: UInt128, reason: String) {
        // Implementation for treasury withdrawal
        env.events().publish(
            Symbol::new(&"TREASURY_WITHDRAWAL"),
            (to, amount, reason),
        );
    }

    /// Helper function to execute custom action
    fn execute_custom_action(env: Env, action_hash: String) {
        // Implementation for custom actions
        env.events().publish(
            Symbol::new(&"CUSTOM_ACTION_EXECUTED"),
            action_hash,
        );
    }
}

#[contracttype]
pub enum VoteType {
    Yes,
    No,
    Abstain,
}
