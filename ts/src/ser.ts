import { getType } from "./utils/get_type";
import { SerDeError, SerDeErrorCode } from "./error";
import { SERIALIZE_ANY_ELEMENT, SERIALIZE_NONE_ELEMENT, SerializeMap, SerializeSeq, Serializer, type SerializeElement } from "./ser_base";


export enum NumericMapFeature{
  None,
  OnlySparseArray,
  All,
}

export class Nuan5JsonSerializer extends Serializer{
  output: string;
  readonly numericMapFeature: NumericMapFeature;
  readonly sparseThreshold: number;
  readonly formatter: Formatter;

  constructor(
    formatter: Formatter,
    numericMapFeature: NumericMapFeature = NumericMapFeature.OnlySparseArray,
    sparseThreshold: number = 10,
  ){
    super();
    this.output = "";
    this.numericMapFeature = numericMapFeature;
    this.sparseThreshold = sparseThreshold;
    this.formatter = formatter;
  }

  /* @inline */
  serializeAnyBool(value: boolean): void{
    this.serializeBool(value);
  }
  /* @inline */
  serializeAnyNumber(value: number): void{
    this.serializeNumber(value);
  }
  /* @inline */
  serializeAnyBigint(value: bigint): void{
    this.serializeBigint(value);
  }
  /* @inline */
  serializeAnyString(value: string): void{
    this.serializeString(value);
  }
  /* @inline */
  serializeAnyNone(): void{
    this.serializeNone();
  }
  /* @inline */
  serializeAnySymbol(value: symbol): void{
    this.serializeSymbol(value);
  }
  /* @inline */
  serializeAnyDate(value: Date): void{
    this.serializeDate(value);
  }
  /* @inline */
  serializeAnyArray(value: Array<any>): void{
    const serializeSeq = this.serializeSeq(value.length);
    for(let i = 0; i < value.length; i++){
      serializeSeq.serializeElement(value[i], SERIALIZE_ANY_ELEMENT);
    }
    serializeSeq.end();
  }
  /* @inline */
  serializeAnySet(value: Set<any>): void{
    const serializeSeq = this.serializeSeq(value.size);
    for(const item of value){
      serializeSeq.serializeElement(item, SERIALIZE_ANY_ELEMENT);
    }
    serializeSeq.end();
  }
  /* @inline */
  serializeAnyMap(value: Map<any, any>): void{
    const serializeMap = this.serializeMap(value.size);
    for(const entry of value){
      if(!serializeMap.inspect(entry[0], entry[1])) break;
    }
    for(const entry of value){
      serializeMap.serializeEntry(
        entry[0], SERIALIZE_ANY_ELEMENT,
        entry[1], SERIALIZE_ANY_ELEMENT,
      );
    }
    serializeMap.end();
  }
  /* @inline */
  serializeAnyObject(value: object): void{
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record);
    const len = keys.length;
    const serializeMap = this.serializeMap(len);
    for(let i = 0; i < len; i++){
      const key = keys[i]!;
      serializeMap.serializeEntry(
        key, SERIALIZE_ANY_ELEMENT,
        record[key], SERIALIZE_ANY_ELEMENT,
      );
    }
    serializeMap.end();
  }

  override serializeAny(value: any): void{
    if(value === null || value === undefined){
      return this.serializeAnyNone();
    }

    const typeofValue = typeof value;
    if(typeofValue === "boolean"){
      return this.serializeAnyBool(value);
    }
    if(typeofValue === "number"){
      return this.serializeAnyNumber(value);
    }
    if(typeofValue === "bigint"){
      return this.serializeAnyBigint(value);
    }
    if(typeofValue === "string"){
      return this.serializeAnyString(value);
    }
    if(Array.isArray(value)){
      return this.serializeAnyArray(value);
    }

    const getTypeValue = getType(value);
    if(getTypeValue === "set"){
      return this.serializeAnySet(value);
    }
    if(getTypeValue === "map"){
      return this.serializeAnyMap(value);
    }
    return this.serializeAnyObject(value);
  }
  /* @inline */
  override serializeBool(value: boolean): void{
    this.output = this.formatter.writeBool(this.output, value);
  }
  /* @inline */
  override serializeNumber(value: number): void{
    if(Number.isFinite(value)){
      this.output = this.formatter.writeNumber(this.output, value);
    }else{
      this.output = this.formatter.writeNull(this.output);
    }
  }
  /* @inline */
  override serializeBigint(value: bigint): void{
    this.output = this.formatter.writeBigint(this.output, value);
  }
  /* @inline */
  override serializeString(value: string): void{
    this.output = formatEscapedStr(this.output, this.formatter, value);
  }
  /* @inline */
  override serializeNone(): void{
    this.output = this.formatter.writeNull(this.output);
  }
  /* @inline */
  override serializeSymbol(_value: symbol): void{
    this.output = this.formatter.writeNull(this.output);
  }
  /* @inline */
  override serializeDate(value: Date): void{
    if(Number.isNaN(value.getTime())){
      this.output = this.formatter.writeNull(this.output);
    }else{
      this.output = this.formatter.writeString(this.output, value.toISOString());
    }
  }
  /* @inline */
  override serializeSeq(len: number): SerializeSeq{
    this.output = this.formatter.beginArray(this.output, len);
    return new Nuan5JsonSerializeSeq(this, len);
  }
  /* @inline */
  override serializeMap(len: number): SerializeMap{
    return new Nuan5JsonSerializeMap(this, len);
  }
}

