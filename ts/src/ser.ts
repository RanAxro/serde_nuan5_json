

enum CharEscapeKind {
  Quote = "Quote",
  ReverseSolidus = "ReverseSolidus",
  Solidus = "Solidus",
  Backspace = "Backspace",
  FormFeed = "FormFeed",
  LineFeed = "LineFeed",
  CarriageReturn = "CarriageReturn",
  Tab = "Tab",
  AsciiControl = "AsciiControl",
}

type CharEscape =
  | { kind: CharEscapeKind.Quote }
  | { kind: CharEscapeKind.ReverseSolidus }
  | { kind: CharEscapeKind.Solidus }
  | { kind: CharEscapeKind.Backspace }
  | { kind: CharEscapeKind.FormFeed }
  | { kind: CharEscapeKind.LineFeed }
  | { kind: CharEscapeKind.CarriageReturn }
  | { kind: CharEscapeKind.Tab }
  | { kind: CharEscapeKind.AsciiControl; char: string };

const CharEscape = {
  Quote: { kind: CharEscapeKind.Quote },
  ReverseSolidus: { kind: CharEscapeKind.ReverseSolidus },
  Solidus: { kind: CharEscapeKind.Solidus },
  Backspace: { kind: CharEscapeKind.Backspace },
  FormFeed: { kind: CharEscapeKind.FormFeed },
  LineFeed: { kind: CharEscapeKind.LineFeed },
  CarriageReturn: { kind: CharEscapeKind.CarriageReturn },
  Tab: { kind: CharEscapeKind.Tab },
  AsciiControl: (char: string): CharEscape => ({
    kind: CharEscapeKind.AsciiControl,
    char,
  }),
} satisfies Record<string, CharEscape | ((char: string) => CharEscape)>;



abstract class Formatter{
  /* @inline */
  writeNull(buf: string): string{
    return buf + "null";
  }
  /* @inline */
  writeBool(buf: string, value: boolean): string{
    return buf + (value ? "true" : "false");
  }
  /* @inline */
  writeNumber(buf: string, value: number): string{
    return buf + value;
  }
  /* @inline */
  writeBigint(buf: string, value: bigint): string{
    return buf + value.toString(10);
  }
  /* @inline */
  writeNumberStr(buf: string, value: string): string{
    return buf + value;
  }
  /* @inline */
  beginString(buf: string): string{
    return buf + '"';
  }
  /* @inline */
  endString(buf: string): string{
    return buf + '"';
  }
  /* @inline */
  writeStringFragment(buf: string, fragment: string): string{
    return buf + fragment;
  }
  /* @inline */
  writeString(buf: string, value: string): string{
    return buf + '"' + value + '"';
  }
  /* @inline */
  writeCharEscape(buf: string, carhEscape: CharEscape): string{
    switch(carhEscape.kind){
      case CharEscapeKind.Quote:
        return buf + '\\"';
      case CharEscapeKind.ReverseSolidus:
        return buf + "\\\\";
      case CharEscapeKind.Solidus:
        return buf + "\\/";
      case CharEscapeKind.Backspace:
        return buf + "\\b";
      case CharEscapeKind.FormFeed:
        return buf + "\\f";
      case CharEscapeKind.LineFeed:
        return buf + "\\n";
      case CharEscapeKind.CarriageReturn:
        return buf + "\\r";
      case CharEscapeKind.Tab:
        return buf + "\\t";
      case CharEscapeKind.AsciiControl:
        return buf + "\\u" + carhEscape.char.charCodeAt(0).toString(16).padStart(4, "0");
    }
  }
  /* @inline */
  beginArray(buf: string): string{
    return buf + "[";
  }
  /* @inline */
  endArray(buf: string): string{
    return buf + "]";
  }
  /* @inline */
  beginArrayValue(buf: string, first: boolean): string{
    return first ? buf : buf + ",";
  }
  /* @inline */
  endArrayValue(buf: string): string{
    return buf;
  }
  /* @inline */
  beginObject(buf: string): string{
    return buf + "{";
  }
  /* @inline */
  endObject(buf: string): string{
    return buf + "}";
  }
  /* @inline */
  beginObjectKey(buf: string, first: boolean): string{
    return first ? buf : buf + ",";
  }
  /* @inline */
  endObjectKey(buf: string): string{
    return buf;
  }
  /* @inline */
  beginObjectValue(buf: string): string{
    return buf + ":";
  }
  /* @inline */
  endObjectValue(buf: string): string{
    return buf;
  }
  /* @inline */
  beginIdMap(buf: string): string{
    return buf + "[:";
  }
  /* @inline */
  endIdMap(buf: string): string{
    return buf + "]";
  }
  /* @inline */
  beginIdMapKey(buf: string, first: boolean): string{
    return first ? buf : buf + ",";
  }
  /* @inline */
  endIdMapKey(buf: string): string{
    return buf;
  }
  /* @inline */
  beginIdMapValue(buf: string): string{
    return buf + ":";
  }
  /* @inline */
  endIdMapValue(buf: string): string{
    return buf;
  }
  /* @inline */
  writeRawFragment(buf: string, fragment: string): string{
    return buf + fragment;
  }
}

