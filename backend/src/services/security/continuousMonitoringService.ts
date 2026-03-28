import { 
  ScanResult, 
  ScanType, 
  ScanStatus,
  VulnerabilityFinding,
  Severity,
  MonitoringConfig,
  MonitoringStats
} from './types';
import { StellarService } from '../governance/stellarService';
import { DatabaseService } from '../governance/databaseService';
import { EventEmitter } from 'events';

export class ContinuousMonitoringService extends EventEmitter {
  private stellarService: StellarService;
  private dbService: DatabaseService;
  private config: MonitoringConfig;
  private scanInterval: NodeJS.Timeout | null = null;

  constructor(stellarService: StellarService, dbService: DatabaseService) {
    super();
    this.stellarService = stellarService;
    this.dbService = dbService;
    this.config = {
      autoScanEnabled: false,
      scanInterval: 24 * 60 * 60, // 24 hours
      alertThreshold: Severity.HIGH,
      authorizedScanners: [],
      gasLimitPerScan: 1000000,
    };
  }

  /**
   * Submit a scan request
   */
  async submitScan(scan: {
    scanner: string;
    targetContract: string;
    scanType: ScanType;
    metadata: Record<string, any>;
  }): Promise<string> {
    try {
      // Validate scanner authorization
      if (!this.config.authorizedScanners.includes(scan.scanner)) {
        throw new Error('Unauthorized scanner');
      }

      // Submit scan to blockchain
      const scanId = await this.stellarService.invokeContract(
        process.env.MONITORING_CONTRACT_ADDRESS!,
        'submit_scan',
        {
          scanner: scan.scanner,
          target_contract: scan.targetContract,
          scan_type: scan.scanType,
          metadata: scan.metadata,
        }
      );

      // Store in database
      const scanResult: ScanResult = {
        id: scanId,
        scannerAddress: scan.scanner,
        targetContract: scan.targetContract,
        scanType: scan.scanType,
        vulnerabilitiesFound: [],
        scanTimestamp: Date.now(),
        scanDuration: 0,
        gasUsed: 0,
        status: ScanStatus.PENDING,
        metadata: scan.metadata,
      };

      await this.dbService.createScanResult(scanResult);

      // Emit event
      this.emit('scanSubmitted', scanResult);

      return scanId;
    } catch (error) {
      console.error('Error submitting scan:', error);
      throw error;
    }
  }

  /**
   * Start a scan
   */
  async startScan(scanId: string): Promise<void> {
    try {
      // Start scan on blockchain
      await this.stellarService.invokeContract(
        process.env.MONITORING_CONTRACT_ADDRESS!,
        'start_scan',
        { scan_id: scanId }
      );

      // Update in database
      await this.dbService.updateScanResult(scanId, {
        status: ScanStatus.IN_PROGRESS,
        scanTimestamp: Date.now(),
      });

      // Emit event
      this.emit('scanStarted', { scanId });

    } catch (error) {
      console.error('Error starting scan:', error);
      throw error;
    }
  }

  /**
   * Complete a scan with results
   */
  async completeScan(completion: {
    scanner: string;
    scanId: string;
    vulnerabilities: VulnerabilityFinding[];
    gasUsed: number;
  }): Promise<void> {
    try {
      // Submit completion to blockchain
      await this.stellarService.invokeContract(
        process.env.MONITORING_CONTRACT_ADDRESS!,
        'complete_scan',
        {
          scanner: completion.scanner,
          scan_id: completion.scanId,
          vulnerabilities: completion.vulnerabilities,
          gas_used: completion.gasUsed,
        }
      );

      // Update in database
      const scanDuration = Date.now() - (await this.getScanResult(completion.scanId))?.scanTimestamp || Date.now();
      
      await this.dbService.updateScanResult(completion.scanId, {
        vulnerabilitiesFound: completion.vulnerabilities,
        gasUsed: completion.gasUsed,
        scanDuration,
        status: ScanStatus.COMPLETED,
      });

      // Check for critical vulnerabilities
      const criticalVulns = completion.vulnerabilities.filter(v => 
        v.severity === Severity.CRITICAL || v.severity === Severity.HIGH
      );

      if (criticalVulns.length > 0) {
        this.emit('criticalVulnerabilitiesFound', {
          scanId: completion.scanId,
          vulnerabilities: criticalVulns,
        });
      }

      // Emit event
      this.emit('scanCompleted', {
        scanId: completion.scanId,
        vulnerabilitiesCount: completion.vulnerabilities.length,
        criticalCount: criticalVulns.length,
      });

    } catch (error) {
      console.error('Error completing scan:', error);
      throw error;
    }
  }

