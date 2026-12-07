import { getType } from "./utils/get_type";
import { err, ok, type Result } from "./core/error";
import { Nuan5JsonSerdeError, Nuan5JsonSerdeErrorCode } from "./error";
import {
  SerializeMap,
  SerializeSeq,
  Serializer,
  SerializerRecord,
  type Serialize,
} from "./core/ser/ser";
import { SERIALIZE_ANY, SERIALIZE_DATE, SERIALIZE_NONE, SERIALIZE_NUMBER, SERIALIZE_REGEXP } from "./core/ser/impl";


export enum InvalidNumberFeature{
  Deny,
  AsNull,
  AsLiteral,
}

export enum NumericMapFeature{
  None,
  OnlySparseArray,
  All,
}

/* @inline */
function formatNumber(value: number, numberPrecision: number): string{
  if(numberPrecision >= 17) return value + "";
  return Number(value.toPrecision(numberPrecision)).toString();
}

export class Nuan5JsonSerializerRecord extends SerializerRecord{
  constructor(protected readonly restoreState: () => void){
    super();
  }

  override restore(): void{
    this.restoreState();
  }
}

export class Nuan5JsonSerializer extends Serializer{
  output: string;
  readonly formatter: Formatter;
  readonly numberPrecision: number;
  readonly numericMapFeature: NumericMapFeature;
  readonly sparseRatio: number;
  readonly sparseThreshold: number;
  readonly invalidNumberFeature: InvalidNumberFeature;

  constructor(
    formatter: Formatter,
    numberPrecision: number = 14,
    numericMapFeature: NumericMapFeature = NumericMapFeature.OnlySparseArray,
    sparseRatio: number = 2,
    sparseThreshold: number = 10,
    invalidNumberFeature: InvalidNumberFeature = InvalidNumberFeature.Deny,
  ){
    super();
    this.output = "";
    this.formatter = formatter;
    this.numberPrecision = numberPrecision;
    this.numericMapFeature = numericMapFeature;
    this.sparseRatio = sparseRatio;
    this.sparseThreshold = sparseThreshold;
    this.invalidNumberFeature = invalidNumberFeature;
  }

  override record(): Nuan5JsonSerializerRecord{
    const output = this.output;
    const formatterRecord = this.formatter.record();

    return new Nuan5JsonSerializerRecord(() => {
      this.output = output;
      formatterRecord.restore();
    });
  }

  /* @inline */
  serializeAnyBool(value: boolean): Result<void, Error>{
    return this.serializeBool(value);
  }
  /* @inline */
  serializeAnyNumber(value: number): Result<void, Error>{
    return this.serializeNumber(value);
  }
  /* @inline */
  serializeAnyBigint(value: bigint): Result<void, Error>{
    return this.serializeBigint(value);
  }
  /* @inline */
  serializeAnyString(value: string): Result<void, Error>{
    return this.serializeString(value);
  }
  /* @inline */
  serializeAnyNone(): Result<void, Error>{
    return this.serializeNone();
  }
  /* @inline */
  serializeAnySymbol(value: symbol): Result<void, Error>{
    return this.serializeSymbol(value);
  }
  /* @inline */
  serializeAnyDate(value: Date): Result<void, Error>{
    return SERIALIZE_DATE(this, value);
  }
  /* @inline */
  serializeAnyRegExp(value: RegExp): Result<void, Error>{
    return SERIALIZE_REGEXP(this, value);
  }
  /* @inline */
  serializeAnyArray(value: Array<any>): Result<void, Error>{
    const r1 = this.serializeSeq(value.length);
    if(!r1.ok) return err(r1.error);
    const serializeSeq = r1.data;

    for(let i = 0; i < value.length; i++){
      if(!serializeSeq.inspect(value[i])) break;
    }
    for(let i = 0; i < value.length; i++){
      const r2 = serializeSeq.serializeElement(value[i], SERIALIZE_ANY);
      if(!r2.ok) return err(r2.error);
    }
    return serializeSeq.end();
  }
  /* @inline */
  serializeAnySet(value: Set<any>): Result<void, Error>{
    const r1 = this.serializeSeq(value.size);
    if(!r1.ok) return err(r1.error);
    const serializeSeq = r1.data;

    for(const item of value){
      const r2 = serializeSeq.serializeElement(item, SERIALIZE_ANY);
      if(!r2.ok) return err(r2.error);
    }
    return serializeSeq.end();
  }
  /* @inline */
  serializeAnyMap(value: Map<any, any>): Result<void, Error>{
    const r1 = this.serializeMap(value.size);
    if(!r1.ok) return err(r1.error);
    const serializeMap = r1.data;

    for(const entry of value){
      if(!serializeMap.inspect(entry[0], entry[1])) break;
    }
    for(const entry of value){
      const r2 = serializeMap.serializeEntry(
        entry[0], SERIALIZE_ANY,
        entry[1], SERIALIZE_ANY,
      );
      if(!r2.ok) return err(r2.error);
    }
    return serializeMap.end();
  }
  /* @inline */
  serializeAnyObject(value: object): Result<void, Error>{
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record);
    const len = keys.length;
    const r1 = this.serializeMap(len);
    if(!r1.ok) return err(r1.error);
    const serializeMap = r1.data;

