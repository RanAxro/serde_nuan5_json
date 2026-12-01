import { KeyKind, SerializeMap, SerializeSeq, Serializer } from "./ser_base";

const objectToString = Object.prototype.toString
function getType(value: unknown): string{
  return objectToString.call(value).slice(8, -1).toLowerCase();
}



class Nuan5JsonSerializer extends Serializer{
  output: string;
  readonly formatter: Formatter;

  constructor(formatter: Formatter){
    super();
    this.output = "";
    this.formatter = formatter;
  }

  override serializeAny(value: any): void{
    if(typeof value === "boolean"){
      this.serializeBool(value);
    }else if(typeof value === "number"){
      if(Number.isFinite(value)){
        this.serializeNumber(value);
      }else{
        this.serializeNone();
      }
    }else if(typeof value === "bigint"){
      this.serializeBigint(value);
    }else if(typeof value === "string"){
      this.serializeString(value);
    }else if(value === null || value === undefined){
      this.serializeNone();
    }else if(Array.isArray(value)){
      const serializeSeq = this.serializeSeq(value.length);
      for(let i = 0; i < value.length; i++){
        serializeSeq.serializeElement(value[i]);
      }
      serializeSeq.end();
    }else if(getType(value) === "map"){
      let keyKind = KeyKind.PosInt;
      for(const key of value.keys()){
        if(Number.isInteger(key) && key > 0){
          continue;
        }
        keyKind = KeyKind.Other;
        break;
      }
      const serializeMap = this.serializeMap(value.size, keyKind);
      for(const entry of value){
        serializeMap.serializeEntry(entry[0], entry[1]);
      }
      serializeMap.end();
    }
  }
  override serializeBool(value: boolean): void{
    this.output = this.formatter.writeBool(this.output, value);
  }
  override serializeNumber(value: number): void{
    this.output = this.formatter.writeNumber(this.output, value);
  }
  override serializeBigint(value: bigint): void{
    this.output = this.formatter.writeBigint(this.output, value);
  }
  override serializeString(value: string): void{
    this.output = this.formatter.writeString(this.output, value);
  }
  override serializeNone(): void{
    this.output = this.formatter.writeNull(this.output);
  }
  override serializeSeq(len: number): SerializeSeq{
    this.output = this.formatter.beginArray(this.output);
    return new Nuan5JsonSerializeSeq(this);
  }
  override serializeMap(len: number, keyKind: KeyKind): SerializeMap{
    switch(keyKind){
      case KeyKind.PosInt:
        this.output = this.formatter.beginIdMap(this.output);
        break;
      case KeyKind.Other:
        this.output = this.formatter.beginObject(this.output);
        break;
    }
    return new Nuan5JsonSerializeMap(this, keyKind);
  }
}


const enum State{
  First,
  Rest,
}

class Nuan5JsonSerializeSeq extends SerializeSeq{
  ser: Nuan5JsonSerializer;
  state: State;

  constructor(ser: Nuan5JsonSerializer){
    super();
    this.ser = ser;
    this.state = State.First;
  }

  override serializeElement(value: any): void{
    this.ser.output = this.ser.formatter.beginArrayValue(this.ser.output, this.state == State.First);
    this.ser.serializeAny(value);
    this.ser.output = this.ser.formatter.endArrayValue(this.ser.output);
    this.state = State.Rest;
  }

  override end(): void{
    this.ser.output = this.ser.formatter.endArray(this.ser.output);
  }
}

class Nuan5JsonSerializeMap extends SerializeMap{
  ser: Nuan5JsonSerializer;
  state: State;
  keyKind: KeyKind;

  constructor(ser: Nuan5JsonSerializer, keyKind: KeyKind){
    super();
    this.ser = ser;
    this.state = State.First;
    this.keyKind = keyKind;
  }

  override serializeKey(key: any): void{
    switch(this.keyKind){
      case KeyKind.PosInt:
        this.ser.output = this.ser.formatter.beginIdMapKey(this.ser.output, this.state == State.First);
        new IdMapKeySerializer(this.ser).serializeAny(key);
        this.ser.output = this.ser.formatter.endIdMapKey(this.ser.output);
        break;
      case KeyKind.Other:
        this.ser.output = this.ser.formatter.beginObjectKey(this.ser.output, this.state == State.First);
        new MapKeySerializer(this.ser).serializeAny(key);
        this.ser.output = this.ser.formatter.endObjectKey(this.ser.output);
        break;
    }
    this.state = State.Rest;
  }

  override serializeValue(value: any): void{
    switch(this.keyKind){
      case KeyKind.PosInt:
        this.ser.output = this.ser.formatter.beginIdMapValue(this.ser.output);
        this.ser.serializeAny(value);
        this.ser.output = this.ser.formatter.endIdMapValue(this.ser.output);
        break;
      case KeyKind.Other:
        this.ser.output = this.ser.formatter.beginObjectValue(this.ser.output);
        this.ser.serializeAny(value);
        this.ser.output = this.ser.formatter.endObjectValue(this.ser.output);
        break;
    }
  }

  override serializeEntry(key: any, value: any): void{
    this.serializeKey(key);
    this.serializeValue(value);
  }

