import { 
  VulnerabilityFinding, 
  Severity, 
  VulnerabilityType 
} from '../backend/services/security/types';

export interface SmartContractScanner {
  name: string;
  version: string;
  scan(target: string, options?: ScanOptions): Promise<VulnerabilityFinding[]>;
}

export interface ScanOptions {
  depth?: number;
  includeTests?: boolean;
  gasLimit?: number;
  timeout?: number;
}

export abstract class BaseScanner implements SmartContractScanner {
  abstract name: string;
  abstract version: string;

  protected abstract analyzeContract(
    contractCode: string,
    options?: ScanOptions
  ): Promise<VulnerabilityFinding[]>;

  async scan(target: string, options?: ScanOptions): Promise<VulnerabilityFinding[]> {
    try {
      // Get contract source code or bytecode
      const contractCode = await this.getContractCode(target);
      
      if (!contractCode) {
        throw new Error(`Unable to retrieve contract code for ${target}`);
      }

      // Analyze the contract
      const findings = await this.analyzeContract(contractCode, options);

      // Enhance findings with metadata
      return findings.map(finding => ({
        ...finding,
        id: this.generateFindingId(),
        scanner: this.name,
        scannerVersion: this.version,
        target,
        timestamp: Date.now(),
      }));

    } catch (error) {
      console.error(`Error scanning ${target} with ${this.name}:`, error);
      throw error;
    }
  }

  protected abstract getContractCode(target: string): Promise<string | null>;

