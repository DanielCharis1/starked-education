import { Proposal, ProposalType, VoteType, VotingPower, GovernanceConfig } from '../types/governance';
import { StellarService } from './stellarService';
import { DatabaseService } from './databaseService';
import { EventEmitter } from 'events';

export class GovernanceService extends EventEmitter {
  private stellarService: StellarService;
  private dbService: DatabaseService;
  private config: GovernanceConfig;

  constructor(stellarService: StellarService, dbService: DatabaseService) {
    super();
    this.stellarService = stellarService;
    this.dbService = dbService;
    this.config = {
      votingToken: '',
      quorumPercentage: 1000, // 10%
      votingPeriod: 7 * 24 * 60 * 60, // 7 days
      executionDelay: 24 * 60 * 60, // 24 hours
      proposalThreshold: 1000, // 1000 tokens required
      maxProposals: 100,
      delegationEnabled: true,
      quadraticVoting: false,
    };
  }

  /**
   * Create a new proposal
   */
  async createProposal(
    proposer: string,
    title: string,
    description: string,
    proposalType: ProposalType,
    metadata: Record<string, any>
  ): Promise<Proposal> {
    try {
      // Check if proposer has sufficient voting power
      const proposerPower = await this.getVotingPower(proposer);
      if (proposerPower < this.config.proposalThreshold) {
        throw new Error('Insufficient voting power to create proposal');
      }

      // Check maximum active proposals
      const activeProposals = await this.getActiveProposals();
      if (activeProposals.length >= this.config.maxProposals) {
        throw new Error('Maximum active proposals reached');
      }

      // Create proposal on blockchain
      const proposalId = await this.stellarService.invokeContract(
        this.config.votingToken,
        'create_proposal',
        {
          proposer,
          title,
          description,
          proposal_type: this.serializeProposalType(proposalType),
          metadata,
        }
      );

      // Create proposal in database
      const proposal: Proposal = {
        id: proposalId,
        proposer,
        title,
        description,
        proposalType,
        startTime: Date.now(),
        endTime: Date.now() + this.config.votingPeriod * 1000,
        quorum: await this.calculateQuorum(),
        yesVotes: 0,
        noVotes: 0,
        abstainVotes: 0,
        executed: false,
        metadata,
      };

      await this.dbService.createProposal(proposal);

      // Emit event
      this.emit('proposalCreated', proposal);

      return proposal;
    } catch (error) {
      console.error('Error creating proposal:', error);
      throw error;
    }
  }

  /**
   * Vote on a proposal
   */
  async vote(
    voter: string,
    proposalId: string,
    voteType: VoteType,
    votingPower?: number
  ): Promise<void> {
    try {
      // Get proposal details
      const proposal = await this.getProposal(proposalId);
      if (!proposal) {
        throw new Error('Proposal not found');
      }

      // Check voting period
      const now = Date.now();
      if (now < proposal.startTime || now > proposal.endTime) {
        throw new Error('Voting period not active');
      }

      if (proposal.executed) {
        throw new Error('Proposal already executed');
      }

      // Get voting power
      const voterPower = votingPower || await this.getVotingPower(voter);
      if (voterPower === 0) {
        throw new Error('No voting power');
      }

      // Check if already voted
      const hasVoted = await this.dbService.hasVoted(proposalId, voter);
      if (hasVoted) {
        throw new Error('Already voted on this proposal');
      }

      // Apply quadratic voting if enabled
      const finalPower = this.config.quadraticVoting 
        ? this.calculateQuadraticVotingPower(voterPower)
        : voterPower;

      // Submit vote to blockchain
      await this.stellarService.invokeContract(
        this.config.votingToken,
        'vote',
        {
          voter,
          proposal_id: proposalId,
          vote_type: voteType,
          voting_power: finalPower,
        }
      );

      // Record vote in database
      await this.dbService.recordVote({
        proposalId,
        voter,
        voteType,
        votingPower: finalPower,
        timestamp: now,
      });

      // Update proposal vote counts
      await this.updateProposalVotes(proposalId, voteType, finalPower);

      // Emit event
      this.emit('voteCast', {
        proposalId,
        voter,
        voteType,
        votingPower: finalPower,
      });

    } catch (error) {
      console.error('Error voting:', error);
      throw error;
    }
  }

