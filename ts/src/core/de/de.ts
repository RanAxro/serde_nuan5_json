import { SerdeError, SerdeErrorCode } from "../error";


export abstract class Deserializer{
  abstract record(): DeserializerRecord;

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
    throw SerdeError.code(SerdeErrorCode.UnexpectedValue);
  }
  visitNumber(value: number): T{
    throw SerdeError.code(SerdeErrorCode.UnexpectedValue);
  }
  visitBigint(value: bigint): T{
    throw SerdeError.code(SerdeErrorCode.UnexpectedValue);
  }
  visitString(value: string): T{
    throw SerdeError.code(SerdeErrorCode.UnexpectedValue);
  }
  visitNone(): T{
    throw SerdeError.code(SerdeErrorCode.UnexpectedValue);
  }
  visitSome(de: Deserializer): T{
    throw SerdeError.code(SerdeErrorCode.UnexpectedValue);
  }
  visitSeq(seq: SeqAccess): T{
    throw SerdeError.code(SerdeErrorCode.UnexpectedValue);
  }
  visitMap(map: MapAccess): T{
    throw SerdeError.code(SerdeErrorCode.UnexpectedValue);
  }
}

export abstract class DeserializerRecord{
  abstract restore(): void;
}

export type DeserializeElement<T> = (deserializer: Deserializer) => T;

export abstract class SeqAccess{
  abstract nextElement<T>(deserializeElement: DeserializeElement<T>): T | undefined;
}

export abstract class MapAccess{
  abstract nextKey<K>(deserializeKey: DeserializeElement<K>): K | undefined;
  abstract nextValue<V>(deserializeValue: DeserializeElement<V>): V;
}