export enum MapKind{
  Object,
  NumericMap,
}

enum State{
  First,
  Rest,
}

class Nuan5JsonSerializeSeq extends SerializeSeq{
  readonly ser: Nuan5JsonSerializer;
  protected state: State;
  readonly len: number;

  constructor(ser: Nuan5JsonSerializer, len: number){
    super();
    this.ser = ser;
    this.state = State.First;
    this.len = len;
  }

  override inspect(_element: unknown): boolean{
    return false;
  }

  override serializeElement<T>(element: T, serializeElement: SerializeElement<T>): void{
    this.ser.output = this.ser.formatter.beginArrayValue(this.ser.output, this.state == State.First);
    serializeElement(this.ser, element);
    this.ser.output = this.ser.formatter.endArrayValue(this.ser.output);
    this.state = State.Rest;
  }

  override end(): void{
    this.ser.output = this.ser.formatter.endArray(this.ser.output, this.len);
  }
}

class Nuan5JsonSerializeMap extends SerializeMap{
  readonly ser: Nuan5JsonSerializer;
  protected state: State;
  readonly len: number;
  protected mapKind = MapKind.Object;
  protected toSeq = false;
  protected max = 0;
  protected asSeq: any[] | undefined;
  protected asSeqSerialize: SerializeElement<any>[] | undefined;
  protected onceInspected: boolean = false;

  constructor(ser: Nuan5JsonSerializer, len: number){
    super();
    this.ser = ser;
    this.state = State.First;
    this.len = len;
  }

  override inspect(key: unknown, value: unknown): boolean{
    if(!this.onceInspected){
      this.mapKind = MapKind.NumericMap;
      this.toSeq = true;
      this.onceInspected = true;
    }

    switch(this.ser.numericMapFeature){
      case NumericMapFeature.None:
        this.mapKind = MapKind.Object;
        this.toSeq = false;
        return false;
      case NumericMapFeature.OnlySparseArray:
        if(typeof key === "number" && Number.isInteger(key) && key > 0){
          if(this.toSeq && key > this.ser.sparseThreshold) this.toSeq = false;
          if(key > this.max) this.max = key;
          return true;
        }
        this.toSeq = false;
        this.mapKind = MapKind.Object;
        return false;
      case NumericMapFeature.All:
        if(typeof key === "number" && Number.isInteger(key) && key > 0){
          if(this.toSeq && key > this.ser.sparseThreshold) this.toSeq = false;
          if(key > this.max) this.max = key;
          return true;
        }
        this.toSeq = false;
        if(Number.isFinite(key)) return true;
        this.mapKind = MapKind.Object;
        return false;
    }
  }

