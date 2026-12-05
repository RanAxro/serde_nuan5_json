import type { Serializer, SerializeElement } from "../ser/ser";
import type { Deserializer, DeserializeElement } from "../de/de";


export interface Schema<TInfer = unknown>{
  _inferType: TInfer;
  _inspect(value: unknown): boolean;
  _serialize(serializer: Serializer, value: TInfer): void;
  _deserialize(deserializer: Deserializer): TInfer;
  _miss(): TInfer | undefined;
}

export interface Serde<T>{
  ser?: SerializeElement<T>,
  de?: DeserializeElement<T>,
}

export type Infer<T extends Schema> = T["_inferType"];
