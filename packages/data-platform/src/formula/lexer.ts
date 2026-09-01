export type TokenType =
  | 'NUMBER'
  | 'IDENTIFIER'
  | 'PLUS'
  | 'MINUS'
  | 'MULTIPLY'
  | 'DIVIDE'
  | 'POWER'
  | 'LPAREN'
  | 'RPAREN'
  | 'EOF';

export interface Token {
  type: TokenType;
  value: string;
  position: number;
}

export class FormulaLexer {
  private pos = 0;

  constructor(private readonly input: string) {}

  public tokenize(): Token[] {
    const tokens: Token[] = [];

    while (this.pos < this.input.length) {
      const char = this.input[this.pos];

      if (/\s/.test(char)) {
        this.pos++;
        continue;
      }

      if (char === '+') {
        tokens.push({ type: 'PLUS', value: '+', position: this.pos++ });
        continue;
      }
      if (char === '-') {
        tokens.push({ type: 'MINUS', value: '-', position: this.pos++ });
        continue;
      }
      if (char === '*') {
        tokens.push({ type: 'MULTIPLY', value: '*', position: this.pos++ });
        continue;
      }
      if (char === '/') {
        tokens.push({ type: 'DIVIDE', value: '/', position: this.pos++ });
        continue;
      }
      if (char === '^') {
        tokens.push({ type: 'POWER', value: '^', position: this.pos++ });
        continue;
      }
      if (char === '(') {
        tokens.push({ type: 'LPAREN', value: '(', position: this.pos++ });
        continue;
      }
      if (char === ')') {
        tokens.push({ type: 'RPAREN', value: ')', position: this.pos++ });
        continue;
      }

      if (/[0-9.]/.test(char)) {
        const start = this.pos;
        let numStr = '';
        while (this.pos < this.input.length && /[0-9.]/.test(this.input[this.pos])) {
          numStr += this.input[this.pos++];
        }
        tokens.push({ type: 'NUMBER', value: numStr, position: start });
        continue;
      }

      if (/[a-zA-Z_]/.test(char)) {
        const start = this.pos;
        let idStr = '';
        while (this.pos < this.input.length && /[a-zA-Z0-9_]/.test(this.input[this.pos])) {
          idStr += this.input[this.pos++];
        }
        tokens.push({ type: 'IDENTIFIER', value: idStr, position: start });
        continue;
      }

      throw new Error(`Unexpected character '${char}' at position ${this.pos}`);
    }

    tokens.push({ type: 'EOF', value: '', position: this.pos });
    return tokens;
  }
}
