
export enum KeyKind{
  PosInt,
  Other,
}

export abstract class Serializer{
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
  abstract serializeSeq(len: number): SerializeSeq;
  /* @inline */
  abstract serializeMap(len: number, keyKind: KeyKind): SerializeMap;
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
