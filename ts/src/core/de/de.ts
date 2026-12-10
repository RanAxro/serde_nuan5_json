import { SerdeError, SerdeErrorCode, type Result, err } from "../error";


export abstract class Deserializer{
  abstract record(): DeserializerRecord;

  abstract ignoreValue(): Result<void, Error>;

  abstract deserializeAny<T>(visitor: Visitor<T>): Result<T, Error>;
  abstract deserializeBool<T>(visitor: Visitor<T>): Result<T, Error>;
  abstract deserializeNumber<T>(visitor: Visitor<T>): Result<T, Error>;
  abstract deserializeBigint<T>(visitor: Visitor<T>): Result<T, Error>;
  abstract deserializeString<T>(visitor: Visitor<T>): Result<T, Error>;
  abstract deserializeOption<T>(visitor: Visitor<T>): Result<T, Error>;
  abstract deserializeSeq<T>(visitor: Visitor<T>): Result<T, Error>;
  abstract deserializeMap<T>(visitor: Visitor<T>): Result<T, Error>;
}

export abstract class Visitor<T>{
  visitBool(value: boolean): Result<T, Error>{
    return err(SerdeError.code(SerdeErrorCode.UnexpectedValue));
  }
  visitNumber(value: number): Result<T, Error>{
    return err(SerdeError.code(SerdeErrorCode.UnexpectedValue));
  }
  visitBigint(value: bigint): Result<T, Error>{
    return err(SerdeError.code(SerdeErrorCode.UnexpectedValue));
  }
  visitString(value: string): Result<T, Error>{
    return err(SerdeError.code(SerdeErrorCode.UnexpectedValue));
  }
  visitNone(): Result<T, Error>{
    return err(SerdeError.code(SerdeErrorCode.UnexpectedValue));
  }
  visitSome(de: Deserializer): Result<T, Error>{
    return err(SerdeError.code(SerdeErrorCode.UnexpectedValue));
  }
  visitSeq(seq: SeqAccess): Result<T, Error>{
    return err(SerdeError.code(SerdeErrorCode.UnexpectedValue));
  }
  visitMap(map: MapAccess): Result<T, Error>{
    return err(SerdeError.code(SerdeErrorCode.UnexpectedValue));
  }
}

export abstract class DeserializerRecord{
  abstract restore(): void;
}

export type Deserialize<T> = (deserializer: Deserializer) => Result<T, Error>;

export type NextElement<T> = { hasElement: false } | { hasElement: true, element: T };

export function noElement<T>(): NextElement<T>{
  return { hasElement: false };
} 
export function element<T>(element: T): NextElement<T>{
  return { hasElement: true, element: element };
} 

export abstract class SeqAccess{
  abstract nextElement<T>(deserializeElement: Deserialize<T>): Result<NextElement<T>, Error>;
}

export abstract class MapAccess{
  abstract nextKey<K>(deserializeKey: Deserialize<K>): Result<NextElement<K>, Error>;
  abstract nextValue<V>(deserializeValue: Deserialize<V>): Result<V, Error>;
}