  override serializeEntry<K, V>(
    key: K, serializeKey: SerializeElement<K>,
    value: V, serializeValue: SerializeElement<V>,
  ): void{
    if(this.toSeq){
      if(this.asSeq === undefined || this.asSeqSerialize === undefined){
        this.asSeq = new Array(this.max);
        this.asSeqSerialize = new Array(this.max);
      }
      this.asSeq[key as number - 1] = value;
      this.asSeqSerialize[key as number - 1] = serializeValue;
      return;
    }
    
    switch(this.mapKind){
      case MapKind.Object:
        if(this.state === State.First) this.ser.output = this.ser.formatter.beginObject(this.ser.output);

        this.ser.output = this.ser.formatter.beginObjectKey(this.ser.output, this.state == State.First);
        serializeKey(new MapKeySerializer(this.ser), key);
        this.ser.output = this.ser.formatter.endObjectKey(this.ser.output);

        this.ser.output = this.ser.formatter.beginObjectValue(this.ser.output);
        serializeValue(this.ser, value);
        this.ser.output = this.ser.formatter.endObjectValue(this.ser.output);

        this.state = State.Rest;
        break;
      case MapKind.NumericMap:
        if(this.state === State.First) this.ser.output = this.ser.formatter.beginNumericMap(this.ser.output, this.len);
        else this.ser.output = this.ser.formatter.endNumericMapValue(this.ser.output);

        this.ser.output = this.ser.formatter.beginNumericMapKey(this.ser.output, this.state == State.First);
        serializeKey(new NumericMapKeySerializer(this.ser), key);
        this.ser.output = this.ser.formatter.endNumericMapKey(this.ser.output);

        this.ser.output = this.ser.formatter.beginNumericMapValue(this.ser.output);
        serializeValue(this.ser, value);
        this.ser.output = this.ser.formatter.endNumericMapValue(this.ser.output);

        this.state = State.Rest;
        break;
    }
  }

  serializeAsSeq(): void{
    const serializeSeq = this.ser.serializeSeq(this.max);
    for(let i = 0; i < this.max; i++){
      const value = this.asSeq?.[i];
      const serialize = this.asSeqSerialize?.[i];
      if(serialize === undefined){
        serializeSeq.serializeElement(null, SERIALIZE_NONE_ELEMENT);
      }else{
        serializeSeq.serializeElement(value, serialize);
      }
    }
    serializeSeq.end();
  }

  override end(): void{
    if(this.toSeq) return this.serializeAsSeq();

    switch(this.mapKind){
      case MapKind.Object:
        this.ser.output = this.ser.formatter.endObject(this.ser.output);
        break;
      case MapKind.NumericMap:
        this.ser.output = this.ser.formatter.endNumericMap(this.ser.output, this.len);
        break;
    }
  }
}

class MapKeySerializer extends Serializer{
  readonly ser: Nuan5JsonSerializer;

  constructor(ser: Nuan5JsonSerializer){
    super();
    this.ser = ser;
  }

  /* @inline */
  override serializeAny(value: any): void{
    if(Number.isFinite(value)){
      this.serializeNumber(value);
    }else if(typeof value === "bigint"){
      this.serializeBigint(value);
    }else if(typeof value === "string"){
      this.serializeString(value);
    }else{
      throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
    }
  }
  /* @inline */
  override serializeBool(_value: boolean): void{
    throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
  }
  /* @inline */
  override serializeNumber(value: number): void{
    if(Number.isFinite(value)){
      this.ser.serializeString(value + "");
    }else{
      throw SerDeError.code(SerDeErrorCode.KeyMustBeFinite);
    }
  }
  /* @inline */
  override serializeBigint(value: bigint): void{
    this.ser.serializeString(value.toString());
  }
  /* @inline */
  override serializeString(value: string): void{
    this.ser.serializeString(value);
  }
  /* @inline */
  override serializeNone(): void{
    throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
  }
  /* @inline */
  override serializeSymbol(_value: symbol): void{
    throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
  }
  /* @inline */
  override serializeDate(value: Date): void{
    this.ser.serializeDate(value);
  }
  /* @inline */
  override serializeSeq(_len: number): SerializeSeq{
    throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
  }
  /* @inline */
  override serializeMap(_len: number): SerializeMap{
    throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
  }
}

