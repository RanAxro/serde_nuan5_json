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
  abstract serializeSymbol(value: symbol): void;
  /* @inline */
  abstract serializeDate(value: Date): void;
  /* @inline */
  abstract serializeSeq(len: number): SerializeSeq;
  /* @inline */
  abstract serializeMap(len: number): SerializeMap;
}

export type SerializeElement<T> = (serializer: Serializer, element: T) => void;
export const SERIALIZE_ANY_ELEMENT: SerializeElement<any> = (ser, el) => ser.serializeAny(el);
export const SERIALIZE_BOOL_ELEMENT: SerializeElement<boolean> = (ser, el) => ser.serializeBool(el);
export const SERIALIZE_NUMBER_ELEMENT: SerializeElement<number> = (ser, el) => ser.serializeNumber(el);
export const SERIALIZE_BIGINT_ELEMENT: SerializeElement<bigint> = (ser, el) => ser.serializeBigint(el);
export const SERIALIZE_STRING_ELEMENT: SerializeElement<string> = (ser, el) => ser.serializeString(el);
export const SERIALIZE_NONE_ELEMENT: SerializeElement<null | undefined> = (ser, _el) => ser.serializeNone();
export const SERIALIZE_SYMBOL_ELEMENT: SerializeElement<symbol> = (ser, el) => ser.serializeSymbol(el);
export const SERIALIZE_DATE_ELEMENT: SerializeElement<Date> = (ser, el) => ser.serializeDate(el);

export abstract class SerializeSeq{
  abstract inspect(element: unknown): boolean;
  abstract serializeElement<T>(element: T, serializeElement: SerializeElement<T>): void;
  abstract end(): void;
}

export abstract class SerializeMap{
  abstract inspect(key: unknown, value: unknown): boolean;
  abstract serializeEntry<K, V>(
    key: K, serializeKey: SerializeElement<K>,
    value: V, serializeValue: SerializeElement<V>,
  ): void;
  abstract end(): void;
}