  protected generateFindingId(): string {
    return `${this.name}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  protected createFinding(
    title: string,
    description: string,
    severity: Severity,
    location: string,
    recommendation: string,
    cweId?: string,
    cvssScore?: number
  ): VulnerabilityFinding {
    return {
      id: this.generateFindingId(),
      title,
      description,
      severity,
      confidence: 85, // Default confidence
      location,
      recommendation,
      cweId,
      cvssScore,
    };
  }
}

export class ReentrancyScanner extends BaseScanner {
  name = 'ReentrancyScanner';
  version = '1.0.0';

  protected async analyzeContract(
    contractCode: string,
    options?: ScanOptions
  ): Promise<VulnerabilityFinding[]> {
    const findings: VulnerabilityFinding[] = [];

    // Check for external calls before state changes
    const reentrancyPatterns = [
      /call\s*\(\s*[^)]+\s*\)\s*.*\{/gi, // External call followed by state change
      /\.call\s*\([^)]*\)\s*.*=/gi, // External call in assignment
      /\.send\s*\([^)]*\)\s*.*=/gi, // External send in assignment
    ];

    // Check for state changes after external calls
    const stateChangePatterns = [
      /\w+\s*=\s*\w+/gi, // Assignment
      /\w+\s*\+=\s*\w+/gi, // Addition assignment
      /\w+\s*-=\s*\w+/gi, // Subtraction assignment
      /\w+\s*\*=\s*\w+/gi, // Multiplication assignment
    ];

    const lines = contractCode.split('\n');
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Check for reentrancy patterns
      for (const pattern of reentrancyPatterns) {
        if (pattern.test(line)) {
          // Check if state changes happen after external calls
          const remainingLines = lines.slice(i + 1);
          const hasStateChange = stateChangePatterns.some(p => 
            remainingLines.some(l => p.test(l))
          );

          if (hasStateChange) {
            findings.push(this.createFinding(
              'Potential Reentrancy Vulnerability',
              `External call followed by state change detected at line ${i + 1}. This could lead to reentrancy attacks.`,
              Severity.HIGH,
              `Line ${i + 1}`,
              'Use the checks-effects-interactions pattern and consider using reentrancy guards.',
              'CWE-841',
              7.5
            ));
          }
        }
      }
    }

    // Check for missing reentrancy guards
    const modifierPatterns = [
      /nonReentrant/gi,
      /locked/gi,
      /mutex/gi,
    ];

    const hasGuard = modifierPatterns.some(pattern => pattern.test(contractCode));
    const hasExternalCalls = /(?:\.call|\.send|\.transfer)/gi.test(contractCode);

    if (hasExternalCalls && !hasGuard) {
      findings.push(this.createFinding(
        'Missing Reentrancy Protection',
        'Contract performs external calls but lacks reentrancy protection mechanisms.',
        Severity.HIGH,
        'Contract-wide',
        'Implement reentrancy guards using modifiers like nonReentrant or reentrancy locks.',
        'CWE-841',
        8.1
      ));
    }

    return findings;
  }

  protected async getContractCode(target: string): Promise<string | null> {
    // This would fetch contract source code from blockchain or explorer
    // For now, return null as placeholder
    return null;
  }
}

export class IntegerOverflowScanner extends BaseScanner {
  name = 'IntegerOverflowScanner';
  version = '1.0.0';

  protected async analyzeContract(
    contractCode: string,
    options?: ScanOptions
  ): Promise<VulnerabilityFinding[]> {
    const findings: VulnerabilityFinding[] = [];

    // Check for arithmetic operations without overflow protection
    const arithmeticPatterns = [
      /\w+\s*\+\s*\w+/gi, // Addition
      /\w+\s*\-\s*\w+/gi, // Subtraction
      /\w+\s*\*\s*\w+/gi, // Multiplication
      /\w+\s*\/\s*\w+/gi, // Division
      /\w+\s*%\s*\w+/gi, // Modulo
    ];

    // Check for unsafe math patterns
    const unsafePatterns = [
      /(\w+\s*\+\s*\w+)\s*(?!\s*require\s*\([^)]*\s*<\s*[^)]+\))/gi, // Addition without overflow check
      /(\w+\s*\*\s*\w+)\s*(?!\s*require\s*\([^)]*\s*<=\s*[^)]+\))/gi, // Multiplication without overflow check
    ];

    const lines = contractCode.split('\n');
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Check for arithmetic operations
      for (const pattern of arithmeticPatterns) {
        const matches = line.match(pattern);
        if (matches) {
          // Check if there's an overflow check
          const context = this.getLineContext(lines, i, 5);
          const hasOverflowCheck = /require\s*\([^)]*\s*(?:<|>|<=|>=)/gi.test(context);
          
          if (!hasOverflowCheck) {
            findings.push(this.createFinding(
              'Potential Integer Overflow/Underflow',
              `Arithmetic operation detected without proper overflow protection at line ${i + 1}.`,
              Severity.HIGH,
              `Line ${i + 1}`,
              'Use SafeMath library or add proper overflow checks before arithmetic operations.',
              'CWE-190',
              7.5
            ));
          }
        }
      }
    }

    // Check for unsafe type conversions
    const conversionPatterns = [
      /uint\d*\s*\(\s*int\d*\s*\)/gi, // uint to int conversion
      /int\d*\s*\(\s*uint\d*\s*\)/gi, // int to uint conversion
    ];

    for (const pattern of conversionPatterns) {
      if (pattern.test(contractCode)) {
        findings.push(this.createFinding(
          'Unsafe Type Conversion',
          'Potential unsafe type conversion that could lead to unexpected behavior.',
          Severity.MEDIUM,
          'Contract-wide',
          'Avoid unsafe type conversions or use explicit casting with proper checks.',
          'CWE-681',
          6.5
        ));
      }
    }

    return findings;
  }

  protected async getContractCode(target: string): Promise<string | null> {
    return null;
  }

  private getLineContext(lines: string[], index: number, contextSize: number): string {
    const start = Math.max(0, index - contextSize);
    const end = Math.min(lines.length, index + contextSize + 1);
    return lines.slice(start, end).join('\n');
  }
}

export class AccessControlScanner extends BaseScanner {
  name = 'AccessControlScanner';
  version = '1.0.0';

  protected async analyzeContract(
    contractCode: string,
    options?: ScanOptions
  ): Promise<VulnerabilityFinding[]> {
    const findings: VulnerabilityFinding[] = [];

    // Check for public functions that should be restricted
    const publicFunctionPattern = /function\s+public\s+(\w+)/gi;
    const sensitiveFunctions = [
      'transfer', 'mint', 'burn', 'approve', 'setOwner', 'withdraw', 'deposit'
    ];

    let match;
    while ((match = publicFunctionPattern.exec(contractCode)) !== null) {
      const functionName = match[1];
      
      if (sensitiveFunctions.some(sf => functionName.toLowerCase().includes(sf))) {
        findings.push(this.createFinding(
          'Unrestricted Public Function',
          `Sensitive function ${functionName} is public without proper access controls.`,
          Severity.HIGH,
          `Function: ${functionName}`,
          'Implement proper access controls using modifiers like onlyOwner or role-based permissions.',
          'CWE-284',
          7.5
        ));
      }
    }

    // Check for missing access control modifiers
    const functionsWithoutModifiers = contractCode.match(/function\s+(\w+)\s*\([^)]*\)\s*(?:public|external)?\s*(?!.*(?:onlyOwner|onlyAdmin|require))/gi);
    
    if (functionsWithoutModifiers) {
      for (const funcMatch of functionsWithoutModifiers) {
        const functionName = funcMatch[1];
        
        findings.push(this.createFinding(
          'Missing Access Control',
          `Function ${functionName} lacks proper access control modifiers.`,
          Severity.HIGH,
          `Function: ${functionName}`,
          'Add appropriate access control modifiers (onlyOwner, require, etc.) to sensitive functions.',
          'CWE-284',
          8.2
        ));
      }
    }

    // Check for hardcoded addresses
    const addressPattern = /0x[a-fA-F0-9]{40}/gi;
    const addresses = contractCode.match(addressPattern) || [];
    
    if (addresses.length > 2) { // More than just contract address
      findings.push(this.createFinding(
        'Hardcoded Addresses',
        'Multiple addresses found in contract code. Some may be hardcoded and potentially insecure.',
        Severity.MEDIUM,
        'Contract-wide',
        'Avoid hardcoding addresses. Use configurable addresses passed through constructor or settings.',
        'CWE-1339',
        5.5
      ));
    }

    return findings;
  }

  protected async getContractCode(target: string): Promise<string | null> {
    return null;
  }
}

export class GasExhaustionScanner extends BaseScanner {
  name = 'GasExhaustionScanner';
  version = '1.0.0';

  protected async analyzeContract(
    contractCode: string,
    options?: ScanOptions
  ): Promise<VulnerabilityFinding[]> {
    const findings: VulnerabilityFinding[] = [];

    // Check for unbounded loops
    const loopPatterns = [
      /for\s*\(\s*;.*\)\s*\{/gi, // for loops
      /while\s*\([^)]*\)\s*\{/gi, // while loops
    ];

    const lines = contractCode.split('\n');
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      for (const pattern of loopPatterns) {
        if (pattern.test(line)) {
          // Check if loop has proper bounds
          const context = this.getLineContext(lines, i, 10);
          const hasBounds = /require\s*\([^)]*\s*(?:<|>|<=|>=)/gi.test(context);
          const hasBreak = /break\s*;/gi.test(context);
          
          if (!hasBounds && !hasBreak) {
            findings.push(this.createFinding(
              'Potential Gas Exhaustion',
              `Unbounded loop detected at line ${i + 1}. Could lead to gas exhaustion attacks.`,
              Severity.MEDIUM,
              `Line ${i + 1}`,
              'Add proper bounds to loops or implement mechanisms to prevent gas exhaustion.',
              'CWE-400',
              6.5
            ));
          }
        }
      }
    }

    // Check for recursive calls without depth limits
    const recursiveCallPattern = /function\s+(\w+)\s*\([^)]*\).*\1\s*\(/gi;
    
    if (recursiveCallPattern.test(contractCode)) {
      findings.push(this.createFinding(
        'Unbounded Recursion',
        'Recursive function detected without depth limits. Could lead to gas exhaustion.',
        Severity.HIGH,
        'Contract-wide',
        'Implement depth limits or use iterative approaches instead of recursion.',
        'CWE-674',
        7.8
      ));
    }

    // Check for external calls in loops
    const externalCallInLoopPattern = /(?:for|while)\s*\([^)]*\)\s*\{[^}]*\.(?:call|send|transfer)/gi;
    
    if (externalCallInLoopPattern.test(contractCode)) {
      findings.push(this.createFinding(
        'External Call in Loop',
        'External call detected within a loop. Could lead to gas exhaustion or reentrancy.',
        Severity.HIGH,
        'Contract-wide',
        'Move external calls outside loops or implement proper gas limits.',
        'CWE-400',
        7.2
      ));
    }

    return findings;
  }

  protected async getContractCode(target: string): Promise<string | null> {
    return null;
  }

  private getLineContext(lines: string[], index: number, contextSize: number): string {
    const start = Math.max(0, index - contextSize);
    const end = Math.min(lines.length, index + contextSize + 1);
    return lines.slice(start, end).join('\n');
  }
}

export class ScannerManager {
  private scanners: Map<string, SmartContractScanner> = new Map();

  constructor() {
    // Register built-in scanners
    this.registerScanner(new ReentrancyScanner());
    this.registerScanner(new IntegerOverflowScanner());
    this.registerScanner(new AccessControlScanner());
    this.registerScanner(new GasExhaustionScanner());
  }

  registerScanner(scanner: SmartContractScanner): void {
    this.scanners.set(scanner.name, scanner);
  }

  getScanner(name: string): SmartContractScanner | undefined {
    return this.scanners.get(name);
  }

  getAllScanners(): SmartContractScanner[] {
    return Array.from(this.scanners.values());
  }

  async runScan(
    target: string, 
    scannerNames?: string[], 
    options?: ScanOptions
  ): Promise<{ scanner: string; findings: VulnerabilityFinding[] }[]> {
    const scannersToRun = scannerNames 
      ? scannerNames.map(name => this.getScanner(name)).filter(Boolean)
      : this.getAllScanners();

    const results = [];

    for (const scanner of scannersToRun) {
      try {
        const findings = await scanner.scan(target, options);
        results.push({ scanner: scanner.name, findings });
      } catch (error) {
        console.error(`Scanner ${scanner.name} failed:`, error);
        results.push({ scanner: scanner.name, findings: [] });
      }
    }

    return results;
  }

  async runComprehensiveScan(target: string, options?: ScanOptions): Promise<VulnerabilityFinding[]> {
    const results = await this.runScan(target, undefined, options);
    
    // Combine and deduplicate findings
    const allFindings = results.flatMap(r => r.findings);
    const uniqueFindings = this.deduplicateFindings(allFindings);
    
    // Sort by severity
    return uniqueFindings.sort((a, b) => {
      const severityOrder = [Severity.CRITICAL, Severity.HIGH, Severity.MEDIUM, Severity.LOW, Severity.INFO];
      return severityOrder.indexOf(a.severity) - severityOrder.indexOf(b.severity);
    });
  }

  private deduplicateFindings(findings: VulnerabilityFinding[]): VulnerabilityFinding[] {
    const seen = new Set<string>();
    const unique: VulnerabilityFinding[] = [];

    for (const finding of findings) {
      const key = `${finding.location}-${finding.title}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(finding);
      }
    }

    return unique;
  }

  getScannerStats(): { name: string; version: string; available: boolean }[] {
    return Array.from(this.scanners.values()).map(scanner => ({
      name: scanner.name,
      version: scanner.version,
      available: true,
    }));
  }
}
