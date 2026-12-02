import { SerDeError, SerDeErrorCode, SerDeType } from "./error";
import { Deserializer, Visitor, SeqAccess, MapAccess } from "./de_base";


class Position{
  readonly line: number;
  readonly column: number;

  constructor(line: number, column: number){
    this.line = line;
    this.column = column;
  }
}


const Char = {
  TAB: 0x09,  // "\t"
  LineFeed: 0x0A,  // "\n"
  CarriageReturn: 0x0D,  // "\r"
  SPACE: 0x20,  // " "
  Quote: 0x22,  // '"'
  Num0: 0x30,  // "0"
  Num1: 0x31,  // "1"
  Num2: 0x32,  // "2"
  Num3: 0x33,  // "3"
  Num4: 0x34,  // "4"
  Num5: 0x35,  // "5"
  Num6: 0x36,  // "6"
  Num7: 0x37,  // "7"
  Num8: 0x38,  // "8"
  Num9: 0x39,  // "9"
  f: 0x66,  // "f"
  n: 0x6E,  // "n"
  t: 0x74,  // "t"
  OpenBracket: 0x5B,  // "["
  OpenBrace: 0x7B,  // "{"
  CloseBracket: 0x5D,  // "]"
  CloseBrace: 0x7D,  // "}"
  COMMA: 0x2C,  // ','
  COLON: 0x3A,  // ':'
} as const;

const isWhitespace = new Uint8Array(128);
isWhitespace[Char.TAB] = 1;
isWhitespace[Char.LineFeed] = 1;
isWhitespace[Char.CarriageReturn] = 1;
isWhitespace[Char.SPACE] = 1;

const isNumChar = new Uint8Array(128);
isWhitespace[Char.Num0] = 1;
isWhitespace[Char.Num1] = 1;
isWhitespace[Char.Num2] = 1;
isWhitespace[Char.Num3] = 1;
isWhitespace[Char.Num4] = 1;
isWhitespace[Char.Num5] = 1;
isWhitespace[Char.Num6] = 1;
isWhitespace[Char.Num7] = 1;
isWhitespace[Char.Num8] = 1;
isWhitespace[Char.Num9] = 1;




class Nuan5JsonDeserializer extends Deserializer{
  readonly input: string;
  protected readonly length: number;
  protected index: number;
  protected remaining_depth: number;

