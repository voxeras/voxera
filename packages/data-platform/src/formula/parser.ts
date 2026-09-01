import { Token, FormulaLexer } from './lexer';

export type ASTNode =
  | { type: 'Number'; value: number }
  | { type: 'Variable'; name: string }
  | { type: 'BinaryOp'; operator: '+' | '-' | '*' | '/' | '^'; left: ASTNode; right: ASTNode };

export class FormulaParser {
  private tokens: Token[] = [];
  private current = 0;
  private depth = 0;
  private readonly maxDepth = 20;

  constructor(input: string) {
    const lexer = new FormulaLexer(input);
    this.tokens = lexer.tokenize();
  }

  public parse(): ASTNode {
    this.current = 0;
    this.depth = 0;
    const node = this.parseExpression();
    if (this.peek().type !== 'EOF') {
      throw new Error(`Unexpected token '${this.peek().value}' after expression`);
    }
    return node;
  }

  private parseExpression(): ASTNode {
    return this.parseAdditive();
  }

  private parseAdditive(): ASTNode {
    let left = this.parseMultiplicative();

    while (this.match('PLUS', 'MINUS')) {
      const op = this.previous().value as '+' | '-';
      const right = this.parseMultiplicative();
      left = { type: 'BinaryOp', operator: op, left, right };
    }

    return left;
  }

  private parseMultiplicative(): ASTNode {
    let left = this.parsePower();

    while (this.match('MULTIPLY', 'DIVIDE')) {
      const op = this.previous().value as '*' | '/';
      const right = this.parsePower();
      left = { type: 'BinaryOp', operator: op, left, right };
    }

    return left;
  }

  private parsePower(): ASTNode {
    let left = this.parsePrimary();

    while (this.match('POWER')) {
      const right = this.parsePrimary();
      left = { type: 'BinaryOp', operator: '^', left, right };
    }

    return left;
  }

  private parsePrimary(): ASTNode {
    this.depth++;
    if (this.depth > this.maxDepth) {
      throw new Error(`Formula exceeds maximum complexity depth of ${this.maxDepth}`);
    }

    if (this.match('NUMBER')) {
      const val = parseFloat(this.previous().value);
      this.depth--;
      return { type: 'Number', value: val };
    }

    if (this.match('IDENTIFIER')) {
      const name = this.previous().value;
      this.depth--;
      return { type: 'Variable', name };
    }

    if (this.match('MINUS')) {
      const right = this.parsePrimary();
      this.depth--;
      return {
        type: 'BinaryOp',
        operator: '*',
        left: { type: 'Number', value: -1 },
        right,
      };
    }

    if (this.match('LPAREN')) {
      const expr = this.parseExpression();
      if (!this.match('RPAREN')) {
        throw new Error("Expected ')' to close expression");
      }
      this.depth--;
      return expr;
    }

    throw new Error(`Unexpected token '${this.peek().value || 'EOF'}'`);
  }

  private match(...types: string[]): boolean {
    for (const type of types) {
      if (this.check(type)) {
        this.advance();
        return true;
      }
    }
    return false;
  }

  private check(type: string): boolean {
    if (this.isAtEnd()) return false;
    return this.peek().type === type;
  }

  private advance(): Token {
    if (!this.isAtEnd()) this.current++;
    return this.previous();
  }

  private isAtEnd(): boolean {
    return this.peek().type === 'EOF';
  }

  private peek(): Token {
    return this.tokens[this.current];
  }

  private previous(): Token {
    return this.tokens[this.current - 1];
  }
}
