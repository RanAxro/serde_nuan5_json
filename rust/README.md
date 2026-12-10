# serde_nuan5_json

Serde-based serialization and deserialization for nuan5json, an extended JSON
format used by Infinity Nikki.

Repository: [RanAxro/serde_nuan5_json](https://github.com/RanAxro/serde_nuan5_json)

Format specification: [root README](../README.md)

## Feature coverage

This crate does not currently define any optional Cargo features. There is no
`default`, `std`, `alloc`, or configuration feature set; the APIs and format
support described below are available with the normal dependency.

| Capability | Rust status | Notes |
| --- | --- | --- |
| Compact and pretty serialization | Available | `to_string`, `to_string_pretty`, `to_vec`, and `to_vec_pretty` |
| Deserialization from a `&str` | Available | `from_str` |
| Serde derive support | Available | Structs, enums, tuples, arrays, `Option`, and other standard Serde types |
| NumericMap with integer keys | Available | Integer-keyed maps are emitted as `[:key:value,...]` automatically |
| Negative integer NumericMap keys | Available | Use a signed key type such as `i32` or `i64` |
| Decimal and exponent NumericMap keys | Partial | Numeric key input can be parsed into a compatible key type, but automatic NumericMap output is guaranteed for integer-keyed maps |
| Untyped `Value` provided by this crate | Available | Supports `Object` and `NumericMap`, owned and borrowed deserialization, `Eq`, and `Hash` |
| Conversion between Rust values and `Value` | Available | `value::to_value` and `value::from_value` |
| Regular JSON arrays and `Vec<T>` | Available | Both `[...]` and empty `{}` can be read |
| Sparse arrays | Available via maps | Deserialize to `BTreeMap<K, V>` or `HashMap<K, V>`; see below |
| Empty arrays and maps encoded as `{}` | Available | `[]` and `[:]` remain valid input |
| Finite IEEE 754 number parsing | Available | Out-of-range numbers return an error |
| Configurable number precision | Unavailable | Numbers use the formatter's normal `f32`/`f64` representation |
| Configurable sparse-array thresholds and ratios | Unavailable | The serializer does not compact sparse maps into filled arrays |
| Configurable `NaN`/`Infinity` output modes | Unavailable | Non-finite floats are serialized as `null` |
| Permissive invalid-number input | Unavailable | `NaN`, `Infinity`, leading zeros, leading `+`, and hexadecimal numbers are rejected |
| Configurable recursion depth | Unavailable | The deserializer uses a fixed limit of 128 nested containers |
| Reader/writer and streaming APIs | Unavailable | Input and output currently use `&str` and `String`/`Vec<u8>` |

In particular, the sparse-array heuristics described in the format
specification are not implemented by this Rust crate. `Vec<T>` is always
serialized as a regular array, and a numeric-keyed map is serialized as a
NumericMap. The deserializer still accepts both representations where the
target Rust type can represent them.

## Installation

The crate is currently used from a repository checkout. Adjust the path for
your project layout:

```toml
[dependencies]
serde = { version = "1", features = ["derive"] }
serde_nuan5_json = { path = "../serde_nuan5_json/rust" }
```

## Quick start

```rust
use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use serde_nuan5_json::{de, ser};

#[derive(Debug, PartialEq, Serialize, Deserialize)]
struct SaveData {
    levels: BTreeMap<u32, String>,
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let save = SaveData {
        levels: BTreeMap::from([
            (1, String::from("first")),
            (40, String::from("answer")),
        ]),
    };

    let compact = ser::to_string(&save)?;
    assert_eq!(compact, r#"{"levels":[:1:"first",40:"answer"]}"#);

    let decoded: SaveData = de::from_str(&compact)?;
    assert_eq!(decoded, save);

    let pretty = ser::to_string_pretty(&save)?;
    println!("{pretty}");

    Ok(())
}
```

`BTreeMap` is useful in examples and snapshots because it has deterministic key
ordering. `HashMap` is also supported, but its serialized key order is
unspecified.

## Main API

| Function | Purpose |
| --- | --- |
| `ser::to_string(value)` | Serialize compactly to `String` |
| `ser::to_string_pretty(value)` | Serialize with newlines and indentation |
| `ser::to_vec(value)` | Serialize compactly to `Vec<u8>` |
| `ser::to_vec_pretty(value)` | Serialize pretty output to `Vec<u8>` |
| `de::from_str(text)` | Deserialize a complete input string |
| `value::to_value(value)` | Serialize a Serde value into a `Value` |
| `value::from_value(value)` | Deserialize a `T` from an owned `Value` |

The normal pattern is to define your data model first:

```rust
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
struct Player {
    name: String,
    level: u32,
}
```

Both approaches are supported:

* derive `Serialize` and `Deserialize` on concrete Rust types when the schema
  is known;
* use `serde_nuan5_json::value::Value` when the document shape is dynamic.

## Dynamic `Value`

`Value` represents an untyped nuan5json document:

| Variant | nuan5json representation |
| --- | --- |
| `Null` | `null` |
| `Bool` | `true` / `false` |
| `Number` | Integer or finite floating-point number |
| `String` | String |
| `Array` | `[...]` |
| `Object` | String-keyed object `{...}` |
| `NumericMap` | Numeric-keyed map `[:key:value,...]` |

Parse a document directly into `Value`:

```rust
use serde_nuan5_json::{de, value::Value};

let object: Value =
    de::from_str(r#"{"name":"Ran","level":42}"#).expect("parse object");
assert!(matches!(object, Value::Object(_)));

let numeric_map: Value =
    de::from_str(r#"[:1:"first",40:"answer"]"#).expect("parse NumericMap");
assert!(matches!(numeric_map, Value::NumericMap(_)));
```

Convert between a Rust value and `Value`:

```rust
use serde_nuan5_json::value::{self, Value};

let value = value::to_value(vec![1_u32, 2, 3]).expect("create Value");
assert!(matches!(value, Value::Array(_)));

let decoded: Vec<u32> = value::from_value(value).expect("deserialize Value");
assert_eq!(decoded, vec![1, 2, 3]);
```

`Value::Object` uses a `HashMap<String, Value>`. `Value::NumericMap` uses a
`HashMap<serde_nuan5_json::value::number::Number, Value>`. Both hash-map variants
compare and hash without depending on iteration order.

## NumericMap

A map with numeric keys is serialized as a NumericMap. For example:

```rust
use std::collections::BTreeMap;

use serde_nuan5_json::{de, ser};

let map = BTreeMap::from([
    (12_i32, String::from("twelve")),
    (33_i32, String::from("thirty-three")),
]);

let text = ser::to_string(&map).expect("serialize NumericMap");
assert_eq!(text, r#"[:12:"twelve",33:"thirty-three"]"#);

let decoded: BTreeMap<i32, String> =
    de::from_str(&text).expect("deserialize NumericMap");
assert_eq!(decoded, map);
```

Maps with string keys are serialized as ordinary objects:

```text
{"name":"Ran","level":42}
```

The serializer chooses the representation from the map's first key. A map
therefore cannot mix numeric and string keys in a single call, which is also
enforced by Rust's homogeneous map types.

## Sparse arrays must use a map

A sparse array is a NumericMap whose keys are mostly positive integers with
gaps:

```text
[:1:"first",40:"answer"]
```

The gaps are meaningful data. A `Vec<T>` only represents a contiguous sequence
and therefore cannot preserve the keys `1` and `40`. Deserializing the value
above directly into `Vec<String>` returns an error.

Use a map keyed by the array index:

```rust
use std::collections::BTreeMap;

use serde_nuan5_json::de;

let text = r#"[:1:"first",40:"answer"]"#;
let sparse: BTreeMap<u32, String> =
    de::from_str(text).expect("deserialize sparse array as a map");

assert_eq!(sparse.get(&1).map(String::as_str), Some("first"));
assert_eq!(sparse.get(&40).map(String::as_str), Some("answer"));

let wrong: Result<Vec<String>, _> = de::from_str(text);
assert!(wrong.is_err());
```

`HashMap<u32, V>` is equally valid when ordering is not important. Use a signed
key type such as `i64` when the NumericMap can contain negative keys.

If the input is a regular array with explicit holes represented by `null`, use
`Vec<Option<T>>` instead:

```rust
use serde_nuan5_json::de;

let values: Vec<Option<String>> =
    de::from_str(r#"["first",null,"third"]"#).expect("deserialize array");
assert_eq!(values.len(), 3);
assert_eq!(values[1], None);
```

If an application needs a dense `Vec` from a NumericMap, decode to a map first
and then perform an explicit fill or compaction step. That step must choose
how to represent gaps, because converting silently to `Vec` would lose
information.

## Empty collections

An empty array or NumericMap is serialized as `{}`:

```rust
use serde_nuan5_json::{de, ser};

let empty = Vec::<u32>::new();
assert_eq!(ser::to_string(&empty).expect("serialize empty array"), "{}");

let decoded: Vec<u32> = de::from_str("{}").expect("deserialize empty array");
assert!(decoded.is_empty());
```

This rule is for serialization. `[]`, `{}`, and `[:]` are accepted as empty
input where the target type supports them.

## Numbers

Finite numbers use normal `f32`/`f64` formatting. The Rust implementation does
not expose the precision setting from the format specification, so it does not
perform a configurable reduction to 14 significant digits.

Special floating-point values currently have fixed behavior:

* serializing `NaN`, `Infinity`, or `-Infinity` produces `null`;
* deserializing `NaN` or `Infinity` is rejected;
* out-of-range finite numbers, such as a decimal exponent that overflows
  `f64`, return an error.

Numeric input follows strict JSON number syntax. Leading `+`, leading zeros,
hexadecimal literals, and non-finite literals are not accepted.

## Errors and limits

Syntax and Serde errors are returned as `serde_nuan5_json::error::Error`. The
error exposes `line`, `column`, and an `ErrorCode`. Trailing non-whitespace
characters after the root value are rejected.

Nested containers have a fixed recursion limit of 128. Increasing or lowering
that limit is not currently exposed as a configuration option.

## Version 2

Version 2 removed the public `IdMap` and `AdaptiveArray` wrapper types used by
version 1:

* use an integer-keyed `BTreeMap` or `HashMap` instead of `IdMap`;
* use `Vec<T>` for contiguous arrays;
* use a map for sparse arrays;
* no wrapper type is needed to turn integer-keyed maps into NumericMaps.
* use `serde_nuan5_json::value::Value` for untyped documents; it preserves the
  distinction between string-keyed `Object` values and numeric-keyed
  `NumericMap` values.

## License

MIT