  /**
   * Fail a scan
   */
  async failScan(failure: {
    scanner: string;
    scanId: string;
    errorMessage: string;
  }): Promise<void> {
    try {
      // Submit failure to blockchain
      await this.stellarService.invokeContract(
        process.env.MONITORING_CONTRACT_ADDRESS!,
        'fail_scan',
        {
          scanner: failure.scanner,
          scan_id: failure.scanId,
          error_message: failure.errorMessage,
        }
      );

      // Update in database
      await this.dbService.updateScanResult(failure.scanId, {
        status: ScanStatus.FAILED,
        metadata: { errorMessage: failure.errorMessage },
      });

      // Emit event
      this.emit('scanFailed', {
        scanId: failure.scanId,
        errorMessage: failure.errorMessage,
      });

    } catch (error) {
      console.error('Error failing scan:', error);
      throw error;
    }
  }

  /**
   * Get scan result details
   */
  async getScanResult(scanId: string): Promise<ScanResult | null> {
    try {
      // Get from database first
      const result = await this.dbService.getScanResult(scanId);
      if (result) {
        return result;
      }

      // Get from blockchain
      const blockchainResult = await this.stellarService.invokeContract(
        process.env.MONITORING_CONTRACT_ADDRESS!,
        'get_scan_result',
        { scan_id: scanId }
      );

      if (blockchainResult) {
        // Convert and store in database
        const result = this.deserializeScanResult(blockchainResult);
        await this.dbService.createScanResult(result);
        return result;
      }

      return null;
    } catch (error) {
      console.error('Error getting scan result:', error);
      return null;
    }
  }

  /**
   * Get scans by target contract
   */
  async getScansByTarget(targetContract: string): Promise<ScanResult[]> {
    try {
      return await this.dbService.getScansByTarget(targetContract);
    } catch (error) {
      console.error('Error getting scans by target:', error);
      return [];
    }
  }

  /**
   * Get active scans
   */
  async getActiveScans(): Promise<ScanResult[]> {
    try {
      return await this.dbService.getScansByStatus(ScanStatus.IN_PROGRESS);
    } catch (error) {
      console.error('Error getting active scans:', error);
      return [];
    }
  }

  /**
   * Get scan queue
   */
  async getScanQueue(): Promise<ScanResult[]> {
    try {
      return await this.dbService.getScansByStatus(ScanStatus.PENDING);
    } catch (error) {
      console.error('Error getting scan queue:', error);
      return [];
    }
  }

  /**
   * Add authorized scanner
   */
  async addScanner(admin: string, scanner: string): Promise<void> {
    try {
      // Add to blockchain
      await this.stellarService.invokeContract(
        process.env.MONITORING_CONTRACT_ADDRESS!,
        'add_scanner',
        { admin, scanner }
      );

      // Add to database
      this.config.authorizedScanners.push(scanner);
      await this.dbService.updateMonitoringConfig(this.config);

      // Emit event
      this.emit('scannerAdded', { scanner });

    } catch (error) {
      console.error('Error adding scanner:', error);
      throw error;
    }
  }

  /**
   * Remove authorized scanner
   */
  async removeScanner(admin: string, scanner: string): Promise<void> {
    try {
      // Remove from blockchain
      await this.stellarService.invokeContract(
        process.env.MONITORING_CONTRACT_ADDRESS!,
        'remove_scanner',
        { admin, scanner }
      );

      // Remove from database
      const index = this.config.authorizedScanners.indexOf(scanner);
      if (index > -1) {
        this.config.authorizedScanners.splice(index, 1);
        await this.dbService.updateMonitoringConfig(this.config);
      }

      // Emit event
      this.emit('scannerRemoved', { scanner });

    } catch (error) {
      console.error('Error removing scanner:', error);
      throw error;
    }
  }

  /**
   * Update monitoring configuration
   */
  async updateConfig(newConfig: Partial<MonitoringConfig>): Promise<void> {
    try {
      this.config = { ...this.config, ...newConfig };
      
      // Update in database
      await this.dbService.updateMonitoringConfig(this.config);

      // Restart auto-scan if enabled
      if (this.config.autoScanEnabled) {
        this.startAutoScan();
      } else {
        this.stopAutoScan();
      }

      // Emit event
      this.emit('configUpdated', this.config);

    } catch (error) {
      console.error('Error updating config:', error);
      throw error;
    }
  }

