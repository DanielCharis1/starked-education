use soroban_sdk::{contract, contractimpl, contracttype, Address, Env, String, Vec, Map, Symbol, UInt128, IntoVal};

#[contracttype]
pub struct ScanResult {
    pub id: UInt128,
    pub scanner_address: Address,
    pub target_contract: Address,
    pub scan_type: ScanType,
    pub vulnerabilities_found: Vec<VulnerabilityFinding>,
    pub scan_timestamp: UInt128,
    pub scan_duration: UInt128, // In seconds
    pub gas_used: UInt128,
    pub status: ScanStatus,
    pub metadata: Map<Symbol, String>,
}

#[contracttype]
pub enum ScanType {
    FullAudit,
    QuickScan,
    Custom(String),
}

#[contracttype]
pub enum ScanStatus {
    Pending,
    InProgress,
    Completed,
    Failed,
    Cancelled,
}

#[contracttype]
pub struct VulnerabilityFinding {
    pub id: String,
    pub title: String,
    pub description: String,
    pub severity: Severity,
    pub confidence: u32, // 0-100
    pub location: String, // Function or line number
    pub recommendation: String,
    pub cwe_id: Option<String>,
    pub cvss_score: Option<u32>,
}

#[contracttype]
pub enum Severity {
    Critical,
    High,
    Medium,
    Low,
    Info,
}

#[contracttype]
pub struct MonitoringConfig {
    pub auto_scan_enabled: bool,
    pub scan_interval: UInt128, // In seconds
    pub alert_threshold: Severity,
    pub authorized_scanners: Vec<Address>,
    pub gas_limit_per_scan: UInt128,
}

const SCAN_COUNTER: Symbol = Symbol::new(&"SCAN_COUNTER");
const SCANS: Symbol = Symbol::new(&"SCANS");
const CONFIG: Symbol = Symbol::new(&"CONFIG");
const ACTIVE_SCANS: Symbol = Symbol::new(&"ACTIVE_SCANS");
const SCAN_QUEUE: Symbol = Symbol::new(&"SCAN_QUEUE");

#[contract]
pub struct ContinuousMonitoringContract;

#[contractimpl]
impl ContinuousMonitoringContract {
    /// Initialize continuous monitoring
    pub fn initialize(
        env: Env,
        admin: Address,
        auto_scan_enabled: bool,
        scan_interval: UInt128,
        alert_threshold: Severity,
        gas_limit_per_scan: UInt128,
    ) {
        if env.storage().instance().has(&CONFIG) {
            panic!("already initialized");
        }

        let config = MonitoringConfig {
            auto_scan_enabled,
            scan_interval,
            alert_threshold,
            authorized_scanners: Vec::new(&env),
            gas_limit_per_scan,
        };

        env.storage().instance().set(&CONFIG, &config);
        env.storage().instance().set(&SCAN_COUNTER, &UInt128::from(0u32));
        env.storage().instance().set(&ACTIVE_SCANS, &Vec::new(&env));
        env.storage().instance().set(&SCAN_QUEUE, &Vec::new(&env));
    }

    /// Submit a scan request
    pub fn submit_scan(
        env: Env,
        scanner: Address,
        target_contract: Address,
        scan_type: ScanType,
        metadata: Map<Symbol, String>,
    ) -> UInt128 {
        let config: MonitoringConfig = env.storage().instance().get(&CONFIG).unwrap();
        
        // Verify scanner is authorized
        if !config.authorized_scanners.contains(&scanner) {
            panic!("unauthorized scanner");
        }

        let scan_id = env.storage().instance().get::<_, UInt128>(&SCAN_COUNTER)
            .unwrap_or(UInt128::from(0u32)) + UInt128::from(1u32);

        let scan_result = ScanResult {
            id: scan_id,
            scanner_address: scanner.clone(),
            target_contract,
            scan_type,
            vulnerabilities_found: Vec::new(&env),
            scan_timestamp: env.ledger().timestamp(),
            scan_duration: UInt128::from(0u32),
            gas_used: UInt128::from(0u32),
            status: ScanStatus::Pending,
            metadata,
        };

        env.storage().instance().set(&SCAN_COUNTER, &scan_id);
        env.storage().instance().set(&Symbol::new(&format!("SCAN_{}", scan_id)), &scan_result);

        // Add to queue
        let mut queue: Vec<UInt128> = env.storage().instance().get(&SCAN_QUEUE).unwrap();
        queue.push_back(scan_id);
        env.storage().instance().set(&SCAN_QUEUE, &queue);

        // Emit scan submitted event
        env.events().publish(
            (Symbol::new(&"SCAN_SUBMITTED"), scan_id),
            (scanner, target_contract),
        );

        scan_id
    }

