import { Nuan5JsonSerdeError, Nuan5JsonSerdeErrorCode, Nuan5JsonSerdeType } from "./error";
import { Deserializer, SeqAccess, MapAccess, type Visitor, type Deserialize, DeserializerRecord, type NextElement, element, noElement } from "./core/de/de";
import { NoneDeserializer, NumberDeserializer } from "./core/de/value";
import { err, ok, type Result, map as mapResult } from "./core/error";
import { DESERIALIZE_NUMBER } from "./core/de/impl";


export interface Position{
  readonly line: number;
  readonly column: number;
}


const CHAR = {
  Tab: 0x09,              // "\t"
  LineFeed: 0x0A,         // "\n"
  CarriageReturn: 0x0D,   // "\r"
  SPACE: 0x20,            // " "
  Quote: 0x22,            // '"'
  Plus: 0x2B,             // "+"
  Hypen: 0x2D,            // "-"
  Dot: 0x2E,              // "."
  Solidus: 0x2F,          // "/"
  Num0: 0x30,             // "0"
  Num1: 0x31,             // "1"
  Num2: 0x32,             // "2"
  Num3: 0x33,             // "3"
  Num4: 0x34,             // "4"
  Num5: 0x35,             // "5"
  Num6: 0x36,             // "6"
  Num7: 0x37,             // "7"
  Num8: 0x38,             // "8"
  Num9: 0x39,             // "9"
  A: 0x41,                // "A"
  B: 0x42,                // "B"
  C: 0x43,                // "C"
  D: 0x44,                // "D"
  E: 0x45,                // "E"
  F: 0x46,                // "F"
  I: 0x49,                // "I"
  N: 0x4E,                // "N"
  P: 0x50,                // "P"
  X: 0x58,                // "X"
  a: 0x61,                // "a"
  b: 0x62,                // "b"
  c: 0x63,                // "c"
  d: 0x64,                // "d"
  e: 0x65,                // "e"
  f: 0x66,                // "f"
  i: 0x69,                // "i"
  n: 0x6E,                // "n"
  p: 0x70,                // "p"
  r: 0x72,                // "r"
  t: 0x74,                // "t"
  u: 0x75,                // "u"
  x: 0x78,                // "x"
  OpenBracket: 0x5B,      // "["
  OpenBrace: 0x7B,        // "{"
  CloseBracket: 0x5D,     // "]"
  CloseBrace: 0x7D,       // "}"
  Comma: 0x2C,            // ','
  Colon: 0x3A,            // ':'
  Backslash: 0x5C,        // "\"
} as const;

const IS_WHITESPACE = new Uint8Array(128);
IS_WHITESPACE[CHAR.Tab] = 1;
IS_WHITESPACE[CHAR.LineFeed] = 1;
IS_WHITESPACE[CHAR.CarriageReturn] = 1;
IS_WHITESPACE[CHAR.SPACE] = 1;

const IS_DIGIT_CHAR = new Uint8Array(128);
IS_DIGIT_CHAR[CHAR.Num0] = 1;
IS_DIGIT_CHAR[CHAR.Num1] = 1;
IS_DIGIT_CHAR[CHAR.Num2] = 1;
IS_DIGIT_CHAR[CHAR.Num3] = 1;
IS_DIGIT_CHAR[CHAR.Num4] = 1;
IS_DIGIT_CHAR[CHAR.Num5] = 1;
IS_DIGIT_CHAR[CHAR.Num6] = 1;
IS_DIGIT_CHAR[CHAR.Num7] = 1;
IS_DIGIT_CHAR[CHAR.Num8] = 1;
IS_DIGIT_CHAR[CHAR.Num9] = 1;

const IS_DECIMAL_NUMBER_CHAR = new Uint8Array(128);
IS_DECIMAL_NUMBER_CHAR.set(IS_DIGIT_CHAR);
IS_DECIMAL_NUMBER_CHAR[CHAR.Dot] = 1;
IS_DECIMAL_NUMBER_CHAR[CHAR.e] = 1;
IS_DECIMAL_NUMBER_CHAR[CHAR.E] = 1;
IS_DECIMAL_NUMBER_CHAR[CHAR.Hypen] = 1;
IS_DECIMAL_NUMBER_CHAR[CHAR.Plus] = 1;

