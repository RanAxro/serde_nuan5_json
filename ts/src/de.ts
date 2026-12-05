import { Nuan5JsonSerdeError, Nuan5JsonSerdeErrorCode, Nuan5JsonSerdeType } from "./error";
import { Deserializer, SeqAccess, MapAccess, type Visitor, type DeserializeElement, DeserializerRecord } from "./core/de/de";
import { NumberDeserializer } from "./core/de/value";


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
  E: 0x45,                // "E"
  e: 0x65,                // "e"
  f: 0x66,                // "f"
  n: 0x6E,                // "n"
  t: 0x74,                // "t"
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


export class Nuan5JsonDeserializerRecord extends DeserializerRecord{
  readonly de: Nuan5JsonDeserializer;
  readonly index: number;
  readonly remainingDepth: number;

  constructor(de: Nuan5JsonDeserializer){
    super();
    this.de = de;
    this.index = de.index;
    this.remainingDepth = de.remainingDepth;
  }

  override restore(): void{
    this.de.index = this.index;
    this.de.remainingDepth = this.remainingDepth;
  }
}

export class Nuan5JsonDeserializer extends Deserializer{
  readonly input: string;
  protected readonly length: number;
  index: number;
  remainingDepth: number;

  constructor(input: string, remainingDepth: number = 128){
    super();
    this.input = input;
    this.length = input.length;
    this.index = 0;
    this.remainingDepth = remainingDepth;
  }

