import { inspect, isDeepStrictEqual } from "node:util";

import { parsing, transform } from "json-test-suite";
import { describe, expect, it } from "vitest";

import { any, array } from "../src/core/schema/impl";
import { Nuan5Json } from "../src/nuan5json";
import { InvalidNumberFeature, NumericMapFeature } from "../src/ser";

type DeserializeOptions = Nuan5Json.DeserializeOptions;
type SerializeOptions = Nuan5Json.SerializeOptions;

interface AcceptanceCount {
  accepted: number;
  rejected: number;
}

interface ParsingSummary {
  config: string;
  mustAccept: AcceptanceCount;
  mustReject: AcceptanceCount;
  implementationDefined: AcceptanceCount;
  violations: string[];
}

interface SerializationSummary {
  config: string;
  cases: number;
  skipped: number;
  serialized: number;
  reparsed: number;
  stable: number;
  nativeJson: number;
  bytes: number;
  violations: string[];
}

interface DeserializeConfiguration {
  name: string;
  options: Readonly<DeserializeOptions>;
  strictJson: boolean;
}

interface SerializationConfiguration {
  name: string;
  serialize: Readonly<SerializeOptions>;
  deserialize: Readonly<DeserializeOptions>;
}

const deserializeConfigurations: readonly DeserializeConfiguration[] = [
  {
    name: "standardJson",
    options: Nuan5Json.presets.standardJson.deserialize,
    strictJson: true,
  },
  {
    name: "infinityNikki",
    options: Nuan5Json.presets.infinityNikki.deserialize,
    strictJson: true,
  },
  {
    name: "preserveInformation",
    options: Nuan5Json.presets.preserveInformation.deserialize,
    strictJson: false,
  },
];

const serializationConfigurations: readonly SerializationConfiguration[] = [
  {
    name: "standardJson",
    serialize: Nuan5Json.presets.standardJson.serialize,
    deserialize: Nuan5Json.presets.standardJson.deserialize,
  },
  {
    name: "infinityNikki",
    serialize: Nuan5Json.presets.infinityNikki.serialize,
    deserialize: Nuan5Json.presets.infinityNikki.deserialize,
  },
  {
    name: "preserveInformation",
    serialize: Nuan5Json.presets.preserveInformation.serialize,
    deserialize: Nuan5Json.presets.preserveInformation.deserialize,
  },
  {
    name: "standardJson/pretty",
    serialize: {
      ...Nuan5Json.presets.standardJson.serialize,
      pretty: true,
      indent: "\t",
    },
    deserialize: Nuan5Json.presets.standardJson.deserialize,
  },
  {
    name: "infinityNikki/precision-1",
    serialize: {
      ...Nuan5Json.presets.infinityNikki.serialize,
      numberPrecision: 1,
    },
    deserialize: Nuan5Json.presets.infinityNikki.deserialize,
  },
  {
    name: "infinityNikki/precision-6",
    serialize: {
      ...Nuan5Json.presets.infinityNikki.serialize,
      numberPrecision: 6,
    },
    deserialize: Nuan5Json.presets.infinityNikki.deserialize,
  },
  {
    name: "infinityNikki/precision-17",
    serialize: {
      ...Nuan5Json.presets.infinityNikki.serialize,
      numberPrecision: 17,
    },
    deserialize: Nuan5Json.presets.infinityNikki.deserialize,
  },
  {
    name: "preserveInformation/noNumericMap",
    serialize: {
      ...Nuan5Json.presets.preserveInformation.serialize,
      numericMapFeature: NumericMapFeature.None,
    },
    deserialize: Nuan5Json.presets.preserveInformation.deserialize,
  },
  {
    name: "infinityNikki/compactMaps",
    serialize: {
      ...Nuan5Json.presets.infinityNikki.serialize,
      sparseRatio: 0,
      sparseThreshold: 100,
    },
    deserialize: Nuan5Json.presets.infinityNikki.deserialize,
  },
];

const serializerCorpus: ReadonlyArray<{ readonly name: string; readonly input: string }> = [
  ...parsing.filter((test) => test.name.startsWith("y_")),
  ...transform,
];