    /// Start a scan
    pub fn start_scan(env: Env, scan_id: UInt128) {
        let config: MonitoringConfig = env.storage().instance().get(&CONFIG).unwrap();
        
        let scan_key = Symbol::new(&format!("SCAN_{}", scan_id));
        let mut scan_result: ScanResult = env.storage().instance().get(&scan_key)
            .unwrap_or_else(|| panic!("scan not found"));

        // Check if scan can be started
        match scan_result.status {
            ScanStatus::Pending => {
                // Continue
            }
            _ => panic!("scan not in pending state"),
        }

        // Update status
        scan_result.status = ScanStatus::InProgress;
        scan_result.scan_timestamp = env.ledger().timestamp();

        env.storage().instance().set(&scan_key, &scan_result);

        // Add to active scans
        let mut active_scans: Vec<UInt128> = env.storage().instance().get(&ACTIVE_SCANS).unwrap();
        active_scans.push_back(scan_id);
        env.storage().instance().set(&ACTIVE_SCANS, &active_scans);

        // Emit scan started event
        env.events().publish(
            (Symbol::new(&"SCAN_STARTED"), scan_id),
            (scan_result.scanner_address, scan_result.target_contract),
        );
    }

    /// Complete a scan with results
    pub fn complete_scan(
        env: Env,
        scanner: Address,
        scan_id: UInt128,
        vulnerabilities: Vec<VulnerabilityFinding>,
        gas_used: UInt128,
    ) {
        let scan_key = Symbol::new(&format!("SCAN_{}", scan_id));
        let mut scan_result: ScanResult = env.storage().instance().get(&scan_key)
            .unwrap_or_else(|| panic!("scan not found"));

        // Verify scanner
        if scan_result.scanner_address != scanner {
            panic!("unauthorized scanner");
        }

        // Check if scan is in progress
        match scan_result.status {
            ScanStatus::InProgress => {
                // Continue
            }
            _ => panic!("scan not in progress"),
        }

        // Update scan results
        scan_result.vulnerabilities_found = vulnerabilities.clone();
        scan_result.gas_used = gas_used;
        scan_result.status = ScanStatus::Completed;
        scan_result.scan_duration = env.ledger().timestamp() - scan_result.scan_timestamp;

        env.storage().instance().set(&scan_key, &scan_result);

        // Remove from active scans
        let mut active_scans: Vec<UInt128> = env.storage().instance().get(&ACTIVE_SCANS).unwrap();
        if let Some(index) = active_scans.iter().position(|x| x == &scan_id) {
            active_scans.remove(index);
            env.storage().instance().set(&ACTIVE_SCANS, &active_scans);
        }

        // Remove from queue
        let mut queue: Vec<UInt128> = env.storage().instance().get(&SCAN_QUEUE).unwrap();
        if let Some(index) = queue.iter().position(|x| x == &scan_id) {
            queue.remove(index);
            env.storage().instance().set(&SCAN_QUEUE, &queue);
        }

        // Check for critical vulnerabilities and emit alerts
        let config: MonitoringConfig = env.storage().instance().get(&CONFIG).unwrap();
        for vulnerability in vulnerabilities.iter() {
            if Self::severity_meets_threshold(&vulnerability.severity, &config.alert_threshold) {
                env.events().publish(
                    (Symbol::new(&"CRITICAL_VULNERABILITY_FOUND"), scan_id),
                    (scan_result.target_contract, vulnerability.id.clone()),
                );
            }
        }

        // Emit scan completed event
        env.events().publish(
            (Symbol::new(&"SCAN_COMPLETED"), scan_id),
            (scanner, vulnerabilities.len()),
        );
    }

    /// Fail a scan
    pub fn fail_scan(
        env: Env,
        scanner: Address,
        scan_id: UInt128,
        error_message: String,
    ) {
        let scan_key = Symbol::new(&format!("SCAN_{}", scan_id));
        let mut scan_result: ScanResult = env.storage().instance().get(&scan_key)
            .unwrap_or_else(|| panic!("scan not found"));

        // Verify scanner
        if scan_result.scanner_address != scanner {
            panic!("unauthorized scanner");
        }

        // Update scan status
        scan_result.status = ScanStatus::Failed;
        scan_result.metadata.set(Symbol::new(&"error_message"), error_message);

        env.storage().instance().set(&scan_key, &scan_result);

        // Remove from active scans
        let mut active_scans: Vec<UInt128> = env.storage().instance().get(&ACTIVE_SCANS).unwrap();
        if let Some(index) = active_scans.iter().position(|x| x == &scan_id) {
            active_scans.remove(index);
            env.storage().instance().set(&ACTIVE_SCANS, &active_scans);
        }

        // Remove from queue
        let mut queue: Vec<UInt128> = env.storage().instance().get(&SCAN_QUEUE).unwrap();
        if let Some(index) = queue.iter().position(|x| x == &scan_id) {
            queue.remove(index);
            env.storage().instance().set(&SCAN_QUEUE, &queue);
        }

        // Emit scan failed event
        env.events().publish(
            (Symbol::new(&"SCAN_FAILED"), scan_id),
            (scanner, error_message),
        );
    }

