export enum SerDeErrorCode{
  ExpectedSomeValue,
  ExpectedSomeIdent,
  InvalidNumber,
  NumberOutOfRange,
  InvalidUnicodeCodePoint,

  ExpectedDoubleQuote,
  EofWhileParsingString,
  ControlCharacterWhileParsingString,
  InvalidEscape,
  LoneLeadingSurrogateInHexEscape,
  UnexpectedEndOfHexEscape,

  KeyMustBeAStringOrANumber,
  FloatKeyMustBeFinite,
  IdMapKeyMustBeAnInteger,
  ExpectedNumericKey,

  EofWhileParsingObject,
  ExpectedColon,
  ExpectedColonAtStart,
  ExpectedObjectCommaOrEnd,
  TrailingComma,
  EofWhileParsingIdMap,

  EofWhileParsingArray,
  ExpectedArrayCommaOrEnd,

  EofWhileParsingValue,
  TrailingCharacters,
  RecursionLimitExceeded,
}

export class SerDeError extends Error{
  readonly column: number;
  readonly line: number;
  readonly code: SerDeErrorCode;

  constructor(column: number, line: number, code: SerDeErrorCode){
    super();
    this.column = column;
    this.line = line;
    this.code = code;
  }

  static code(code: SerDeErrorCode): SerDeError{
    return new SerDeError(0, 0, code);
  }

  static syntax(code: SerDeErrorCode, column: number, line: number): SerDeError{
    return new SerDeError(column, line, code);
  }
}