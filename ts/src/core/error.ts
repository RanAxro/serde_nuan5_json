export enum SerdeErrorCode{
  UnexpectedValue,
  UnexpectedField,
  NoMatchingUnionVariant,
}

export class SerdeError extends Error{
  readonly code: SerdeErrorCode;

  constructor(code: SerdeErrorCode, message: string = ""){
    super(message);
    this.name = "SerdeError";
    this.code = code;
  }

  static code(code: SerdeErrorCode, message: string = ""): SerdeError{
    return new SerdeError(code, message);
  }
}

export type Result<T, E extends Error> = Ok<T> | Err<E>;
export type Ok<T> = { ok: true, data: T };
export type Err<E> = { ok: false, error: E };

export function ok<T>(data: T): Ok<T>{
  return { ok: true, data: data };
}
export function err<E>(error: E): Err<E>{
  return { ok: false, error: error };
}

export function unwarp<T, E extends Error>(result: Result<T, E>): T{
  if(result.ok) return result.data;
  throw result.error;
}
export function map<T, E extends Error, V>(result: Result<T, E>, op: (data: T) => V): Result<V, E>{
  if(result.ok) return ok(op(result.data));
  return err(result.error);
}