class NumericMapKeySerializer extends Serializer{
  readonly ser: Nuan5JsonSerializer;

  constructor(ser: Nuan5JsonSerializer){
    super();
    this.ser = ser;
  }

  /* @inline */
  override serializeAny(value: any): void{
    if(Number.isFinite(value)){
      this.serializeNumber(value);
    }else if(typeof value === "bigint"){
      this.serializeBigint(value);
    }else{
      throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
    }
  }
  /* @inline */
  override serializeBool(_value: boolean): void{
    throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
  }
  /* @inline */
  override serializeNumber(value: number): void{
    if(Number.isFinite(value)){
      this.ser.serializeNumber(value);
    }else{
      throw SerDeError.code(SerDeErrorCode.KeyMustBeFinite);
    }
  }
  /* @inline */
  override serializeBigint(value: bigint): void{
    this.ser.serializeBigint(value);
  }
  /* @inline */
  override serializeString(_value: string): void{
    throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
  }
  /* @inline */
  override serializeNone(): void{
    throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
  }
  /* @inline */
  override serializeSymbol(_value: symbol): void{
    throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
  }
  /* @inline */
  override serializeDate(_value: Date): void{
    throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
  }
  /* @inline */
  override serializeSeq(_len: number): SerializeSeq{
    throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
  }
  /* @inline */
  override serializeMap(_len: number): SerializeMap{
    throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
  }
}



enum CharEscapeKind{
  Quote = "Quote",
  ReverseSolidus = "ReverseSolidus",
  Solidus = "Solidus",
  Backspace = "Backspace",
  FormFeed = "FormFeed",
  LineFeed = "LineFeed",
  CarriageReturn = "CarriageReturn",
  Tab = "Tab",
  AsciiControl = "AsciiControl",
}

type CHARESCAPE =
  | { kind: CharEscapeKind.Quote }
  | { kind: CharEscapeKind.ReverseSolidus }
  | { kind: CharEscapeKind.Solidus }
  | { kind: CharEscapeKind.Backspace }
  | { kind: CharEscapeKind.FormFeed }
  | { kind: CharEscapeKind.LineFeed }
  | { kind: CharEscapeKind.CarriageReturn }
  | { kind: CharEscapeKind.Tab }
  | { kind: CharEscapeKind.AsciiControl; char: string };

const CHARESCAPE = {
  Quote: { kind: CharEscapeKind.Quote },
  ReverseSolidus: { kind: CharEscapeKind.ReverseSolidus },
  Solidus: { kind: CharEscapeKind.Solidus },
  Backspace: { kind: CharEscapeKind.Backspace },
  FormFeed: { kind: CharEscapeKind.FormFeed },
  LineFeed: { kind: CharEscapeKind.LineFeed },
  CarriageReturn: { kind: CharEscapeKind.CarriageReturn },
  Tab: { kind: CharEscapeKind.Tab },
  AsciiControl: (char: string): CHARESCAPE => ({
    kind: CharEscapeKind.AsciiControl,
    char,
  }),
} satisfies Record<string, CHARESCAPE | ((char: string) => CHARESCAPE)>;

