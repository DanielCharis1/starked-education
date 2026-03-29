import { Pool } from 'pg';
import {
  Proposal,
  Vote,
  WithdrawalRequest,
  Deposit,
  EmergencyWithdrawal,
  Delegation,
  GovernanceConfig,
  TreasuryConfig,
  TokenBalance,
} from './types';

export class DatabaseService {
  private pool: Pool;

  constructor(databaseUrl: string) {
    this.pool = new Pool({
      connectionString: databaseUrl,
    });
  }

  // Proposal methods
  async createProposal(proposal: Proposal): Promise<void> {
    const query = `
      INSERT INTO proposals (
        id, proposer, title, description, proposal_type, 
        start_time, end_time, quorum, yes_votes, no_votes, 
        abstain_votes, executed, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
    `;
    
    await this.pool.query(query, [
      proposal.id,
      proposal.proposer,
      proposal.title,
      proposal.description,
      JSON.stringify(proposal.proposalType),
      proposal.startTime,
      proposal.endTime,
      proposal.quorum,
      proposal.yesVotes,
      proposal.noVotes,
      proposal.abstainVotes,
      proposal.executed,
      JSON.stringify(proposal.metadata),
    ]);
  }

  async getProposal(proposalId: string): Promise<Proposal | null> {
    const query = 'SELECT * FROM proposals WHERE id = $1';
    const result = await this.pool.query(query, [proposalId]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToProposal(result.rows[0]);
  }

  async updateProposal(proposalId: string, updates: Partial<Proposal>): Promise<void> {
    const fields = [];
    const values = [];
    let paramIndex = 1;

    if (updates.yesVotes !== undefined) {
      fields.push(`yes_votes = $${paramIndex++}`);
      values.push(updates.yesVotes);
    }
    if (updates.noVotes !== undefined) {
      fields.push(`no_votes = $${paramIndex++}`);
      values.push(updates.noVotes);
    }
    if (updates.abstainVotes !== undefined) {
      fields.push(`abstain_votes = $${paramIndex++}`);
      values.push(updates.abstainVotes);
    }
    if (updates.executed !== undefined) {
      fields.push(`executed = $${paramIndex++}`);
      values.push(updates.executed);
    }

    if (fields.length === 0) return;

    const query = `UPDATE proposals SET ${fields.join(', ')} WHERE id = $${paramIndex}`;
    values.push(proposalId);

    await this.pool.query(query, values);
  }

  async getActiveProposals(): Promise<Proposal[]> {
    const query = `
      SELECT * FROM proposals 
      WHERE executed = false AND end_time > $1 
      ORDER BY created_at DESC
    `;
    const result = await this.pool.query(query, [Date.now()]);
    return result.rows.map(row => this.mapRowToProposal(row));
  }

  async getProposalHistory(limit: number = 50, offset: number = 0): Promise<Proposal[]> {
    const query = `
      SELECT * FROM proposals 
      ORDER BY created_at DESC 
      LIMIT $1 OFFSET $2
    `;
    const result = await this.pool.query(query, [limit, offset]);
    return result.rows.map(row => this.mapRowToProposal(row));
  }

  async getTotalProposals(): Promise<number> {
    const query = 'SELECT COUNT(*) FROM proposals';
    const result = await this.pool.query(query);
    return parseInt(result.rows[0].count);
  }

  async getActiveProposalsCount(): Promise<number> {
    const query = 'SELECT COUNT(*) FROM proposals WHERE executed = false AND end_time > $1';
    const result = await this.pool.query(query, [Date.now()]);
    return parseInt(result.rows[0].count);
  }

  // Vote methods
  async recordVote(vote: Vote): Promise<void> {
    const query = `
      INSERT INTO votes (proposal_id, voter, vote_type, voting_power, timestamp)
      VALUES ($1, $2, $3, $4, $5)
    `;
    
    await this.pool.query(query, [
      vote.proposalId,
      vote.voter,
      vote.voteType,
      vote.votingPower,
      vote.timestamp,
    ]);
  }

  async hasVoted(proposalId: string, voter: string): Promise<boolean> {
    const query = 'SELECT 1 FROM votes WHERE proposal_id = $1 AND voter = $2';
    const result = await this.pool.query(query, [proposalId, voter]);
    return result.rows.length > 0;
  }

  async getProposalVotes(proposalId: string): Promise<Vote[]> {
    const query = 'SELECT * FROM votes WHERE proposal_id = $1 ORDER BY timestamp DESC';
    const result = await this.pool.query(query, [proposalId]);
    return result.rows.map(row => this.mapRowToVote(row));
  }

  async getRecentVotes(limit: number = 10): Promise<Vote[]> {
    const query = 'SELECT * FROM votes ORDER BY timestamp DESC LIMIT $1';
    const result = await this.pool.query(query, [limit]);
    return result.rows.map(row => this.mapRowToVote(row));
  }

  // Withdrawal request methods
  async createWithdrawalRequest(request: WithdrawalRequest): Promise<void> {
    const query = `
      INSERT INTO withdrawal_requests (
        id, requester, token, amount, recipient, reason,
        created_at, executable_at, signatures, executed
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `;
    
    await this.pool.query(query, [
      request.id,
      request.requester,
      request.token,
      request.amount,
      request.recipient,
      request.reason,
      request.createdAt,
      request.executableAt,
      JSON.stringify(request.signatures),
      request.executed,
    ]);
  }

  async getWithdrawalRequest(requestId: string): Promise<WithdrawalRequest | null> {
    const query = 'SELECT * FROM withdrawal_requests WHERE id = $1';
    const result = await this.pool.query(query, [requestId]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToWithdrawalRequest(result.rows[0]);
  }

  async updateWithdrawalRequest(requestId: string, updates: Partial<WithdrawalRequest>): Promise<void> {
    const fields = [];
    const values = [];
    let paramIndex = 1;

    if (updates.signatures !== undefined) {
      fields.push(`signatures = $${paramIndex++}`);
      values.push(JSON.stringify(updates.signatures));
    }
    if (updates.executed !== undefined) {
      fields.push(`executed = $${paramIndex++}`);
      values.push(updates.executed);
    }

    if (fields.length === 0) return;

    const query = `UPDATE withdrawal_requests SET ${fields.join(', ')} WHERE id = $${paramIndex}`;
    values.push(requestId);

    await this.pool.query(query, values);
  }

  async addSignatureToRequest(requestId: string, signer: string): Promise<void> {
    const query = `
      UPDATE withdrawal_requests 
      SET signatures = array_append(signatures, $1) 
      WHERE id = $2
    `;
    
    await this.pool.query(query, [signer, requestId]);
  }

  async getPendingWithdrawalRequests(): Promise<WithdrawalRequest[]> {
    const query = `
      SELECT * FROM withdrawal_requests 
      WHERE executed = false 
      ORDER BY created_at DESC
    `;
    const result = await this.pool.query(query);
    return result.rows.map(row => this.mapRowToWithdrawalRequest(row));
  }

  async getRecentWithdrawals(limit: number = 10): Promise<WithdrawalRequest[]> {
    const query = `
      SELECT * FROM withdrawal_requests 
      WHERE executed = true 
      ORDER BY created_at DESC 
      LIMIT $1
    `;
    const result = await this.pool.query(query, [limit]);
    return result.rows.map(row => this.mapRowToWithdrawalRequest(row));
  }

  // Treasury methods
  async updateTokenBalance(token: string, amount: number, isDeposit: boolean): Promise<void> {
    const query = `
      INSERT INTO token_balances (token, balance, last_updated)
      VALUES ($1, $2, $3)
      ON CONFLICT (token) 
      DO UPDATE SET 
        balance = token_balances.balance + $2,
        last_updated = $3
    `;
    
    await this.pool.query(query, [
      token,
      isDeposit ? amount : -amount,
      Date.now(),
    ]);
  }

  async getTokenBalance(token: string): Promise<number> {
    const query = 'SELECT balance FROM token_balances WHERE token = $1';
    const result = await this.pool.query(query, [token]);
    return result.rows.length > 0 ? parseFloat(result.rows[0].balance) : 0;
  }

  async getAllTokenBalances(): Promise<Record<string, number>> {
    const query = 'SELECT * FROM token_balances';
    const result = await this.pool.query(query);
    const balances: Record<string, number> = {};
    
    result.rows.forEach(row => {
      balances[row.token] = parseFloat(row.balance);
    });
    
    return balances;
  }

  async recordDeposit(deposit: Deposit): Promise<void> {
    const query = `
      INSERT INTO deposits (from_address, token, amount, reason, timestamp)
      VALUES ($1, $2, $3, $4, $5)
    `;
    
    await this.pool.query(query, [
      deposit.from,
      deposit.token,
      deposit.amount,
      deposit.reason,
      deposit.timestamp,
    ]);
  }

  async recordEmergencyWithdrawal(withdrawal: EmergencyWithdrawal): Promise<void> {
    const query = `
      INSERT INTO emergency_withdrawals (
        emergency_signer, token, amount, recipient, reason, timestamp
      ) VALUES ($1, $2, $3, $4, $5, $6)
    `;
    
    await this.pool.query(query, [
      withdrawal.emergencySigner,
      withdrawal.token,
      withdrawal.amount,
      withdrawal.recipient,
      withdrawal.reason,
      withdrawal.timestamp,
    ]);
  }

  async getRecentDeposits(limit: number = 10): Promise<Deposit[]> {
    const query = 'SELECT * FROM deposits ORDER BY timestamp DESC LIMIT $1';
    const result = await this.pool.query(query, [limit]);
    return result.rows.map(row => this.mapRowToDeposit(row));
  }

  // Delegation methods
  async createDelegation(delegation: Delegation): Promise<void> {
    const query = `
      INSERT INTO delegations (
        delegator, delegatee, amount, start_time, end_time, active
      ) VALUES ($1, $2, $3, $4, $5, $6)
    `;
    
    await this.pool.query(query, [
      delegation.delegator,
      delegation.delegatee,
      delegation.amount,
      delegation.startTime,
      delegation.endTime,
      delegation.active,
    ]);
  }

  async getDelegations(address: string): Promise<Delegation[]> {
    const query = `
      SELECT * FROM delegations 
      WHERE delegator = $1 OR delegatee = $1 
      ORDER BY start_time DESC
    `;
    const result = await this.pool.query(query, [address]);
    return result.rows.map(row => this.mapRowToDelegation(row));
  }

  // Configuration methods
  async updateGovernanceConfig(config: GovernanceConfig): Promise<void> {
    const query = `
      INSERT INTO governance_config (config_data)
      VALUES ($1)
      ON CONFLICT (id) 
      DO UPDATE SET config_data = $1, updated_at = NOW()
    `;
    
    await this.pool.query(query, [JSON.stringify(config)]);
  }

  async getGovernanceConfig(): Promise<GovernanceConfig | null> {
    const query = 'SELECT config_data FROM governance_config WHERE id = 1';
    const result = await this.pool.query(query);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return result.rows[0].config_data;
  }

  async updateTreasuryConfig(config: TreasuryConfig): Promise<void> {
    const query = `
      INSERT INTO treasury_config (config_data)
      VALUES ($1)
      ON CONFLICT (id) 
      DO UPDATE SET config_data = $1, updated_at = NOW()
    `;
    
    await this.pool.query(query, [JSON.stringify(config)]);
  }

  async getTreasuryConfig(): Promise<TreasuryConfig | null> {
    const query = 'SELECT config_data FROM treasury_config WHERE id = 1';
    const result = await this.pool.query(query);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return result.rows[0].config_data;
  }

  async setTreasuryConfig(config: TreasuryConfig): Promise<void> {
    await this.updateTreasuryConfig(config);
  }

  // Helper methods for mapping rows to objects
  private mapRowToProposal(row: any): Proposal {
    return {
      id: row.id,
      proposer: row.proposer,
      title: row.title,
      description: row.description,
      proposalType: row.proposal_type,
      startTime: row.start_time,
      endTime: row.end_time,
      quorum: row.quorum,
      yesVotes: row.yes_votes,
      noVotes: row.no_votes,
      abstainVotes: row.abstain_votes,
      executed: row.executed,
      metadata: row.metadata,
    };
  }

  private mapRowToVote(row: any): Vote {
    return {
      proposalId: row.proposal_id,
      voter: row.voter,
      voteType: row.vote_type,
      votingPower: row.voting_power,
      timestamp: row.timestamp,
    };
  }

  private mapRowToWithdrawalRequest(row: any): WithdrawalRequest {
    return {
      id: row.id,
      requester: row.requester,
      token: row.token,
      amount: row.amount,
      recipient: row.recipient,
      reason: row.reason,
      createdAt: row.created_at,
      executableAt: row.executable_at,
      signatures: row.signatures,
      executed: row.executed,
    };
  }

  private mapRowToDeposit(row: any): Deposit {
    return {
      from: row.from_address,
      token: row.token,
      amount: row.amount,
      reason: row.reason,
      timestamp: row.timestamp,
    };
  }

  private mapRowToDelegation(row: any): Delegation {
    return {
      delegator: row.delegator,
      delegatee: row.delegatee,
      amount: row.amount,
      startTime: row.start_time,
      endTime: row.end_time,
      active: row.active,
    };
  }

  // Initialize database tables
  async initializeTables(): Promise<void> {
    const tables = [
      `CREATE TABLE IF NOT EXISTS proposals (
        id VARCHAR(255) PRIMARY KEY,
        proposer VARCHAR(255) NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        proposal_type JSONB NOT NULL,
        start_time BIGINT NOT NULL,
        end_time BIGINT NOT NULL,
        quorum BIGINT NOT NULL,
        yes_votes BIGINT DEFAULT 0,
        no_votes BIGINT DEFAULT 0,
        abstain_votes BIGINT DEFAULT 0,
        executed BOOLEAN DEFAULT FALSE,
        metadata JSONB,
        created_at TIMESTAMP DEFAULT NOW()
      )`,
      
      `CREATE TABLE IF NOT EXISTS votes (
        id SERIAL PRIMARY KEY,
        proposal_id VARCHAR(255) REFERENCES proposals(id),
        voter VARCHAR(255) NOT NULL,
        vote_type VARCHAR(10) NOT NULL,
        voting_power BIGINT NOT NULL,
        timestamp BIGINT NOT NULL,
        UNIQUE(proposal_id, voter)
      )`,
      
      `CREATE TABLE IF NOT EXISTS withdrawal_requests (
        id VARCHAR(255) PRIMARY KEY,
        requester VARCHAR(255) NOT NULL,
        token VARCHAR(255) NOT NULL,
        amount BIGINT NOT NULL,
        recipient VARCHAR(255) NOT NULL,
        reason TEXT NOT NULL,
        created_at BIGINT NOT NULL,
        executable_at BIGINT NOT NULL,
        signatures TEXT[],
        executed BOOLEAN DEFAULT FALSE
      )`,
      
      `CREATE TABLE IF NOT EXISTS token_balances (
        token VARCHAR(255) PRIMARY KEY,
        balance DECIMAL(20,8) NOT NULL DEFAULT 0,
        last_updated BIGINT NOT NULL
      )`,
      
      `CREATE TABLE IF NOT EXISTS deposits (
        id SERIAL PRIMARY KEY,
        from_address VARCHAR(255) NOT NULL,
        token VARCHAR(255) NOT NULL,
        amount BIGINT NOT NULL,
        reason TEXT,
        timestamp BIGINT NOT NULL
      )`,
      
      `CREATE TABLE IF NOT EXISTS emergency_withdrawals (
        id SERIAL PRIMARY KEY,
        emergency_signer VARCHAR(255) NOT NULL,
        token VARCHAR(255) NOT NULL,
        amount BIGINT NOT NULL,
        recipient VARCHAR(255) NOT NULL,
        reason TEXT NOT NULL,
        timestamp BIGINT NOT NULL
      )`,
      
      `CREATE TABLE IF NOT EXISTS delegations (
        id SERIAL PRIMARY KEY,
        delegator VARCHAR(255) NOT NULL,
        delegatee VARCHAR(255) NOT NULL,
        amount BIGINT NOT NULL,
        start_time BIGINT NOT NULL,
        end_time BIGINT NOT NULL,
        active BOOLEAN DEFAULT TRUE
      )`,
      
      `CREATE TABLE IF NOT EXISTS governance_config (
        id INTEGER PRIMARY KEY DEFAULT 1,
        config_data JSONB NOT NULL,
        updated_at TIMESTAMP DEFAULT NOW()
      )`,
      
      `CREATE TABLE IF NOT EXISTS treasury_config (
        id INTEGER PRIMARY KEY DEFAULT 1,
        config_data JSONB NOT NULL,
        updated_at TIMESTAMP DEFAULT NOW()
      )`,
    ];

    for (const tableQuery of tables) {
      await this.pool.query(tableQuery);
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