  override end(): void{
    switch(this.keyKind){
      case KeyKind.PosInt:
        this.ser.output = this.ser.formatter.endIdMap(this.ser.output);
        break;
      case KeyKind.Other:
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

  override serializeAny(value: any): void{
    if(Number.isFinite(value)){
      this.serializeNumber(value);
    }else if(typeof value === "bigint"){
      this.serializeBigint(value);
    }else if(typeof value === "string"){
      this.serializeString(value);
    }else{
      throw new Error("KeyMustBeAStringOrANumber");
    }
  }
  override serializeBool(value: boolean): void{
    throw new Error("KeyMustBeAStringOrANumber");
  }
  override serializeNumber(value: number): void{
    this.ser.serializeString(value + "");
  }
  override serializeBigint(value: bigint): void{
    this.ser.serializeString(value.toString());
  }
  override serializeString(value: string): void{
    this.ser.serializeString(value);
  }
  override serializeNone(): void{
    throw new Error("KeyMustBeAStringOrANumber");
  }
  override serializeSeq(len: number): SerializeSeq{
    throw new Error("KeyMustBeAStringOrANumber");
  }
  override serializeMap(len: number, keyKind: KeyKind): SerializeMap{
    throw new Error("KeyMustBeAStringOrANumber");
  }
}

class IdMapKeySerializer extends Serializer{
  ser: Nuan5JsonSerializer;

  constructor(ser: Nuan5JsonSerializer){
    super();
    this.ser = ser;
  }

  override serializeAny(value: any): void{
    if(Number.isInteger(value) && value > 0){
      this.serializeNumber(value);
    }else if(typeof value === "bigint"){
      this.serializeBigint(value);
    }else{
      throw new Error("KeyMustBeAStringOrANumber");
    }
  }
  override serializeBool(value: boolean): void{
    throw new Error("KeyMustBeAStringOrANumber");
  }
  override serializeNumber(value: number): void{
    this.ser.serializeNumber(value);
  }
  override serializeBigint(value: bigint): void{
    this.ser.serializeBigint(value);
  }
  override serializeString(value: string): void{
    throw new Error("KeyMustBeAStringOrANumber");
  }
  override serializeNone(): void{
    throw new Error("KeyMustBeAStringOrANumber");
  }
  override serializeSeq(len: number): SerializeSeq{
    throw new Error("KeyMustBeAStringOrANumber");
  }
  override serializeMap(len: number, keyKind: KeyKind): SerializeMap{
    throw new Error("KeyMustBeAStringOrANumber");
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

type CharEscape =
  | { kind: CharEscapeKind.Quote }
  | { kind: CharEscapeKind.ReverseSolidus }
  | { kind: CharEscapeKind.Solidus }
  | { kind: CharEscapeKind.Backspace }
  | { kind: CharEscapeKind.FormFeed }
  | { kind: CharEscapeKind.LineFeed }
  | { kind: CharEscapeKind.CarriageReturn }
  | { kind: CharEscapeKind.Tab }
  | { kind: CharEscapeKind.AsciiControl; char: string };

const CharEscape = {
  Quote: { kind: CharEscapeKind.Quote },
  ReverseSolidus: { kind: CharEscapeKind.ReverseSolidus },
  Solidus: { kind: CharEscapeKind.Solidus },
  Backspace: { kind: CharEscapeKind.Backspace },
  FormFeed: { kind: CharEscapeKind.FormFeed },
  LineFeed: { kind: CharEscapeKind.LineFeed },
  CarriageReturn: { kind: CharEscapeKind.CarriageReturn },
  Tab: { kind: CharEscapeKind.Tab },
  AsciiControl: (char: string): CharEscape => ({
    kind: CharEscapeKind.AsciiControl,
    char,
  }),
} satisfies Record<string, CharEscape | ((char: string) => CharEscape)>;



abstract class Formatter{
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
  writeCharEscape(buf: string, carhEscape: CharEscape): string{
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
  beginArray(buf: string): string{
    return buf + "[";
  }
  /* @inline */
  endArray(buf: string): string{
    return buf + "]";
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
  beginIdMap(buf: string): string{
    return buf + "[:";
  }
  /* @inline */
  endIdMap(buf: string): string{
    return buf + "]";
  }
  /* @inline */
  beginIdMapKey(buf: string, first: boolean): string{
    return first ? buf : buf + ",";
  }
  /* @inline */
  endIdMapKey(buf: string): string{
    return buf;
  }
  /* @inline */
  beginIdMapValue(buf: string): string{
    return buf + ":";
  }
  /* @inline */
  endIdMapValue(buf: string): string{
    return buf;
  }
  /* @inline */
  writeRawFragment(buf: string, fragment: string): string{
    return buf + fragment;
  }
}

class CompactFormatter extends Formatter{

}

class PrettyFormatter extends Formatter{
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
  override beginIdMap(buf: string): string{
    this.currentIndent += 1;
    this.hasValue = false;
    return buf + "[:";
  }
  /* @inline */
  override endIdMap(buf: string): string{
    this.currentIndent -= 1;
    if(this.hasValue){
      buf += "\n";
      buf = this.writeIndent(buf);
    }
    return buf + "]";
  }
  /* @inline */
  override beginIdMapKey(buf: string, first: boolean): string{
    buf += (first ? "\n" : ",\n");
    return this.writeIndent(buf);
  }
  /* @inline */
  override beginIdMapValue(buf: string): string{
    return buf + ": ";
  }
  /* @inline */
  override endIdMapValue(buf: string): string{
    this.hasValue = true;
    return buf;
  }
}