    /// Get scan results
    pub fn get_scan_result(env: Env, scan_id: UInt128) -> ScanResult {
        let scan_key = Symbol::new(&format!("SCAN_{}", scan_id));
        env.storage().instance().get(&scan_key)
            .unwrap_or_else(|| panic!("scan not found"))
    }

    /// Get scans by target contract
    pub fn get_scans_by_target(env: Env, target_contract: Address) -> Vec<ScanResult> {
        let mut scans = Vec::new(&env);
        let counter = env.storage().instance().get::<_, UInt128>(&SCAN_COUNTER)
            .unwrap_or(UInt128::from(0u32));

        for i in 1..=counter {
            let scan_key = Symbol::new(&format!("SCAN_{}", i));
            if let Some(scan) = env.storage().instance().get::<_, ScanResult>(&scan_key) {
                if scan.target_contract == target_contract {
                    scans.push_back(scan);
                }
            }
        }

        scans
    }

    /// Get active scans
    pub fn get_active_scans(env: Env) -> Vec<ScanResult> {
        let active_scan_ids: Vec<UInt128> = env.storage().instance().get(&ACTIVE_SCANS).unwrap();
        let mut active_scans = Vec::new(&env);

        for scan_id in active_scan_ids.iter() {
            let scan_key = Symbol::new(&format!("SCAN_{}", scan_id));
            if let Some(scan) = env.storage().instance().get::<_, ScanResult>(&scan_key) {
                active_scans.push_back(scan);
            }
        }

        active_scans
    }

    /// Get scan queue
    pub fn get_scan_queue(env: Env) -> Vec<ScanResult> {
        let queue_ids: Vec<UInt128> = env.storage().instance().get(&SCAN_QUEUE).unwrap();
        let mut queue_scans = Vec::new(&env);

        for scan_id in queue_ids.iter() {
            let scan_key = Symbol::new(&format!("SCAN_{}", scan_id));
            if let Some(scan) = env.storage().instance().get::<_, ScanResult>(&scan_key) {
                queue_scans.push_back(scan);
            }
        }

        queue_scans
    }

    /// Add authorized scanner
    pub fn add_scanner(env: Env, admin: Address, scanner: Address) {
        // This should check if caller is admin
        
        let mut config: MonitoringConfig = env.storage().instance().get(&CONFIG).unwrap();
        
        if config.authorized_scanners.contains(&scanner) {
            panic!("scanner already authorized");
        }

        config.authorized_scanners.push_back(scanner.clone());
        env.storage().instance().set(&CONFIG, &config);

        // Emit scanner added event
        env.events().publish(
            Symbol::new(&"SCANNER_ADDED"),
            scanner,
        );
    }

    /// Remove authorized scanner
    pub fn remove_scanner(env: Env, admin: Address, scanner: Address) {
        // This should check if caller is admin
        
        let mut config: MonitoringConfig = env.storage().instance().get(&CONFIG).unwrap();
        
        if let Some(index) = config.authorized_scanners.iter().position(|x| x == &scanner) {
            config.authorized_scanners.remove(index);
            env.storage().instance().set(&CONFIG, &config);

            // Emit scanner removed event
            env.events().publish(
                Symbol::new(&"SCANNER_REMOVED"),
                scanner,
            );
        } else {
            panic!("scanner not found");
        }
    }

    /// Update monitoring configuration
    pub fn update_config(
        env: Env,
        admin: Address,
        auto_scan_enabled: Option<bool>,
        scan_interval: Option<UInt128>,
        alert_threshold: Option<Severity>,
        gas_limit_per_scan: Option<UInt128>,
    ) {
        // This should check if caller is admin
        
        let mut config: MonitoringConfig = env.storage().instance().get(&CONFIG).unwrap();
        
        if let Some(enabled) = auto_scan_enabled {
            config.auto_scan_enabled = enabled;
        }
        if let Some(interval) = scan_interval {
            config.scan_interval = interval;
        }
        if let Some(threshold) = alert_threshold {
            config.alert_threshold = threshold;
        }
        if let Some(gas_limit) = gas_limit_per_scan {
            config.gas_limit_per_scan = gas_limit;
        }

        env.storage().instance().set(&CONFIG, &config);

        // Emit config updated event
        env.events().publish(
            Symbol::new(&"CONFIG_UPDATED"),
            admin,
        );
    }