const JSON_DECIMAL_NUMBER_PATTERN = /^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/;
const INVALID_DECIMAL_NUMBER_PATTERN = /^[0-9]+(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/;

const HEX_DIGIT_VALUE = new Uint8Array(128);
HEX_DIGIT_VALUE.fill(0xFF);
HEX_DIGIT_VALUE[CHAR.Num0] = 0;
HEX_DIGIT_VALUE[CHAR.Num1] = 1;
HEX_DIGIT_VALUE[CHAR.Num2] = 2;
HEX_DIGIT_VALUE[CHAR.Num3] = 3;
HEX_DIGIT_VALUE[CHAR.Num4] = 4;
HEX_DIGIT_VALUE[CHAR.Num5] = 5;
HEX_DIGIT_VALUE[CHAR.Num6] = 6;
HEX_DIGIT_VALUE[CHAR.Num7] = 7;
HEX_DIGIT_VALUE[CHAR.Num8] = 8;
HEX_DIGIT_VALUE[CHAR.Num9] = 9;
HEX_DIGIT_VALUE[CHAR.A] = 10;
HEX_DIGIT_VALUE[CHAR.B] = 11;
HEX_DIGIT_VALUE[CHAR.C] = 12;
HEX_DIGIT_VALUE[CHAR.D] = 13;
HEX_DIGIT_VALUE[CHAR.E] = 14;
HEX_DIGIT_VALUE[CHAR.F] = 15;
HEX_DIGIT_VALUE[CHAR.a] = 10;
HEX_DIGIT_VALUE[CHAR.b] = 11;
HEX_DIGIT_VALUE[CHAR.c] = 12;
HEX_DIGIT_VALUE[CHAR.d] = 13;
HEX_DIGIT_VALUE[CHAR.e] = 14;
HEX_DIGIT_VALUE[CHAR.f] = 15;

const HEX_SIGNIFICAND_LIMIT = 2 ** 49;

const MAX_SAFE_INTEGER_TEXT = Number.MAX_SAFE_INTEGER.toString();


export class Nuan5JsonDeserializerRecord extends DeserializerRecord{
  constructor(protected readonly restoreState: () => void){
    super();
  }

  override restore(): void{
    this.restoreState();
  }
}

export class Nuan5JsonDeserializer extends Deserializer{
  readonly input: string;
  protected readonly length: number;
  protected index: number;
  protected remainingDepth: number;
  readonly autoBigint: boolean;
  readonly allowInvalidTails: boolean;
  readonly allowInfinity: boolean;
  readonly allowInvalidNumber: boolean;
  readonly sparseArrayMaxLength: number;

  constructor(
    input: string,
    remainingDepth: number = 128,
    autoBigint: boolean = false,
    allowInvalidTails: boolean = false,
    allowInfinity: boolean = false,
    allowInvalidNumber: boolean = false,
    sparseArrayMaxLength: number = 1000,
  ){
    super();
    this.input = input;
    this.length = input.length;
    this.index = 0;
    this.remainingDepth = remainingDepth;
    this.autoBigint = autoBigint;
    this.allowInvalidTails = allowInvalidTails;
    this.allowInfinity = allowInfinity;
    this.allowInvalidNumber = allowInvalidNumber;
    this.sparseArrayMaxLength = sparseArrayMaxLength;
  }

  override record(): Nuan5JsonDeserializerRecord{
    const index = this.index;
    const remainingDepth = this.remainingDepth;
    return new Nuan5JsonDeserializerRecord(() => {
      this.index = index;
      this.remainingDepth = remainingDepth;
    });
  }

  end(): Result<void, Error>{
    const c = this.parseWhitespace();
    if(c !== null && !this.allowInvalidTails){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.TrailingCharacters));
    }
    return ok(void 0);
  }

  // error
  positionOfIndex(i: number): Position{
    const input = this.input;

    const pos = i > 0 ? input.lastIndexOf("\n", i - 1) : -1;
    const startOfLine = pos >= 0 ? pos + 1 : 0;

    let line = 1;
    for(let k = input.indexOf("\n"); k >= 0 && k < startOfLine; k = input.indexOf("\n", k + 1)){
      line++;
    }
    return { line: line, column: i - startOfLine };
  }
  position(): Position{
    return this.positionOfIndex(this.index);
  }
  peekPosition(): Position{
    const index = this.index;
    const length = this.length;
    return this.positionOfIndex(index > length ? length : index);
  }
  error(reason: Nuan5JsonSerdeErrorCode): Nuan5JsonSerdeError{
    const position = this.position();
    return Nuan5JsonSerdeError.syntax(reason, position.column, position.line);
  }
  peekError(reason: Nuan5JsonSerdeErrorCode): Nuan5JsonSerdeError{
    const position = this.peekPosition();
    return Nuan5JsonSerdeError.syntax(reason, position.column, position.line);
  }
  peekInvalidType(expected: Nuan5JsonSerdeType): Error{
    const r1 = this.expectPeek();
    if(!r1.ok) return r1.error;
    const c = r1.data;

    if(c === CHAR.n){
      this.discard();
      const r2 = this.parseIdent("ull");
      if(!r2.ok) return r2.error;

      const position = this.peekPosition();
      return Nuan5JsonSerdeError.invalidType(expected, Nuan5JsonSerdeType.Null, position.column, position.line);
    }
    if(c === CHAR.t){
      this.discard();
      const r2 = this.parseIdent("rue");
      if(!r2.ok) return r2.error;

      const position = this.peekPosition();
      return Nuan5JsonSerdeError.invalidType(expected, Nuan5JsonSerdeType.Boolean, position.column, position.line);
    }
    if(c === CHAR.f){
      this.discard();
      const r2 = this.parseIdent("alse");
      if(!r2.ok) return r2.error;

      const position = this.peekPosition();
      return Nuan5JsonSerdeError.invalidType(expected, Nuan5JsonSerdeType.Boolean, position.column, position.line);
    }
    if(c === CHAR.Hypen){
      this.discard();
      const r2 = this.parseNumber(false);
      if(!r2.ok) return r2.error;

      const position = this.peekPosition();
      return Nuan5JsonSerdeError.invalidType(expected, Nuan5JsonSerdeType.Number, position.column, position.line);
    }
    if(c < 128 && IS_DIGIT_CHAR[c]){
      const r2 = this.parseNumber(true);
      if(!r2.ok) return r2.error;

      const position = this.peekPosition();
      return Nuan5JsonSerdeError.invalidType(expected, Nuan5JsonSerdeType.Number, position.column, position.line);
    }
    if(c === CHAR.Quote){
      this.discard();
      const r2 = this.parseString();
      if(!r2.ok) return r2.error;

      const position = this.peekPosition();
      return Nuan5JsonSerdeError.invalidType(expected, Nuan5JsonSerdeType.String, position.column, position.line);
    }
    if(c === CHAR.OpenBracket){
      const r2 = this.expectNext();
      if(!r2.ok) return r2.error;

      const position = this.peekPosition();
      if(r2.data === CHAR.Colon){
        return Nuan5JsonSerdeError.invalidType(expected, Nuan5JsonSerdeType.NumericMap, position.column, position.line);
      }else{
        return Nuan5JsonSerdeError.invalidType(expected, Nuan5JsonSerdeType.Array, position.column, position.line);
      }
    }
    if(c === CHAR.OpenBrace){
      const position = this.peekPosition();
      return Nuan5JsonSerdeError.invalidType(expected, Nuan5JsonSerdeType.Object, position.column, position.line);
    }
    return this.peekError(Nuan5JsonSerdeErrorCode.ExpectedSomeValue);
  }

  // parse mediocrity
  /* @inline */
  next(): number | null{
    if(this.index < this.length){
      const c = this.input.charCodeAt(this.index);
      this.index += 1;
      return c;
    }
    return null;
  }
  /* @inline */
  expectNext(): Result<number, Error>{
    if(this.index < this.length){
      const c = this.input.charCodeAt(this.index);
      this.index += 1;
      return ok(c);
    }
    return err(this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingValue));
  }
  /* @inline */
  peek(): number | null{
    if(this.index < this.length){
      return this.input.charCodeAt(this.index);
    }else{
      return null;
    }
  }
  /* @inline */
  expectPeek(): Result<number, Error>{
    if(this.index < this.length){
      return ok(this.input.charCodeAt(this.index));
    }else{
      return err(this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingValue));
    }
  }
  /* @inline */
  discard(): void{
    this.index += 1;
  }
  /* @inline */
  parseWhitespace(): number | null{
    for(;;){
      const c = this.peek();
      if(c == null) return c;
      if(c < 128 && IS_WHITESPACE[c]){
        this.discard();
      }else{
        return c;
      }
    }
  }
  /* @inline */
  expectParseWhitespace(): Result<number, Error>{
    for(;;){
      const c = this.peek();
      if(c == null) return err(this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingValue));
      if(c < 128 && IS_WHITESPACE[c]){
        this.discard();
      }else{
        return ok(c);
      }
    }
  }
  /* @inline */
  parseIdent(ident: string): Result<void, Error>{
    for(const ch of ident){
      const expected = ch.codePointAt(0)!;
      const next = this.next();

      if(next === null){
        return err(this.error(Nuan5JsonSerdeErrorCode.EofWhileParsingValue));
      }
      if(next !== expected){
        return err(this.error(Nuan5JsonSerdeErrorCode.ExpectedSomeIdent));
      }
    }
    return ok(void 0);
  }
  /* @inline */
  parseIdentIgnoreCase(ident: string): Result<void, Error>{
    for(const ch of ident){
      const expected = ch.codePointAt(0)! | 0x20;
      const next = this.next();
      if(next === null || (next | 0x20) !== expected){
        return err(this.error(Nuan5JsonSerdeErrorCode.InvalidNumber));
      }
    }
    return ok(void 0);
  }

  // parse number
  isIntegerOutsideSafeRange(): boolean{
    let index = this.index;
    while(index < this.length){
      const c = this.input.charCodeAt(index);
      if(c >= 128 || !IS_DIGIT_CHAR[c]) break;
      index += 1;
    }
    if(index === this.index) return false;

    const next = this.input.charCodeAt(index);
    if(next === CHAR.Dot || next === CHAR.e || next === CHAR.E) return false;

    const integer = this.input.slice(this.index, index);
    return integer.length > MAX_SAFE_INTEGER_TEXT.length
      || (integer.length === MAX_SAFE_INTEGER_TEXT.length && integer > MAX_SAFE_INTEGER_TEXT);
  }
  parseNumberOrBigint(positive: boolean): Result<number | bigint, Error>{
    if(this.autoBigint && this.isIntegerOutsideSafeRange()){
      return this.parseBigint(positive);
    }
    return this.parseNumberOrInvalidNumber(positive);
  }
  parseNumberOrInvalidNumber(positive: boolean): Result<number, Error>{
    if(!this.allowInvalidNumber && this.isInvalidNumberStart()){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber));
    }
    return this.allowInvalidNumber
      ? this.parseInvalidNumber(positive)
      : this.parseNumber(positive);
  }
  parseNumber(positive: boolean): Result<number, Error>{
    return this.parseDecimalNumber(positive, false);
  }
  parseInvalidNumber(positive: boolean): Result<number, Error>{
    const c = this.peek();
    if(c === CHAR.N || c === CHAR.n){
      return this.parseNaN();
    }
    if(c === CHAR.I || c === CHAR.i){
      return this.parseInfinity(positive);
    }
    const cc = this.input.charCodeAt(this.index + 1);
    if(c === CHAR.Num0 && (cc === CHAR.x || cc === CHAR.X)){
      return this.parseHexadecimalNumber(positive);
    }
    return this.parseDecimalNumber(positive, true);
  }
  parseDecimalNumber(positive: boolean, allowLeadingZero: boolean): Result<number, Error>{
    const start = this.index;

    for(;;){
      const c = this.peek();
      if(c === null) break;
      if(c < 128 && IS_DECIMAL_NUMBER_CHAR[c]){
        this.discard();
      }else{
        break;
      }
    }

    if(start === this.index){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber));
    }

    const text = this.input.slice(start, this.index);
    const pattern = allowLeadingZero
      ? INVALID_DECIMAL_NUMBER_PATTERN
      : JSON_DECIMAL_NUMBER_PATTERN;
    if(!pattern.test(text)){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber));
    }

    const c = text.charCodeAt(0);
    const cc = text.charCodeAt(1);
    if(c === CHAR.Hypen || c === CHAR.Plus){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber));
    }
    if(!allowLeadingZero && c === CHAR.Num0 && IS_DIGIT_CHAR[cc]){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber));
    }

    const value = Number(text);
    if(Number.isNaN(value)){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber));
    }
    return this.numberFromValue(positive ? value : -value);
  }
  isInvalidNumberStart(): boolean{
    const c = this.peek();
    if(c === CHAR.Plus || c === CHAR.N || c === CHAR.I || c === CHAR.i){
      return true;
    }
    const cc = this.input.charCodeAt(this.index + 1);
    if(c === CHAR.n){
      return cc === CHAR.A || cc === CHAR.a;
    }
    return c === CHAR.Num0 && (cc === CHAR.x || cc === CHAR.X);
  }
  parseNaN(): Result<number, Error>{
    const result = this.parseIdentIgnoreCase("NaN");
    if(!result.ok) return err(this.error(Nuan5JsonSerdeErrorCode.InvalidNumber));
    return ok(NaN);
  }
  parseInfinity(positive: boolean): Result<number, Error>{
    const inf = this.parseIdentIgnoreCase("Inf");
    if(!inf.ok) return err(this.error(Nuan5JsonSerdeErrorCode.InvalidNumber));

    const c = this.peek();
    if(c === CHAR.i || c === CHAR.I){
      const inity = this.parseIdentIgnoreCase("inity");
      if(!inity.ok) return err(this.error(Nuan5JsonSerdeErrorCode.InvalidNumber));
    }
    return ok(positive ? Infinity : -Infinity);
  }
  parseHexadecimalNumber(positive: boolean): Result<number, Error>{
    const prefixZero = this.expectNext();
    if(!prefixZero.ok) return err(prefixZero.error);
    if(prefixZero.data !== CHAR.Num0){
      return err(this.error(Nuan5JsonSerdeErrorCode.InvalidNumber));
    }

    const prefixX = this.expectNext();
    if(!prefixX.ok) return err(prefixX.error);
    if(prefixX.data !== CHAR.x && prefixX.data !== CHAR.X){
      return err(this.error(Nuan5JsonSerdeErrorCode.InvalidNumber));
    }

    let significand = 0;
    let binaryExponent = 0;
    let sawDigit = false;

    for(;;){
      const c = this.peek();
      if(c === null || c >= 128) break;
      const digit = HEX_DIGIT_VALUE[c]!;
      if(digit === 0xFF) break;

      sawDigit = true;
      if(significand < HEX_SIGNIFICAND_LIMIT){
        significand = significand * 16 + digit;
      }else{
        binaryExponent += 4;
      }
      this.discard();
    }

    if(this.peek() === CHAR.Dot){
      this.discard();

      for(;;){
        const c = this.peek();
        if(c === null || c >= 128) break;
        const digit = HEX_DIGIT_VALUE[c]!;
        if(digit === 0xFF) break;

        sawDigit = true;
        if(significand < HEX_SIGNIFICAND_LIMIT){
          significand = significand * 16 + digit;
          binaryExponent -= 4;
        }
        this.discard();
      }
    }

    if(!sawDigit){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber));
    }

    const p = this.peek();
    if(p === CHAR.p || p === CHAR.P){
      this.discard();

      let positiveExponent = true;
      const sign = this.peek();
      if(sign === CHAR.Plus){
        this.discard();
      }else if(sign === CHAR.Hypen){
        this.discard();
        positiveExponent = false;
      }

      const c = this.peek();
      if(c === null || c >= 128 || !IS_DIGIT_CHAR[c]){
        return err(this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber));
      }

      let exponent = 0;
      for(;;){
        const digitChar = this.peek();
        if(digitChar === null || digitChar >= 128 || !IS_DIGIT_CHAR[digitChar]) break;
        exponent = exponent * 10 + digitChar - CHAR.Num0;
        this.discard();
      }
      binaryExponent += positiveExponent ? exponent : -exponent;
    }

    const value = this.scaleByPowerOfTwo(significand, binaryExponent);
    return this.numberFromValue(positive ? value : -value);
  }
  scaleByPowerOfTwo(value: number, exponent: number): number{
    if(value === 0) return 0;
    if(exponent === Infinity || exponent > 1100) return Infinity;
    if(exponent === -Infinity || exponent < -1200) return 0;

    while(exponent > 1023){
      value *= 2 ** 1023;
      exponent -= 1023;
    }
    while(exponent < -1022){
      value *= 2 ** -1022;
      exponent += 1022;
    }
    return value * 2 ** exponent;
  }
  numberFromValue(value: number): Result<number, Error>{
    if(!Number.isFinite(value) && !this.allowInfinity){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.NumberOutOfRange));
    }
    return ok(value);
  }
  parseBigint(positive: boolean): Result<bigint, Error>{
    const start = this.index;
    const r1 = this.expectNext();
    if(!r1.ok) return err(r1.error);
    const c = r1.data;

    if(c === CHAR.Num0){
      const cc = this.peek();

      if(cc !== null && cc < 128 && IS_DIGIT_CHAR[cc]){
        return err(this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber));
      }
      return ok(BigInt(0));
    }
    if(c < 128 && IS_DIGIT_CHAR[c]){
      for(;;){
        const cc = this.peek();
        if(cc !== null && cc < 128 && IS_DIGIT_CHAR[cc]){
          this.discard();
        }else{
          const str = this.input.slice(start, this.index);
          return ok(BigInt(positive ? str : "-" + str));
        }
      }
    }
    return err(this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber));
  }

  // parse string
  parseString(): Result<string, Error>{
    let value = "";
    let start = this.index;
    for(;;){
      const c = this.peek();
      if(c === null){
        return err(this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingString));
      }

      if(c === CHAR.Quote){
        value += this.input.slice(start, this.index);
        this.discard();
        return ok(value);
      }

      if(c === CHAR.Backslash){
        value += this.input.slice(start, this.index);
        this.discard();

        const r1 = this.parseEscape();
        if(!r1.ok) return err(r1.error);
        value += r1.data;
        start = this.index;
        continue;
      }

      if(c < CHAR.SPACE){
        this.discard();
        return err(this.error(Nuan5JsonSerdeErrorCode.ControlCharacterWhileParsingString));
      }

      this.discard();
    }
  }

  parseEscape(): Result<string, Error>{
    const c = this.next();
    if(c === null){
      return err(this.error(Nuan5JsonSerdeErrorCode.EofWhileParsingString));
    }

    switch(c){
      case CHAR.Quote: return ok('"');
      case CHAR.Backslash: return ok("\\");
      case CHAR.Solidus: return ok("/");
      case CHAR.b: return ok("\b");
      case CHAR.f: return ok("\f");
      case CHAR.n: return ok("\n");
      case CHAR.r: return ok("\r");
      case CHAR.t: return ok("\t");
      case CHAR.u: return this.parseUnicodeEscape();
      default: return err(this.error(Nuan5JsonSerdeErrorCode.InvalidEscape));
    }
  }

  parseUnicodeEscape(): Result<string, Error>{
    const r1 = this.parseHexEscape();
    if(!r1.ok) return err(r1.error);
    const code = r1.data;

    if(code >= 0xDC00 && code <= 0xDFFF){
      return err(this.error(Nuan5JsonSerdeErrorCode.LoneLeadingSurrogateInHexEscape));
    }
    if(code < 0xD800 || code > 0xDBFF){
      return ok(String.fromCharCode(code));
    }

    if(this.next() !== CHAR.Backslash || this.next() !== CHAR.u){
      return err(this.error(Nuan5JsonSerdeErrorCode.UnexpectedEndOfHexEscape));
    }

    const r2 = this.parseHexEscape();
    if(!r2.ok) return err(r2.error);
    const low = r2.data;
    if(low < 0xDC00 || low > 0xDFFF){
      return err(this.error(Nuan5JsonSerdeErrorCode.LoneLeadingSurrogateInHexEscape));
    }

    return ok(String.fromCodePoint(
      0x10000 + ((code - 0xD800) << 10) + (low - 0xDC00),
    ));
  }

  parseHexEscape(): Result<number, Error>{
    if(this.index + 4 > this.length){
      this.index = this.length;
      return err(this.error(Nuan5JsonSerdeErrorCode.EofWhileParsingString));
    }

    let value = 0;
    for(let i = 0; i < 4; i++){
      const c = this.next()!;
      let digit: number;
      if(c >= CHAR.Num0 && c <= CHAR.Num9){
        digit = c - CHAR.Num0;
      }else if(c >= CHAR.A && c <= CHAR.F){
        digit = c - CHAR.A + 10;
      }else if(c >= CHAR.a && c <= CHAR.f){
        digit = c - CHAR.a + 10;
      }else{
        return err(this.error(Nuan5JsonSerdeErrorCode.InvalidEscape));
      }
      value = value * 16 + digit;
    }
    return ok(value);
  }

  // parse table
  parseObjectColon(): Result<void, Error>{
    const c = this.parseWhitespace();
    if(c === null){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingObject));
    }
    if(c === CHAR.Colon){
      this.discard();
      return ok(void 0);
    }
    return err(this.peekError(Nuan5JsonSerdeErrorCode.ExpectedColon));
  }
  parseNumericMapColon(): Result<void, Error>{
    return this.parseObjectColon();
  }
  endArray(): Result<void, Error>{
    const c = this.parseWhitespace();
    if(c === null){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingArray));
    }
    if(c === CHAR.CloseBracket){
      this.discard();
      return ok(void 0);
    }
    if(c === CHAR.Comma){
      this.discard();
      const cc = this.parseWhitespace();
      if(cc === CHAR.CloseBracket) return err(this.peekError(Nuan5JsonSerdeErrorCode.TrailingComma));
      return err(this.peekError(Nuan5JsonSerdeErrorCode.TrailingCharacters));
    }
    return err(this.peekError(Nuan5JsonSerdeErrorCode.TrailingCharacters));
  }
  endObject(): Result<void, Error>{
    const c = this.parseWhitespace();
    if(c === null){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingObject));
    }
    if(c === CHAR.CloseBrace){
      this.discard();
      return ok(void 0);
    }
    if(c === CHAR.Comma){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.TrailingComma));
    }
    return err(this.peekError(Nuan5JsonSerdeErrorCode.TrailingCharacters));
  }
  endNumericMap(): Result<void, Error>{
    const c = this.parseWhitespace();
    if(c === null){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingNumericMap));
    }
    if(c === CHAR.CloseBracket){
      this.discard();
      return ok(void 0);
    }
    if(c === CHAR.Comma){
      this.discard();
      const cc = this.parseWhitespace();
      if(cc === CHAR.CloseBracket) return err(this.peekError(Nuan5JsonSerdeErrorCode.TrailingComma));
      return err(this.peekError(Nuan5JsonSerdeErrorCode.TrailingCharacters));
    }
    return err(this.peekError(Nuan5JsonSerdeErrorCode.TrailingCharacters));
  }
  
  // ignore
  override ignoreValue(): Result<void, Error>{
    const stack: number[] = [];
    let enclosing: number | null = null;

    for(;;){
      const r1 = this.expectParseWhitespace();
      if(!r1.ok) return err(r1.error);
      const c = r1.data;
      let frame: number | null;

      switch(c){
        case CHAR.n: {
          this.discard();
          const r2 = this.parseIdent("ull");
          if(!r2.ok) return err(r2.error);
          frame = null;
          break;
        }
        case CHAR.t: {
          this.discard();
          const r2 = this.parseIdent("rue");
          if(!r2.ok) return err(r2.error);
          frame = null;
          break;
        }
        case CHAR.f: {
          this.discard();
          const r2 = this.parseIdent("alse");
          if(!r2.ok) return err(r2.error);
          frame = null;
          break;
        }
        case CHAR.Hypen: {
          this.discard();
          const r2 = this.ignoreInteger();
          if(!r2.ok) return err(r2.error);
          frame = null;
          break;
        }
        case CHAR.Quote: {
          this.discard();
          const r2 = this.ignoreString();
          if(!r2.ok) return err(r2.error);
          frame = null;
          break;
        }
        case CHAR.OpenBracket:
        case CHAR.OpenBrace: {
          if(enclosing !== null) stack.push(enclosing);
          enclosing = null;
          this.discard();

          if(c === CHAR.OpenBracket && this.parseWhitespace() === CHAR.Colon){
            const r2 = this.ignoreNumericMap();
            if(!r2.ok) return err(r2.error);
            frame = null;
          }else{
            frame = c;
          }
          break;
        }
        default: {
          if(c < 128 && IS_DIGIT_CHAR[c]){
            const r2 = this.ignoreInteger();
            if(!r2.ok) return err(r2.error);
            frame = null;
          }else{
            return err(this.peekError(Nuan5JsonSerdeErrorCode.ExpectedSomeValue));
          }
        }
      }

      let acceptComma: boolean;
      let currentFrame: number;
      if(frame !== null){
        acceptComma = false;
        currentFrame = frame;
      }else if(enclosing !== null){
        acceptComma = true;
        currentFrame = enclosing;
      }else{
        const outer = stack.pop();
        if(outer === undefined) return ok(void 0);
        acceptComma = true;
        currentFrame = outer;
      }

      for(;;){
        const next = this.parseWhitespace();
        if(next === null){
          return err(this.peekError(
            currentFrame === CHAR.OpenBracket
              ? Nuan5JsonSerdeErrorCode.EofWhileParsingArray
              : Nuan5JsonSerdeErrorCode.EofWhileParsingObject,
          ));
        }
        if(acceptComma && next === CHAR.Comma){
          this.discard();
          break;
        }
        if(
          (currentFrame === CHAR.OpenBracket && next === CHAR.CloseBracket)
          || (currentFrame === CHAR.OpenBrace && next === CHAR.CloseBrace)
        ){
          this.discard();
          const outer = stack.pop();
          if(outer === undefined) return ok(void 0);
          currentFrame = outer;
          acceptComma = true;
          continue;
        }
        if(acceptComma){
          return err(this.peekError(
            currentFrame === CHAR.OpenBracket
              ? Nuan5JsonSerdeErrorCode.ExpectedArrayCommaOrEnd
              : Nuan5JsonSerdeErrorCode.ExpectedObjectCommaOrEnd,
          ));
        }
        break;
      }

      if(currentFrame === CHAR.OpenBrace){
        const key = this.parseWhitespace();
        if(key === null){
          return err(this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingObject));
        }
        if(key !== CHAR.Quote){
          return err(this.peekError(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
        }
        this.discard();

        const r2 = this.ignoreString();
        if(!r2.ok) return err(r2.error);

        const colon = this.parseObjectColon();
        if(!colon.ok) return err(colon.error);
      }

      enclosing = currentFrame;
    }
  }

  ignoreInteger(): Result<void, Error>{
    const r1 = this.expectNext();
    if(!r1.ok) return err(r1.error);
    const c = r1.data;

    if(c === CHAR.Num0){
      const cc = this.peek();
      if(cc !== null && cc < 128 && IS_DIGIT_CHAR[cc]){
        return err(this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber));
      }
    }else if(c >= CHAR.Num1 && c <= CHAR.Num9){
      for(;;){
        const cc = this.peek();
        if(cc === null || cc >= 128 || !IS_DIGIT_CHAR[cc]) break;
        this.discard();
      }
    }else{
      return err(this.error(Nuan5JsonSerdeErrorCode.InvalidNumber));
    }

    const next = this.peek();
    if(next === CHAR.Dot) return this.ignoreDecimal();
    if(next === CHAR.e || next === CHAR.E) return this.ignoreExponent();
    return ok(void 0);
  }

  ignoreDecimal(): Result<void, Error>{
    this.discard();

    let atLeastOneDigit = false;
    for(;;){
      const c = this.peek();
      if(c === null || c >= 128 || !IS_DIGIT_CHAR[c]) break;
      this.discard();
      atLeastOneDigit = true;
    }

    if(!atLeastOneDigit){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber));
    }

    const next = this.peek();
    if(next === CHAR.e || next === CHAR.E) return this.ignoreExponent();
    return ok(void 0);
  }

  ignoreExponent(): Result<void, Error>{
    this.discard();

    const sign = this.peek();
    if(sign === CHAR.Plus || sign === CHAR.Hypen) this.discard();

    const r1 = this.expectNext();
    if(!r1.ok) return err(r1.error);
    if(r1.data < 128 && IS_DIGIT_CHAR[r1.data]){
      for(;;){
        const c = this.peek();
        if(c === null || c >= 128 || !IS_DIGIT_CHAR[c]) break;
        this.discard();
      }
      return ok(void 0);
    }
    return err(this.error(Nuan5JsonSerdeErrorCode.InvalidNumber));
  }

  ignoreNumericMap(): Result<void, Error>{
    this.discard();

    const first = this.parseWhitespace();
    if(first === null){
      return err(this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingNumericMap));
    }
    if(first === CHAR.CloseBracket){
      this.discard();
      return ok(void 0);
    }

    for(;;){
      const key = this.parseWhitespace();
      if(key === null){
        return err(this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingNumericMap));
      }
      if(key === CHAR.Hypen){
        this.discard();
        const r1 = this.ignoreInteger();
        if(!r1.ok) return err(r1.error);
      }else if(key < 128 && IS_DIGIT_CHAR[key]){
        const r1 = this.ignoreInteger();
        if(!r1.ok) return err(r1.error);
      }else{
        return err(this.peekError(Nuan5JsonSerdeErrorCode.ExpectedNumericKey));
      }

      const colon = this.parseNumericMapColon();
      if(!colon.ok) return err(colon.error);

      const value = this.ignoreValue();
      if(!value.ok) return err(value.error);

      const next = this.parseWhitespace();
      if(next === null){
        return err(this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingNumericMap));
      }
      if(next === CHAR.CloseBracket){
        this.discard();
        return ok(void 0);
      }
      if(next === CHAR.Comma){
        this.discard();
        if(this.parseWhitespace() === CHAR.CloseBracket){
          return err(this.peekError(Nuan5JsonSerdeErrorCode.TrailingComma));
        }
      }else{
        return err(this.peekError(Nuan5JsonSerdeErrorCode.ExpectedObjectCommaOrEnd));
      }
    }
  }

  ignoreString(): Result<void, Error>{
    for(;;){
      const c = this.peek();
      if(c === null){
        return err(this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingString));
      }
      if(c === CHAR.Quote){
        this.discard();
        return ok(void 0);
      }
      if(c === CHAR.Backslash){
        this.discard();
        const r1 = this.ignoreEscape();
        if(!r1.ok) return err(r1.error);
        continue;
      }
      if(c < CHAR.SPACE){
        return err(this.error(Nuan5JsonSerdeErrorCode.ControlCharacterWhileParsingString));
      }
      this.discard();
    }
  }

  ignoreEscape(): Result<void, Error>{
    const r1 = this.expectNext();
    if(!r1.ok) return err(r1.error);

    switch(r1.data){
      case CHAR.Quote:
      case CHAR.Backslash:
      case CHAR.Solidus:
      case CHAR.b:
      case CHAR.f:
      case CHAR.n:
      case CHAR.r:
      case CHAR.t:
        return ok(void 0);
      case CHAR.u: {
        const r2 = this.parseHexEscape();
        if(!r2.ok) return err(r2.error);
        return ok(void 0);
      }
      default:
        return err(this.error(Nuan5JsonSerdeErrorCode.InvalidEscape));
    }
  }
  

  override deserializeAny<T>(visitor: Visitor<T>): Result<T, Error>{
    const c = this.parseWhitespace();

    if(c === null) return err(this.peekError(Nuan5JsonSerdeErrorCode.ExpectedSomeValue));
    if(this.isInvalidNumberStart()){
      if(!this.allowInvalidNumber){
        return err(this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber));
      }
      if(c === CHAR.Plus) this.discard();
      const r1 = this.parseInvalidNumber(true);
      if(!r1.ok) return err(r1.error);
      return visitor.visitNumber(r1.data);
    }
    if(c === CHAR.n){
      this.discard();
      const r1 = this.parseIdent("ull");
      if(!r1.ok) return err(r1.error);

      return visitor.visitNone();
    }
    if(c === CHAR.t){
      this.discard();
      const r1 = this.parseIdent("rue");
      if(!r1.ok) return err(r1.error);

      return visitor.visitBool(true);
    }
    if(c === CHAR.f){
      this.discard();
      const r1 = this.parseIdent("alse");
      if(!r1.ok) return err(r1.error);

      return visitor.visitBool(false);
    }
    if(c === CHAR.Hypen){
      this.discard();
      const r1 = this.parseNumberOrBigint(false);
      if(!r1.ok) return err(r1.error);
      return typeof r1.data === "bigint"
        ? visitor.visitBigint(r1.data)
        : visitor.visitNumber(r1.data);
    }
    if(c < 128 && IS_DIGIT_CHAR[c]){
      const r1 = this.parseNumberOrBigint(true);
      if(!r1.ok) return err(r1.error);
      return typeof r1.data === "bigint"
        ? visitor.visitBigint(r1.data)
        : visitor.visitNumber(r1.data);
    }
    if(c === CHAR.Quote){
      this.discard();
      const r1 = this.parseString();
      if(!r1.ok) return err(r1.error);
      return visitor.visitString(r1.data);
    }

    if(c === CHAR.OpenBracket){
      this.discard();
      const r1 = this.expectParseWhitespace();
      if(!r1.ok) return err(r1.error);
      const cc = r1.data;

      if(cc === CHAR.Colon){
        this.discard();
        const ret = this.checkRecursion(() => {
          return visitor.visitMap(new Nuan5JsonMapAccess(this, TableKind.NumericMap));
        });
        if(!ret.ok) return ret;
        
        const r2 = this.endNumericMap();
        if(!r2.ok) return err(r2.error);

        return ret;
      }else{
        const ret = this.checkRecursion(() => {
          return visitor.visitSeq(new Nuan5JsonSeqAccess(this, TableKind.Array));
        });
        if(!ret.ok) return ret;
        
        const r2 = this.endArray();
        if(!r2.ok) return err(r2.error);

        return ret;
      }
    }
    if(c === CHAR.OpenBrace){
      this.discard();
      const ret = this.checkRecursion(() => {
        return visitor.visitMap(new Nuan5JsonMapAccess(this, TableKind.Object));
      });
      const r1 = this.endObject();
      if(!r1.ok) return err(r1.error);

      return ret;
    }
    return err(this.peekError(Nuan5JsonSerdeErrorCode.ExpectedSomeValue));
  }
  override deserializeBool<T>(visitor: Visitor<T>): Result<T, Error>{
    const r1 = this.expectParseWhitespace();
    if(!r1.ok) return err(r1.error);
    const c = r1.data;

    if(c === CHAR.t){
      this.discard();
      const r2 = this.parseIdent("rue");
      if(!r2.ok) return err(r2.error);

      return visitor.visitBool(true);
    }
    if(c === CHAR.f){
      this.discard();
      const r2 = this.parseIdent("alse");
      if(!r2.ok) return err(r2.error);

      return visitor.visitBool(false);
    }
    return err(this.peekInvalidType(Nuan5JsonSerdeType.Boolean));
  }
  override deserializeNumber<T>(visitor: Visitor<T>): Result<T, Error>{
    const r1 = this.expectParseWhitespace();
    if(!r1.ok) return err(r1.error);
    const c = r1.data;

    if(c === CHAR.Hypen){
      this.discard();
      const r2 = this.parseNumberOrInvalidNumber(false);
      if(!r2.ok) return err(r2.error);

      return visitor.visitNumber(r2.data);
    }
    if(c === CHAR.Plus){
      if(!this.allowInvalidNumber){
        return err(this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber));
      }
      this.discard();
      const r2 = this.parseInvalidNumber(true);
      if(!r2.ok) return err(r2.error);
      return visitor.visitNumber(r2.data);
    }
    if(this.isInvalidNumberStart()){
      if(!this.allowInvalidNumber){
        return err(this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber));
      }
      const r2 = this.parseInvalidNumber(true);
      if(!r2.ok) return err(r2.error);
      return visitor.visitNumber(r2.data);
    }
    if(c < 128 && IS_DIGIT_CHAR[c]){
      const r2 = this.parseNumberOrInvalidNumber(true);
      if(!r2.ok) return err(r2.error);

      return visitor.visitNumber(r2.data);
    }
    return err(this.peekInvalidType(Nuan5JsonSerdeType.Number));
  }
  override deserializeBigint<T>(visitor: Visitor<T>): Result<T, Error>{
    const r1 = this.expectParseWhitespace();
    if(!r1.ok) return err(r1.error);
    const c = r1.data;

    if(c === CHAR.Hypen){
      this.discard();
      const r2 = this.parseBigint(false);
      if(!r2.ok) return err(r2.error);

      return visitor.visitBigint(r2.data);
    }
    if(c < 128 && IS_DIGIT_CHAR[c]){
      const r2 = this.parseBigint(true);
      if(!r2.ok) return err(r2.error);

      return visitor.visitBigint(r2.data);
    };
    return err(this.peekInvalidType(Nuan5JsonSerdeType.Bigint));
  }
  override deserializeString<T>(visitor: Visitor<T>): Result<T, Error>{
    const r1 = this.expectParseWhitespace();
    if(!r1.ok) return err(r1.error);
    const c = r1.data;

    if(c === CHAR.Quote){
      this.discard();
      const r2 = this.parseString();
      if(!r2.ok) return err(r2.error);

      return visitor.visitString(r2.data);
    }
    return err(this.peekInvalidType(Nuan5JsonSerdeType.String));
  }
  override deserializeOption<T>(visitor: Visitor<T>): Result<T, Error>{
    const r1 = this.expectParseWhitespace();
    if(!r1.ok) return err(r1.error);
    const c = r1.data;

    if(c === CHAR.n){
      this.discard();
      const r2 = this.parseIdent("ull");
      if(!r2.ok) return err(r2.error);

      return visitor.visitNone();
    }
    return visitor.visitSome(this);
  }
  override deserializeSeq<T>(visitor: Visitor<T>): Result<T, Error>{
    const r1 = this.expectParseWhitespace();
    if(!r1.ok) return err(r1.error);
    const c = r1.data;

    if(c === CHAR.OpenBracket){
      this.discard();
      const r2 = this.expectParseWhitespace();
      if(!r2.ok) return err(r2.error);
      const cc = r2.data;

      if(cc === CHAR.Colon){
        this.discard();
        const ret = this.checkRecursion(() => {
          return visitor.visitSeq(new Nuan5JsonSeqAccess(this, TableKind.NumericMap));
        });
       if(!ret.ok) return ret;
        
        const r3 = this.endNumericMap();
        if(!r3.ok) return err(r3.error);

        return ret;
      }else{
        const ret = this.checkRecursion(() => {
          return visitor.visitSeq(new Nuan5JsonSeqAccess(this, TableKind.Array));
        });
        if(!ret.ok) return ret;
        
        const r3 = this.endArray();
        if(!r3.ok) return err(r3.error);

        return ret;
      }
    }
    if(c === CHAR.OpenBrace){
      this.discard();
      const ret = this.checkRecursion(() => {
        return visitor.visitSeq(new Nuan5JsonSeqAccess(this, TableKind.Object));
      });
      if(!ret.ok) return ret;
        
      const r3 = this.endObject();
      if(!r3.ok) return err(r3.error);

      return ret;
    }
    return err(this.peekInvalidType(Nuan5JsonSerdeType.Array));
  }
  override deserializeMap<T>(visitor: Visitor<T>): Result<T, Error>{
    const r1 = this.expectParseWhitespace();
    if(!r1.ok) return err(r1.error);
    const c = r1.data;

    if(c === CHAR.OpenBracket){
      this.discard();
      const r2 = this.expectParseWhitespace();
      if(!r2.ok) return err(r2.error);
      const cc = r2.data;

      if(cc === CHAR.Colon){
        this.discard();
        const ret = this.checkRecursion(() => {
          return visitor.visitMap(new Nuan5JsonMapAccess(this, TableKind.NumericMap));
        });
        if(!ret.ok) return ret;
        
        const r3 = this.endNumericMap();
        if(!r3.ok) return err(r3.error);

        return ret;
      }else{
        const ret = this.checkRecursion(() => {
          return visitor.visitMap(new Nuan5JsonMapAccess(this, TableKind.Array));
        });
        if(!ret.ok) return ret;

        const r3 = this.endArray();
        if(!r3.ok) return err(r3.error);

        return ret;
      }
    }
    if(c === CHAR.OpenBrace){
      this.discard();
      const ret = this.checkRecursion(() => {
        return visitor.visitMap(new Nuan5JsonMapAccess(this, TableKind.Object));
      });
      if(!ret.ok) return ret;

      const r3 = this.endObject();
      if(!r3.ok) return err(r3.error);

      return ret;
    }
    return err(this.peekInvalidType(Nuan5JsonSerdeType.Object));
  }

  /* @inline */
  checkRecursion<T>(fn: () => Result<T, Error>): Result<T, Error>{
    this.remainingDepth -= 1;
    if(this.remainingDepth <= 0){
      this.remainingDepth += 1;
      return err(this.peekError(Nuan5JsonSerdeErrorCode.RecursionLimitExceeded));
    }
    const ret = fn();
    this.remainingDepth += 1;
    return ret;
  }
}

