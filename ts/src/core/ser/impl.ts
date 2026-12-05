import { Serializer, type SerializeElement } from "./ser";


function serializeDate(serialize: Serializer, value: Date){
  if(Number.isNaN(value.getTime())){
    serialize.serializeNone();
  }else{
    serialize.serializeString(value.toISOString());
  }
}

function serializeRegExp(serialize: Serializer, value: RegExp){
  const serializeMap = serialize.serializeMap(2);
  inspect: {
    if(!serializeMap.inspect("source", value.source)) break inspect;
    if(!serializeMap.inspect("flags", value.flags)) break inspect;
  }
  serializeMap.serializeEntry(
    "source", SERIALIZE_STRING_ELEMENT,
    value.source, SERIALIZE_STRING_ELEMENT,
  );
  serializeMap.serializeEntry(
    "source", SERIALIZE_STRING_ELEMENT,
    value.source, SERIALIZE_STRING_ELEMENT,
  );
  serializeMap.end();
}



export const SERIALIZE_ANY_ELEMENT: SerializeElement<any> = (ser, el) => ser.serializeAny(el);
export const SERIALIZE_BOOL_ELEMENT: SerializeElement<boolean> = (ser, el) => ser.serializeBool(el);
export const SERIALIZE_NUMBER_ELEMENT: SerializeElement<number> = (ser, el) => ser.serializeNumber(el);
export const SERIALIZE_BIGINT_ELEMENT: SerializeElement<bigint> = (ser, el) => ser.serializeBigint(el);
export const SERIALIZE_STRING_ELEMENT: SerializeElement<string> = (ser, el) => ser.serializeString(el);
export const SERIALIZE_NONE_ELEMENT: SerializeElement<null | undefined> = (ser, _el) => ser.serializeNone();
export const SERIALIZE_SYMBOL_ELEMENT: SerializeElement<symbol> = (ser, el) => ser.serializeSymbol(el);
export const SERIALIZE_DATE_ELEMENT: SerializeElement<Date> = serializeDate;
export const SERIALIZE_REGEXP_ELEMENT: SerializeElement<RegExp> = serializeRegExp;

export const SERIALIZE_OPTION_BOOL_ELEMENT: SerializeElement<boolean | null | undefined> = (ser, el) => el === null || el === undefined ? ser.serializeNone() : ser.serializeBool(el);
export const SERIALIZE_OPTION_NUMBER_ELEMENT: SerializeElement<number | null | undefined> = (ser, el) => el === null || el === undefined ? ser.serializeNone() : ser.serializeNumber(el);
export const SERIALIZE_OPTION_BIGINT_ELEMENT: SerializeElement<bigint | null | undefined> = (ser, el) => el === null || el === undefined ? ser.serializeNone() : ser.serializeBigint(el);
export const SERIALIZE_OPTION_STRING_ELEMENT: SerializeElement<string | null | undefined> = (ser, el) => el === null || el === undefined ? ser.serializeNone() : ser.serializeString(el);
export const SERIALIZE_OPTION_DATE_ELEMENT: SerializeElement<Date | null | undefined> = (ser, el) => el === null || el === undefined ? ser.serializeNone() : serializeDate(ser, el);