    /// Get monitoring statistics
    pub fn get_monitoring_stats(env: Env) -> MonitoringStats {
        let mut stats = MonitoringStats {
            total_scans: 0,
            scans_by_status: Map::new(&env),
            scans_by_type: Map::new(&env),
            total_vulnerabilities_found: 0,
            vulnerabilities_by_severity: Map::new(&env),
            average_scan_duration: UInt128::from(0u32),
            total_gas_used: UInt128::from(0u32),
            active_scans_count: 0,
        };

        let counter = env.storage().instance().get::<_, UInt128>(&SCAN_COUNTER)
            .unwrap_or(UInt128::from(0u32));

        for i in 1..=counter {
            let scan_key = Symbol::new(&format!("SCAN_{}", i));
            if let Some(scan) = env.storage().instance().get::<_, ScanResult>(&scan_key) {
                stats.total_scans += 1;

                // Count by status
                let status_count = stats.scans_by_status
                    .get(Self::scan_status_to_symbol(&scan.status))
                    .unwrap_or(UInt128::from(0u32));
                stats.scans_by_status.set(
                    Self::scan_status_to_symbol(&scan.status),
                    status_count + UInt128::from(1u32),
                );

                // Count vulnerabilities
                stats.total_vulnerabilities_found += scan.vulnerabilities_found.len() as u32;
                for vulnerability in scan.vulnerabilities_found.iter() {
                    let severity_count = stats.vulnerabilities_by_severity
                        .get(Self::severity_to_symbol(&vulnerability.severity))
                        .unwrap_or(UInt128::from(0u32));
                    stats.vulnerabilities_by_severity.set(
                        Self::severity_to_symbol(&vulnerability.severity),
                        severity_count + UInt128::from(1u32),
                    );
                }

                // Sum gas usage and duration
                stats.total_gas_used += scan.gas_used;
                stats.average_scan_duration += scan.scan_duration;
            }
        }

        // Calculate averages
        if stats.total_scans > 0 {
            stats.average_scan_duration /= stats.total_scans;
        }

        // Count active scans
        let active_scan_ids: Vec<UInt128> = env.storage().instance().get(&ACTIVE_SCANS).unwrap();
        stats.active_scans_count = active_scan_ids.len() as u32;

        stats
    }

    /// Schedule automatic scan
    pub fn schedule_auto_scan(env: Env, target_contract: Address) {
        let config: MonitoringConfig = env.storage().instance().get(&CONFIG).unwrap();
        
        if !config.auto_scan_enabled {
            panic!("auto scan not enabled");
        }

        // This would implement scheduling logic
        // For now, we'll just submit a scan to the queue
        let scan_id = Self::submit_scan(
            env,
            env.current_contract_address(),
            target_contract,
            ScanType::QuickScan,
            Map::new(&env),
        );

        // Emit auto scan scheduled event
        env.events().publish(
            (Symbol::new(&"AUTO_SCAN_SCHEDULED"), scan_id),
            (target_contract, config.scan_interval),
        );
    }

    /// Helper function to check if severity meets threshold
    fn severity_meets_threshold(severity: &Severity, threshold: &Severity) -> bool {
        match (severity, threshold) {
            (Severity::Critical, _) => true,
            (Severity::High, Severity::Critical | Severity::High) => true,
            (Severity::Medium, Severity::Critical | Severity::High | Severity::Medium) => true,
            (Severity::Low, Severity::Critical | Severity::High | Severity::Medium | Severity::Low) => true,
            (Severity::Info, _) => false,
        }
    }

    /// Helper function to convert scan status to symbol
    fn scan_status_to_symbol(status: &ScanStatus) -> Symbol {
        match status {
            ScanStatus::Pending => Symbol::new(&"pending"),
            ScanStatus::InProgress => Symbol::new(&"in_progress"),
            ScanStatus::Completed => Symbol::new(&"completed"),
            ScanStatus::Failed => Symbol::new(&"failed"),
            ScanStatus::Cancelled => Symbol::new(&"cancelled"),
        }
    }

    /// Helper function to convert severity to symbol
    fn severity_to_symbol(severity: &Severity) -> Symbol {
        match severity {
            Severity::Critical => Symbol::new(&"critical"),
            Severity::High => Symbol::new(&"high"),
            Severity::Medium => Symbol::new(&"medium"),
            Severity::Low => Symbol::new(&"low"),
            Severity::Info => Symbol::new(&"info"),
        }
    }
}

#[contracttype]
pub struct MonitoringStats {
    pub total_scans: UInt128,
    pub scans_by_status: Map<Symbol, UInt128>,
    pub scans_by_type: Map<Symbol, UInt128>,
    pub total_vulnerabilities_found: u32,
    pub vulnerabilities_by_severity: Map<Symbol, UInt128>,
    pub average_scan_duration: UInt128,
    pub total_gas_used: UInt128,
    pub active_scans_count: u32,
}
