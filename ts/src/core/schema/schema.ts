import type { Serialize } from "../ser/ser";
import type { Deserialize } from "../de/de";


export interface Schema<TInfer = unknown>{
  _inferType: TInfer;
}

export interface Serde<T>{
  ser?: Serialize<T>,
  de?: Deserialize<T>,
}

export type Infer<T extends Schema> = T["_inferType"];

export type Primitive = undefined | boolean | number | string;
