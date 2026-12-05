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

export abstract class SeqAccess{
  abstract nextElement<T>(deserializeElement: DeserializeElement<T>): T | undefined;
}

export abstract class MapAccess{
  abstract nextKey<K>(deserializeKey: DeserializeElement<K>): K | undefined;
  abstract nextValue<V>(deserializeValue: DeserializeElement<V>): V;
}
