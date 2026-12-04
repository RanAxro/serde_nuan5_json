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

export abstract class Visitor<T>{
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
  visitSome(de: Deserializer): T{
    throw Error();
  }
  visitSeq(seq: SeqAccess): T{
    throw Error();
  }
  visitMap(map: MapAccess): T{
    throw Error();
  }
}

export type DeserializeElement<T> = (deserializer: Deserializer) => T;
export const DESERIALIZE_ANY_ELEMENT: DeserializeElement<any> = (de) => de.deserializeAny(ANY_VISITOR);
export const DESERIALIZE_BOOL_ELEMENT: DeserializeElement<boolean> = (de) => de.deserializeBool(BOOL_VISITOR);
export const DESERIALIZE_NUMBER_ELEMENT: DeserializeElement<number> = (de) => de.deserializeNumber(NUMBER_VISITOR);
export const DESERIALIZE_BIGINT_ELEMENT: DeserializeElement<bigint> = (de) => de.deserializeBigint(BIGINT_VISITOR);
export const DESERIALIZE_STRING_ELEMENT: DeserializeElement<string> = (de) => de.deserializeString(STRING_VISITOR);

export abstract class SeqAccess{
  abstract nextElement<T>(deserializeElement: DeserializeElement<T>): T | undefined;
}

export abstract class MapAccess{
  abstract nextKey<K>(deserializeKey: DeserializeElement<K>): K | undefined;
  abstract nextValue<V>(deserializeValue: DeserializeElement<V>): V;
}




export class AnyVisitor extends Visitor<any>{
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
  override visitSome(de: Deserializer): any{
    return de.deserializeAny(this);
  }
  override visitSeq(seq: SeqAccess): any{
    let array = Array<any>();
    for(;;){
      const item = seq.nextElement(DESERIALIZE_ANY_ELEMENT);
      if(item === undefined) break;
      array.push(item);
    }
    return array;
  }
  override visitMap(map: MapAccess): any{
    const m: Map<any, any> = new Map();
    for(;;){
      const key = map.nextKey(DESERIALIZE_ANY_ELEMENT);
      if(key === undefined) break;
      const value = map.nextValue(DESERIALIZE_ANY_ELEMENT);
      m.set(key, value);
    }
    return m;
  }
}
export class BoolVisitor extends Visitor<boolean>{
  override visitBool(value: boolean): boolean{
    return value;
  }
}
export class NumberVisitor extends Visitor<number>{
  override visitNumber(value: number): number{
    return value;
  }
}
export class BigintVisitor extends Visitor<bigint>{
  override visitBigint(value: bigint): bigint{
    return value;
  }
}
export class StringVisitor extends Visitor<string>{
  override visitString(value: string): string{
    return value;
  }
}

export const ANY_VISITOR = new AnyVisitor();
export const BOOL_VISITOR = new BoolVisitor();
export const NUMBER_VISITOR = new NumberVisitor();
export const BIGINT_VISITOR = new BigintVisitor();
export const STRING_VISITOR = new StringVisitor();


export abstract class ValueDeserializer<T> extends Deserializer{
  protected readonly value: T;

  constructor(value: T){
    super();
    this.value = value;
  }

  abstract override deserializeAny<T>(visitor: Visitor<T>): T;
  override deserializeBool<T>(visitor: Visitor<T>): T{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeNumber<T>(visitor: Visitor<T>): T{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeBigint<T>(visitor: Visitor<T>): T{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeString<T>(visitor: Visitor<T>): T{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeOption<T>(visitor: Visitor<T>): T{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeSeq<T>(visitor: Visitor<T>): T{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeMap<T>(visitor: Visitor<T>): T{
    return this.deserializeAny<T>(visitor);
  }
}

export class BoolDeserializer extends ValueDeserializer<boolean>{
  override deserializeAny<T>(visitor: Visitor<T>): T{
    return visitor.visitBool(this.value);
  }
}
export class NumberDeserializer extends ValueDeserializer<number>{
  override deserializeAny<T>(visitor: Visitor<T>): T{
    return visitor.visitNumber(this.value);
  }
}
export class BigintDeserializer extends ValueDeserializer<bigint>{
  override deserializeAny<T>(visitor: Visitor<T>): T{
    return visitor.visitBigint(this.value);
  }
}
export class StringDeserializer extends ValueDeserializer<string>{
  override deserializeAny<T>(visitor: Visitor<T>): T{
    return visitor.visitString(this.value);
  }
}
