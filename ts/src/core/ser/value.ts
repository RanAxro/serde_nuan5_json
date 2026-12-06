import { SerializerRecord } from "./ser";

export class NoneSerializerRecord extends SerializerRecord{
  override restore(): void{}
}

export const NONE_SERIALIZER_RECORD = new NoneSerializerRecord();