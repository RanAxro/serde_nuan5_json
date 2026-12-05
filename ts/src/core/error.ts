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
