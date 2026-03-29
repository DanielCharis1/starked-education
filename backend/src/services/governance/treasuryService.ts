import { WithdrawalRequest, TreasuryConfig } from '../types/governance';
import { StellarService } from './stellarService';
import { DatabaseService } from './databaseService';
import { EventEmitter } from 'events';

export class TreasuryService extends EventEmitter {
  private stellarService: StellarService;
  private dbService: DatabaseService;
  private config: TreasuryConfig;

  constructor(stellarService: StellarService, dbService: DatabaseService) {
    super();
    this.stellarService = stellarService;
    this.dbService = dbService;
    this.config = {
      authorizedSigners: [],
      multiSigThreshold: 2,
      withdrawalLimits: {},
      timeLockPeriod: 24 * 60 * 60, // 24 hours
      emergencySigners: [],
    };
  }

  /**
   * Initialize treasury service
   */
  async initialize(config: TreasuryConfig): Promise<void> {
    this.config = config;
    await this.dbService.setTreasuryConfig(config);
    this.emit('treasuryInitialized', config);
  }

  /**
   * Deposit tokens into treasury
   */
  async deposit(
    from: string,
    token: string,
    amount: number,
    reason?: string
  ): Promise<void> {
    try {
      // Transfer tokens to treasury contract
      const treasuryAddress = await this.getTreasuryAddress();
      await this.stellarService.transferTokens(token, treasuryAddress, amount);

      // Update balance in database
      await this.dbService.updateTokenBalance(token, amount, true);

      // Record deposit
      await this.dbService.recordDeposit({
        from,
        token,
        amount,
        reason: reason || 'Treasury deposit',
        timestamp: Date.now(),
      });

      // Emit event
      this.emit('deposit', {
        from,
        token,
        amount,
        reason,
        timestamp: Date.now(),
      });

    } catch (error) {
      console.error('Error depositing to treasury:', error);
      throw error;
    }
  }

  /**
   * Create withdrawal request
   */
  async createWithdrawalRequest(
    requester: string,
    token: string,
    amount: number,
    recipient: string,
    reason: string
  ): Promise<WithdrawalRequest> {
    try {
      // Verify requester is authorized
      if (!this.isAuthorizedSigner(requester)) {
        throw new Error('Unauthorized requester');
      }

      // Check withdrawal limit
      const limit = this.config.withdrawalLimits[token];
      if (limit && amount > limit) {
        throw new Error('Amount exceeds withdrawal limit');
      }

      // Check sufficient balance
      const currentBalance = await this.getTokenBalance(token);
      if (amount > currentBalance) {
        throw new Error('Insufficient treasury balance');
      }

      // Create withdrawal request on blockchain
      const requestId = await this.stellarService.invokeContract(
        await this.getTreasuryAddress(),
        'create_withdrawal_request',
        {
          requester,
          token,
          amount,
          recipient,
          reason,
        }
      );

      // Create withdrawal request in database
      const withdrawalRequest: WithdrawalRequest = {
        id: requestId,
        requester,
        token,
        amount,
        recipient,
        reason,
        createdAt: Date.now(),
        executableAt: Date.now() + this.config.timeLockPeriod * 1000,
        signatures: [],
        executed: false,
      };

      await this.dbService.createWithdrawalRequest(withdrawalRequest);

      // Auto-sign if requester is authorized
      await this.signWithdrawalRequest(requestId, requester);

      // Emit event
      this.emit('withdrawalRequestCreated', withdrawalRequest);

      return withdrawalRequest;
    } catch (error) {
      console.error('Error creating withdrawal request:', error);
      throw error;
    }
  }

  /**
   * Sign a withdrawal request
   */
  async signWithdrawalRequest(requestId: string, signer: string): Promise<void> {
    try {
      // Verify signer is authorized
      if (!this.isAuthorizedSigner(signer)) {
        throw new Error('Unauthorized signer');
      }

      const request = await this.getWithdrawalRequest(requestId);
      if (!request) {
        throw new Error('Withdrawal request not found');
      }

      if (request.executed) {
        throw new Error('Request already executed');
      }

      if (request.signatures.includes(signer)) {
        throw new Error('Already signed');
      }

      // Sign on blockchain
      await this.stellarService.invokeContract(
        await this.getTreasuryAddress(),
        'sign_withdrawal_request',
        {
          request_id: requestId,
          signer,
        }
      );

      // Update in database
      await this.dbService.addSignatureToRequest(requestId, signer);

      // Emit event
      this.emit('withdrawalSigned', {
        requestId,
        signer,
        signatureCount: request.signatures.length + 1,
      });

      // Auto-execute if threshold reached and time lock passed
      const updatedRequest = await this.getWithdrawalRequest(requestId);
      if (updatedRequest && 
          updatedRequest.signatures.length >= this.config.multiSigThreshold &&
          Date.now() >= updatedRequest.executableAt) {
        await this.executeWithdrawal(requestId);
      }

    } catch (error) {
      console.error('Error signing withdrawal request:', error);
      throw error;
    }
  }

