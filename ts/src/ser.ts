import { assert } from "./utils/assert";
import { getType } from "./utils/get_type";
import { SerDeError, SerDeErrorCode } from "./error";
import { SerializeMap, SerializeSeq, Serializer } from "./ser_base";


export enum NumericMapFeature{
  None,
  OnlySparseArray,
  All,
}

export class Nuan5JsonSerializer extends Serializer{
  output: string;
  numericMapFeature: NumericMapFeature;
  sparseThreshold: number;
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
    if(Number.isFinite(value)){
      this.serializeNumber(value);
    }else{
      this.serializeNone();
    }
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
  serializeAnyArray(value: Array<any>): void{
    const serializeSeq = this.serializeSeq(value.length);
    for(let i = 0; i < value.length; i++){
      serializeSeq.serializeElement((ser) => ser.serializeAny(value[i]));
    }
    serializeSeq.end();
  }
  /* @inline */
  serializeAnySet(value: Set<any>): void{
    const serializeSeq = this.serializeSeq(value.size);
    for(const item of value){
      serializeSeq.serializeElement((ser => ser.serializeAny(item)));
    }
    serializeSeq.end();
  }
  serializeAnyMap(value: Map<any, any>): void{
    let keyKind = MapKind.NumericMap;
    let toSeq = true;
    let max = 0;
    switch(this.numericMapFeature){
      case NumericMapFeature.None:
        keyKind = MapKind.Object;
        toSeq = false;
        break;
      case NumericMapFeature.OnlySparseArray:
        for(const key of value.keys()){
          if(Number.isInteger(key) && key > 0){
            if(toSeq && key > this.sparseThreshold) toSeq = false;
            if(key > max) max = key;
            continue;
          }
          toSeq = false;
          keyKind = MapKind.Object;
          break;
        }
        break;
      case NumericMapFeature.All:
        for(const key of value.keys()){
          if(Number.isInteger(key) && key > 0){
            if(toSeq && key > this.sparseThreshold) toSeq = false;
            if(key > max) max = key;
            continue;
          }
          toSeq = false;
          if(Number.isFinite(key)) continue;
          keyKind = MapKind.Object;
          break;
        }
        break;
    }

    if(toSeq){
      const serializeSeq = this.serializeSeq(max);
      for(let i = 0; i < max; i++){
        serializeSeq.serializeElement((ser) => ser.serializeAny(value.get(i + 1)));
      }
      serializeSeq.end();
    }else{
      const serializeMap = this.serializeMap(value.size, keyKind);
      for(const entry of value){
        serializeMap.serializeEntry((ser) => ser.serializeAny(entry[0]), (ser) => ser.serializeAny(entry[1]));
      }
      serializeMap.end();
    }
  }
  /* @inline */
  serializeAnyMapAsObject(value: Map<any, any>){
    const serializeMap = this.serializeMap(value.size, MapKind.Object);
    for(const entry of value){
      serializeMap.serializeEntry((ser) => ser.serializeAny(entry[0]), (ser) => ser.serializeAny(entry[1]));
    }
    serializeMap.end();
  }
  /* @inline */
  serializeAnyObject(value: object): void{
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record);
    const len = keys.length;
    const serializeMap = this.serializeMap(len, MapKind.Object);
    for(let i = 0; i < len; i++){
      const key = keys[i]!;
      serializeMap.serializeEntry((ser) => ser.serializeAny(key), (ser) => ser.serializeAny(record[key]));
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
    this.output = this.formatter.writeNumber(this.output, value);
  }
  /* @inline */
  override serializeBigint(value: bigint): void{
    this.output = this.formatter.writeBigint(this.output, value);
  }
  /* @inline */
  override serializeString(value: string): void{
    this.output = this.formatter.writeString(this.output, value);
  }
  /* @inline */
  override serializeNone(): void{
    this.output = this.formatter.writeNull(this.output);
  }
  /* @inline */
  override serializeSeq(len: number): SerializeSeq{
    this.output = this.formatter.beginArray(this.output, len);
    return new Nuan5JsonSerializeSeq(this, len);
  }
  /* @inline */
  override serializeMap(len: number, mapKind?: MapKind): SerializeMap{
    assert(mapKind !== undefined, "Missing MapKind");
    switch(mapKind){
      case MapKind.NumericMap:
        this.output = this.formatter.beginNumericMap(this.output, len);
        break;
      case MapKind.Object:
        this.output = this.formatter.beginObject(this.output);
        break;
    }
    return new Nuan5JsonSerializeMap(this, len, mapKind);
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

  override serializeElement(serializeElement: (serializer: Serializer) => void): void{
    this.ser.output = this.ser.formatter.beginArrayValue(this.ser.output, this.state == State.First);
    serializeElement(this.ser);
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
  readonly mapKind: MapKind;

  constructor(ser: Nuan5JsonSerializer, len: number, mapKind: MapKind){
    super();
    this.ser = ser;
    this.state = State.First;
    this.len = len;
    this.mapKind = mapKind;
  }

  override serializeKey(serializeKey: (serializer: Serializer) => void): void{
    switch(this.mapKind){
      case MapKind.NumericMap:
        this.ser.output = this.ser.formatter.beginNumericMapKey(this.ser.output, this.state == State.First);
        serializeKey(new NumericMapKeySerializer(this.ser));
        this.ser.output = this.ser.formatter.endNumericMapKey(this.ser.output);
        break;
      case MapKind.Object:
        this.ser.output = this.ser.formatter.beginObjectKey(this.ser.output, this.state == State.First);
        serializeKey(new MapKeySerializer(this.ser));
        this.ser.output = this.ser.formatter.endObjectKey(this.ser.output);
        break;
    }
    this.state = State.Rest;
  }

  override serializeValue(serializeValue: (serializer: Serializer) => void): void{
    switch(this.mapKind){
      case MapKind.NumericMap:
        this.ser.output = this.ser.formatter.beginNumericMapValue(this.ser.output);
        serializeValue(this.ser);
        this.ser.output = this.ser.formatter.endNumericMapValue(this.ser.output);
        break;
      case MapKind.Object:
        this.ser.output = this.ser.formatter.beginObjectValue(this.ser.output);
        serializeValue(this.ser);
        this.ser.output = this.ser.formatter.endObjectValue(this.ser.output);
        break;
    }
  }

  override serializeEntry(serializeKey: (serializer: Serializer) => void, serializeValue: (serializer: Serializer) => void): void{
    this.serializeKey(serializeKey);
    this.serializeValue(serializeValue);
  }

  override end(): void{
    switch(this.mapKind){
      case MapKind.NumericMap:
        this.ser.output = this.ser.formatter.endNumericMap(this.ser.output, this.len);
        break;
      case MapKind.Object:
        this.ser.output = this.ser.formatter.endObject(this.ser.output);
        break;
    }
  }
}

class MapKeySerializer extends Serializer{
  ser: Nuan5JsonSerializer;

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
    this.ser.serializeString(value + "");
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
  override serializeSeq(_len: number): SerializeSeq{
    throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
  }
  /* @inline */
  override serializeMap(_len: number): SerializeMap{
    throw SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber);
  }
}

class NumericMapKeySerializer extends Serializer{
  ser: Nuan5JsonSerializer;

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
    this.ser.serializeNumber(value);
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
    return buf + '"' + value + '"';
  }
  /* @inline */
  writeCharEscape(buf: string, carhEscape: CHARESCAPE): string{
    switch(carhEscape.kind){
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
        return buf + "\\u" + carhEscape.char.charCodeAt(0).toString(16).padStart(4, "0");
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
