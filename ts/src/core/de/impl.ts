import { Deserializer, Visitor, type DeserializeElement, MapAccess, SeqAccess } from "./de";


export class AnyVisitor extends Visitor<unknown>{
  override visitBool(value: boolean): unknown{
    return value;
  }
  override visitNumber(value: number): unknown{
    return value;
  }
  override visitBigint(value: bigint): unknown{
    return value;
  }
  override visitString(value: string): unknown{
    return value;
  }
  override visitNone(): unknown{
    return null;
  }
  override visitSome(de: Deserializer): unknown{
    return de.deserializeAny(this);
  }
  override visitSeq(seq: SeqAccess): unknown{
    let array: unknown[] = [];
    for(;;){
      const item = seq.nextElement(DESERIALIZE_ANY_ELEMENT);
      if(item === undefined) break;
      array.push(item);
    }
    return array;
  }
  override visitMap(map: MapAccess): unknown{
    const m: Map<unknown, unknown> = new Map();
    for(;;){
      const key = map.nextKey(DESERIALIZE_ANY_ELEMENT);
      if(key === undefined) break;
      const value = map.nextValue(DESERIALIZE_ANY_ELEMENT);
      m.set(key, value);
    }
    return m;
  }
}
export class BoolVisitor extends Visitor<boolean>{
  override visitBool(value: boolean): boolean{
    return value;
  }
}
export class NumberVisitor extends Visitor<number>{
  override visitNumber(value: number): number{
    return value;
  }
}
export class BigintVisitor extends Visitor<bigint>{
  override visitBigint(value: bigint): bigint{
    return value;
  }
}
export class StringVisitor extends Visitor<string>{
  override visitString(value: string): string{
    return value;
  }
}
export class DateVisitor extends Visitor<Date>{
  override visitNumber(value: number): Date{
    return new Date(value);
  }
  override visitString(value: string): Date{
    return new Date(value);
  }
  override visitSeq(seq: SeqAccess): Date{
    const array: number[] = [];
    for(;;){
      const element = seq.nextElement(DESERIALIZE_NUMBER_ELEMENT);
      if(element === undefined) break;
      array.push(element);
    }
    if(array[0] === undefined || array[1] === undefined) return super.visitSeq(seq);
    return new Date(array[0], array[1], array[2], array[3], array[4], array[5], array[6]);
  }
}
export class RegExpVisitor extends Visitor<RegExp>{
  override visitString(value: string): RegExp{
    return new RegExp(value);
  }
  override visitSeq(seq: SeqAccess): RegExp{
    const array: string[] = [];
    for(;;){
      const element = seq.nextElement(DESERIALIZE_STRING_ELEMENT);
      if(element === undefined) break;
      array.push(element);
    }
    if(array[0] === undefined) return super.visitSeq(seq);
    return new RegExp(array[0], array[1]);
  }
  override visitMap(map: MapAccess): RegExp{
    let source: string | undefined;
    let flags: string | undefined;
    for(;;){
      const key = map.nextKey(DESERIALIZE_STRING_ELEMENT);
      if(key === undefined) break;
      const value = map.nextValue(DESERIALIZE_STRING_ELEMENT);
      switch(value){
        case "source": source = value; break;
        case "flags": flags = value; break;
      }
    }
    if(source === undefined) return super.visitMap(map);
    return new RegExp(source, flags);
  }
}

export class OptionVisitor<T> extends Visitor<T | null>{
  readonly deserializeSome: DeserializeElement<T>;

  constructor(deserializeSome: DeserializeElement<T>){
    super();
    this.deserializeSome = deserializeSome;
  }

  override visitNone(): T | null{
    return null;
  }
  override visitSome(de: Deserializer): T{
    return this.deserializeSome(de);
  }
}


export const ANY_VISITOR = new AnyVisitor();
export const BOOL_VISITOR = new BoolVisitor();
export const NUMBER_VISITOR = new NumberVisitor();
export const BIGINT_VISITOR = new BigintVisitor();
export const STRING_VISITOR = new StringVisitor();
export const DATE_VISITOR = new DateVisitor();
export const REGEXP_VISITOR = new RegExpVisitor();

export const DESERIALIZE_ANY_ELEMENT: DeserializeElement<any> = (de) => de.deserializeAny(ANY_VISITOR);
export const DESERIALIZE_BOOL_ELEMENT: DeserializeElement<boolean> = (de) => de.deserializeBool(BOOL_VISITOR);
export const DESERIALIZE_NUMBER_ELEMENT: DeserializeElement<number> = (de) => de.deserializeNumber(NUMBER_VISITOR);
export const DESERIALIZE_BIGINT_ELEMENT: DeserializeElement<bigint> = (de) => de.deserializeBigint(BIGINT_VISITOR);
export const DESERIALIZE_STRING_ELEMENT: DeserializeElement<string> = (de) => de.deserializeString(STRING_VISITOR);
export const DESERIALIZE_DATE_ELEMENT: DeserializeElement<Date> = (de) => de.deserializeAny(DATE_VISITOR);
export const DESERIALIZE_REGEXP_ELEMENT: DeserializeElement<RegExp> = (de) => de.deserializeAny(REGEXP_VISITOR);

export const OPTION_BOOL_VISITOR = new OptionVisitor(DESERIALIZE_BOOL_ELEMENT);
export const OPTION_NUMBER_VISITOR = new OptionVisitor(DESERIALIZE_NUMBER_ELEMENT);
export const OPTION_BIGINT_VISITOR = new OptionVisitor(DESERIALIZE_BIGINT_ELEMENT);
export const OPTION_STRING_VISITOR = new OptionVisitor(DESERIALIZE_STRING_ELEMENT);
export const OPTION_DATE_VISITOR = new OptionVisitor(DESERIALIZE_DATE_ELEMENT);
export const OPTION_REGEXP_VISITOR = new OptionVisitor(DESERIALIZE_REGEXP_ELEMENT);

export const DESERIALIZE_OPTION_BOOL_ELEMENT: DeserializeElement<boolean | null> = (de) => de.deserializeOption(OPTION_BOOL_VISITOR);
export const DESERIALIZE_OPTION_NUMBER_ELEMENT: DeserializeElement<number | null> = (de) => de.deserializeOption(OPTION_NUMBER_VISITOR);
export const DESERIALIZE_OPTION_BIGINT_ELEMENT: DeserializeElement<bigint | null> = (de) => de.deserializeOption(OPTION_BIGINT_VISITOR);
export const DESERIALIZE_OPTION_STRING_ELEMENT: DeserializeElement<string | null> = (de) => de.deserializeOption(OPTION_STRING_VISITOR);
export const DESERIALIZE_OPTION_DATE_ELEMENT: DeserializeElement<Date | null> = (de) => de.deserializeOption(OPTION_DATE_VISITOR);
export const DESERIALIZE_OPTION_REGEXP_ELEMENT: DeserializeElement<RegExp | null> = (de) => de.deserializeOption(OPTION_REGEXP_VISITOR);
