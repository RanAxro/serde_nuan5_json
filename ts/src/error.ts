export enum Nuan5JsonSerdeErrorCode{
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
  KeyMustBeFinite,
  KeyMustBePositiveInteger,
  NumericKeyOutOfRange,
  ExpectedNumericKey,

  EofWhileParsingObject,
  ExpectedColon,
  ExpectedColonAtStart,
  ExpectedObjectCommaOrEnd,
  TrailingComma,
  EofWhileParsingNumericMap,

  EofWhileParsingArray,
  ExpectedArrayCommaOrEnd,

  EofWhileParsingValue,
  TrailingCharacters,
  RecursionLimitExceeded,
  InvalidOption,
}

export enum Nuan5JsonSerdeType{
  Boolean,
  Number,
  Bigint,
  String,
  Null,
  Array,
  NumericMap,
  Object,
}

export class Nuan5JsonSerdeError extends Error{
  readonly column: number;
  readonly line: number;
  readonly code: Nuan5JsonSerdeErrorCode;
  readonly expected: Nuan5JsonSerdeType | undefined;
  readonly unexpected: Nuan5JsonSerdeType | undefined;

  constructor(
    column: number,
    line: number,
    code: Nuan5JsonSerdeErrorCode,
    expected: Nuan5JsonSerdeType | undefined = undefined,
    unexpected: Nuan5JsonSerdeType | undefined = undefined,
    message: string = "",
  ){
    super(message);
    this.name = "Nuan5JsonSerdeError";
    this.column = column;
    this.line = line;
    this.code = code;
    this.expected = expected;
    this.unexpected = unexpected;
  }

  static code(code: Nuan5JsonSerdeErrorCode): Nuan5JsonSerdeError{
    return new Nuan5JsonSerdeError(0, 0, code);
  }

  static option(name: string, expected: string): Nuan5JsonSerdeError{
    return new Nuan5JsonSerdeError(
      0,
      0,
      Nuan5JsonSerdeErrorCode.InvalidOption,
      undefined,
      undefined,
      'Option "' + name + '" must be ' + expected + ".",
    );
  }

  static syntax(code: Nuan5JsonSerdeErrorCode, column: number, line: number): Nuan5JsonSerdeError{
    return new Nuan5JsonSerdeError(column, line, code);
  }

  static invalidType(
    expected: Nuan5JsonSerdeType,
    unexpected: Nuan5JsonSerdeType,
    column: number,
    line: number,
  ): Nuan5JsonSerdeError{
    return new Nuan5JsonSerdeError(
      column,
      line,
      Nuan5JsonSerdeErrorCode.InvalidType,
      expected,
      unexpected,
    );
  }
}
