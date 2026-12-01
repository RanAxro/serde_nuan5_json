
export enum KeyKind{
  PosInt,
  Other,
}

export abstract class Serializer{
  abstract serializeAny(value: any): void;
  abstract serializeBool(value: boolean): void;
  abstract serializeNumber(value: number): void;
  abstract serializeBigint(value: bigint): void;
  abstract serializeString(value: string): void;
  abstract serializeNone(): void;
  abstract serializeSeq(len: number): SerializeSeq;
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
