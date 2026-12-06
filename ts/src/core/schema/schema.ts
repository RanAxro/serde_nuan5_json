import type { Serializer, Serialize } from "../ser/ser";
import type { Deserializer, Deserialize } from "../de/de";
import type { Result } from "../error";


export interface Schema<TInfer = unknown>{
  _inferType: TInfer;
  _inspect(value: unknown): boolean;
  _serialize(serializer: Serializer, value: TInfer): Result<void, Error>;
  _deserialize(deserializer: Deserializer): Result<TInfer, Error>;
  _miss(): TInfer | undefined;
}

export interface Serde<T>{
  ser?: Serialize<T>,
  de?: Deserialize<T>,
}

export type Infer<T extends Schema> = T["_inferType"];

export type Primitive = undefined | boolean | number | string;