class CompactFormatter extends Formatter{

}

class PrettyFormatter extends Formatter{
  protected currentIndent: number;
  protected hasValue: boolean;
  protected indent: string;

  constructor(indent: string = "  "){
    super();
    this.currentIndent = 0;
    this.hasValue = false;
    this.indent = indent;
  }

  /* @inline */
  private writeIndent(buf: string): string{
    let depth = this.currentIndent;
    while(depth-- > 0){
      buf += this.indent;
    }
    return buf;
  }

  /* @inline */
  override beginArray(buf: string): string{
    this.currentIndent += 1;
    this.hasValue = false;
    return buf + "[";
  }
  /* @inline */
  override endArray(buf: string): string{
    this.currentIndent -= 1;
    if(this.hasValue){
      buf += "\n";
      buf = this.writeIndent(buf);
    }
    return buf + "]";
  }
  /* @inline */
  override beginArrayValue(buf: string, first: boolean): string{
    buf += (first ? "\n" : ",\n");
    return this.writeIndent(buf);
  }
  /* @inline */
  override endArrayValue(buf: string): string{
    this.hasValue = true;
    return buf;
  }
  /* @inline */
  override beginObject(buf: string): string{
    this.currentIndent += 1;
    this.hasValue = false;
    return buf + "{";
  }
  /* @inline */
  override endObject(buf: string): string{
    this.currentIndent -= 1;
    if(this.hasValue){
      buf += "\n";
      buf = this.writeIndent(buf);
    }
    return buf + "}";
  }
  /* @inline */
  override beginObjectKey(buf: string, first: boolean): string{
    buf += (first ? "\n" : ",\n");
    return this.writeIndent(buf);
  }
  /* @inline */
  override beginObjectValue(buf: string): string{
    return buf + ": ";
  }
  /* @inline */
  override endObjectValue(buf: string): string{
    this.hasValue = true;
    return buf;
  }
  /* @inline */
  override beginIdMap(buf: string): string{
    this.currentIndent += 1;
    this.hasValue = false;
    return buf + "[:";
  }
  /* @inline */
  override endIdMap(buf: string): string{
    this.currentIndent -= 1;
    if(this.hasValue){
      buf += "\n";
      buf = this.writeIndent(buf);
    }
    return buf + "]";
  }
  /* @inline */
  override beginIdMapKey(buf: string, first: boolean): string{
    buf += (first ? "\n" : ",\n");
    return this.writeIndent(buf);
  }
  /* @inline */
  override beginIdMapValue(buf: string): string{
    return buf + ": ";
  }
  /* @inline */
  override endIdMapValue(buf: string): string{
    this.hasValue = true;
    return buf;
  }
}