const CHAR_ESCAPE_TABLE: Array<CHARESCAPE | undefined> = new Array(128);
for(let code = 0; code < 0x20; code++){
  CHAR_ESCAPE_TABLE[code] = CHARESCAPE.AsciiControl(String.fromCharCode(code));
}
CHAR_ESCAPE_TABLE[0x08] = CHARESCAPE.Backspace;
CHAR_ESCAPE_TABLE[0x09] = CHARESCAPE.Tab;
CHAR_ESCAPE_TABLE[0x0A] = CHARESCAPE.LineFeed;
CHAR_ESCAPE_TABLE[0x0C] = CHARESCAPE.FormFeed;
CHAR_ESCAPE_TABLE[0x0D] = CHARESCAPE.CarriageReturn;
CHAR_ESCAPE_TABLE[0x22] = CHARESCAPE.Quote;
CHAR_ESCAPE_TABLE[0x5C] = CHARESCAPE.ReverseSolidus;
const CHAR_TO_ESCAPE = /["\\\u0000-\u001f]/;



export abstract class Formatter{
  /* @inline */
  writeNull(buf: string): string{
    return buf + "null";
  }
  /* @inline */
  writeBool(buf: string, value: boolean): string{
    return buf + (value ? "true" : "false");
  }
  /* @inline */
  writeNumber(buf: string, value: number): string{
    return buf + value;
  }
  /* @inline */
  writeBigint(buf: string, value: bigint): string{
    return buf + value.toString(10);
  }
  /* @inline */
  writeNumberStr(buf: string, value: string): string{
    return buf + value;
  }
  /* @inline */
  beginString(buf: string): string{
    return buf + '"';
  }
  /* @inline */
  endString(buf: string): string{
    return buf + '"';
  }
  /* @inline */
  writeStringFragment(buf: string, fragment: string): string{
    return buf + fragment;
  }
  /* @inline */
  writeString(buf: string, value: string): string{
    return formatEscapedStr(buf, this, value);
  }
  /* @inline */
  writeCharEscape(buf: string, charEscape: CHARESCAPE): string{
    switch(charEscape.kind){
      case CharEscapeKind.Quote:
        return buf + '\\"';
      case CharEscapeKind.ReverseSolidus:
        return buf + "\\\\";
      case CharEscapeKind.Solidus:
        return buf + "\\/";
      case CharEscapeKind.Backspace:
        return buf + "\\b";
      case CharEscapeKind.FormFeed:
        return buf + "\\f";
      case CharEscapeKind.LineFeed:
        return buf + "\\n";
      case CharEscapeKind.CarriageReturn:
        return buf + "\\r";
      case CharEscapeKind.Tab:
        return buf + "\\t";
      case CharEscapeKind.AsciiControl:
        return buf + "\\u" + charEscape.char.charCodeAt(0).toString(16).padStart(4, "0");
    }
  }
  /* @inline */
  beginArray(buf: string, len: number): string{
    return buf + (len === 0 ? "{" : "[");
  }
  /* @inline */
  endArray(buf: string, len: number): string{
    return buf + (len === 0 ? "}" : "]");
  }
  /* @inline */
  beginArrayValue(buf: string, first: boolean): string{
    return first ? buf : buf + ",";
  }
  /* @inline */
  endArrayValue(buf: string): string{
    return buf;
  }
  /* @inline */
  beginObject(buf: string): string{
    return buf + "{";
  }
  /* @inline */
  endObject(buf: string): string{
    return buf + "}";
  }
  /* @inline */
  beginObjectKey(buf: string, first: boolean): string{
    return first ? buf : buf + ",";
  }
  /* @inline */
  endObjectKey(buf: string): string{
    return buf;
  }
  /* @inline */
  beginObjectValue(buf: string): string{
    return buf + ":";
  }
  /* @inline */
  endObjectValue(buf: string): string{
    return buf;
  }
  /* @inline */
  beginNumericMap(buf: string, len: number): string{
    return buf + (len === 0 ? "{" : "[:");
  }
  /* @inline */
  endNumericMap(buf: string, len: number): string{
    return buf + (len === 0 ? "}" : "]");
  }
  /* @inline */
  beginNumericMapKey(buf: string, first: boolean): string{
    return first ? buf : buf + ",";
  }
  /* @inline */
  endNumericMapKey(buf: string): string{
    return buf;
  }
  /* @inline */
  beginNumericMapValue(buf: string): string{
    return buf + ":";
  }
  /* @inline */
  endNumericMapValue(buf: string): string{
    return buf;
  }
  /* @inline */
  writeRawFragment(buf: string, fragment: string): string{
    return buf + fragment;
  }
}

function formatEscapedStr(buf: string, formatter: Formatter, value: string): string{
  buf = formatter.beginString(buf);

  let fragmentStart = 0;
  const firstEscape = value.search(CHAR_TO_ESCAPE);
  for(let i = firstEscape; i >= 0 && i < value.length; i++){
    const code = value.charCodeAt(i);
    if(code >= CHAR_ESCAPE_TABLE.length) continue;

    const escape = CHAR_ESCAPE_TABLE[code];
    if(escape === undefined) continue;

    if(fragmentStart < i){
      buf = formatter.writeStringFragment(buf, value.slice(fragmentStart, i));
    }
    buf = formatter.writeCharEscape(buf, escape);
    fragmentStart = i + 1;
  }

  if(fragmentStart < value.length){
    buf = formatter.writeStringFragment(buf, value.slice(fragmentStart));
  }
  return formatter.endString(buf);
}

export class CompactFormatter extends Formatter{

}

export class PrettyFormatter extends Formatter{
  protected currentIndent: number;
  protected hasValue: boolean;
  protected indent: string;

  constructor(indent: string = "  "){
    super();
    this.currentIndent = 0;
    this.hasValue = false;
    this.indent = indent;
  }

  /* @inline */
  private writeIndent(buf: string): string{
    let depth = this.currentIndent;
    while(depth-- > 0){
      buf += this.indent;
    }
    return buf;
  }

  /* @inline */
  override beginArray(buf: string): string{
    this.currentIndent += 1;
    this.hasValue = false;
    return buf + "[";
  }
  /* @inline */
  override endArray(buf: string): string{
    this.currentIndent -= 1;
    if(this.hasValue){
      buf += "\n";
      buf = this.writeIndent(buf);
    }
    return buf + "]";
  }
  /* @inline */
  override beginArrayValue(buf: string, first: boolean): string{
    buf += (first ? "\n" : ",\n");
    return this.writeIndent(buf);
  }
  /* @inline */
  override endArrayValue(buf: string): string{
    this.hasValue = true;
    return buf;
  }
  /* @inline */
  override beginObject(buf: string): string{
    this.currentIndent += 1;
    this.hasValue = false;
    return buf + "{";
  }
  /* @inline */
  override endObject(buf: string): string{
    this.currentIndent -= 1;
    if(this.hasValue){
      buf += "\n";
      buf = this.writeIndent(buf);
    }
    return buf + "}";
  }
  /* @inline */
  override beginObjectKey(buf: string, first: boolean): string{
    buf += (first ? "\n" : ",\n");
    return this.writeIndent(buf);
  }
  /* @inline */
  override beginObjectValue(buf: string): string{
    return buf + ": ";
  }
  /* @inline */
  override endObjectValue(buf: string): string{
    this.hasValue = true;
    return buf;
  }
  /* @inline */
  override beginNumericMap(buf: string): string{
    this.currentIndent += 1;
    this.hasValue = false;
    return buf + "[:";
  }
  /* @inline */
  override endNumericMap(buf: string): string{
    this.currentIndent -= 1;
    if(this.hasValue){
      buf += "\n";
      buf = this.writeIndent(buf);
    }
    return buf + "]";
  }
  /* @inline */
  override beginNumericMapKey(buf: string, first: boolean): string{
    buf += (first ? "\n" : ",\n");
    return this.writeIndent(buf);
  }
  /* @inline */
  override beginNumericMapValue(buf: string): string{
    return buf + ": ";
  }
  /* @inline */
  override endNumericMapValue(buf: string): string{
    this.hasValue = true;
    return buf;
  }
}
