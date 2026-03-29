import { 
  VulnerabilityFinding, 
  Severity, 
  VulnerabilityType 
} from '../backend/services/security/types';

export interface StaticAnalysisFinding {
  id: string;
  type: string;
  message: string;
  severity: Severity;
  location: {
    file: string;
    line: number;
    column: number;
  };
  suggestion: string;
}

export class StaticAnalyzer {
  private rules: AnalysisRule[] = [];

  constructor() {
    this.initializeRules();
  }

  private initializeRules(): void {
    // Reentrancy detection rules
    this.rules.push(new ReentrancyRule());
    this.rules.push(new ExternalCallRule());
    
    // Integer overflow detection rules
    this.rules.push(new ArithmeticRule());
    this.rules.push(new TypeConversionRule());
    
    // Access control detection rules
    this.rules.push(new VisibilityRule());
    this.rules.push(new ModifierRule());
    
    // Gas optimization rules
    this.rules.push(new GasOptimizationRule());
    this.rules.push(new LoopRule());
    
    // Security best practices rules
    this.rules.push(new InputValidationRule());
    this.rules.push(new RandomnessRule());
    this.rules.push(new TimeManipulationRule());
  }

  analyze(code: string, filePath: string = ''): StaticAnalysisFinding[] {
    const findings: StaticAnalysisFinding[] = [];
    const lines = code.split('\n');

    for (const rule of this.rules) {
      try {
        const ruleFindings = rule.analyze(code, lines, filePath);
        findings.push(...ruleFindings);
      } catch (error) {
        console.error(`Error in rule ${rule.name}:`, error);
      }
    }

    return findings;
  }

  addCustomRule(rule: AnalysisRule): void {
    this.rules.push(rule);
  }

  removeRule(ruleName: string): void {
    this.rules = this.rules.filter(rule => rule.name !== ruleName);
  }

  getRules(): AnalysisRule[] {
    return [...this.rules];
  }
}

abstract class AnalysisRule {
  abstract name: string;
  abstract description: string;
  abstract analyze(code: string, lines: string[], filePath: string): StaticAnalysisFinding[];