export class MapKeyDeserializer extends Deserializer{
  readonly de: Nuan5JsonDeserializer;

  constructor(de: Nuan5JsonDeserializer){
    super();
    this.de = de;
  }

  override record(): Nuan5JsonDeserializerRecord{
    return this.de.record();
  }

  override ignoreValue(): Result<void, Error>{
    this.de.discard();
    return mapResult(this.de.parseString(), () => undefined);
  }

  override deserializeAny<T>(visitor: Visitor<T>): Result<T, Error>{
    this.de.discard();
    const r1 = this.de.parseString();
    if(!r1.ok) return err(r1.error);

    return visitor.visitString(r1.data);
  }
  override deserializeBool<T>(visitor: Visitor<T>): Result<T, Error>{
    this.de.discard();
    const r1 = this.de.expectNext();
    if(!r1.ok) return err(r1.error);
    const c = r1.data;

    if(c === CHAR.t){
      const r2 = this.de.parseIdent("rue\"");
      if(!r2.ok) return err(r2.error);

      return visitor.visitBool(true);
    }
    if(c === CHAR.f){
      const r2 = this.de.parseIdent("alse\"");
      if(!r2.ok) return err(r2.error);

      return visitor.visitBool(false);
    }
    return err(this.de.peekInvalidType(Nuan5JsonSerdeType.Boolean));
  }
  override deserializeNumber<T>(visitor: Visitor<T>): Result<T, Error>{
    this.de.discard();
    const c = this.de.peek();
    if(c === null) return err(this.de.peekError(Nuan5JsonSerdeErrorCode.ExpectedNumericKey));
    if(
      c >= 128
      || (
        c !== CHAR.Hypen
        && !IS_DIGIT_CHAR[c]
        && !(this.de.allowInvalidNumber && this.de.isInvalidNumberStart())
      )
    ){
      return err(this.de.peekError(Nuan5JsonSerdeErrorCode.ExpectedNumericKey));
    }
    
    const value = this.de.deserializeNumber(visitor);

    const cc = this.de.peek();
    if(cc === CHAR.Quote) this.de.discard();
    else return err(this.de.peekError(Nuan5JsonSerdeErrorCode.ExpectedDoubleQuote));

    return value;
  }
  override deserializeBigint<T>(visitor: Visitor<T>): Result<T, Error>{
    this.de.discard();
    const c = this.de.peek();
    if(c === null || c >= 128 || (c !== CHAR.Hypen && !IS_DIGIT_CHAR[c])){
      return err(this.de.peekError(Nuan5JsonSerdeErrorCode.ExpectedNumericKey));
    }
    
    const value = this.de.deserializeBigint(visitor);

    const cc = this.de.peek();
    if(cc === CHAR.Quote) this.de.discard();
    else return err(this.de.peekError(Nuan5JsonSerdeErrorCode.ExpectedDoubleQuote));

    return value;
  }
  override deserializeString<T>(visitor: Visitor<T>): Result<T, Error>{
    return this.deserializeAny(visitor);
  }
  override deserializeOption<T>(visitor: Visitor<T>): Result<T, Error>{
    return visitor.visitSome(this);
  }
  override deserializeSeq<T>(visitor: Visitor<T>): Result<T, Error>{
    return this.deserializeAny(visitor);
  }
  override deserializeMap<T>(visitor: Visitor<T>): Result<T, Error>{
    return this.deserializeAny(visitor);
  }
}


