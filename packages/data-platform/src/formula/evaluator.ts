import { ASTNode, FormulaParser } from './parser';

export class SafeFormulaEvaluator {
  public static evaluate(formula: string, variables: Record<string, number> = {}): number {
    const parser = new FormulaParser(formula);
    const ast = parser.parse();
    return this.evaluateNode(ast, variables);
  }

  public static extractVariables(formula: string): string[] {
    const parser = new FormulaParser(formula);
    const ast = parser.parse();
    const vars = new Set<string>();

    function traverse(node: ASTNode) {
      if (node.type === 'Variable') {
        vars.add(node.name);
      } else if (node.type === 'BinaryOp') {
        traverse(node.left);
        traverse(node.right);
      }
    }

    traverse(ast);
    return Array.from(vars);
  }

  private static evaluateNode(node: ASTNode, vars: Record<string, number>): number {
    switch (node.type) {
      case 'Number':
        return node.value;

      case 'Variable': {
        const val = vars[node.name] ?? vars[node.name.toLowerCase()] ?? 0;
        return typeof val === 'number' && !isNaN(val) ? val : 0;
      }

      case 'BinaryOp': {
        const left = this.evaluateNode(node.left, vars);
        const right = this.evaluateNode(node.right, vars);

        switch (node.operator) {
          case '+':
            return left + right;
          case '-':
            return left - right;
          case '*':
            return left * right;
          case '/':
            // Safe division: prevent division by zero or NaN
            if (right === 0 || isNaN(right)) return 0;
            return left / right;
          case '^':
            return Math.pow(left, right);
        }
      }
    }
  }
}