  /**
   * Execute withdrawal request
   */
  async executeWithdrawal(requestId: string): Promise<void> {
    try {
      const request = await this.getWithdrawalRequest(requestId);
      if (!request) {
        throw new Error('Withdrawal request not found');
      }

      if (request.executed) {
        throw new Error('Request already executed');
      }

      // Check time lock
      if (Date.now() < request.executableAt) {
        throw new Error('Time lock not passed');
      }

      // Check signature threshold
      if (request.signatures.length < this.config.multiSigThreshold) {
        throw new Error('Insufficient signatures');
      }

      // Execute on blockchain
      await this.stellarService.invokeContract(
        await this.getTreasuryAddress(),
        'execute_withdrawal',
        { request_id: requestId }
      );

      // Update balance
      await this.dbService.updateTokenBalance(request.token, request.amount, false);

      // Mark as executed
      await this.dbService.updateWithdrawalRequest(requestId, { executed: true });

      // Emit event
      this.emit('withdrawalExecuted', {
        requestId,
        recipient: request.recipient,
        token: request.token,
        amount: request.amount,
        timestamp: Date.now(),
      });

    } catch (error) {
      console.error('Error executing withdrawal:', error);
      throw error;
    }
  }

  /**
   * Emergency withdrawal (bypasses time lock)
   */
  async emergencyWithdrawal(
    emergencySigner: string,
    token: string,
    amount: number,
    recipient: string,
    reason: string
  ): Promise<void> {
    try {
      // Verify emergency signer
      if (!this.config.emergencySigners.includes(emergencySigner)) {
        throw new Error('Not an emergency signer');
      }

      // Check sufficient balance
      const currentBalance = await this.getTokenBalance(token);
      if (amount > currentBalance) {
        throw new Error('Insufficient treasury balance');
      }

      // Execute emergency withdrawal
      await this.stellarService.invokeContract(
        await this.getTreasuryAddress(),
        'emergency_withdrawal',
        {
          emergency_signer: emergencySigner,
          token,
          amount,
          recipient,
          reason,
        }
      );

      // Update balance
      await this.dbService.updateTokenBalance(token, amount, false);

      // Record emergency withdrawal
      await this.dbService.recordEmergencyWithdrawal({
        emergencySigner,
        token,
        amount,
        recipient,
        reason,
        timestamp: Date.now(),
      });

      // Emit event
      this.emit('emergencyWithdrawal', {
        emergencySigner,
        recipient,
        token,
        amount,
        reason,
        timestamp: Date.now(),
      });

    } catch (error) {
      console.error('Error executing emergency withdrawal:', error);
      throw error;
    }
  }

  /**
   * Update withdrawal limits
   */
  async updateWithdrawalLimit(token: string, limit: number): Promise<void> {
    try {
      this.config.withdrawalLimits[token] = limit;
      
      // Update on blockchain
      await this.stellarService.invokeContract(
        await this.getTreasuryAddress(),
        'update_withdrawal_limit',
        {
          token,
          limit,
        }
      );

      // Update in database
      await this.dbService.updateTreasuryConfig(this.config);

      // Emit event
      this.emit('withdrawalLimitUpdated', { token, limit });

    } catch (error) {
      console.error('Error updating withdrawal limit:', error);
      throw error;
    }
  }

  /**
   * Add authorized signer
   */
  async addAuthorizedSigner(signer: string): Promise<void> {
    try {
      if (this.config.authorizedSigners.includes(signer)) {
        throw new Error('Signer already authorized');
      }

      this.config.authorizedSigners.push(signer);

      // Update on blockchain
      await this.stellarService.invokeContract(
        await this.getTreasuryAddress(),
        'add_authorized_signer',
        { signer }
      );

      // Update in database
      await this.dbService.updateTreasuryConfig(this.config);

      // Emit event
      this.emit('signerAdded', { signer });

    } catch (error) {
      console.error('Error adding authorized signer:', error);
      throw error;
    }
  }

