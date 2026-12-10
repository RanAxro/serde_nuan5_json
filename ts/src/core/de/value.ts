import { ok, type Result } from "../error";
import { Deserializer, DeserializerRecord, type Visitor } from "./de";


export class NoneDeserializerRecord extends DeserializerRecord{
  override restore(): void{}
}

export const NONE_DESERIALIZER_RECORD = new NoneDeserializerRecord();

export abstract class ValueDeserializer<T> extends Deserializer{
  override record(): DeserializerRecord{
    return NONE_DESERIALIZER_RECORD;
  }

  override ignoreValue(): Result<void, Error>{
    return ok(void 0);
  }

  abstract override deserializeAny<T>(visitor: Visitor<T>): Result<T, Error>;
  override deserializeBool<T>(visitor: Visitor<T>): Result<T, Error>{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeNumber<T>(visitor: Visitor<T>): Result<T, Error>{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeBigint<T>(visitor: Visitor<T>): Result<T, Error>{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeString<T>(visitor: Visitor<T>): Result<T, Error>{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeOption<T>(visitor: Visitor<T>): Result<T, Error>{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeSeq<T>(visitor: Visitor<T>): Result<T, Error>{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeMap<T>(visitor: Visitor<T>): Result<T, Error>{
    return this.deserializeAny<T>(visitor);
  }
}

export class BoolDeserializer extends ValueDeserializer<boolean>{
  constructor(readonly value: boolean){
    super();
  }

  override deserializeAny<T>(visitor: Visitor<T>): Result<T, Error>{
    return visitor.visitBool(this.value);
  }
}
export class NumberDeserializer extends ValueDeserializer<number>{
  constructor(readonly value: number){
    super();
  }

  override deserializeAny<T>(visitor: Visitor<T>): Result<T, Error>{
    return visitor.visitNumber(this.value);
  }
}
export class BigintDeserializer extends ValueDeserializer<bigint>{
  constructor(readonly value: bigint){
    super();
  }

  override deserializeAny<T>(visitor: Visitor<T>): Result<T, Error>{
    return visitor.visitBigint(this.value);
  }
}
export class StringDeserializer extends ValueDeserializer<string>{
  constructor(readonly value: string){
    super();
  }

  override deserializeAny<T>(visitor: Visitor<T>): Result<T, Error>{
    return visitor.visitString(this.value);
  }
}
export class NoneDeserializer extends ValueDeserializer<null>{
  override deserializeAny<T>(visitor: Visitor<T>): Result<T, Error>{
    return visitor.visitNone();
  }
}
