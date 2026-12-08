import { err, type Result } from "../error";
import { Serializer, type Serialize } from "./ser";


function serializeDate(serialize: Serializer, value: Date): Result<void, Error>{
  if(Number.isNaN(value.getTime())){
    return serialize.serializeNone();
  }else{
    return serialize.serializeString(value.toISOString());
  }
}

function serializeRegExp(serialize: Serializer, value: RegExp): Result<void, Error>{
  const r1 = serialize.serializeMap(2);
  if(!r1.ok) return err(r1.error);
  const inspector = r1.data;

  inspect: {
    if(!inspector.inspect("source", value.source)) break inspect;
    if(!inspector.inspect("flags", value.flags)) break inspect;
  }

  const serializeMap = inspector.beginSerialize();
  const r2 = serializeMap.serializeEntry(
    "source", SERIALIZE_STRING,
    value.source, SERIALIZE_STRING,
  );
  if(!r2.ok) return err(r2.error);

  const r3 = serializeMap.serializeEntry(
    "flags", SERIALIZE_STRING,
    value.flags, SERIALIZE_STRING,
  );
  if(!r3.ok) return err(r3.error);

  return serializeMap.end();
}



export const SERIALIZE_ANY: Serialize<any> = (ser, el) => ser.serializeAny(el);
export const SERIALIZE_BOOL: Serialize<boolean> = (ser, el) => ser.serializeBool(el);
export const SERIALIZE_NUMBER: Serialize<number> = (ser, el) => ser.serializeNumber(el);
export const SERIALIZE_BIGINT: Serialize<bigint> = (ser, el) => ser.serializeBigint(el);
export const SERIALIZE_STRING: Serialize<string> = (ser, el) => ser.serializeString(el);
export const SERIALIZE_NONE: Serialize<null | undefined> = (ser, _el) => ser.serializeNone();
export const SERIALIZE_SYMBOL: Serialize<symbol> = (ser, el) => ser.serializeSymbol(el);
export const SERIALIZE_DATE: Serialize<Date> = serializeDate;
export const SERIALIZE_REGEXP: Serialize<RegExp> = serializeRegExp;

export const SERIALIZE_OPTION_BOOL: Serialize<boolean | null | undefined> = (ser, el) => el === null || el === undefined ? ser.serializeNone() : ser.serializeBool(el);
export const SERIALIZE_OPTION_NUMBER: Serialize<number | null | undefined> = (ser, el) => el === null || el === undefined ? ser.serializeNone() : ser.serializeNumber(el);
export const SERIALIZE_OPTION_BIGINT: Serialize<bigint | null | undefined> = (ser, el) => el === null || el === undefined ? ser.serializeNone() : ser.serializeBigint(el);
export const SERIALIZE_OPTION_STRING: Serialize<string | null | undefined> = (ser, el) => el === null || el === undefined ? ser.serializeNone() : ser.serializeString(el);
export const SERIALIZE_OPTION_DATE: Serialize<Date | null | undefined> = (ser, el) => el === null || el === undefined ? ser.serializeNone() : serializeDate(ser, el);
