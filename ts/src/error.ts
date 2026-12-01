export enum SerDeErrorCode{
  InvalidType,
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

export enum SerDeType{
  Boolean,
  Number,
  Bigint,
  String,
  Null,
  Array,
  Object,
}

export class SerDeError extends Error{
  readonly column: number;
  readonly line: number;
  readonly code: SerDeErrorCode;
  readonly expected: SerDeType | undefined;
  readonly unexpected: SerDeType | undefined;

  constructor(
    column: number,
    line: number,
    code: SerDeErrorCode,
    expected: SerDeType | undefined = undefined,
    unexpected: SerDeType | undefined = undefined,
  ){
    super();
    this.column = column;
    this.line = line;
    this.code = code;
    this.expected = expected;
    this.unexpected = unexpected;
  }

  static code(code: SerDeErrorCode): SerDeError{
    return new SerDeError(0, 0, code);
  }

  static syntax(code: SerDeErrorCode, column: number, line: number): SerDeError{
    return new SerDeError(column, line, code);
  }

  static invalidType(expected: SerDeType, unexpected: SerDeType, column: number, line: number): SerDeError{
    return new SerDeError(column, line, SerDeErrorCode.InvalidType, expected, unexpected);
  }
}