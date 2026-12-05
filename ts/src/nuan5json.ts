import { NumericMapFeature, PrettyFormatter, CompactFormatter, Nuan5JsonSerializer } from "./ser";
import { Nuan5JsonDeserializer } from "./de";
import { ANY_VISITOR } from "./core/de/impl";

export namespace Nuan5Json{
  export const COMPACTFORMATTER = new CompactFormatter();

  export interface SerializeOptions{
    pretty?: boolean;
    indent?: string;
    numericMapFeature?: NumericMapFeature;
    sparseThreshold?: number;
  }

  export function serialize(value: unknown, options: SerializeOptions = {}): string{
    const formatter = options.pretty
      ? new PrettyFormatter(options.indent ?? "  ")
      : COMPACTFORMATTER;
    const serializer = new Nuan5JsonSerializer(formatter, options.numericMapFeature, options.sparseThreshold);
    serializer.serializeAny(value);
    return serializer.output;
  }

  export interface DeserializeOptions{
    remainingDepth?: number;
  }

  export function deserialize(value: string, options: DeserializeOptions = {}): unknown{
    const de = new Nuan5JsonDeserializer(value, options.remainingDepth);
    return de.deserializeAny(ANY_VISITOR);
  }
}