function countAcceptance(result: { readonly ok: boolean }, counter: AcceptanceCount): void {
  if (result.ok) {
    counter.accepted += 1;
  } else {
    counter.rejected += 1;
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function runParsingSuite(configuration: DeserializeConfiguration): ParsingSummary {
  const mustAccept: AcceptanceCount = { accepted: 0, rejected: 0 };
  const mustReject: AcceptanceCount = { accepted: 0, rejected: 0 };
  const implementationDefined: AcceptanceCount = { accepted: 0, rejected: 0 };
  const violations: string[] = [];

  const tailProbe: DeserializeOptions = {
    ...configuration.options,
    allowInvalidNumber: false,
    allowInfinity: false,
  };
  const numberProbe: DeserializeOptions = {
    ...configuration.options,
    allowInvalidTails: false,
  };

  for (const test of parsing) {
    const result = Nuan5Json.tryDeserializeAny(test.input, configuration.options);

    if (test.name.startsWith("y_")) {
      countAcceptance(result, mustAccept);
      if (!result.ok) {
        violations.push(`${test.name}: mandatory JSON was rejected`);
      }
      continue;
    }

    if (test.name.startsWith("n_")) {
      countAcceptance(result, mustReject);
      if (configuration.strictJson && result.ok) {
        violations.push(`${test.name}: invalid JSON was accepted`);
      }
      if (!configuration.strictJson && result.ok) {
        const acceptedAsTail = Nuan5Json.tryDeserializeAny(test.input, tailProbe).ok;
        const acceptedAsNumber = Nuan5Json.tryDeserializeAny(test.input, numberProbe).ok;
        if (!acceptedAsTail && !acceptedAsNumber) {
          violations.push(
            `${test.name}: permissive acceptance was not explained by an enabled option`,
          );
        }
      }
      continue;
    }

    countAcceptance(result, implementationDefined);
  }

  return {
    config: configuration.name,
    mustAccept,
    mustReject,
    implementationDefined,
    violations,
  };
}

function runSerializationSuite(configuration: SerializationConfiguration): SerializationSummary {
  const summary: SerializationSummary = {
    config: configuration.name,
    cases: serializerCorpus.length,
    skipped: 0,
    serialized: 0,
    reparsed: 0,
    stable: 0,
    nativeJson: 0,
    bytes: 0,
    violations: [],
  };

  for (const test of serializerCorpus) {
    const decoded = Nuan5Json.tryDeserializeAny(test.input, configuration.deserialize);
    if (!decoded.ok) {
      summary.skipped += 1;
      continue;
    }

    const encoded = Nuan5Json.trySerializeAny(decoded.data, configuration.serialize);
    if (!encoded.ok) {
      summary.violations.push(`${test.name}: ${errorMessage(encoded.error)}`);
      continue;
    }
    summary.serialized += 1;
    summary.bytes += Buffer.byteLength(encoded.data);

    try {
      JSON.parse(encoded.data);
      summary.nativeJson += 1;
    } catch {
      summary.violations.push(`${test.name}: output is not standard JSON`);
    }

    const reparsed = Nuan5Json.tryDeserializeAny(encoded.data, configuration.deserialize);
    if (!reparsed.ok) {
      summary.violations.push(`${test.name}: serialized output could not be reparsed`);
      continue;
    }
    summary.reparsed += 1;

    const encodedAgain = Nuan5Json.trySerializeAny(reparsed.data, configuration.serialize);
    if (!encodedAgain.ok) {
      summary.violations.push(`${test.name}: second serialization failed`);
      continue;
    }
    if (!isDeepStrictEqual(encodedAgain.data, encoded.data)) {
      summary.violations.push(`${test.name}: second serialization was not stable`);
      continue;
    }
    summary.stable += 1;
  }

  return summary;
}

function expectConfigurationCase(name: string, actual: unknown, expected: unknown): void {
  if (!isDeepStrictEqual(actual, expected)) {
    throw new Error(`${name}: expected ${inspect(expected)}, received ${inspect(actual)}`);
  }
}

function runConfigurationMatrix(): Array<{ name: string; passed: boolean; error?: string }> {
  const sparse = new Array<string | undefined>(20);
  sparse[0] = "a";
  sparse[19] = "t";

  const cases: ReadonlyArray<{
    name: string;
    run: () => void;
  }> = [
    {
      name: "serialize precision=1",
      run: () =>
        expectConfigurationCase(
          "serialize precision=1",
          Nuan5Json.serializeAny(1.23456, { numberPrecision: 1 }),
          "1",
        ),
    },
    {
      name: "serialize precision=3",
      run: () =>
        expectConfigurationCase(
          "serialize precision=3",
          Nuan5Json.serializeAny(1.23456, { numberPrecision: 3 }),
          "1.23",
        ),
    },
    {
      name: "serialize precision=17",
      run: () =>
        expectConfigurationCase(
          "serialize precision=17",
          Nuan5Json.serializeAny(0.1 + 0.2, { numberPrecision: 17 }),
          "0.30000000000000004",
        ),
    },
    {
      name: "serialize pretty tab",
      run: () =>
        expectConfigurationCase(
          "serialize pretty tab",
          Nuan5Json.serializeAny([1, 2], { pretty: true, indent: "\t" }),
          "[\n\t1,\n\t2\n]",
        ),
    },
    {
      name: "serialize NumericMap=None",
      run: () =>
        expectConfigurationCase(
          "serialize NumericMap=None",
          Nuan5Json.serializeAny(new Map([[1.5, "value"]]), {
            numericMapFeature: NumericMapFeature.None,
          }),
          '{"1.5":"value"}',
        ),
    },
    {
      name: "serialize NumericMap=All",
      run: () =>
        expectConfigurationCase(
          "serialize NumericMap=All",
          Nuan5Json.serializeAny(new Map([[1.5, "value"]]), {
            numericMapFeature: NumericMapFeature.All,
          }),
          '[:1.5:"value"]',
        ),
    },
    {
      name: "serialize sparseRatio=0",
      run: () =>
        expectConfigurationCase(
          "serialize sparseRatio=0",
          Nuan5Json.serializeAny(sparse, { sparseRatio: 0 }),
          '[ "a",null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,"t" ]'.replaceAll(
            " ",
            "",
          ),
        ),
    },
    {
      name: "serialize sparseRatio=1",
      run: () =>
        expectConfigurationCase(
          "serialize sparseRatio=1",
          Nuan5Json.serializeAny(sparse, { sparseRatio: 1 }),
          '[:1:"a",20:"t"]',
        ),
    },
    {
      name: "serialize sparseRatio=10",
      run: () =>
        expectConfigurationCase(
          "serialize sparseRatio=10",
          Nuan5Json.serializeAny(sparse, { sparseRatio: 10 }),
          '[ "a",null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,"t" ]'.replaceAll(
            " ",
            "",
          ),
        ),
    },
    {
      name: "serialize sparseThreshold=5",
      run: () =>
        expectConfigurationCase(
          "serialize sparseThreshold=5",
          Nuan5Json.serializeAny(
            new Map([
              [1, "a"],
              [6, "b"],
            ]),
            {
              sparseThreshold: 5,
              sparseRatio: 100,
            },
          ),
          '[:1:"a",6:"b"]',
        ),
    },
    {
      name: "serialize sparseThreshold=10",
      run: () =>
        expectConfigurationCase(
          "serialize sparseThreshold=10",
          Nuan5Json.serializeAny(
            new Map([
              [1, "a"],
              [6, "b"],
            ]),
            {
              sparseThreshold: 10,
              sparseRatio: 100,
            },
          ),
          '["a",null,null,null,null,"b"]',
        ),
    },
    {
      name: "serialize invalidNumberFeature=Deny",
      run: () => {
        const denied = Nuan5Json.trySerializeAny([NaN, Infinity], {
          invalidNumberFeature: InvalidNumberFeature.Deny,
        });
        if (denied.ok) throw new Error("Invalid numbers should be denied");
      },
    },
    {
      name: "serialize invalidNumberFeature=AsNull",
      run: () =>
        expectConfigurationCase(
          "serialize invalidNumberFeature=AsNull",
          Nuan5Json.serializeAny([NaN, Infinity], {
            invalidNumberFeature: InvalidNumberFeature.AsNull,
          }),
          "[null,null]",
        ),
    },
    {
      name: "serialize invalidNumberFeature=AsLiteral",
      run: () =>
        expectConfigurationCase(
          "serialize invalidNumberFeature=AsLiteral",
          Nuan5Json.serializeAny([NaN, Infinity], {
            invalidNumberFeature: InvalidNumberFeature.AsLiteral,
          }),
          "[NaN,Infinity]",
        ),
    },
    {
      name: "deserialize allowInvalidNumber=false",
      run: () => {
        if (Nuan5Json.tryDeserializeAny("0x42", { allowInvalidNumber: false }).ok) {
          throw new Error("Invalid number should be rejected");
        }
      },
    },
    {
      name: "deserialize allowInvalidNumber=true",
      run: () =>
        expectConfigurationCase(
          "deserialize allowInvalidNumber=true",
          Nuan5Json.deserializeAny("0x42", { allowInvalidNumber: true }),
          66,
        ),
    },
    {
      name: "deserialize allowInvalidTails=false",
      run: () => {
        if (Nuan5Json.tryDeserializeAny("1 trailing", { allowInvalidTails: false }).ok) {
          throw new Error("Trailing input should be rejected");
        }
      },
    },
    {
      name: "deserialize allowInvalidTails=true",
      run: () =>
        expectConfigurationCase(
          "deserialize allowInvalidTails=true",
          Nuan5Json.deserializeAny("1 trailing", { allowInvalidTails: true }),
          1,
        ),
    },
    {
      name: "deserialize allowInfinity=false",
      run: () => {
        if (Nuan5Json.tryDeserializeAny("1e400", { allowInfinity: false }).ok) {
          throw new Error("Overflow should be rejected");
        }
      },
    },
    {
      name: "deserialize allowInfinity=true",
      run: () =>
        expectConfigurationCase(
          "deserialize allowInfinity=true",
          Nuan5Json.deserializeAny("1e400", { allowInfinity: true }),
          Infinity,
        ),
    },
    {
      name: "deserialize autoBigint=false",
      run: () =>
        expectConfigurationCase(
          "deserialize autoBigint=false",
          Nuan5Json.deserializeAny("9007199254740993", { autoBigint: false }),
          9007199254740992,
        ),
    },
    {
      name: "deserialize autoBigint=true",
      run: () =>
        expectConfigurationCase(
          "deserialize autoBigint=true",
          Nuan5Json.deserializeAny("9007199254740993", { autoBigint: true }),
          9007199254740993n,
        ),
    },
    {
      name: "deserialize remainingDepth=1",
      run: () => {
        if (Nuan5Json.tryDeserializeAny("[[]]", { remainingDepth: 1 }).ok) {
          throw new Error("Depth limit should be enforced");
        }
      },
    },
    {
      name: "deserialize remainingDepth=3",
      run: () =>
        expectConfigurationCase(
          "deserialize remainingDepth=3",
          Nuan5Json.deserializeAny("[[]]", { remainingDepth: 3 }),
          [[]],
        ),
    },
    {
      name: "deserialize sparseArrayMaxLength=2",
      run: () => {
        const decoded = Nuan5Json.tryDeserialize('[:1:"a",3:"b"]', array(any()), {
          sparseArrayMaxLength: 2,
        });
        if (decoded.ok) throw new Error("Numeric key should exceed the configured length");
      },
    },
    {
      name: "deserialize sparseArrayMaxLength=3",
      run: () => {
        const decoded = Nuan5Json.deserialize('[:1:"a",3:"b"]', array(any()), {
          sparseArrayMaxLength: 3,
        });
        expectConfigurationCase(
          "deserialize sparseArrayMaxLength=3",
          {
            length: decoded.length,
            first: decoded[0],
            hasSecond: Object.hasOwn(decoded, 1),
            second: decoded[1],
            third: decoded[2],
          },
          {
            length: 3,
            first: "a",
            hasSecond: true,
            second: null,
            third: "b",
          },
        );
      },
    },
  ];

  return cases.map((test) => {
    try {
      test.run();
      return { name: test.name, passed: true };
    } catch (error) {
      return {
        name: test.name,
        passed: false,
        error: errorMessage(error),
      };
    }
  });
}

describe("JSONTestSuite compatibility", () => {
  it("reports parsing acceptance and rejection by configuration", () => {
    const summaries = deserializeConfigurations.map(runParsingSuite);

    console.table(
      summaries.map((summary) => ({
        config: summary.config,
        "y accepted": `${summary.mustAccept.accepted}/${summary.mustAccept.accepted + summary.mustAccept.rejected}`,
        "n rejected": `${summary.mustReject.rejected}/${summary.mustReject.accepted + summary.mustReject.rejected}`,
        "i accepted": `${summary.implementationDefined.accepted}/${summary.implementationDefined.accepted + summary.implementationDefined.rejected}`,
        violations: summary.violations.length,
      })),
    );
    console.log(
      `Parsing corpus: ${parsing.length} cases ` +
        `(y=${parsing.filter((test) => test.name.startsWith("y_")).length}, ` +
        `n=${parsing.filter((test) => test.name.startsWith("n_")).length}, ` +
        `i=${parsing.filter((test) => !test.name.startsWith("y_") && !test.name.startsWith("n_")).length})`,
    );

    expect(summaries.flatMap((summary) => summary.violations)).toEqual([]);
  });

  it("reports serialization and stable round trips by configuration", () => {
    const summaries = serializationConfigurations.map(runSerializationSuite);

    console.table(
      summaries.map((summary) => ({
        config: summary.config,
        cases: summary.cases,
        skipped: summary.skipped,
        serialized: summary.serialized,
        reparsed: summary.reparsed,
        stable: summary.stable,
        "native JSON": summary.nativeJson,
        bytes: summary.bytes,
        violations: summary.violations.length,
      })),
    );

    expect(summaries.flatMap((summary) => summary.violations)).toEqual([]);
  });

  it("passes the explicit option configuration matrix", () => {
    const results = runConfigurationMatrix();

    console.table(results);
    expect(results.filter((result) => !result.passed)).toEqual([]);
  });
});