  /**
   * Execute a successful proposal
   */
  async executeProposal(proposalId: string, executor: string): Promise<void> {
    try {
      const proposal = await this.getProposal(proposalId);
      if (!proposal) {
        throw new Error('Proposal not found');
      }

      if (proposal.executed) {
        throw new Error('Proposal already executed');
      }

      // Check if voting period has ended
      const now = Date.now();
      if (now <= proposal.endTime) {
        throw new Error('Voting period not ended');
      }

      // Check if proposal passed
      const totalVotes = proposal.yesVotes + proposal.noVotes + proposal.abstainVotes;
      if (totalVotes < proposal.quorum) {
        throw new Error('Quorum not reached');
      }

      if (proposal.yesVotes <= proposal.noVotes) {
        throw new Error('Proposal did not pass');
      }

      // Execute on blockchain
      await this.stellarService.invokeContract(
        this.config.votingToken,
        'execute_proposal',
        {
          executor,
          proposal_id: proposalId,
        }
      );

      // Mark as executed in database
      await this.dbService.updateProposal(proposalId, { executed: true });

      // Execute proposal logic based on type
      await this.executeProposalAction(proposal);

      // Emit event
      this.emit('proposalExecuted', {
        proposalId,
        executor,
        timestamp: now,
      });

    } catch (error) {
      console.error('Error executing proposal:', error);
      throw error;
    }
  }

  /**
   * Delegate voting power
   */
  async delegateVotingPower(delegator: string, delegatee: string): Promise<void> {
    try {
      if (!this.config.delegationEnabled) {
        throw new Error('Delegation not enabled');
      }

      if (delegator === delegatee) {
        throw new Error('Cannot delegate to self');
      }

      // Submit delegation to blockchain
      await this.stellarService.invokeContract(
        this.config.votingToken,
        'delegate',
        {
          delegator,
          delegatee,
        }
      );

      // Record delegation in database
      await this.dbService.createDelegation({
        delegator,
        delegatee,
        timestamp: Date.now(),
        active: true,
      });

      // Emit event
      this.emit('votingPowerDelegated', {
        delegator,
        delegatee,
        timestamp: Date.now(),
      });

    } catch (error) {
      console.error('Error delegating voting power:', error);
      throw error;
    }
  }

  /**
   * Get voting power for an address
   */
  async getVotingPower(address: string): Promise<number> {
    try {
      // Get from blockchain
      const power = await this.stellarService.invokeContract(
        this.config.votingToken,
        'get_voting_power',
        { address }
      );

      return Number(power);
    } catch (error) {
      console.error('Error getting voting power:', error);
      return 0;
    }
  }

  /**
   * Get total voting power in the system
   */
  async getTotalVotingPower(): Promise<number> {
    try {
      const totalPower = await this.stellarService.invokeContract(
        this.config.votingToken,
        'get_total_voting_power',
        {}
      );

      return Number(totalPower);
    } catch (error) {
      console.error('Error getting total voting power:', error);
      return 0;
    }
  }

  /**
   * Get proposal details
   */
  async getProposal(proposalId: string): Promise<Proposal | null> {
    try {
      // Get from database first
      const proposal = await this.dbService.getProposal(proposalId);
      if (proposal) {
        return proposal;
      }

      // Get from blockchain
      const blockchainProposal = await this.stellarService.invokeContract(
        this.config.votingToken,
        'get_proposal',
        { proposal_id: proposalId }
      );

      if (blockchainProposal) {
        // Convert and store in database
        const proposal = this.deserializeProposal(blockchainProposal);
        await this.dbService.createProposal(proposal);
        return proposal;
      }

      return null;
    } catch (error) {
      console.error('Error getting proposal:', error);
      return null;
    }
  }

  /**
   * Get active proposals
   */
  async getActiveProposals(): Promise<Proposal[]> {
    try {
      return await this.dbService.getActiveProposals();
    } catch (error) {
      console.error('Error getting active proposals:', error);
      return [];
    }
  }

  /**
   * Get proposal history
   */
  async getProposalHistory(limit: number = 50, offset: number = 0): Promise<Proposal[]> {
    try {
      return await this.dbService.getProposalHistory(limit, offset);
    } catch (error) {
      console.error('Error getting proposal history:', error);
      return [];
    }
  }

  /**
   * Get votes for a proposal
   */
  async getProposalVotes(proposalId: string): Promise<any[]> {
    try {
      return await this.dbService.getProposalVotes(proposalId);
    } catch (error) {
      console.error('Error getting proposal votes:', error);
      return [];
    }
  }

  /**
   * Update voting power for all users
   */
  async updateVotingPower(): Promise<void> {
    try {
      // Get all token holders
      const holders = await this.stellarService.getTokenHolders(this.config.votingToken);

      for (const holder of holders) {
        await this.stellarService.invokeContract(
          this.config.votingToken,
          'update_voting_power',
          { address: holder.address }
        );
      }

      this.emit('votingPowerUpdated', { timestamp: Date.now() });
    } catch (error) {
      console.error('Error updating voting power:', error);
      throw error;
    }
  }

  /**
   * Calculate quorum required for proposals
   */
  private async calculateQuorum(): Promise<number> {
    const totalPower = await this.getTotalVotingPower();
    return Math.floor((totalPower * this.config.quorumPercentage) / 10000);
  }