export enum TableKind{
  Array,
  Object,
  NumericMap,
}
const TABLE_KIND_CLOSE_TOKEN: Record<TableKind, number> = {
  [TableKind.Array]: CHAR.CloseBracket,
  [TableKind.Object]: CHAR.CloseBrace,
  [TableKind.NumericMap]: CHAR.CloseBracket,
} as const;


export class Nuan5JsonSeqAccess extends SeqAccess{
  readonly de: Nuan5JsonDeserializer;
  protected first: boolean;
  protected kind: TableKind;

  constructor(de: Nuan5JsonDeserializer, kind: TableKind){
    super();
    this.de = de;
    this.first = true;
    this.kind = kind;
  }

  protected nextArrayElement<T>(deserializeElement: Deserialize<T>): Result<NextElement<T>, Error>{
    const c = this.de.parseWhitespace();
    if(c === null) return err(this.de.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingArray));
    if(c === TABLE_KIND_CLOSE_TOKEN[this.kind]) return ok(noElement());
    if(this.first){
      this.first = false;
      return mapResult(deserializeElement(this.de), element);
    }
    if(c === CHAR.Comma){
      this.de.discard();
      const cc = this.de.parseWhitespace();
      if(cc === null) return err(this.de.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingValue));
      if(cc === CHAR.CloseBracket) return err(this.de.peekError(Nuan5JsonSerdeErrorCode.TrailingComma));
      return mapResult(deserializeElement(this.de), element);
    }
    return err(this.de.peekError(Nuan5JsonSerdeErrorCode.ExpectedArrayCommaOrEnd));
  }

  protected map: Map<number, Nuan5JsonDeserializerRecord> | undefined;
  protected mapEndRecord: Nuan5JsonDeserializerRecord | undefined;
  protected mapCurrent: number = 0;
  protected mapMax: number = 0;
  protected nextMapElement<T>(deserializeElement: Deserialize<T>): Result<NextElement<T>, Error>{
    if(this.map === undefined || this.mapEndRecord === undefined){
      const mapAccess = new Nuan5JsonMapAccess(this.de, this.kind);
      const map: Map<number, Nuan5JsonDeserializerRecord> = new Map();
      this.map = map;
      for(;;){
        const r1 = mapAccess.nextKey(DESERIALIZE_NUMBER);
        if(!r1.ok) return err(r1.error);
        const nextKey = r1.data;

        if(!nextKey.hasElement){
          this.mapEndRecord = this.de.record();
          break;
        }
        const key = nextKey.element;
        if(!Number.isSafeInteger(key) || key <= 0) return err(this.de.peekError(Nuan5JsonSerdeErrorCode.KeyMustBePositiveInteger));
        if(key > this.de.sparseArrayMaxLength) return err(this.de.peekError(Nuan5JsonSerdeErrorCode.NumericKeyOutOfRange));
        if(key > this.mapMax) this.mapMax = key;

        const r2 = mapAccess.nextValue((de) => {
          map.set(key, this.de.record());
          return de.ignoreValue();
        });
        if(!r2.ok) return err(r2.error);
      }
    }

    this.mapCurrent++;
    if(this.mapCurrent > this.mapMax){
      this.mapEndRecord.restore();
      return ok(noElement());
    }
    const record = this.map!.get(this.mapCurrent);
    if(record === undefined){
      return mapResult(deserializeElement(new NoneDeserializer()), element);
    }else{
      record.restore();
      return mapResult(deserializeElement(this.de), element);
    }
  }

  override nextElement<T>(deserializeElement: Deserialize<T>): Result<NextElement<T>, Error>{
    if(this.kind === TableKind.Array){
      return this.nextArrayElement(deserializeElement);
    }else{
      return this.nextMapElement(deserializeElement);
    }
  }
}