  override record(): Nuan5JsonDeserializerRecord{
    return new Nuan5JsonDeserializerRecord(this);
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
  peekInvalidType(expected: Nuan5JsonSerdeType): void{
    const c = this.expectPeek();
    if(c === CHAR.n){
      this.discard();
      this.parseIdent("ull");
      const position = this.peekPosition();
      throw Nuan5JsonSerdeError.invalidType(expected, Nuan5JsonSerdeType.Null, position.column, position.line);
    }
    if(c === CHAR.t){
      this.discard();
      this.parseIdent("rue");
      const position = this.peekPosition();
      throw Nuan5JsonSerdeError.invalidType(expected, Nuan5JsonSerdeType.Boolean, position.column, position.line);
    }
    if(c === CHAR.f){
      this.discard();
      this.parseIdent("alse");
      const position = this.peekPosition();
      throw Nuan5JsonSerdeError.invalidType(expected, Nuan5JsonSerdeType.Boolean, position.column, position.line);
    }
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
  expectNext(): number{
    if(this.index < this.length){
      const c = this.input.charCodeAt(this.index);
      this.index += 1;
      return c;
    }
    throw this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingValue);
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
  expectPeek(): number{
    if(this.index < this.length){
      return this.input.charCodeAt(this.index);
    }else{
      throw this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingValue);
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
  expectParseWhitespace(): number{
    for(;;){
      const c = this.peek();
      if(c == null) throw this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingValue);
      if(c < 128 && IS_WHITESPACE[c]){
        this.discard();
      }else{
        return c;
      }
    }
  }
  /* @inline */
  parseIdent(ident: string){
    for(const ch of ident){
      const expected = ch.codePointAt(0)!;
      const next = this.next();

      if(next === null){
        throw this.error(Nuan5JsonSerdeErrorCode.EofWhileParsingValue);
      }
      if(next !== expected){
        throw this.error(Nuan5JsonSerdeErrorCode.ExpectedSomeIdent);
      }
    }
  }

  // parse number
  parseInteger(positive: boolean): number{
    const c = this.expectNext();
    if(c === CHAR.Num0){
      const cc = this.expectPeek();
      if(cc < 128 && IS_DIGIT_CHAR[cc]) throw this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber);
      return this.parseNumber(positive, 0);
    }
    if(c < 128 && IS_DIGIT_CHAR[c]){
      let significand = c - CHAR.Num0;
      for(;;){
        const cc = this.peek();
        if(cc === null) return this.parseNumber(positive, significand);
        if(cc < 128 && IS_DIGIT_CHAR[cc]){
          const digit = cc - CHAR.Num0;
          significand = significand * 10 + digit;
          this.discard();
        }
        else return this.parseNumber(positive, significand);
      }
    }
    throw this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber);
  }
  parseNumber(positive: boolean, significand: number): number{
    const c = this.peek();
    if(c === null) return positive ? significand : -significand;
    if(c === CHAR.Dot) return this.parseDecimal(positive, significand, 0);
    if(c === CHAR.e || c === CHAR.E) return this.parseExponent(positive, significand, 0);
    return positive ? significand : -significand;
  }
  parseDecimal(positive: boolean, significand: number, exponentBeforeDecimalPoint: number): number{
    this.discard();
    let exponentAfterDecimalPoint = 0;

    for(;;){
      const c = this.peek();
      if(c === null) break;
      if(c < 128 && IS_DIGIT_CHAR[c]){
        const digit = c - CHAR.Num0;
        significand = significand * 10 + digit;
        exponentAfterDecimalPoint -= 1;
        this.discard();
      }
      else break;
    }

    if(exponentAfterDecimalPoint == 0){
      const c = this.peek();
      if(c === null) throw this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingValue);
      throw this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber);
    }

    let exponent = exponentBeforeDecimalPoint + exponentAfterDecimalPoint;
    const c = this.peek();
    if(c !== CHAR.e && c !== CHAR.E) return this.numberFromParts(positive, significand, exponent);
    return this.parseExponent(positive, significand, exponent);
  }
  parseExponent(positive: boolean, significand: number, startingExp: number): number{
    this.discard();
    
    let positiveExp = true;
    const c = this.expectPeek();
    if(c === CHAR.Plus){
      this.discard();
    }else if(c === CHAR.Hypen){
      this.discard();
      positiveExp = false;
    }

    let exp = 0;
    const cc = this.expectNext();
    if(cc < 128 && IS_DIGIT_CHAR[cc]) exp = cc - CHAR.Num0;
    else throw this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber);

    for(;;){
      const ccc = this.peek();
      if(ccc === null) break;
      if(ccc < 128 && IS_DIGIT_CHAR[ccc]){
        const digit = ccc - CHAR.Num0;
        exp = exp * 10 + digit;
        this.discard();
      }
      else break;
    }

    const finalExp = positiveExp ? startingExp + exp : startingExp - exp;
    return this.numberFromParts(positive, significand, finalExp);
  }
  numberFromParts(positive: boolean, significand: number, exponent: number): number{
    const value = significand * 10 ** exponent;
    return positive ? value : -value;
  }
  parseBigint(positive: boolean): bigint{
    const start = this.index;
    const c = this.expectNext();
    if(c === CHAR.Num0){
      const cc = this.expectPeek();
      if(cc < 128 && IS_DIGIT_CHAR[cc]) throw this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber);
      return BigInt(0);
    }
    if(c < 128 && IS_DIGIT_CHAR[c]){
      for(;;){
        const cc = this.peek();
        if(cc !== null && cc < 128 && IS_DIGIT_CHAR[cc]){
          this.discard();
        }else{
          const str = this.input.slice(start, this.index);
          return BigInt(positive ? str : "-" + str);
        }
      }
    }
    throw this.peekError(Nuan5JsonSerdeErrorCode.InvalidNumber);
  }

  // parse string
  parseString(): string{
    let start = this.index;
    let end = start;
    for(;;){
      const idx = this.input.indexOf('"', start);
      if(idx === -1) throw this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingString);

      if(idx === 0 || this.input.charCodeAt(idx - 1) !== CHAR.Backslash){
        end = idx;
        break;
      }

      let bs = 0;
      for(let j = idx - 1; j >= 0 && this.input.charCodeAt(j) === CHAR.Backslash; j--) bs++;
      if((bs & 1) === 0){
        end = idx;
        break;
      }

      start = idx + 1;
    }
    this.index = end + 1;
    return this.input.slice(start, end);
  }

  // parse table
  parseObjectColon(): void{
    const c = this.parseWhitespace();
    if(c === null){
      throw this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingObject);
    }
    if(c === CHAR.Colon){
      this.discard();
      return;
    }
    throw this.peekError(Nuan5JsonSerdeErrorCode.ExpectedColon);
  }
  parseNumericMapColon(): void{
    this.parseObjectColon();
  }
  endArray(): void{
    const c = this.parseWhitespace();
    if(c === null){
      throw this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingArray);
    }
    if(c === CHAR.CloseBracket){
      return this.discard();
    }
    if(c === CHAR.Comma){
      this.discard();
      const cc = this.parseWhitespace();
      if(cc === CHAR.CloseBracket) throw this.peekError(Nuan5JsonSerdeErrorCode.TrailingComma);
      throw this.peekError(Nuan5JsonSerdeErrorCode.TrailingCharacters);
    }
    throw this.peekError(Nuan5JsonSerdeErrorCode.TrailingCharacters);
  }
  endObject(): void{
    const c = this.parseWhitespace();
    if(c === null){
      throw this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingObject);
    }
    if(c === CHAR.CloseBrace){
      return this.discard();
    }
    if(c === CHAR.Comma){
      throw this.peekError(Nuan5JsonSerdeErrorCode.TrailingComma);
    }
    throw this.peekError(Nuan5JsonSerdeErrorCode.TrailingCharacters);
  }
  endNumericMap(): void{
    const c = this.parseWhitespace();
    if(c === null){
      throw this.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingNumericMap);
    }
    if(c === CHAR.CloseBracket){
      return this.discard();
    }
    if(c === CHAR.Comma){
      this.discard();
      const cc = this.parseWhitespace();
      if(cc === CHAR.CloseBracket) throw this.peekError(Nuan5JsonSerdeErrorCode.TrailingComma);
      throw this.peekError(Nuan5JsonSerdeErrorCode.TrailingCharacters);
    }
    throw this.peekError(Nuan5JsonSerdeErrorCode.TrailingCharacters);
  }
  
  

  override deserializeAny<T>(visitor: Visitor<T>): T{
    const c = this.expectParseWhitespace();
    if(c === null) throw this.peekError(Nuan5JsonSerdeErrorCode.ExpectedSomeValue);
    if(c === CHAR.n){
      this.discard();
      this.parseIdent("ull");
      return visitor.visitNone();
    }
    if(c === CHAR.t){
      this.discard();
      this.parseIdent("rue");
      return visitor.visitBool(true);
    }
    if(c === CHAR.f){
      this.discard();
      this.parseIdent("alse");
      return visitor.visitBool(false);
    }
    if(c === CHAR.Hypen){
      this.discard();
      return visitor.visitNumber(this.parseInteger(false));
    }
    if(c < 128 && IS_DIGIT_CHAR[c]){
      return visitor.visitNumber(this.parseInteger(true));
    }
    if(c === CHAR.Quote){
      this.discard();
      return visitor.visitString(this.parseString());
    }

    if(c === CHAR.OpenBracket){
      this.discard();
      const cc = this.expectParseWhitespace();
      if(cc === CHAR.Colon){
        this.discard();
        const ret = this.checkRecursion(() => {
          return visitor.visitMap(new Nuan5JsonMapAccess(this, TableKind.NumericMap));
        });
        this.endNumericMap();
        return ret;
      }else{
        const ret = this.checkRecursion(() => {
          return visitor.visitSeq(new Nuan5JsonSeqAccess(this, TableKind.Array));
        });
        this.endArray();
        return ret;
      }
    }
    if(c === CHAR.OpenBrace){
      this.discard();
      const ret = this.checkRecursion(() => {
        return visitor.visitMap(new Nuan5JsonMapAccess(this, TableKind.Object));
      });
      this.endObject();
      return ret;
    }
    throw this.peekError(Nuan5JsonSerdeErrorCode.ExpectedSomeValue);
  }
  override deserializeBool<T>(visitor: Visitor<T>): T{
    const c = this.expectParseWhitespace();
    if(c === CHAR.t){
      this.discard();
      this.parseIdent("rue");
      return visitor.visitBool(true);
    }
    if(c === CHAR.f){
      this.discard();
      this.parseIdent("alse");
      return visitor.visitBool(false);
    }
    throw this.peekInvalidType(Nuan5JsonSerdeType.Boolean);
  }
  override deserializeNumber<T>(visitor: Visitor<T>): T{
    const c = this.expectParseWhitespace();
    if(c === CHAR.Hypen){
      this.discard();
      return visitor.visitNumber(this.parseInteger(false));
    }
    if(c < 128 && IS_DIGIT_CHAR[c]) return visitor.visitNumber(this.parseInteger(true));
    throw this.peekInvalidType(Nuan5JsonSerdeType.Number);
  }
  override deserializeBigint<T>(visitor: Visitor<T>): T{
    const c = this.expectParseWhitespace();
    if(c === CHAR.Hypen){
      this.discard();
      return visitor.visitBigint(this.parseBigint(false));
    }
    if(c < 128 && IS_DIGIT_CHAR[c]) return visitor.visitBigint(this.parseBigint(true));
    throw this.peekInvalidType(Nuan5JsonSerdeType.Bigint);
  }
  override deserializeString<T>(visitor: Visitor<T>): T{
    const c = this.expectParseWhitespace();
    if(c === CHAR.Quote){
      this.discard();
      return visitor.visitString(this.parseString());
    }
    throw this.peekInvalidType(Nuan5JsonSerdeType.String);
  }
  override deserializeOption<T>(visitor: Visitor<T>): T{
    const c = this.expectParseWhitespace();
    if(c === CHAR.n){
      this.discard();
      this.parseIdent("ull");
      return visitor.visitNone();
    }
    return visitor.visitSome(this);
  }
  override deserializeSeq<T>(visitor: Visitor<T>): T{
    const c = this.expectParseWhitespace();
    if(c === CHAR.OpenBracket){
      this.discard();
      const cc = this.expectParseWhitespace();
      if(cc === CHAR.Colon){
        this.discard();
        const ret = this.checkRecursion<T>(() => {
          return visitor.visitSeq(new Nuan5JsonSeqAccess(this, TableKind.NumericMap));
        });
        this.endNumericMap();
        return ret;
      }else{
        const ret = this.checkRecursion<T>(() => {
          return visitor.visitSeq(new Nuan5JsonSeqAccess(this, TableKind.Array));
        });
        this.endArray();
        return ret;
      }
    }
    if(c === CHAR.OpenBrace){
      this.discard();
      const ret = this.checkRecursion<T>(() => {
        return visitor.visitSeq(new Nuan5JsonSeqAccess(this, TableKind.Object));
      });
      this.endObject();
      return ret;
    }
    throw this.peekInvalidType(Nuan5JsonSerdeType.Array);
  }
  override deserializeMap<T>(visitor: Visitor<T>): T{
    const c = this.expectParseWhitespace();
    if(c === CHAR.OpenBracket){
      const cc = this.expectParseWhitespace();
      if(cc === CHAR.Colon){
        this.discard();
        const ret = this.checkRecursion(() => {
          return visitor.visitMap(new Nuan5JsonMapAccess(this, TableKind.NumericMap));
        });
        this.endNumericMap();
        return ret;
      }else{
        const ret = this.checkRecursion(() => {
          return visitor.visitMap(new Nuan5JsonMapAccess(this, TableKind.Array));
        });
        this.endArray();
        return ret;
      }
    }
    if(c === CHAR.OpenBrace){
      this.discard();
      const ret = this.checkRecursion(() => {
        return visitor.visitMap(new Nuan5JsonMapAccess(this, TableKind.Object));
      });
      this.endObject();
      return ret;
    }
    throw this.peekInvalidType(Nuan5JsonSerdeType.Object);
  }

  /* @inline */
  checkRecursion<T>(fn: () => T): T{
    this.remainingDepth -= 1;
    if(this.remainingDepth === 0){
      throw this.peekError(Nuan5JsonSerdeErrorCode.RecursionLimitExceeded);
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

  override deserializeAny<T>(visitor: Visitor<T>): T{
    this.de.discard();
    return visitor.visitString(this.de.parseString());
  }
  override deserializeBool<T>(visitor: Visitor<T>): T{
    this.de.discard();
    const c = this.de.expectNext();
    if(c === CHAR.t){
      this.de.parseIdent("rue\"");
      return visitor.visitBool(true);
    }
    if(c === CHAR.f){
      this.de.parseIdent("alse\"");
      return visitor.visitBool(false);
    }
    throw this.de.peekInvalidType(Nuan5JsonSerdeType.Boolean);
  }
  override deserializeNumber<T>(visitor: Visitor<T>): T{
    this.de.discard();
    const c = this.de.peek();
    if(c === null || c >= 128 || !IS_DIGIT_CHAR[c]) throw this.de.peekError(Nuan5JsonSerdeErrorCode.ExpectedNumericKey);
    
    const value = this.de.deserializeNumber(visitor);

    const cc = this.de.peek();
    if(cc === CHAR.Quote) this.de.discard();
    else throw this.de.peekError(Nuan5JsonSerdeErrorCode.ExpectedDoubleQuote);

    return value;
  }
  override deserializeBigint<T>(visitor: Visitor<T>): T{
    this.de.discard();
    const c = this.de.peek();
    if(c === null || c >= 128 || !IS_DIGIT_CHAR[c]) throw this.de.peekError(Nuan5JsonSerdeErrorCode.ExpectedNumericKey);
    
    const value = this.de.deserializeBigint(visitor);

    const cc = this.de.peek();
    if(cc === CHAR.Quote) this.de.discard();
    else throw this.de.peekError(Nuan5JsonSerdeErrorCode.ExpectedDoubleQuote);

    return value;
  }
  override deserializeString<T>(visitor: Visitor<T>): T{
    return this.deserializeAny(visitor);
  }
  override deserializeOption<T>(visitor: Visitor<T>): T{
    return visitor.visitSome(this);
  }
  override deserializeSeq<T>(visitor: Visitor<T>): T{
    return this.deserializeAny(visitor);
  }
  override deserializeMap<T>(visitor: Visitor<T>): T{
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

  override nextElement<T>(deserializeElement: DeserializeElement<T>): T | undefined{
    const c = this.de.parseWhitespace();
    if(c === null) throw this.de.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingArray);
    if(c === TABLE_KIND_CLOSE_TOKEN[this.kind]) return undefined;
    if(this.first){
      this.first = false;
      return deserializeElement(this.de);
    }
    if(c === CHAR.Comma){
      this.de.discard();
      const cc = this.de.parseWhitespace();
      if(cc === null) throw this.de.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingValue);
      if(cc === CHAR.CloseBracket) throw this.de.peekError(Nuan5JsonSerdeErrorCode.TrailingComma);
      return deserializeElement(this.de);
    }
    throw this.de.peekError(Nuan5JsonSerdeErrorCode.ExpectedArrayCommaOrEnd);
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

  override nextKey<K>(deserializeKey: DeserializeElement<K>): K | undefined{
    const c = this.de.parseWhitespace();
    if(c === null) throw this.de.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingObject)
    if(c === TABLE_KIND_CLOSE_TOKEN[this.kind]) return undefined;
    if(this.first){
      this.first = false;
      return deserializeKey(this.de);
    }
    if(c === CHAR.Comma){
      this.de.discard();
      const cc = this.de.parseWhitespace();
      if(cc === null) throw this.de.peekError(Nuan5JsonSerdeErrorCode.EofWhileParsingValue);
      switch(this.kind){
        case TableKind.Array:
          if(cc === CHAR.CloseBracket) throw this.de.peekError(Nuan5JsonSerdeErrorCode.TrailingComma);
          this.index++;
          return deserializeKey(new NumberDeserializer(this.index));
        case TableKind.Object:
          if(cc === CHAR.Quote) return deserializeKey(new MapKeyDeserializer(this.de));
          if(cc === CHAR.CloseBrace) throw this.de.peekError(Nuan5JsonSerdeErrorCode.TrailingComma);
          throw this.de.peekError(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber);
        case TableKind.NumericMap:
          if(cc === CHAR.Hypen || (cc < 128 && IS_DIGIT_CHAR[cc])) return deserializeKey(this.de);
          if(cc === CHAR.CloseBracket) throw this.de.peekError(Nuan5JsonSerdeErrorCode.TrailingComma);
          throw this.de.peekError(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber);
      }
    }
    throw this.de.peekError(Nuan5JsonSerdeErrorCode.ExpectedObjectCommaOrEnd);
  }
  override nextValue<V>(deserializeValue: DeserializeElement<V>): V{
    switch(this.kind){
      case TableKind.Array:
        return deserializeValue(this.de);
      case TableKind.Object:
        this.de.parseObjectColon();
        return deserializeValue(this.de);
      case TableKind.NumericMap:
        this.de.parseNumericMapColon();
        return deserializeValue(this.de);
    }
  }
}