  protected createFinding(
    type: string,
    message: string,
    severity: Severity,
    location: { file: string; line: number; column: number },
    suggestion: string
  ): StaticAnalysisFinding {
    return {
      id: `${this.name}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type,
      message,
      severity,
      location,
      suggestion,
    };
  }

  protected findLineForPattern(lines: string[], pattern: RegExp, startLine: number = 0): { line: number; column: number } | null {
    for (let i = startLine; i < lines.length; i++) {
      const match = lines[i].match(pattern);
      if (match) {
        return {
          line: i + 1,
          column: match.index! + 1
        };
      }
    }
    return null;
  }
}

class ReentrancyRule extends AnalysisRule {
  name = 'ReentrancyRule';
  description = 'Detects potential reentrancy vulnerabilities';

  analyze(code: string, lines: string[], filePath: string): StaticAnalysisFinding[] {
    const findings: StaticAnalysisFinding[] = [];

    // Pattern 1: External call before state change
    const externalCallPattern = /(?:\.call|\.send|\.transfer)\s*\([^)]*\)/gi;
    const stateChangePattern = /(?:\w+\s*=|\w+\s*\+=|\w+\s*-=|\w+\s*\*=)/gi;

    const linesWithExternalCalls: number[] = [];
    lines.forEach((line, index) => {
      if (externalCallPattern.test(line)) {
        linesWithExternalCalls.push(index);
      }
    });

    for (const lineIndex of linesWithExternalCalls) {
      const remainingLines = lines.slice(lineIndex + 1);
      const remainingCode = remainingLines.join('\n');
      
      if (stateChangePattern.test(remainingCode)) {
        const location = this.findLineForPattern(lines, stateChangePattern, lineIndex + 1);
        
        findings.push(this.createFinding(
          'REENTRANCY',
          'External call followed by state change detected',
          Severity.HIGH,
          location || { file: filePath, line: lineIndex + 2, column: 1 },
          'Use the checks-effects-interactions pattern and implement reentrancy guards'
        ));
      }
    }

    // Pattern 2: Missing reentrancy protection
    const hasExternalCalls = externalCallPattern.test(code);
    const hasReentrancyGuard = /(?:nonReentrant|locked|mutex)/gi.test(code);

    if (hasExternalCalls && !hasReentrancyGuard) {
      findings.push(this.createFinding(
        'REENTRANCY_PROTECTION',
        'Contract performs external calls but lacks reentrancy protection',
        Severity.HIGH,
        { file: filePath, line: 1, column: 1 },
        'Add reentrancy guards using the nonReentrant modifier or implement a reentrancy lock'
      ));
    }

    return findings;
  }
}

class ArithmeticRule extends AnalysisRule {
  name = 'ArithmeticRule';
  description = 'Detects potential integer overflow/underflow vulnerabilities';

  analyze(code: string, lines: string[], filePath: string): StaticAnalysisFinding[] {
    const findings: StaticAnalysisFinding[] = [];

    // Pattern 1: Arithmetic operations without overflow checks
    const arithmeticPatterns = [
      { pattern: /(\w+\s*\+\s*\w+)/gi, operation: 'addition' },
      { pattern: /(\w+\s*-\s*\w+)/gi, operation: 'subtraction' },
      { pattern: /(\w+\s*\*\s*\w+)/gi, operation: 'multiplication' },
    ];

    for (const { pattern, operation } of arithmeticPatterns) {
      let match;
      while ((match = pattern.exec(code)) !== null) {
        const variable = match[1];
        const lineIndex = code.substring(0, match.index).split('\n').length - 1;
        
        // Check if there's an overflow check in the same function
        const functionCode = this.getFunctionCode(lines, lineIndex);
        const hasOverflowCheck = /require\s*\([^)]*\s*(?:<|>|<=|>=)/gi.test(functionCode);
        
        if (!hasOverflowCheck) {
          findings.push(this.createFinding(
            'INTEGER_OVERFLOW',
            `Potential integer ${operation} overflow/underflow detected`,
            Severity.HIGH,
            { file: filePath, line: lineIndex + 1, column: 1 },
            'Add proper overflow checks before arithmetic operations or use SafeMath library'
          ));
        }
      }
    }

    // Pattern 2: Unsafe type conversions
    const conversionPattern = /(?:uint\d*\s*\(\s*int\d*\s*\)|int\d*\s*\(\s*uint\d*\s*\))/gi;
    
    let match;
    while ((match = conversionPattern.exec(code)) !== null) {
      const lineIndex = code.substring(0, match.index).split('\n').length - 1;
      
      findings.push(this.createFinding(
        'UNSAFE_CONVERSION',
        'Unsafe type conversion that could lead to unexpected behavior',
        Severity.MEDIUM,
        { file: filePath, line: lineIndex + 1, column: 1 },
        'Avoid unsafe type conversions or use explicit casting with proper checks'
      ));
    }

    return findings;
  }

  private getFunctionCode(lines: string[], lineIndex: number): string {
    // Find function start
    let functionStart = lineIndex;
    while (functionStart >= 0 && !lines[functionStart].includes('function')) {
      functionStart--;
    }

    // Find function end
    let functionEnd = lineIndex;
    let braceCount = 0;
    
    for (let i = functionStart; i < lines.length; i++) {
      const line = lines[i];
      braceCount += (line.match(/{/g) || []).length;
      braceCount -= (line.match(/}/g) || []).length;
      
      if (braceCount === 0 && i > functionStart) {
        functionEnd = i;
        break;
      }
    }

    return lines.slice(functionStart, functionEnd + 1).join('\n');
  }
}

class VisibilityRule extends AnalysisRule {
  name = 'VisibilityRule';
  description = 'Detects improper visibility modifiers';

  analyze(code: string, lines: string[], filePath: string): StaticAnalysisFinding[] {
    const findings: StaticAnalysisFinding[] = [];

    // Check for public state variables that should be private
    const publicStatePattern = /public\s+(?:uint|int|string|address|bool|bytes)/gi;
    
    let match;
    while ((match = publicStatePattern.exec(code)) !== null) {
      const lineIndex = code.substring(0, match.index).split('\n').length - 1;
      const variableType = match[1];
      
      // Skip if it's a constant
      const isConstant = code.substring(0, match.index).includes('constant');
      
      if (!isConstant) {
        findings.push(this.createFinding(
          'VISIBILITY',
          `Public state variable of type ${variableType} detected`,
          Severity.MEDIUM,
          { file: filePath, line: lineIndex + 1, column: 1 },
          'Consider making state variables private or internal and use getter functions'
        ));
      }
    }

    return findings;
  }
}

class ModifierRule extends AnalysisRule {
  name = 'ModifierRule';
  description = 'Detects missing or improper use of modifiers';

  analyze(code: string, lines: string[], filePath: string): StaticAnalysisFinding[] {
    const findings: StaticAnalysisFinding[] = [];

    // Check for sensitive functions without proper modifiers
    const sensitiveFunctions = [
      { name: 'transfer', modifiers: ['onlyOwner'] },
      { name: 'mint', modifiers: ['onlyOwner', 'require'] },
      { name: 'burn', modifiers: ['onlyOwner'] },
      { name: 'withdraw', modifiers: ['onlyOwner', 'require'] },
      { name: 'setOwner', modifiers: ['onlyOwner'] },
    ];

    const functionPattern = /function\s+(\w+)\s*\([^)]*\)\s*(?:public|external)?\s*(?!.*(?:onlyOwner|require|onlyAdmin))/gi;
    
    let match;
    while ((match = functionPattern.exec(code)) !== null) {
      const functionName = match[1];
      const sensitive = sensitiveFunctions.find(sf => sf.name === functionName);
      
      if (sensitive) {
        const lineIndex = code.substring(0, match.index).split('\n').length - 1;
        
        findings.push(this.createFinding(
          'ACCESS_CONTROL',
          `Sensitive function ${functionName} lacks proper access control`,
          Severity.HIGH,
          { file: filePath, line: lineIndex + 1, column: 1 },
          `Add access control modifiers: ${sensitive.modifiers.join(' or ')}`
        ));
      }
    }

    return findings;
  }
}

class GasOptimizationRule extends AnalysisRule {
  name = 'GasOptimizationRule';
  description = 'Detects gas optimization opportunities';

  analyze(code: string, lines: string[], filePath: string): StaticAnalysisFinding[] {
    const findings: StaticAnalysisFinding[] = [];

    // Pattern 1: Storage operations in loops
    const storageInLoopPattern = /(?:for|while)\s*\([^)]*\)\s*\{[^}]*\w+\[\w+\]/gi;
    
    let match;
    while ((match = storageInLoopPattern.exec(code)) !== null) {
      const lineIndex = code.substring(0, match.index).split('\n').length - 1;
      
      findings.push(this.createFinding(
        'GAS_OPTIMIZATION',
        'Storage operation detected inside loop - could be optimized',
        Severity.LOW,
        { file: filePath, line: lineIndex + 1, column: 1 },
        'Consider caching storage values outside loops to reduce gas costs'
      ));
    }

    // Pattern 2: Unnecessary storage reads
    const storageReadPattern = /\w+\[\w+\]/gi;
    const storageReads = code.match(storageReadPattern) || [];
    
    if (storageReads.length > 3) { // Threshold for optimization
      findings.push(this.createFinding(
        'GAS_OPTIMIZATION',
        'Multiple storage reads detected - consider caching',
        Severity.LOW,
        { file: filePath, line: 1, column: 1 },
        'Cache frequently accessed storage values in memory to reduce gas costs'
      ));
    }

    return findings;
  }
}

class LoopRule extends AnalysisRule {
  name = 'LoopRule';
  description = 'Detects potential infinite loops and gas issues';

  analyze(code: string, lines: string[], filePath: string): StaticAnalysisFinding[] {
    const findings: StaticAnalysisFinding[] = [];

    // Check for unbounded loops
    const loopPatterns = [
      /for\s*\(\s*;.*\)\s*\{/gi, // Empty condition
      /while\s*\(\s*true\s*\)\s*\{/gi, // Always true
      /for\s*\(\s*\w+\s*<\s*\w+\s*;\s*\w+\+\+\)/gi, // Unbounded increment
    ];

    for (const pattern of loopPatterns) {
      let match;
      while ((match = pattern.exec(code)) !== null) {
        const lineIndex = code.substring(0, match.index).split('\n').length - 1;
        
        findings.push(this.createFinding(
          'INFINITE_LOOP',
          'Potential infinite loop detected',
          Severity.HIGH,
          { file: filePath, line: lineIndex + 1, column: 1 },
          'Ensure loops have proper termination conditions and bounds'
        ));
      }
    }

    return findings;
  }
}

class InputValidationRule extends AnalysisRule {
  name = 'InputValidationRule';
  description = 'Detects missing input validation';

  analyze(code: string, lines: string[], filePath: string): StaticAnalysisFinding[] {
    const findings: StaticAnalysisFinding[] = [];

    // Check for functions that use inputs without validation
    const functionPattern = /function\s+(\w+)\s*\([^)]*\)\s*(?:public|external)\s*\{/gi;
    
    let match;
    while ((match = functionPattern.exec(code)) !== null) {
      const functionCode = this.getFunctionCode(lines, code.substring(0, match.index).split('\n').length - 1);
      const functionName = match[1];
      
      // Check if function uses parameters without validation
      const paramPattern = /function\s+\w+\s*\(([^)]*)\)/gi;
      const paramMatch = paramPattern.exec(match.input);
      
      if (paramMatch) {
        const params = paramMatch[1].split(',').map(p => p.trim());
        
        for (const param of params) {
          const paramName = param.split(' ')[0]; // Get parameter name
          
          // Check if parameter is used without validation
          const paramUsage = new RegExp(paramName, 'g');
          const usageCount = (functionCode.match(paramUsage) || []).length;
          
          if (usageCount > 0 && !functionCode.includes('require')) {
            findings.push(this.createFinding(
              'INPUT_VALIDATION',
              `Function ${functionName} uses parameter ${paramName} without validation`,
              Severity.MEDIUM,
              { file: filePath, line: 1, column: 1 },
              'Add proper input validation using require statements'
            ));
          }
        }
      }
    }

    return findings;
  }
}

class RandomnessRule extends AnalysisRule {
  name = 'RandomnessRule';
  description = 'Detects improper use of randomness';

  analyze(code: string, lines: string[], filePath: string): StaticAnalysisFinding[] {
    const findings: StaticAnalysisFinding[] = [];

    // Check for use of block.timestamp or block.number in critical functions
    const criticalFunctions = ['lottery', 'random', 'dice', 'coinFlip'];
    const blockDependencyPattern = /(?:block\.timestamp|block\.number|now\(\))/gi;
    
    const functionPattern = /function\s+(\w+)\s*\([^)]*\)\s*(?:public|external)\s*\{/gi;
    
    let match;
    while ((match = functionPattern.exec(code)) !== null) {
      const functionName = match[1].toLowerCase();
      
      if (criticalFunctions.some(cf => functionName.includes(cf))) {
        const functionCode = this.getFunctionCode(lines, code.substring(0, match.index).split('\n').length - 1);
        
        if (blockDependencyPattern.test(functionCode)) {
          const lineIndex = code.substring(0, match.index).split('\n').length - 1;
          
          findings.push(this.createFinding(
            'RANDOMNESS',
            `Use of block-dependent randomness in critical function ${functionName}`,
            Severity.HIGH,
            { file: filePath, line: lineIndex + 1, column: 1 },
            'Use proper randomness sources like Chainlink VRF or implement commit-reveal schemes'
          ));
        }
      }
    }

    return findings;
  }
}

class TimeManipulationRule extends AnalysisRule {
  name = 'TimeManipulationRule';
  description = 'Detects potential time manipulation vulnerabilities';

  analyze(code: string, lines: string[], filePath: string): StaticAnalysisFinding[] {
    const findings: StaticAnalysisFinding[] = [];

    // Check for time-based conditions that could be manipulated
    const timePattern = /(?:block\.timestamp|now\(\))/gi;
    const timeComparisonPattern = /(?:block\.timestamp|now\(\))\s*(?:<|>|<=|>=)/gi;
    
    let match;
    while ((match = timeComparisonPattern.exec(code)) !== null) {
      const lineIndex = code.substring(0, match.index).split('\n').length - 1;
      
      findings.push(this.createFinding(
        'TIME_MANIPULATION',
        'Time-based condition detected that could be manipulated by miners',
        Severity.MEDIUM,
        { file: filePath, line: lineIndex + 1, column: 1 },
        'Use block.number instead of block.timestamp for critical operations or implement time-locked mechanisms'
      ));
    }

    return findings;
  }
}

class ExternalCallRule extends AnalysisRule {
  name = 'ExternalCallRule';
  description = 'Detects potentially unsafe external calls';

  analyze(code: string, lines: string[], filePath: string): StaticAnalysisFinding[] {
    const findings: StaticAnalysisFinding[] = [];

    // Check for external calls without proper error handling
    const externalCallPattern = /(?:\.call|\.send|\.transfer|\.delegatecall)\s*\([^)]*\)/gi;
    
    let match;
    while ((match = externalCallPattern.exec(code)) !== null) {
      const lineIndex = code.substring(0, match.index).split('\n').length - 1;
      const contextStart = Math.max(0, lineIndex - 2);
      const contextEnd = Math.min(lines.length, lineIndex + 3);
      const context = lines.slice(contextStart, contextEnd).join('\n');
      
      // Check if there's proper error handling
      const hasErrorHandling = /(?:\.call\([^)]*\)\s*\.require|try\s*\{[\s\S]*\}\s*catch|require\s*\([^)]*\s*,\s*call/gi.test(context);
      
      if (!hasErrorHandling) {
        findings.push(this.createFinding(
          'EXTERNAL_CALL',
          'External call without proper error handling detected',
          Severity.MEDIUM,
          { file: filePath, line: lineIndex + 1, column: 1 },
          'Add proper error handling for external calls using require statements or try-catch blocks'
        ));
      }
    }

    return findings;
  }
}

class TypeConversionRule extends AnalysisRule {
  name = 'TypeConversionRule';
  description = 'Detects unsafe type conversions';

  analyze(code: string, lines: string[], filePath: string): StaticAnalysisFinding[] {
    const findings: StaticAnalysisFinding[] = [];

    // Check for dangerous type conversions
    const conversionPatterns = [
      { pattern: /uint\d*\s*\(\s*int\d*\s*\)/gi, risk: 'sign loss' },
      { pattern: /int\d*\s*\(\s*uint\d*\s*\)/gi, risk: 'sign extension' },
      { pattern: /address\s*\(\s*uint\d*\s*\)/gi, risk: 'truncation' },
      { pattern: /uint\d*\s*\(\s*address\s*\)/gi, risk: 'invalid address' },
    ];

    for (const { pattern, risk } of conversionPatterns) {
      let match;
      while ((match = pattern.exec(code)) !== null) {
        const lineIndex = code.substring(0, match.index).split('\n').length - 1;
        
        findings.push(this.createFinding(
          'UNSAFE_CONVERSION',
          `Unsafe type conversion detected - potential ${risk}`,
          Severity.MEDIUM,
          { file: filePath, line: lineIndex + 1, column: 1 },
          'Use safe type conversion methods or add proper bounds checking'
        ));
      }
    }

    return findings;
  }
}