  /**
   * Get monitoring statistics
   */
  async getMonitoringStats(): Promise<MonitoringStats | null> {
    try {
      const [
        totalScans,
        scansByStatus,
        scansByType,
        totalVulnerabilitiesFound,
        vulnerabilitiesBySeverity,
        averageScanDuration,
        totalGasUsed,
        activeScansCount,
      ] = await Promise.all([
        this.dbService.getTotalScans(),
        this.dbService.getScansByStatusCount(),
        this.dbService.getScansByTypeCount(),
        this.dbService.getTotalVulnerabilitiesFound(),
        this.dbService.getVulnerabilitiesBySeverityCount(),
        this.dbService.getAverageScanDuration(),
        this.dbService.getTotalGasUsed(),
        this.dbService.getActiveScansCount(),
      ]);

      return {
        totalScans,
        scansByStatus,
        scansByType,
        totalVulnerabilitiesFound,
        vulnerabilitiesBySeverity,
        averageScanDuration,
        totalGasUsed,
        activeScansCount,
      };
    } catch (error) {
      console.error('Error getting monitoring stats:', error);
      return null;
    }
  }

  /**
   * Schedule automatic scan
   */
  async scheduleAutoScan(targetContract: string): Promise<void> {
    try {
      if (!this.config.autoScanEnabled) {
        throw new Error('Auto scan not enabled');
      }

      // Schedule on blockchain
      await this.stellarService.invokeContract(
        process.env.MONITORING_CONTRACT_ADDRESS!,
        'schedule_auto_scan',
        { target_contract: targetContract }
      );

      // Emit event
      this.emit('autoScanScheduled', {
        targetContract,
        interval: this.config.scanInterval,
      });

    } catch (error) {
      console.error('Error scheduling auto scan:', error);
      throw error;
    }
  }

  /**
   * Start auto-scan process
   */
  private startAutoScan(): void {
    this.stopAutoScan(); // Clear any existing interval

    this.scanInterval = setInterval(async () => {
      try {
        await this.performAutoScans();
      } catch (error) {
        console.error('Error in auto-scan:', error);
      }
    }, this.config.scanInterval * 1000);

    this.emit('autoScanStarted');
  }

  /**
   * Stop auto-scan process
   */
  private stopAutoScan(): void {
    if (this.scanInterval) {
      clearInterval(this.scanInterval);
      this.scanInterval = null;
      this.emit('autoScanStopped');
    }
  }

  /**
   * Perform automatic scans
   */
  private async performAutoScans(): Promise<void> {
    try {
      // Get contracts that need scanning
      const contractsToScan = await this.getContractsForAutoScan();
      
      for (const contract of contractsToScan) {
        await this.submitScan({
          scanner: process.env.AUTO_SCANNER_ADDRESS!,
          targetContract: contract.address,
          scanType: ScanType.QUICK_SCAN,
          metadata: { autoScheduled: true },
        });
      }

      this.emit('autoScanCompleted', {
        contractsScanned: contractsToScan.length,
      });

    } catch (error) {
      console.error('Error performing auto-scans:', error);
    }
  }

  /**
   * Get contracts that need auto-scanning
   */
  private async getContractsForAutoScan(): Promise<Array<{ address: string; lastScan: number }>> {
    try {
      // This would get contracts from database based on scan history
      // For now, return empty array
      return [];
    } catch (error) {
      console.error('Error getting contracts for auto-scan:', error);
      return [];
    }
  }

  /**
   * Deserialize scan result from blockchain
   */
  private deserializeScanResult(blockchainResult: any): ScanResult {
    return {
      id: blockchainResult.id,
      scannerAddress: blockchainResult.scanner_address,
      targetContract: blockchainResult.target_contract,
      scanType: blockchainResult.scan_type,
      vulnerabilitiesFound: blockchainResult.vulnerabilities_found || [],
      scanTimestamp: Number(blockchainResult.scan_timestamp),
      scanDuration: Number(blockchainResult.scan_duration),
      gasUsed: Number(blockchainResult.gas_used),
      status: blockchainResult.status,
      metadata: blockchainResult.metadata || {},
    };
  }

