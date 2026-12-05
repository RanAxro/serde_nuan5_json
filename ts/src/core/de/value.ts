import { Deserializer, Visitor } from "./de";


export abstract class ValueDeserializer<T> extends Deserializer{
  protected readonly value: T;

  constructor(value: T){
    super();
    this.value = value;
  }

  abstract override deserializeAny<T>(visitor: Visitor<T>): T;
  override deserializeBool<T>(visitor: Visitor<T>): T{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeNumber<T>(visitor: Visitor<T>): T{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeBigint<T>(visitor: Visitor<T>): T{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeString<T>(visitor: Visitor<T>): T{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeOption<T>(visitor: Visitor<T>): T{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeSeq<T>(visitor: Visitor<T>): T{
    return this.deserializeAny<T>(visitor);
  }
  override deserializeMap<T>(visitor: Visitor<T>): T{
    return this.deserializeAny<T>(visitor);
  }
}

export class BoolDeserializer extends ValueDeserializer<boolean>{
  override deserializeAny<T>(visitor: Visitor<T>): T{
    return visitor.visitBool(this.value);
  }
}
export class NumberDeserializer extends ValueDeserializer<number>{
  override deserializeAny<T>(visitor: Visitor<T>): T{
    return visitor.visitNumber(this.value);
  }
}
export class BigintDeserializer extends ValueDeserializer<bigint>{
  override deserializeAny<T>(visitor: Visitor<T>): T{
    return visitor.visitBigint(this.value);
  }
}
export class StringDeserializer extends ValueDeserializer<string>{
  override deserializeAny<T>(visitor: Visitor<T>): T{
    return visitor.visitString(this.value);
  }
}