  constructor(input: string, remaining_depth: number = 128){
    super();
    this.input = input;
    this.length = input.length;
    this.index = 0;
    this.remaining_depth = remaining_depth;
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
    return new Position(line, i - startOfLine);
  }
  position(): Position{
    return this.positionOfIndex(this.index);
  }
  peekPosition(): Position{
    const index = this.index;
    const length = this.length;
    return this.positionOfIndex(index > length ? length : index);
  }
  error(reason: SerDeErrorCode): SerDeError{
    const position = this.position();
    return SerDeError.syntax(reason, position.column, position.line);
  }
  peekError(reason: SerDeErrorCode): SerDeError{
    const position = this.peekPosition();
    return SerDeError.syntax(reason, position.column, position.line);
  }
  peekInvalidType(expected: SerDeType): void{
    const c = this.expectPeek();
    if(c === Char.n){
      this.discard();
      this.parseIdent("ull");
      const position = this.peekPosition();
      throw SerDeError.invalidType(expected, SerDeType.Null, position.column, position.line);
    }
    if(c === Char.t){
      this.discard();
      this.parseIdent("rue");
      const position = this.peekPosition();
      throw SerDeError.invalidType(expected, SerDeType.Boolean, position.column, position.line);
    }
    if(c === Char.f){
      this.discard();
      this.parseIdent("alse");
      const position = this.peekPosition();
      throw SerDeError.invalidType(expected, SerDeType.Boolean, position.column, position.line);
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
    throw this.peekError(SerDeErrorCode.EofWhileParsingValue);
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
      throw this.peekError(SerDeErrorCode.EofWhileParsingValue);
    }
  }
  /* @inline */
  discard(): void{
    this.index += 1;
  }
  /* @inline */
  parseWhitespace(): number | null{
    while(true){
      const c = this.peek();
      if(c == null) return c;
      if(c < 128 && isWhitespace[c]){
        this.discard();
      }else{
        return c;
      }
    }
  }
  /* @inline */
  expectParseWhitespace(): number{
    while(true){
      const c = this.peek();
      if(c == null) throw this.peekError(SerDeErrorCode.EofWhileParsingValue);
      if(c < 128 && isWhitespace[c]){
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

      if(next === null) {
        throw this.error(SerDeErrorCode.EofWhileParsingValue);
      }
      if(next !== expected){
        throw this.error(SerDeErrorCode.ExpectedSomeIdent);
      }
    }
  }

  // parse table
  parseObjectColon(): void{
    const c = this.parseWhitespace();
    if(c === null){
      throw this.peekError(SerDeErrorCode.EofWhileParsingObject);
    }
    if(c === Char.COLON){
      this.discard();
      return;
    }
    throw this.peekError(SerDeErrorCode.ExpectedColon);
  }
  parseNumericMapColon(): void{
    this.parseObjectColon();
  }
  endArray(): void{
    const c = this.parseWhitespace();
    if(c === null){
      throw this.peekError(SerDeErrorCode.EofWhileParsingArray);
    }
    if(c === Char.CloseBracket){
      return this.discard();
    }
    if(c === Char.COMMA){
      this.discard();
      const cc = this.parseWhitespace();
      if(cc === Char.CloseBracket) throw this.peekError(SerDeErrorCode.TrailingComma);
      throw this.peekError(SerDeErrorCode.TrailingCharacters);
    }
    throw this.peekError(SerDeErrorCode.TrailingCharacters);
  }
  endObject(): void{
    const c = this.parseWhitespace();
    if(c === null){
      throw this.peekError(SerDeErrorCode.EofWhileParsingObject);
    }
    if(c === Char.CloseBrace){
      return this.discard();
    }
    if(c === Char.COMMA){
      throw this.peekError(SerDeErrorCode.TrailingComma);
    }
    throw this.peekError(SerDeErrorCode.TrailingCharacters);
  }
  endNumericMap(): void{
    const c = this.parseWhitespace();
    if(c === null){
      throw this.peekError(SerDeErrorCode.EofWhileParsingNumericMap);
    }
    if(c === Char.CloseBracket){
      return this.discard();
    }
    if(c === Char.COMMA){
      this.discard();
      const cc = this.parseWhitespace();
      if(cc === Char.CloseBracket) throw this.peekError(SerDeErrorCode.TrailingComma);
      throw this.peekError(SerDeErrorCode.TrailingCharacters);
    }
    throw this.peekError(SerDeErrorCode.TrailingCharacters);
  }
  
  

  override deserializeAny<T>(visitor: Visitor<T>): T{
    const c = this.expectParseWhitespace();
    if(c === null) throw this.peekError(SerDeErrorCode.ExpectedSomeValue);
    if(c === Char.n){
      this.discard();
      this.parseIdent("ull");
      return visitor.visitNone();
    }
    if(c === Char.t){
      this.discard();
      this.parseIdent("rue");
      return visitor.visitBool(true);
    }
    if(c === Char.f){
      this.discard();
      this.parseIdent("alse");
      return visitor.visitBool(false);
    }

    if(c === Char.OpenBracket){
      this.discard();
      const cc = this.expectPeek();
      if(cc === Char.COLON){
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
    if(c === Char.OpenBrace){
      this.discard();
      const ret = this.checkRecursion(() => {
        return visitor.visitMap(new Nuan5JsonMapAccess(this, TableKind.Object));
      });
      this.endObject();
      return ret;
    }
    throw this.peekError(SerDeErrorCode.ExpectedSomeValue);
  }
  override deserializeBool<T>(visitor: Visitor<T>): T{
    const c = this.expectParseWhitespace();
    if(c === Char.t){
      this.discard();
      this.parseIdent("rue");
      return visitor.visitBool(true);
    }
    if(c === Char.f){
      this.discard();
      this.parseIdent("alse");
      return visitor.visitBool(false);
    }
    throw this.peekInvalidType(SerDeType.Boolean);
  }
  override deserializeNumber<T>(visitor: Visitor<T>): T {
    throw new Error("Method not implemented.");
  }
  override deserializeBigint<T>(visitor: Visitor<T>): T {
    throw new Error("Method not implemented.");
  }
  override deserializeString<T>(visitor: Visitor<T>): T{
    const c = this.expectParseWhitespace();
    if(c === Char.Quote){
      this.discard();
      // return;
    }
    throw this.peekInvalidType(SerDeType.String);
  }
  override deserializeOption<T>(visitor: Visitor<T>): T{
    const c = this.expectParseWhitespace();
    if(c === Char.n){
      this.discard();
      this.parseIdent("ull");
      return visitor.visitNone();
    }
    return visitor.visitSome(this);
  }
  override deserializeSeq<T>(visitor: Visitor<T>): T{
    const c = this.expectParseWhitespace();
    if(c === Char.OpenBracket){
      this.discard();
      const cc = this.expectPeek();
      if(cc === Char.COLON){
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
    if(c === Char.OpenBrace){
      this.discard();
      const ret = this.checkRecursion<T>(() => {
        return visitor.visitSeq(new Nuan5JsonSeqAccess(this, TableKind.Object));
      });
      this.endObject();
      return ret;
    }
    throw this.peekInvalidType(SerDeType.Array);
  }
  override deserializeMap<T>(visitor: Visitor<T>): T{
    const c = this.expectParseWhitespace();
    if(c === Char.OpenBracket){
      const cc = this.expectPeek();
      if(cc === Char.COLON){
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
    if(c === Char.OpenBrace){
      this.discard();
      const ret = this.checkRecursion(() => {
        return visitor.visitMap(new Nuan5JsonMapAccess(this, TableKind.Object));
      });
      this.endObject();
      return ret;
    }
    throw this.peekInvalidType(SerDeType.Object);
  }

  /* @inline */
  checkRecursion<T>(fn: () => T): T{
    this.remaining_depth -= 1;
    if(this.remaining_depth === 0){
      throw this.peekError(SerDeErrorCode.RecursionLimitExceeded);
    }
    const ret = fn();
    this.remaining_depth += 1;
    return ret;
  }
}


enum TableKind{
  Array,
  Object,
  NumericMap,
}
const tableKindCloseToken: Record<TableKind, number> = {
  [TableKind.Array]: Char.CloseBracket,
  [TableKind.Object]: Char.CloseBrace,
  [TableKind.NumericMap]: Char.CloseBracket,
}


class Nuan5JsonSeqAccess extends SeqAccess<Nuan5JsonDeserializer>{
  first: boolean;
  kind: TableKind;

  constructor(de: Nuan5JsonDeserializer, kind: TableKind){
    super(de);
    this.first = true;
    this.kind = kind;
  }

  override next(): boolean{
    const c = this.de.parseWhitespace();
    if(c === null) throw this.de.peekError(SerDeErrorCode.EofWhileParsingArray);
    if(c === tableKindCloseToken[this.kind]) return false;
    if(this.first){
      this.first = false;
      return true;
    }
    if(c === Char.COMMA){
      this.de.discard();
      const cc = this.de.parseWhitespace();
      if(cc === null) throw this.de.peekError(SerDeErrorCode.EofWhileParsingValue);
      if(cc === Char.CloseBracket) throw this.de.peekError(SerDeErrorCode.TrailingComma);
      return true;
    }
    throw this.de.peekError(SerDeErrorCode.ExpectedArrayCommaOrEnd);
  }
}

class Nuan5JsonMapAccess extends MapAccess<Nuan5JsonDeserializer>{
  first: boolean;
  kind: TableKind;

  constructor(de: Nuan5JsonDeserializer, kind: TableKind){
    super(de);
    this.first = true;
    this.kind = kind;
  }

  override nextKey(): boolean{
    const c = this.de.parseWhitespace();
    if(c === null) throw this.de.peekError(SerDeErrorCode.EofWhileParsingObject)
    if(c === tableKindCloseToken[this.kind]) return false;
    if(this.first){
      this.first = false;
      return true;
    }
    if(c === Char.COMMA){
      this.de.discard();
      const cc = this.de.parseWhitespace();
      if(cc === null) throw this.de.peekError(SerDeErrorCode.EofWhileParsingValue);
      switch(this.kind){
        case TableKind.Array:
          if(cc === Char.CloseBracket) throw this.de.peekError(SerDeErrorCode.TrailingComma);
          return true;
        case TableKind.Object:
          if(cc === Char.Quote) return true;
          if(cc === Char.CloseBrace) throw this.de.peekError(SerDeErrorCode.TrailingComma);
          throw this.de.peekError(SerDeErrorCode.KeyMustBeAStringOrANumber);
        case TableKind.NumericMap:
          if(cc < 128 && isNumChar[cc]) return true;
          if(cc === Char.CloseBracket) throw this.de.peekError(SerDeErrorCode.TrailingComma);
          throw this.de.peekError(SerDeErrorCode.KeyMustBeAStringOrANumber);
      }
    }
    throw this.de.peekError(SerDeErrorCode.ExpectedObjectCommaOrEnd);
  }
  override nextValue(): void{
    switch(this.kind){
      case TableKind.Object:
        this.de.parseObjectColon();
      case TableKind.NumericMap:
        this.de.parseNumericMapColon();
    }
  }
}


class AnyVisitor extends Visitor<any, Nuan5JsonDeserializer>{
  override visitBool(value: boolean): any{
    return value;
  }
  override visitNumber(value: number): any{
    return value;
  }
  override visitBigint(value: bigint): any{
    return value;
  }
  override visitString(value: string): any{
    return value;
  }
  override visitNone(): any{
    return null;
  }
  override visitSome(de: Nuan5JsonDeserializer): any{
    return de.deserializeAny(this);
  }
  override visitSeq(seq: Nuan5JsonSeqAccess): any{
    let array = Array<any>();
    while(seq.next()){
      const item = seq.de.deserializeAny(this);
      array.push(item);
    }
    return array;
  }
  override visitMap(map: Nuan5JsonMapAccess): any{
    switch(map.kind){
      case TableKind.Array:
        let m = new Map<number, any>();
        let index = 0;
        while(map.nextKey()){
          index++;
          map.nextValue();
          m.set(index, map.de.deserializeAny(this));
        }
        return m;
      case TableKind.Object:
      case TableKind.NumericMap:
    }
  }
}



export function nuan5jsonDecode(json: string): any{
  const de = new Nuan5JsonDeserializer(json);
  return de.deserializeAny(new AnyVisitor());
}