import { type Result, err, ok, SerdeError, SerdeErrorCode } from "../error";
import { Deserializer, Visitor, type Deserialize, MapAccess, SeqAccess } from "./de";


function checkDate(date: Date, input: number | string): Result<Date, Error>{
  if(Number.isNaN(date.getTime())){
    return err(SerdeError.code(
      SerdeErrorCode.UnexpectedValue,
      "Invalid Date: " + String(input),
    ));
  }
  return ok(date);
}

function createRegExp(source: string, flags?: string): Result<RegExp, Error>{
  try{
    return ok(new RegExp(source, flags));
  }catch(caught){
    const message = caught instanceof Error ? caught.message : String(caught);
    return err(SerdeError.code(
      SerdeErrorCode.UnexpectedValue,
      "Invalid RegExp: " + message,
    ));
  }
}


export class AnyVisitor extends Visitor<unknown>{
  override visitBool(value: boolean): Result<unknown, Error>{
    return ok(value);
  }
  override visitNumber(value: number): Result<unknown, Error>{
    return ok(value);
  }
  override visitBigint(value: bigint): Result<unknown, Error>{
    return ok(value);
  }
  override visitString(value: string): Result<unknown, Error>{
    return ok(value);
  }
  override visitNone(): Result<unknown, Error>{
    return ok(null);
  }
  override visitSome(de: Deserializer): Result<unknown, Error>{
    return de.deserializeAny(this);
  }
  override visitSeq(seq: SeqAccess): Result<unknown, Error>{
    let array: unknown[] = [];
    for(;;){
      const r1 = seq.nextElement(DESERIALIZE_ANY);
      if(!r1.ok) return err(r1.error);
      const nextElement = r1.data;

      if(!nextElement.hasElement) break;
      array.push(nextElement.element);
    }
    return ok(array);
  }
  override visitMap(map: MapAccess): Result<unknown, Error>{
    const record: Record<string, unknown> = {};
    for(;;){
      const r1 = map.nextKey(DESERIALIZE_ANY);
      if(!r1.ok) return err(r1.error);
      const nextKey = r1.data;

      if(!nextKey.hasElement) break;
      const r2 = map.nextValue(DESERIALIZE_ANY);
      if(!r2.ok) return err(r2.error);
      const value = r2.data;

      Object.defineProperty(record, String(nextKey.element), {
        value,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
    return ok(record);
  }
}
export class BoolVisitor extends Visitor<boolean>{
  override visitBool(value: boolean): Result<boolean, Error>{
    return ok(value);
  }
}
export class NumberVisitor extends Visitor<number>{
  override visitNumber(value: number): Result<number, Error>{
    return ok(value);
  }
}
export class BigintVisitor extends Visitor<bigint>{
  override visitBigint(value: bigint): Result<bigint, Error>{
    return ok(value);
  }
}
export class StringVisitor extends Visitor<string>{
  override visitString(value: string): Result<string, Error>{
    return ok(value);
  }
}
export class NoneVisitor extends Visitor<null>{
  override visitNone(): Result<null, Error>{
    return ok(null);
  }
}
export class DateVisitor extends Visitor<Date>{
  override visitNumber(value: number): Result<Date, Error>{
    return checkDate(new Date(value), value);
  }
  override visitString(value: string): Result<Date, Error>{
    return checkDate(new Date(value), value);
  }
  override visitSeq(seq: SeqAccess): Result<Date, Error>{
    const array: number[] = [];
    for(;;){
      const r1 = seq.nextElement(DESERIALIZE_NUMBER);
      if(!r1.ok) return err(r1.error);
      const nextElement = r1.data;

      if(!nextElement.hasElement) break;
      array.push(nextElement.element);
    }
    if(array[0] === undefined || array[1] === undefined) return super.visitSeq(seq);
    return checkDate(
      new Date(array[0], array[1], array[2], array[3], array[4], array[5], array[6]),
      array.join(","),
    );
  }
}
export class RegExpVisitor extends Visitor<RegExp>{
  override visitString(value: string): Result<RegExp, Error>{
    return createRegExp(value);
  }
  override visitSeq(seq: SeqAccess): Result<RegExp, Error>{
    const array: string[] = [];
    for(;;){
      if(array.length < 2){
        const r1 = seq.nextElement(DESERIALIZE_STRING);
        if(!r1.ok) return err(r1.error);
        if(!r1.data.hasElement) break;
        array.push(r1.data.element);
      }else{
        const r1 = seq.nextElement(IGNORE_VALUE);
        if(!r1.ok) return err(r1.error);
        if(!r1.data.hasElement) break;
      }
    }
    if(array[0] === undefined) return super.visitSeq(seq);
    return createRegExp(array[0], array[1]);
  }
  override visitMap(map: MapAccess): Result<RegExp, Error>{
    let source: string | undefined;
    let flags: string | undefined;
    for(;;){
      const r1 = map.nextKey(DESERIALIZE_STRING);
      if(!r1.ok) return err(r1.error);
      const key = r1.data;

      if(!key.hasElement) break;

      switch(key.element){
        case "source": {
          const r2 = map.nextValue(DESERIALIZE_STRING);
          if(!r2.ok) return err(r2.error);
          source = r2.data;
          break;
        }
        case "flags": {
          const r2 = map.nextValue(DESERIALIZE_STRING);
          if(!r2.ok) return err(r2.error);
          flags = r2.data;
          break;
        }
        default: {
          const ignored = map.nextValue(IGNORE_VALUE);
          if(!ignored.ok) return err(ignored.error);
        }
      }
    }
    if(source === undefined) return super.visitMap(map);
    return createRegExp(source, flags);
  }
}

export class OptionVisitor<T> extends Visitor<T | null>{
  constructor(public readonly deserializeSome: Deserialize<T>){
    super();
  }

  override visitNone(): Result<T | null, Error>{
    return ok(null);
  }
  override visitSome(de: Deserializer): Result<T, Error>{
    return this.deserializeSome(de);
  }
}


export const ANY_VISITOR = new AnyVisitor();
export const BOOL_VISITOR = new BoolVisitor();
export const NUMBER_VISITOR = new NumberVisitor();
export const BIGINT_VISITOR = new BigintVisitor();
export const STRING_VISITOR = new StringVisitor();
export const NONE_VISITOR = new NoneVisitor();
export const DATE_VISITOR = new DateVisitor();
export const REGEXP_VISITOR = new RegExpVisitor();

export const DESERIALIZE_ANY: Deserialize<any> = (de) => de.deserializeAny(ANY_VISITOR);
export const IGNORE_VALUE: Deserialize<void> = (de) => de.ignoreValue();
export const DESERIALIZE_BOOL: Deserialize<boolean> = (de) => de.deserializeBool(BOOL_VISITOR);
export const DESERIALIZE_NUMBER: Deserialize<number> = (de) => de.deserializeNumber(NUMBER_VISITOR);
export const DESERIALIZE_BIGINT: Deserialize<bigint> = (de) => de.deserializeBigint(BIGINT_VISITOR);
export const DESERIALIZE_STRING: Deserialize<string> = (de) => de.deserializeString(STRING_VISITOR);
export const DESERIALIZE_NONE: Deserialize<null> = (de) => de.deserializeOption(NONE_VISITOR);
export const DESERIALIZE_DATE: Deserialize<Date> = (de) => de.deserializeAny(DATE_VISITOR);
export const DESERIALIZE_REGEXP: Deserialize<RegExp> = (de) => de.deserializeAny(REGEXP_VISITOR);

export const OPTION_BOOL_VISITOR = new OptionVisitor(DESERIALIZE_BOOL);
export const OPTION_NUMBER_VISITOR = new OptionVisitor(DESERIALIZE_NUMBER);
export const OPTION_BIGINT_VISITOR = new OptionVisitor(DESERIALIZE_BIGINT);
export const OPTION_STRING_VISITOR = new OptionVisitor(DESERIALIZE_STRING);
export const OPTION_DATE_VISITOR = new OptionVisitor(DESERIALIZE_DATE);
export const OPTION_REGEXP_VISITOR = new OptionVisitor(DESERIALIZE_REGEXP);

export const DESERIALIZE_OPTION_BOOL: Deserialize<boolean | null> = (de) => de.deserializeOption(OPTION_BOOL_VISITOR);
export const DESERIALIZE_OPTION_NUMBER: Deserialize<number | null> = (de) => de.deserializeOption(OPTION_NUMBER_VISITOR);
export const DESERIALIZE_OPTION_BIGINT: Deserialize<bigint | null> = (de) => de.deserializeOption(OPTION_BIGINT_VISITOR);
export const DESERIALIZE_OPTION_STRING: Deserialize<string | null> = (de) => de.deserializeOption(OPTION_STRING_VISITOR);
export const DESERIALIZE_OPTION_DATE: Deserialize<Date | null> = (de) => de.deserializeOption(OPTION_DATE_VISITOR);
export const DESERIALIZE_OPTION_REGEXP: Deserialize<RegExp | null> = (de) => de.deserializeOption(OPTION_REGEXP_VISITOR);