  /**
   * Get recent scans
   */
  async getRecentScans(limit: number = 50): Promise<ScanResult[]> {
    try {
      return await this.dbService.getRecentScans(limit);
    } catch (error) {
      console.error('Error getting recent scans:', error);
      return [];
    }
  }

  /**
   * Get scan history for a contract
   */
  async getScanHistory(contractAddress: string, limit: number = 100): Promise<ScanResult[]> {
    try {
      return await this.dbService.getScanHistory(contractAddress, limit);
    } catch (error) {
      console.error('Error getting scan history:', error);
      return [];
    }
  }

  /**
   * Cancel a scan
   */
  async cancelScan(scanId: string): Promise<void> {
    try {
      // Cancel on blockchain
      await this.stellarService.invokeContract(
        process.env.MONITORING_CONTRACT_ADDRESS!,
        'cancel_scan',
        { scan_id: scanId }
      );

      // Update in database
      await this.dbService.updateScanResult(scanId, {
        status: ScanStatus.CANCELLED,
      });

      // Emit event
      this.emit('scanCancelled', { scanId });

    } catch (error) {
      console.error('Error cancelling scan:', error);
      throw error;
    }
  }

  /**
   * Get scanner performance metrics
   */
  async getScannerMetrics(scanner: string): Promise<any> {
    try {
      const scans = await this.dbService.getScansByScanner(scanner);
      
      const totalScans = scans.length;
      const completedScans = scans.filter(s => s.status === ScanStatus.COMPLETED);
      const failedScans = scans.filter(s => s.status === ScanStatus.FAILED);
      
      const averageDuration = completedScans.length > 0 
        ? completedScans.reduce((sum, scan) => sum + scan.scanDuration, 0) / completedScans.length
        : 0;
      
      const averageGasUsed = completedScans.length > 0
        ? completedScans.reduce((sum, scan) => sum + scan.gasUsed, 0) / completedScans.length
        : 0;
      
      const totalVulnerabilitiesFound = completedScans.reduce((sum, scan) => 
        sum + scan.vulnerabilitiesFound.length, 0);

      return {
        scanner,
        totalScans,
        completedScans: completedScans.length,
        failedScans: failedScans.length,
        successRate: totalScans > 0 ? (completedScans.length / totalScans) * 100 : 0,
        averageDuration,
        averageGasUsed,
        totalVulnerabilitiesFound,
        vulnerabilitiesPerScan: completedScans.length > 0 ? totalVulnerabilitiesFound / completedScans.length : 0,
      };
    } catch (error) {
      console.error('Error getting scanner metrics:', error);
      return null;
    }
  }

  /**
   * Cleanup old scan results
   */
  async cleanupOldScans(daysToKeep: number = 30): Promise<void> {
    try {
      const cutoffDate = Date.now() - (daysToKeep * 24 * 60 * 60 * 1000);
      
      await this.dbService.deleteOldScanResults(cutoffDate);

      this.emit('oldScansCleaned', { daysToKeep });

    } catch (error) {
      console.error('Error cleaning up old scans:', error);
    }
  }

  /**
   * Export scan results
   */
  async exportScanResults(filters: {
    startDate?: Date;
    endDate?: Date;
    status?: ScanStatus;
    severity?: Severity;
  }): Promise<any> {
    try {
      const scans = await this.dbService.exportScanResults(filters);
      
      return {
        scans,
        exportedAt: new Date(),
        filters,
        totalScans: scans.length,
      };
    } catch (error) {
      console.error('Error exporting scan results:', error);
      return null;
    }
  }

  /**
   * Initialize monitoring service
   */
  async initialize(): Promise<void> {
    try {
      // Load configuration from database
      const config = await this.dbService.getMonitoringConfig();
      if (config) {
        this.config = config;
      }

      // Start auto-scan if enabled
      if (this.config.autoScanEnabled) {
        this.startAutoScan();
      }

      this.emit('monitoringInitialized');

    } catch (error) {
      console.error('Error initializing monitoring service:', error);
    }
  }

  /**
   * Shutdown monitoring service
   */
  async shutdown(): Promise<void> {
    try {
      this.stopAutoScan();
      
      // Cancel any active scans
      const activeScans = await this.getActiveScans();
      for (const scan of activeScans) {
        await this.cancelScan(scan.id);
      }

      this.emit('monitoringShutdown');

    } catch (error) {
      console.error('Error shutting down monitoring service:', error);
    }
  }
}
