export abstract class Serializer<S = undefined, M = undefined>{
  abstract serializeAny(value: any): void;
  /* @inline */
  abstract serializeBool(value: boolean): void;
  /* @inline */
  abstract serializeNumber(value: number): void;
  /* @inline */
  abstract serializeBigint(value: bigint): void;
  /* @inline */
  abstract serializeString(value: string): void;
  /* @inline */
  abstract serializeNone(): void;
  /* @inline */
  abstract serializeSeq(len: number, context: S): SerializeSeq;
  /* @inline */
  abstract serializeMap(len: number, context: M): SerializeMap;
}

export abstract class SerializeSeq{
  abstract serializeElement(value: any): void;
  abstract end(): void;
}

export abstract class SerializeMap{
  abstract serializeKey(key: any): void;
  abstract serializeValue(value: any): void;
  abstract serializeEntry(key: any, value: any): void;
  abstract end(): void;
}
