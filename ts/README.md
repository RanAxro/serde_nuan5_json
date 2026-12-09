# serde-nuan5-json (TypeScript)

Typed serialization and deserialization for **nuan5json**, an extended JSON
format with native support for values that ordinary JSON cannot represent.

Repository: [RanAxro/serde_nuan5_json](https://github.com/RanAxro/serde_nuan5_json)

Feature specification: [root README](https://github.com/RanAxro/serde_nuan5_json#features)

The TypeScript package provides:

- typed schemas with automatic TypeScript type inference;
- untyped `serializeAny` and `deserializeAny` helpers;
- `bigint`, `Date`, `RegExp`, `Map`, and `Set` support;
- compact and pretty output;
- NumericMap and sparse-array encoding;
- configurable `NaN` and `Infinity` handling;
- syntax-aware errors with line and column information;
- ESM, CommonJS, and TypeScript declaration output.

## Feature coverage

This TypeScript implementation covers every feature currently listed in the
[root README](https://github.com/RanAxro/serde_nuan5_json#features):

- NumericMap values with negative, decimal, and exponent notation keys;
- positive-integer NumericMaps that degenerate into SparseArrays;
- empty Array and NumericMap serialization as `{}`;
- the configurable SparseArray maximum-key threshold;
- sparse-array detection based on valid length and valid element count;
- preservation of `null` entries that must not use compact array encoding;
- finite IEEE 754 double-precision number parsing and overflow detection;
- configurable serialization precision;
- rejecting, nulling, or preserving `NaN` and `Infinity`;
- strict or permissive parsing of non-standard number syntax.

`numberPrecision` values greater than `16` are also accepted as a TypeScript
implementation extension; they disable precision reduction and retain normal
JavaScript number formatting.

## Contents

- [Feature coverage](#feature-coverage)
- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Main API](#main-api)
- [Presets](#presets)
- [Untyped serialization](#untyped-serialization)
- [Schema basics](#schema-basics)
- [NumericMap and sparse arrays](#numericmap-and-sparse-arrays)
- [Special numbers](#special-numbers)
- [Serialization options](#serialization-options)
- [Deserialization options](#deserialization-options)
- [Error handling](#error-handling)
- [Circular references](#circular-references)
- [Custom schema behavior](#custom-schema-behavior)
- [Low-level API](#low-level-api)
- [Development](#development)

## Requirements

- Node.js 20 or newer
- An ESM or CommonJS TypeScript/JavaScript project
- pnpm 11 when developing from source

## Installation

```sh
npm install serde-nuan5-json
```

Other package managers:

```sh
pnpm add serde-nuan5-json
yarn add serde-nuan5-json
```

CommonJS:

```js
const { Nuan5Json, object, string } = require("serde-nuan5-json");
```

Install from the repository checkout:

```sh
git clone https://github.com/RanAxro/serde_nuan5_json.git
cd serde_nuan5_json/ts
pnpm install
pnpm build
```

The build writes ESM, CommonJS, and declaration files to `ts/dist/`.

## Quick start

```ts
import { Nuan5Json, array, bigint, date, object, string, type Infer } from "serde-nuan5-json";

const UserSchema = object({
  id: bigint(),
  name: string(),
  tags: array(string()).default([]),
  createdAt: date().optional(),
});

type User = Infer<typeof UserSchema>;
// {
//   id: bigint;
//   name: string;
//   tags: string[];
//   createdAt: Date | undefined;
// }

const user: User = {
  id: 9007199254740993n,
  name: "Ran",
  tags: ["parser"],
  createdAt: new Date("2024-01-02T03:04:05.000Z"),
};

const encoded = Nuan5Json.serialize(user, UserSchema, { pretty: true });
const decoded = Nuan5Json.deserialize(encoded, UserSchema);
```

`serialize` and `deserialize` throw on failure. Use the corresponding `try*`
functions when a `Result` is easier to handle:

```ts
const result = Nuan5Json.tryDeserialize(encoded, UserSchema);

if (result.ok) {
  console.log(result.data.name);
} else {
  console.error(result.error);
}
```

## Main API

| Function                                 | Purpose                                         |
| ---------------------------------------- | ----------------------------------------------- |
| `serializeAny(value, options?)`          | Serialize an untyped JavaScript value           |
| `trySerializeAny(value, options?)`       | Untyped serialization returning `Result`        |
| `serialize(value, schema, options?)`     | Serialize with type checking and inference      |
| `trySerialize(value, schema, options?)`  | Schema-based serialization returning `Result`   |
| `deserializeAny(text, options?)`         | Deserialize without a schema                    |
| `tryDeserializeAny(text, options?)`      | Untyped deserialization returning `Result`      |
| `deserialize(text, schema, options?)`    | Deserialize to an inferred TypeScript type      |
| `tryDeserialize(text, schema, options?)` | Schema-based deserialization returning `Result` |
| `detectCircularReferences(value)`        | Check for cycles before serialization           |

A `Result` has the following shape:

```ts
type Result<T, E extends Error> = { ok: true; data: T } | { ok: false; error: E };
```

## Presets

Three frozen option presets are available under `Nuan5Json.presets`. Each
preset separates serialization and deserialization options:

```ts
Nuan5Json.presets.infinityNikki.serialize;
Nuan5Json.presets.infinityNikki.deserialize;
```

| Option                 | `infinityNikki`   | `standardJson` | `preserveInformation` |
| ---------------------- | ----------------- | -------------- | --------------------- |
| `pretty`               | `false`           | `false`        | `false`               |
| `indent`               | `"  "`            | `"  "`         | `"  "`                |
| `numberPrecision`      | `14`              | `17`           | `17`                  |
| `numericMapFeature`    | `OnlySparseArray` | `None`         | `All`                 |
| `sparseRatio`          | `2`               | `0`            | `2`                   |
| `sparseThreshold`      | `10`              | `0`            | `0`                   |
| `invalidNumberFeature` | `Deny`            | `Deny`         | `AsLiteral`           |
| `remainingDepth`       | `1000`            | `128`          | `1000`                |
| `autoBigint`           | `false`           | `false`        | `true`                |
| `allowInvalidTails`    | `false`           | `false`        | `true`                |
| `allowInfinity`        | `false`           | `false`        | `true`                |
| `allowInvalidNumber`   | `false`           | `false`        | `true`                |
| `sparseArrayMaxLength` | `1000`            | `0`            | `1000`                |

- `infinityNikki` matches the documented Infinity Nikki defaults, including
  `remainingDepth: 1000`, precision `14`, sparse threshold `10`, and strict
  rejection of `NaN` and `Infinity` during serialization.
- `standardJson` favors conventional JSON behavior: no NumericMap adaptation,
  no sparse-array conversion, lossless JavaScript number formatting, and strict
  parsing without non-standard number syntax.
- `preserveInformation` prefers round-trip fidelity: no number rounding,
  NumericMap for all numeric keys, sparse holes represented explicitly,
  automatic `bigint` parsing, and literal preservation of `NaN` and `Infinity`.

Use a preset directly:

```ts
const text = Nuan5Json.serialize(value, schema, {
  ...Nuan5Json.presets.infinityNikki.serialize,
  pretty: true,
});

const decoded = Nuan5Json.deserialize(text, schema, Nuan5Json.presets.infinityNikki.deserialize);
```

The preset objects are frozen, but their settings can be overridden safely
with object spread. Options placed after the spread take precedence.

## Untyped serialization

Use `serializeAny` when the shape is known only at runtime:

```ts
import { Nuan5Json } from "serde-nuan5-json";

const text = Nuan5Json.serializeAny({
  enabled: true,
  id: 9007199254740993n,
  values: new Set([1, 2, 3]),
});

const value = Nuan5Json.deserializeAny(text);
```

Important differences from `JSON.stringify`:

- `undefined` becomes `null` at the root or in an array, while an undefined
  object field is omitted;
- symbols become `null`;
- `bigint` is written as an integer literal;
- `Date` is written as an ISO 8601 string;
- `RegExp` is encoded as `{ "source": "...", "flags": "..." }`;
- `Set` is encoded as an array;
- `Map` is encoded as an object, NumericMap, or compact array depending on its
  keys;
- `NaN` and `Infinity` are rejected by default.

Prefer typed schemas when the structure is known. Untyped deserialization
cannot reconstruct `Map`, `Set`, `Date`, or `RegExp` from the encoded value
without the original schema.

## Schema basics

Schemas are ordinary composable values. The inferred type is available through
`Infer<typeof schema>`.

### Primitive schemas

| Schema                    | Inferred value          |
| ------------------------- | ----------------------- |
| `boolean()`               | `boolean`               |
| `number()`                | `number`                |
| `bigint()`                | `bigint`                |
| `string()`                | `string`                |
| `date()`                  | `Date`                  |
| `regExp()`                | `RegExp`                |
| `none()`                  | `null`                  |
| `any()`                   | `any`                   |
| `unknown()`               | `unknown`               |
| `literal(value)`          | Literal type of `value` |
| `enumeration([1, 2])`     | `1` or `2`              |
| `enumeration(["a", "b"])` | `"a"` or `"b"`          |
| `enumOf(SomeEnum)`        | Native enum value union |

Example:

```ts
import { enumeration, literal, object } from "serde-nuan5-json";

const StateSchema = enumeration(["idle", "running", "stopped"] as const);

const EventSchema = object({
  version: literal(2),
  state: StateSchema,
});
```

`literal(undefined)` creates a schema whose value is `undefined`.

### Objects

There are three object strategies:

| Factory               | Unknown fields                                                  |
| --------------------- | --------------------------------------------------------------- |
| `object(shape)`       | Ignored during deserialization and omitted during serialization |
| `looseObject(shape)`  | Preserved                                                       |
| `strictObject(shape)` | Rejected                                                        |

Object schemas support immutable field transformations:

```ts
import { Nuan5Json, number, object, string } from "serde-nuan5-json";

const UserSchema = object({
  id: number(),
  name: string(),
})
  .rename({ name: "nickname" })
  .alias({ id: ["ID"] })
  .denyUnknownFields();

const text = Nuan5Json.serialize({ id: 1, name: "Ran" }, UserSchema);
// {"id":1,"nickname":"Ran"}

const user = Nuan5Json.deserialize('{"ID":1,"nickname":"Ran"}', UserSchema);
// { id: 1, name: "Ran" }
```

- `rename` changes field names and is also accepted during deserialization.
  Successive calls merge with existing entries and overwrite only the fields
  included in the new call.
- `replaceRename` replaces the entire rename table instead of merging with
  existing entries.
- `alias` adds additional names accepted during deserialization.
- `denyUnknownFields()` converts the schema to a strict object schema.
- `extend(shape)` adds or replaces fields without mutating the original schema
  and is available on `object()`, `looseObject()`, and `strictObject()` schemas.
  The extended schema keeps its unknown-field strategy and existing field
  renames and aliases.

### Optional, nullable, and default values

```ts
import { object, number, string } from "serde-nuan5-json";

const Schema = object({
  required: string(),
  optional: string().optional(),
  nullable: number().nullable(),
  defaulted: number().default(42),
});
```

- `optional()` infers `T | undefined`. A missing field and an explicit `null`
  both deserialize to `undefined`.
- `nullable()` infers `T | null` and preserves `null`.
- `default(value)` applies when an object field is missing. Array, Map, and Set
  defaults are cloned for each deserialized value.
- `optional()` is intentionally unavailable on `none()` and schemas created by
  `nullable()`.

### Collections

| Schema            | Inferred value                                |
| ----------------- | --------------------------------------------- |
| `array(item)`     | `Infer<typeof item>[]`                        |
| `tuple([a, b])`   | A fixed tuple inferred from its item schemas  |
| `set(item)`       | `Set<Infer<typeof item>>`                     |
| `map(key, value)` | `Map<Infer<typeof key>, Infer<typeof value>>` |
| `record(value)`   | `Record<string, Infer<typeof value>>`         |

```ts
import { array, map, number, object, string, tuple } from "serde-nuan5-json";

const InventorySchema = object({
  position: tuple([number(), number()]),
  names: array(string()),
  counts: map(string(), number()),
});
```

Tuples require exactly the declared number of elements.

### Unions

#### Ordered union

`union(...variants)` tries variants in declaration order:

```ts
import { date, number, string, union } from "serde-nuan5-json";

const Timestamp = union(number(), date(), string());
```

Order matters when multiple variants can accept the same input. For example,
put `string()` after `date()` only if ISO date strings should become `Date`
objects.

#### Single-tag union

`tagUnion(shape)` encodes a value as an object with exactly one known key:

```ts
import { number, object, string, tagUnion } from "serde-nuan5-json";

const Message = tagUnion({
  text: string(),
  stats: object({ count: number() }),
});

// { "text": "hello" }
// { "stats": { "count": 3 } }
```

#### Discriminated union

`discriminatedUnion(field, variants)` selects an object schema from a literal
discriminator:

```ts
import { discriminatedUnion, literal, number, object, string } from "serde-nuan5-json";

const Shape = discriminatedUnion("type", [
  object({
    type: literal("circle"),
    radius: number(),
  }),
  object({
    type: literal("square"),
    side: number(),
  }),
]);
```

Every variant must contain the discriminator field with a `literal()` schema,
and discriminator values must be unique. The `field` argument is the property
name defined in each variant schema. During deserialization, the union also
accepts names provided through that field's `alias()` mapping. When the field
has a `rename()` mapping, only the renamed name and aliases are accepted; the
original internal field name is excluded.

## NumericMap and sparse arrays

A NumericMap uses a numeric key while retaining object-like key/value pairs:

```text
[:2:"value",6:"another"]
```

Untyped deserialization represents a NumericMap as a plain object with string
keys. Use a `map()` schema when the result must be a JavaScript `Map`.

Maps with positive integer keys may be encoded as compact arrays when the
largest key is within the sparse threshold:

```ts
const value = new Map([
  [2, "v2"],
  [6, "v6"],
]);

Nuan5Json.serializeAny(value);
// [null,"v2",null,null,null,"v6"]
```

Sparse arrays may use NumericMap when most entries are missing:

```ts
const value = new Array(100);
value[0] = "v1";
value[50] = "v51";

Nuan5Json.serializeAny(value);
// [:1:"v1",51:"v51"]
```

`NumericMapFeature` controls how Maps are encoded:

| Value             | Behavior                                                          |
| ----------------- | ----------------------------------------------------------------- |
| `None`            | Do not use adaptive NumericMap encoding                           |
| `OnlySparseArray` | Use compact arrays/NumericMaps for suitable numeric keys; default |
| `All`             | Allow all finite numeric keys to use NumericMap encoding          |

Use the corresponding typed schema when the decoded value must be a `Map`:

```ts
import { Nuan5Json, map, number, string } from "serde-nuan5-json";

const ScoreMap = map(number(), string());
const text = Nuan5Json.serialize(new Map([[2, "v2"]]), ScoreMap);
const scores = Nuan5Json.deserialize(text, ScoreMap);
// Map<number, string>
```

## Special numbers

`NaN` and `Infinity` are rejected by default. `invalidNumberFeature` controls
typed and untyped serialization:

```ts
import { InvalidNumberFeature, Nuan5Json } from "serde-nuan5-json";

const text = Nuan5Json.serializeAny([NaN, Infinity], {
  invalidNumberFeature: InvalidNumberFeature.AsLiteral,
});

// [NaN,Infinity]
Nuan5Json.deserializeAny(text, { allowInvalidNumber: true });
```

Available modes:

| Mode                             | Output                    |
| -------------------------------- | ------------------------- |
| `InvalidNumberFeature.Deny`      | Return an error; default  |
| `InvalidNumberFeature.AsNull`    | Write `null`              |
| `InvalidNumberFeature.AsLiteral` | Write `NaN` or `Infinity` |

Literal invalid numbers require `allowInvalidNumber: true` when reading them
back.

## Serialization options

```ts
Nuan5Json.serialize(value, schema, {
  pretty: true,
  indent: "  ",
  numberPrecision: 14,
  numericMapFeature: NumericMapFeature.OnlySparseArray,
  sparseRatio: 2,
  sparseThreshold: 10,
  invalidNumberFeature: InvalidNumberFeature.Deny,
});
```

| Option                 | Default           | Constraint and behavior                                                |
| ---------------------- | ----------------- | ---------------------------------------------------------------------- |
| `pretty`               | `false`           | Enables multi-line output                                              |
| `indent`               | `"  "`            | Must contain only whitespace characters; empty string is allowed       |
| `numberPrecision`      | `14`              | Positive integer. Values greater than `16` disable precision reduction |
| `numericMapFeature`    | `OnlySparseArray` | Controls adaptive Map/NumericMap encoding                              |
| `sparseRatio`          | `2`               | Non-negative integer used by sparse-array detection                    |
| `sparseThreshold`      | `10`              | Non-negative integer used as the compact-array key threshold           |
| `invalidNumberFeature` | `Deny`            | Controls `NaN` and `Infinity` serialization                            |

The default number precision is intentionally lossy. Use `numberPrecision: 17`
to preserve the normal JavaScript `number` representation:

```ts
Nuan5Json.serializeAny(0.1 + 0.2);
// "0.3"

Nuan5Json.serializeAny(0.1 + 0.2, { numberPrecision: 17 });
// "0.30000000000000004"
```

## Deserialization options

| Option                 | Default | Behavior                                                                     |
| ---------------------- | ------- | ---------------------------------------------------------------------------- |
| `remainingDepth`       | `128`   | Positive maximum nesting depth                                               |
| `autoBigint`           | `false` | Convert unsafe integers to `bigint` in `deserializeAny`                      |
| `allowInvalidTails`    | `true`  | Allow trailing non-whitespace after the root value                           |
| `allowInfinity`        | `false` | Allow finite-looking literals that overflow to infinity                      |
| `allowInvalidNumber`   | `false` | Allow `NaN`, `Infinity`, hexadecimal, and leading-zero syntax                |
| `sparseArrayMaxLength` | `1000`  | Non-negative maximum array length when converting Object/NumericMap to Array |

The general API default for `remainingDepth` is `128`. The
`infinityNikki.deserialize` preset explicitly raises it to `1000`.

Use `autoBigint` for untyped numbers that may be outside JavaScript's safe
integer range:

```ts
Nuan5Json.deserializeAny("9007199254740993", { autoBigint: true });
// 9007199254740993n
```

For strict parsing of untrusted input, disable permissive tails:

```ts
Nuan5Json.tryDeserializeAny(text, {
  allowInvalidTails: false,
  allowInfinity: false,
  allowInvalidNumber: false,
});
```

Invalid option values are reported as `Nuan5JsonSerdeError` with
`Nuan5JsonSerdeErrorCode.InvalidOption`.

## Error handling

The `try*` APIs return a discriminated `Result` and do not throw for normal
syntax, option, or schema validation failures.

```ts
import { Nuan5Json, Nuan5JsonSerdeError } from "serde-nuan5-json";

const result = Nuan5Json.tryDeserialize('{"value":', UserSchema);

if (!result.ok) {
  if (result.error instanceof Nuan5JsonSerdeError) {
    console.error({
      code: result.error.code,
      line: result.error.line,
      column: result.error.column,
      message: result.error.message,
    });
  } else {
    console.error(result.error);
  }
}
```

`Nuan5JsonSerdeError` reports parser, recursion, and option errors. Not every
schema mismatch uses this class, so handle the general `Error` case as shown
above.

## Circular references

Cyclic object graphs cannot be serialized. Check them first when input is not
under your control:

```ts
const value: Record<string, unknown> = {};
value.self = value;

Nuan5Json.detectCircularReferences(value);
// true
```

Shared references are allowed as long as they do not form a cycle.

## Custom schema behavior

Common schemas also expose advanced wrappers:

- `invalid(fallback)` writes or returns the fallback after a serialization or
  deserialization error;
- `error((value, error) => fallback)` selects a fallback from the failed value
  and error;
- `serdeWith({ ser, de })` installs custom low-level serialization or
  deserialization functions.

Use these wrappers deliberately: they intentionally suppress the original
schema mismatch.

## Low-level API

The package also exports `Nuan5JsonSerializer`, `Nuan5JsonDeserializer`,
`Serializer`, `Deserializer`, visitors, inspectors, and formatters. These are
primarily building blocks for custom codecs and generated code.

Most applications should use the `Nuan5Json` and schema APIs above. Direct use
of the low-level API couples callers to the streaming serializer/deserializer
contract.

## Development

Install dependencies:

```sh
pnpm install
```

Run the test suite and checks:

```sh
pnpm test
pnpm typecheck
pnpm lint
pnpm build
pnpm check
```

Other useful commands:

```sh
pnpm test:watch
pnpm test:coverage
pnpm format
pnpm check:package
```

The build produces ESM, CommonJS, and declaration files in `dist/`. Only
`dist/` is included in the published package; `prepack` runs the build
automatically.

## License

MIT