export class Nuan5JsonMapAccess extends MapAccess{
  readonly de: Nuan5JsonDeserializer;
  protected first: boolean;
  protected kind: TableKind;
  protected index: number = 0;

  constructor(de: Nuan5JsonDeserializer, kind: TableKind){
    super();
    this.de = de;
    this.first = true;
    this.kind = kind;
  }

  protected skipArrayNullElement(): Result<void, Error>{
    for(;;){
      const c = this.de.parseWhitespace();
      if(c !== CHAR.n) return ok(void 0);

      this.de.discard();
      const r1 = this.de.parseIdent("ull");
      if(!r1.ok) return err(r1.error);

      const next = this.de.parseWhitespace();
      if(next === null){
        return err(this.de.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingArray));
      }
      if(next === CHAR.CloseBracket) return ok(void 0);
      if(next !== CHAR.Comma){
        return err(this.de.peekError(Nuan5JsonSerdeErrorCode.ExpectedArrayCommaOrEnd));
      }

      this.de.discard();
      this.index += 1;
    }
  }

  override nextKey<K>(deserializeKey: Deserialize<K>): Result<NextElement<K>, Error>{
    const c = this.de.parseWhitespace();
    if(c === null) return err(this.de.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingObject));
    if(c === TABLE_KIND_CLOSE_TOKEN[this.kind]) return ok(noElement());
    if(this.first){
      this.first = false;
      switch(this.kind){
        case TableKind.Array: {
          this.index++;
          const skipped = this.skipArrayNullElement();
          if(!skipped.ok) return err(skipped.error);

          const next = this.de.parseWhitespace();
          if(next === null) return err(this.de.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingArray));
          if(next === CHAR.CloseBracket) return ok(noElement());
          return mapResult(deserializeKey(new NumberDeserializer(this.index)), element);
        }
        case TableKind.Object:
          return mapResult(deserializeKey(new MapKeyDeserializer(this.de)), element);
        case TableKind.NumericMap:
          return mapResult(deserializeKey(this.de), element);
      }
    }
    if(c === CHAR.Comma){
      this.de.discard();
      const cc = this.de.parseWhitespace();
      if(cc === null) return err(this.de.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingValue));
      switch(this.kind){
        case TableKind.Array: {
          if(cc === CHAR.CloseBracket) return err(this.de.peekError(Nuan5JsonSerdeErrorCode.TrailingComma));
          this.index++;
          const skipped = this.skipArrayNullElement();
          if(!skipped.ok) return err(skipped.error);

          const next = this.de.parseWhitespace();
          if(next === null) return err(this.de.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingArray));
          if(next === CHAR.CloseBracket) return ok(noElement());
          return mapResult(deserializeKey(new NumberDeserializer(this.index)), element);
        }
        case TableKind.Object:
          if(cc === CHAR.Quote) return mapResult(deserializeKey(new MapKeyDeserializer(this.de)), element);
          if(cc === CHAR.CloseBrace) return err(this.de.peekError(Nuan5JsonSerdeErrorCode.TrailingComma));
          return err(this.de.peekError(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
        case TableKind.NumericMap:
          if(
            cc === CHAR.Hypen
            || (cc < 128 && IS_DIGIT_CHAR[cc])
            || (this.de.allowInvalidNumber && this.de.isInvalidNumberStart())
          ){
            return mapResult(deserializeKey(this.de), element);
          }
          if(cc === CHAR.CloseBracket) return err(this.de.peekError(Nuan5JsonSerdeErrorCode.TrailingComma));
          return err(this.de.peekError(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
      }
    }
    return err(this.de.peekError(Nuan5JsonSerdeErrorCode.ExpectedObjectCommaOrEnd));
  }
  override nextValue<V>(deserializeValue: Deserialize<V>): Result<V, Error>{
    switch(this.kind){
      case TableKind.Array:
        return deserializeValue(this.de);
      case TableKind.Object: {
        const r1 = this.de.parseObjectColon();
        if(!r1.ok) return err(r1.error);

        return deserializeValue(this.de);
      }
      case TableKind.NumericMap: {
        const r1 = this.de.parseNumericMapColon();
        if(!r1.ok) return err(r1.error);

        return deserializeValue(this.de);
      }
    }
  }
}