    for(let i = 0; i < len; i++){
      const key = keys[i]!;
      const r2 = serializeMap.serializeEntry(
        key, SERIALIZE_ANY,
        record[key], SERIALIZE_ANY,
      );
      if(!r2.ok) return err(r2.error);
    }
    return serializeMap.end();
  }

  override serializeAny(value: any): Result<void, Error>{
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
    if(typeofValue === "symbol"){
      return this.serializeAnySymbol(value);
    }
    if(Array.isArray(value)){
      return this.serializeAnyArray(value);
    }

    const getTypeValue = getType(value);
    if(getTypeValue === "date"){
      return this.serializeAnyDate(value as Date);
    }
    if(getTypeValue === "regexp"){
      return this.serializeAnyRegExp(value as RegExp);
    }
    if(getTypeValue === "set"){
      return this.serializeAnySet(value);
    }
    if(getTypeValue === "map"){
      return this.serializeAnyMap(value);
    }
    return this.serializeAnyObject(value);
  }
  /* @inline */
  override serializeBool(value: boolean): Result<void, Error>{
    this.output = this.formatter.writeBool(this.output, value);
    return ok(void 0);
  }
  /* @inline */
  override serializeNumber(value: number): Result<void, Error>{
    if(Number.isFinite(value)){
      this.output = this.formatter.writeNumberStr(this.output, formatNumber(value, this.numberPrecision));
      return ok(void 0);
    }

    switch(this.invalidNumberFeature){
      case InvalidNumberFeature.Deny:
        return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.InvalidNumber));
      case InvalidNumberFeature.AsNull:
        this.output = this.formatter.writeNull(this.output);
        return ok(void 0);
      case InvalidNumberFeature.AsLiteral:
        this.output = this.formatter.writeNumber(this.output, value);
        return ok(void 0);
    }
  }
  /* @inline */
  override serializeBigint(value: bigint): Result<void, Error>{
    this.output = this.formatter.writeBigint(this.output, value);
    return ok(void 0);
  }
  /* @inline */
  override serializeString(value: string): Result<void, Error>{
    this.output = formatEscapedStr(this.output, this.formatter, value);
    return ok(void 0);
  }
  /* @inline */
  override serializeNone(): Result<void, Error>{
    this.output = this.formatter.writeNull(this.output);
    return ok(void 0);
  }
  /* @inline */
  override serializeSymbol(_value: symbol): Result<void, Error>{
    this.output = this.formatter.writeNull(this.output);
    return ok(void 0);
  }
  /* @inline */
  override serializeSeq(len: number): Result<SerializeSeq, Error>{
    return ok(new Nuan5JsonSerializeSeq(this, len));
  }
  /* @inline */
  override serializeMap(len: number): Result<SerializeMap, Error>{
    return ok(new Nuan5JsonSerializeMap(this, len));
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
  protected readonly sparseRatio: number;
  protected readonly sparseThreshold: number;
  protected state: State;
  readonly len: number;

  // # inspect stream's state
  // The index of the last valid element
  protected lastValidElement: number = -1;
  // The number of invalid elements at the end of the array
  protected tailInvalidElementNum: number = 0;
  // The number of valid elements in the array
  protected validElementNum: number = 0;
  protected asSparseArray: boolean = false;

  // state of serializeSparseArray
  protected serializeSparseArray: Nuan5JsonSerializeMap | undefined;
  protected currentKey = 0;

  // state of serializeArray
  protected consecutiveInvalidElement: number = 0;

  constructor(ser: Nuan5JsonSerializer, len: number){
    super();
    this.ser = ser;
    this.sparseRatio = ser.sparseRatio;
    this.sparseThreshold = ser.sparseThreshold;
    this.state = State.First;
    this.len = len;
  }

  override inspect(element: unknown): boolean{
    if(this.ser.numericMapFeature === NumericMapFeature.None) return false;
    if(this.sparseRatio === 0) return false;
    if(this.len <= this.sparseThreshold) return false;

    if(element === undefined){
      this.tailInvalidElementNum++;
    }else{
      this.lastValidElement += this.tailInvalidElementNum + 1;
      this.tailInvalidElementNum = 0;
      this.validElementNum++;
    }

    this.asSparseArray = this.lastValidElement + 1 > this.validElementNum * this.sparseRatio;

    return true;
  }

  protected serializeSparseArrayElement<T>(element: T, serializeElement: Serialize<T>): Result<void, Error>{
    this.currentKey++;
    
    if(element === undefined){
      return ok(void 0);
    }

    if(this.serializeSparseArray === undefined){
      this.serializeSparseArray = new Nuan5JsonSerializeMap(this.ser, this.lastValidElement + 1);
      // Make sure that within the Nuan5JsonSerializeMap
      // `mapKind` is changed to `MapKind.NumericMap` because of key `this.lastValidElement + 1`
      // `toSeq` is changed to `false` because of value `null`
      this.serializeSparseArray.inspect(this.lastValidElement + 1, null);
    }

    const r1 = this.serializeSparseArray.serializeEntry(
      this.currentKey, SERIALIZE_NUMBER,
      element, serializeElement,
    );
    if(!r1.ok) return err(r1.error);

    return ok(void 0);
  }

  protected endSparseArray(): Result<void, Error>{
    this.serializeSparseArray ??= new Nuan5JsonSerializeMap(this.ser, 0);
    return this.serializeSparseArray.end();
  }

  // Collect invalid elements until a valid element is encountered, and then write them all at once.
  // Implement the function to ignore the invalid elements at the end of the array
  protected serializeArrayElement<T>(element: T, serializeElement: Serialize<T>): Result<void, Error>{
    if(element === undefined){
      this.consecutiveInvalidElement++;
    }else{
      if(this.state == State.First){
        this.ser.output = this.ser.formatter.beginArray(this.ser.output, this.len);
      }

      const r1 = this.serializeArrayInvalidElement();
      if(!r1.ok) return err(r1.error);
        
      this.ser.output = this.ser.formatter.beginArrayValue(this.ser.output, this.state == State.First);
      const r2 = serializeElement(this.ser, element);
      if(!r2.ok) return err(r2.error);

      this.ser.output = this.ser.formatter.endArrayValue(this.ser.output);
      this.state = State.Rest;
    }

    return ok(void 0);
  }

  protected serializeArrayInvalidElement(): Result<void, Error>{
    while(this.consecutiveInvalidElement){
      this.ser.output = this.ser.formatter.beginArrayValue(this.ser.output, this.state == State.First);
      const r1 = SERIALIZE_NONE(this.ser, undefined);
      if(!r1.ok) return err(r1.error);

      this.ser.output = this.ser.formatter.endArrayValue(this.ser.output);
      this.state = State.Rest;

      this.consecutiveInvalidElement--;
    }

    return ok(void 0);
  }

  protected endArray(): Result<void, Error>{
    this.ser.output = this.ser.formatter.endArray(this.ser.output, this.len - this.consecutiveInvalidElement);
    return ok(void 0);
  }

  override serializeElement<T>(element: T, serializeElement: Serialize<T>): Result<void, Error>{
    if(this.asSparseArray){
      return this.serializeSparseArrayElement(element, serializeElement);
    }else{
      return this.serializeArrayElement(element, serializeElement);
    }
  }

  override end(): Result<void, Error>{
    if(this.state == State.First && !this.asSparseArray){
      this.ser.output = this.ser.formatter.beginArray(this.ser.output, this.len - this.consecutiveInvalidElement);
    }

    if(this.asSparseArray){
      return this.endSparseArray();
    }else{
      return this.endArray();
    }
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
  protected asSeqSerialize: Serialize<any>[] | undefined;
  protected onceInspected: boolean = false;

  constructor(ser: Nuan5JsonSerializer, len: number){
    super();
    this.ser = ser;
    this.state = State.First;
    this.len = len;
  }

  override inspect(key: unknown, value: unknown): boolean{
    if(value === undefined) return true;

    if(!this.onceInspected){
      this.mapKind = MapKind.NumericMap;
      this.toSeq = true;
      this.onceInspected = true;
    }
    if(value === null) this.toSeq = false;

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

  protected serializeObjectKey<K>(key: K, serializeKey: Serialize<K>): Result<void, Error>{
    if(this.state === State.First) this.ser.output = this.ser.formatter.beginObject(this.ser.output);

    this.ser.output = this.ser.formatter.beginObjectKey(this.ser.output, this.state == State.First);
    const r1 = serializeKey(new MapKeySerializer(this.ser), key);
    if(!r1.ok) return err(r1.error);

    this.ser.output = this.ser.formatter.endObjectKey(this.ser.output);

    this.state = State.Rest;
    return ok(void 0);
  }

  protected serializeObjectValue<V>(value: V, serializeValue: Serialize<V>): Result<void, Error>{
    this.ser.output = this.ser.formatter.beginObjectValue(this.ser.output);
    const r1 = serializeValue(this.ser, value);
    if(!r1.ok) return err(r1.error);

    this.ser.output = this.ser.formatter.endObjectValue(this.ser.output);
    return ok(void 0);
  }

  protected serializeNumericMapKey<K>(key: K, serializeKey: Serialize<K>): Result<void, Error>{
    if(this.state === State.First) this.ser.output = this.ser.formatter.beginNumericMap(this.ser.output, this.len);

    this.ser.output = this.ser.formatter.beginNumericMapKey(this.ser.output, this.state == State.First);
    const r1 = serializeKey(new NumericMapKeySerializer(this.ser), key);
    if(!r1.ok) return err(r1.error);
    
    this.ser.output = this.ser.formatter.endNumericMapKey(this.ser.output);

    this.state = State.Rest;
    return ok(void 0);
  }

  protected serializeNumericMapValue<V>(value: V, serializeValue: Serialize<V>): Result<void, Error>{
    this.ser.output = this.ser.formatter.beginNumericMapValue(this.ser.output);
    const r1 = serializeValue(this.ser, value);
    if(!r1.ok) return err(r1.error);

    this.ser.output = this.ser.formatter.endNumericMapValue(this.ser.output);
    return ok(void 0);
  }

  override serializeEntry<K, V>(
    key: K, serializeKey: Serialize<K>,
    value: V, serializeValue: Serialize<V>,
  ): Result<void, Error>{
    if(this.toSeq){
      if(this.asSeq === undefined || this.asSeqSerialize === undefined){
        this.asSeq = new Array(this.max);
        this.asSeqSerialize = new Array(this.max);
      }
      this.asSeq[key as number - 1] = value;
      this.asSeqSerialize[key as number - 1] = serializeValue;
      return ok(void 0);
    }

    // If the value is undefined, it indicates that the field does not exist.
    if(value === undefined) return ok(void 0);
    
    switch(this.mapKind){
      case MapKind.Object: {
        const r1 = this.serializeObjectKey(key, serializeKey);
        if(!r1.ok) return err(r1.error);

        return this.serializeObjectValue(value, serializeValue);
      }
      case MapKind.NumericMap: {
        const r1 = this.serializeNumericMapKey(key, serializeKey);
        if(!r1.ok) return err(r1.error);

        return this.serializeNumericMapValue(value, serializeValue);
      }
    }
  }

  protected serializeAsSeq(): Result<void, Error>{
    const r1 = this.ser.serializeSeq(this.max);
    if(!r1.ok) return err(r1.error);
    const serializeSeq = r1.data;

    for(let i = 0; i < this.max; i++){
      const value = this.asSeq?.[i];
      const serialize = this.asSeqSerialize?.[i];
      if(serialize === undefined){
        const r1 = serializeSeq.serializeElement(null, SERIALIZE_NONE);
        if(!r1.ok) return err(r1.error);
      }else{
        const r1 = serializeSeq.serializeElement(value, serialize);
        if(!r1.ok) return err(r1.error);
      }
    }
    return serializeSeq.end();
  }

  override end(): Result<void, Error>{
    if(this.toSeq) return this.serializeAsSeq();

    if(this.state === State.First){
      switch(this.mapKind){
        case MapKind.Object:
          this.ser.output = this.ser.formatter.beginObject(this.ser.output);
          break;
        case MapKind.NumericMap:
          this.ser.output = this.ser.formatter.beginNumericMap(this.ser.output, this.len);
          break;
      }
    }

    switch(this.mapKind){
      case MapKind.Object:
        this.ser.output = this.ser.formatter.endObject(this.ser.output);
        return ok(void 0);
      case MapKind.NumericMap:
        this.ser.output = this.ser.formatter.endNumericMap(this.ser.output, this.len);
        return ok(void 0);
    }
  }
}

class MapKeySerializer extends Serializer{
  readonly ser: Nuan5JsonSerializer;

  constructor(ser: Nuan5JsonSerializer){
    super();
    this.ser = ser;
  }

  override record(): Nuan5JsonSerializerRecord{
    return this.ser.record();
  }

  /* @inline */
  override serializeAny(value: any): Result<void, Error>{
    if(Number.isFinite(value)){
      return this.serializeNumber(value);
    }else if(typeof value === "bigint"){
      return this.serializeBigint(value);
    }else if(typeof value === "string"){
      return this.serializeString(value);
    }else{
      return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
    }
  }
  /* @inline */
  override serializeBool(_value: boolean): Result<void, Error>{
    return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
  }
  /* @inline */
  override serializeNumber(value: number): Result<void, Error>{
    if(Number.isFinite(value)){
      return this.ser.serializeString(formatNumber(value, this.ser.numberPrecision));
    }else{
      return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
    }
  }
  /* @inline */
  override serializeBigint(value: bigint): Result<void, Error>{
    return this.ser.serializeString(value.toString());
  }
  /* @inline */
  override serializeString(value: string): Result<void, Error>{
    return this.ser.serializeString(value);
  }
  /* @inline */
  override serializeNone(): Result<void, Error>{
    return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
  }
  /* @inline */
  override serializeSymbol(_value: symbol): Result<void, Error>{
    return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
  }
  /* @inline */
  override serializeSeq(_len: number): Result<SerializeSeq, Error>{
    return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
  }
  /* @inline */
  override serializeMap(_len: number): Result<SerializeMap, Error>{
    return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
  }
}

class NumericMapKeySerializer extends Serializer{
  readonly ser: Nuan5JsonSerializer;

  constructor(ser: Nuan5JsonSerializer){
    super();
    this.ser = ser;
  }

  override record(): Nuan5JsonSerializerRecord{
    return this.ser.record();
  }

  /* @inline */
  override serializeAny(value: any): Result<void, Error>{
    if(Number.isFinite(value)){
      return this.serializeNumber(value);
    }else if(typeof value === "bigint"){
      return this.serializeBigint(value);
    }else{
      return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
    }
  }
  /* @inline */
  override serializeBool(_value: boolean): Result<void, Error>{
    return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
  }
  /* @inline */
  override serializeNumber(value: number): Result<void, Error>{
    if(Number.isFinite(value)){
      return this.ser.serializeNumber(value);
    }else{
      return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
    }
  }
  /* @inline */
  override serializeBigint(value: bigint): Result<void, Error>{
    return this.ser.serializeBigint(value);
  }
  /* @inline */
  override serializeString(_value: string): Result<void, Error>{
    return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
  }
  /* @inline */
  override serializeNone(): Result<void, Error>{
    return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
  }
  /* @inline */
  override serializeSymbol(_value: symbol): Result<void, Error>{
    return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
  }
  /* @inline */
  override serializeSeq(_len: number): Result<SerializeSeq, Error>{
    return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
  }
  /* @inline */
  override serializeMap(_len: number): Result<SerializeMap, Error>{
    return err(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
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





export abstract class FormatterRecord{
  abstract restore(): void;
}

class NoneFormatterRecord extends FormatterRecord{
  override restore(): void{}
}

const NONE_FORMATTER_RECORD = new NoneFormatterRecord();

class PrettyFormatterRecord extends FormatterRecord{
  constructor(protected readonly restoreState: () => void){
    super();
  }

  override restore(): void{
    this.restoreState();
  }
}


export abstract class Formatter{
  record(): FormatterRecord{
    return NONE_FORMATTER_RECORD;
  }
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
  readonly indent: string;

  constructor(indent: string = "  "){
    super();
    this.currentIndent = 0;
    this.hasValue = false;
    this.indent = indent;
  }

  override record(): PrettyFormatterRecord{
    const currentIndent = this.currentIndent;
    const hasValue = this.hasValue;
    return new PrettyFormatterRecord(() => {
      this.currentIndent = currentIndent;
      this.hasValue = hasValue;
    });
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
  override beginArray(buf: string, len: number): string{
    this.currentIndent += 1;
    this.hasValue = false;
    return buf + (len === 0 ? "{" : "[");
  }
  /* @inline */
  override endArray(buf: string, len: number): string{
    this.currentIndent -= 1;
    if(this.hasValue){
      buf += "\n";
      buf = this.writeIndent(buf);
    }
    return buf + (len === 0 ? "}" : "]");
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
  override beginNumericMap(buf: string, len: number): string{
    this.currentIndent += 1;
    this.hasValue = false;
    return buf + (len === 0 ? "{" : "[:");
  }
  /* @inline */
  override endNumericMap(buf: string, len: number): string{
    this.currentIndent -= 1;
    if(this.hasValue){
      buf += "\n";
      buf = this.writeIndent(buf);
    }
    return buf + (len === 0 ? "}" : "]");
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
