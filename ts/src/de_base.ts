

export abstract class Deserializer{
  abstract deserializeAny<T>(visitor: Visitor<T>): T;
  abstract deserializeBool<T>(visitor: Visitor<T>): T;
  abstract deserializeNumber<T>(visitor: Visitor<T>): T;
  abstract deserializeBigint<T>(visitor: Visitor<T>): T;
  abstract deserializeString<T>(visitor: Visitor<T>): T;
  abstract deserializeOption<T>(visitor: Visitor<T>): T;
  abstract deserializeSeq<T>(visitor: Visitor<T>): T;
  abstract deserializeMap<T>(visitor: Visitor<T>): T;
}

export abstract class Visitor<T, D extends Deserializer = Deserializer>{
  visitBool(value: boolean): T{
    throw Error();
  }
  visitNumber(value: number): T{
    throw Error();
  }
  visitBigint(value: bigint): T{
    throw Error();
  }
  visitString(value: string): T{
    throw Error();
  }
  visitNone(): T{
    throw Error();
  }
  visitSome(de: D): T{
    throw Error();
  }
  visitSeq(seq: SeqAccess<D>): T{
    throw Error();
  }
  visitMap(map: MapAccess<D>): T{
    throw Error();
  }
}

export abstract class SeqAccess<D extends Deserializer>{
  de: D;

  constructor(de: D){
    this.de = de;
  }

  abstract next(): boolean;
}

export abstract class MapAccess<D extends Deserializer>{
  de: D;

  constructor(de: D){
    this.de = de;
  }

  abstract nextKey(): boolean;
  abstract nextValue(): void;
}

export class BoolVisitor<D extends Deserializer = Deserializer> extends Visitor<boolean, D>{
  override visitBool(value: boolean): boolean{
    return value;
  }
}
export class NumberVisitor<D extends Deserializer = Deserializer> extends Visitor<number, D>{
  override visitNumber(value: number): number{
    return value;
  }
}
export class BigintVisitor<D extends Deserializer = Deserializer> extends Visitor<bigint, D>{
  override visitBigint(value: bigint): bigint{
    return value;
  }
}
export class StringVisitor<D extends Deserializer = Deserializer> extends Visitor<string, D>{
  override visitString(value: string): string{
    return value;
  }
}

export const BOOL_VISITOR = new BoolVisitor();
export const NUMBER_VISITOR = new NumberVisitor();
export const BIGINT_VISITOR = new BigintVisitor();
export const STRING_VISITOR = new StringVisitor();