  /**
   * Calculate quadratic voting power
   */
  private calculateQuadraticVotingPower(power: number): number {
    // For quadratic voting, power = sqrt(tokens * 1000000) to maintain precision
    return Math.floor(Math.sqrt(power * 1000000));
  }

  /**
   * Update proposal vote counts
   */
  private async updateProposalVotes(proposalId: string, voteType: VoteType, power: number): Promise<void> {
    const proposal = await this.getProposal(proposalId);
    if (!proposal) return;

    const updates: Partial<Proposal> = {};
    
    switch (voteType) {
      case VoteType.YES:
        updates.yesVotes = proposal.yesVotes + power;
        break;
      case VoteType.NO:
        updates.noVotes = proposal.noVotes + power;
        break;
      case VoteType.ABSTAIN:
        updates.abstainVotes = proposal.abstainVotes + power;
        break;
    }

    await this.dbService.updateProposal(proposalId, updates);
  }

  /**
   * Execute proposal action based on type
   */
  private async executeProposalAction(proposal: Proposal): Promise<void> {
    switch (proposal.proposalType.type) {
      case 'TokenTransfer':
        await this.executeTokenTransfer(proposal);
        break;
      case 'ParameterChange':
        await this.executeParameterChange(proposal);
        break;
      case 'ContractUpgrade':
        await this.executeContractUpgrade(proposal);
        break;
      case 'TreasuryWithdrawal':
        await this.executeTreasuryWithdrawal(proposal);
        break;
      case 'Custom':
        await this.executeCustomAction(proposal);
        break;
    }
  }

  /**
   * Execute token transfer proposal
   */
  private async executeTokenTransfer(proposal: Proposal): Promise<void> {
    const { token, to, amount } = proposal.proposalType.data;
    
    await this.stellarService.transferTokens(
      token,
      to,
      amount
    );
  }

  /**
   * Execute parameter change proposal
   */
  private async executeParameterChange(proposal: Proposal): Promise<void> {
    const { parameter, value } = proposal.proposalType.data;
    
    // Update configuration
    (this.config as any)[parameter] = value;
    
    // Store in database
    await this.dbService.updateGovernanceConfig(this.config);
  }

  /**
   * Execute contract upgrade proposal
   */
  private async executeContractUpgrade(proposal: Proposal): Promise<void> {
    const { newContract } = proposal.proposalType.data;
    
    // Implement contract upgrade logic
    console.log('Contract upgrade to:', newContract);
  }

  /**
   * Execute treasury withdrawal proposal
   */
  private async executeTreasuryWithdrawal(proposal: Proposal): Promise<void> {
    const { amount, reason } = proposal.proposalType.data;
    
    // Implement treasury withdrawal logic
    console.log('Treasury withdrawal:', amount, reason);
  }

  /**
   * Execute custom action proposal
   */
  private async executeCustomAction(proposal: Proposal): Promise<void> {
    const { actionHash } = proposal.proposalType.data;
    
    // Implement custom action logic
    console.log('Custom action:', actionHash);
  }

  /**
   * Serialize proposal type for blockchain
   */
  private serializeProposalType(proposalType: ProposalType): any {
    return {
      type: proposalType.type,
      data: proposalType.data,
    };
  }

  /**
   * Deserialize proposal from blockchain
   */
  private deserializeProposal(blockchainProposal: any): Proposal {
    return {
      id: blockchainProposal.id,
      proposer: blockchainProposal.proposer,
      title: blockchainProposal.title,
      description: blockchainProposal.description,
      proposalType: blockchainProposal.proposal_type,
      startTime: Number(blockchainProposal.start_time),
      endTime: Number(blockchainProposal.end_time),
      quorum: Number(blockchainProposal.quorum),
      yesVotes: Number(blockchainProposal.yes_votes),
      noVotes: Number(blockchainProposal.no_votes),
      abstainVotes: Number(blockchainProposal.abstain_votes),
      executed: blockchainProposal.executed,
      metadata: blockchainProposal.metadata,
    };
  }

  /**
   * Get governance statistics
   */
  async getGovernanceStats(): Promise<any> {
    try {
      const [
        totalProposals,
        activeProposals,
        totalVotingPower,
        recentVotes,
      ] = await Promise.all([
        this.dbService.getTotalProposals(),
        this.dbService.getActiveProposalsCount(),
        this.getTotalVotingPower(),
        this.dbService.getRecentVotes(10),
      ]);

      return {
        totalProposals,
        activeProposals,
        totalVotingPower,
        recentVotes,
        config: this.config,
      };
    } catch (error) {
      console.error('Error getting governance stats:', error);
      return null;
    }
  }

  /**
   * Update governance configuration
   */
  async updateConfig(newConfig: Partial<GovernanceConfig>): Promise<void> {
    this.config = { ...this.config, ...newConfig };
    await this.dbService.updateGovernanceConfig(this.config);
    this.emit('configUpdated', this.config);
  }
}