  /**
   * Remove authorized signer
   */
  async removeAuthorizedSigner(signer: string): Promise<void> {
    try {
      const index = this.config.authorizedSigners.indexOf(signer);
      if (index === -1) {
        throw new Error('Signer not found');
      }

      this.config.authorizedSigners.splice(index, 1);

      // Update on blockchain
      await this.stellarService.invokeContract(
        await this.getTreasuryAddress(),
        'remove_authorized_signer',
        { signer }
      );

      // Update in database
      await this.dbService.updateTreasuryConfig(this.config);

      // Emit event
      this.emit('signerRemoved', { signer });

    } catch (error) {
      console.error('Error removing authorized signer:', error);
      throw error;
    }
  }

  /**
   * Get token balance
   */
  async getTokenBalance(token: string): Promise<number> {
    try {
      // Get from blockchain
      const balance = await this.stellarService.invokeContract(
        await this.getTreasuryAddress(),
        'get_token_balance',
        { token }
      );

      return Number(balance);
    } catch (error) {
      console.error('Error getting token balance:', error);
      return 0;
    }
  }

  /**
   * Get all token balances
   */
  async getAllBalances(): Promise<Record<string, number>> {
    try {
      // Get from blockchain
      const balances = await this.stellarService.invokeContract(
        await this.getTreasuryAddress(),
        'get_all_balances',
        {}
      );

      return balances || {};
    } catch (error) {
      console.error('Error getting all balances:', error);
      return {};
    }
  }

  /**
   * Get withdrawal request
   */
  async getWithdrawalRequest(requestId: string): Promise<WithdrawalRequest | null> {
    try {
      // Get from database first
      const request = await this.dbService.getWithdrawalRequest(requestId);
      if (request) {
        return request;
      }

      // Get from blockchain
      const blockchainRequest = await this.stellarService.invokeContract(
        await this.getTreasuryAddress(),
        'get_withdrawal_request',
        { request_id: requestId }
      );

      if (blockchainRequest) {
        // Convert and store in database
        const request = this.deserializeWithdrawalRequest(blockchainRequest);
        await this.dbService.createWithdrawalRequest(request);
        return request;
      }

      return null;
    } catch (error) {
      console.error('Error getting withdrawal request:', error);
      return null;
    }
  }

  /**
   * Get pending withdrawal requests
   */
  async getPendingRequests(): Promise<WithdrawalRequest[]> {
    try {
      return await this.dbService.getPendingWithdrawalRequests();
    } catch (error) {
      console.error('Error getting pending requests:', error);
      return [];
    }
  }

  /**
   * Get treasury configuration
   */
  async getConfig(): Promise<TreasuryConfig> {
    return this.config;
  }

  /**
   * Get total treasury value
   */
  async getTotalValue(baseToken: string): Promise<number> {
    try {
      const totalValue = await this.stellarService.invokeContract(
        await this.getTreasuryAddress(),
        'get_total_value',
        { base_token: baseToken }
      );

      return Number(totalValue);
    } catch (error) {
      console.error('Error getting total value:', error);
      return 0;
    }
  }

  /**
   * Get treasury statistics
   */
  async getTreasuryStats(): Promise<any> {
    try {
      const [
        allBalances,
        pendingRequests,
        totalValue,
        recentDeposits,
        recentWithdrawals,
      ] = await Promise.all([
        this.getAllBalances(),
        this.getPendingRequests(),
        this.getTotalValue('native'), // Assuming native token
        this.dbService.getRecentDeposits(10),
        this.dbService.getRecentWithdrawals(10),
      ]);

      return {
        balances: allBalances,
        pendingRequests,
        totalValue,
        recentDeposits,
        recentWithdrawals,
        config: this.config,
      };
    } catch (error) {
      console.error('Error getting treasury stats:', error);
      return null;
    }
  }

  /**
   * Helper method to check if signer is authorized
   */
  private isAuthorizedSigner(signer: string): boolean {
    return this.config.authorizedSigners.includes(signer) ||
           this.config.emergencySigners.includes(signer);
  }

  /**
   * Helper method to get treasury address
   */
  private async getTreasuryAddress(): Promise<string> {
    // This should return the deployed treasury contract address
    return process.env.TREASURY_CONTRACT_ADDRESS || '';
  }

  /**
   * Deserialize withdrawal request from blockchain
   */
  private deserializeWithdrawalRequest(blockchainRequest: any): WithdrawalRequest {
    return {
      id: blockchainRequest.id,
      requester: blockchainRequest.requester,
      token: blockchainRequest.token,
      amount: Number(blockchainRequest.amount),
      recipient: blockchainRequest.recipient,
      reason: blockchainRequest.reason,
      createdAt: Number(blockchainRequest.created_at),
      executableAt: Number(blockchainRequest.executable_at),
      signatures: blockchainRequest.signatures,
      executed: blockchainRequest.executed,
    };
  }
}
