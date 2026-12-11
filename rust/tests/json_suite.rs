use std::{
    collections::BTreeMap,
    panic::{AssertUnwindSafe, catch_unwind},
    path::{Path, PathBuf},
    process::Command,
    sync::OnceLock,
};

use serde::Deserialize;
use serde_nuan5_json::{de, error::Error, ser, value::Value};

#[derive(Debug, Deserialize)]
struct JsonTestSuite {
    parsing: Vec<JsonTestCase>,
    transform: Vec<JsonTestCase>,
}

#[derive(Debug, Deserialize)]
struct JsonTestCase {
    name: String,
    input: String,
}

#[derive(Default)]
struct ParsingSummary {
    must_accept_accepted: usize,
    must_accept_rejected: usize,
    must_reject_accepted: usize,
    must_reject_rejected: usize,
    implementation_defined_accepted: usize,
    implementation_defined_rejected: usize,
    violations: Vec<String>,
}

#[derive(Default)]
struct SerializationSummary {
    label: &'static str,
    cases: usize,
    skipped: usize,
    serialized: usize,
    reparsed: usize,
    semantically_equal: usize,
    native_json: usize,
    bytes: usize,
    violations: Vec<String>,
}

const DUMP_JSON_TEST_SUITE: &str = r#"
import { parsing, transform } from "json-test-suite";
process.stdout.write(JSON.stringify({ parsing, transform }));
"#;

fn manifest_dir() -> &'static Path {
    Path::new(env!("CARGO_MANIFEST_DIR"))
}

fn repository_root() -> PathBuf {
    manifest_dir()
        .parent()
        .expect("rust crate must be inside the repository")
        .to_path_buf()
}

fn load_json_test_suite() -> Option<JsonTestSuite> {
    let ts_dir = repository_root().join("ts");
    let package = ts_dir.join("node_modules/json-test-suite/index.js");
    if !package.exists() {
        eprintln!(
            "SKIP JSONTestSuite: run `pnpm install` in {} to install json-test-suite",
            ts_dir.display(),
        );
        return None;
    }

    let output = Command::new("node")
        .current_dir(&ts_dir)
        .arg("--input-type=module")
        .arg("-e")
        .arg(DUMP_JSON_TEST_SUITE)
        .output()
        .expect("failed to execute node for json-test-suite");

    assert!(
        output.status.success(),
        "json-test-suite extraction failed: {}",
        String::from_utf8_lossy(&output.stderr),
    );

    Some(serde_json::from_slice(&output.stdout).expect("json-test-suite output must be valid JSON"))
}

fn json_test_suite() -> Option<&'static JsonTestSuite> {
    static SUITE: OnceLock<Option<JsonTestSuite>> = OnceLock::new();
    SUITE.get_or_init(load_json_test_suite).as_ref()
}

fn deserialize_value(input: &str) -> bool {
    de::from_str::<Value>(input).is_ok()
}

fn deserialize_ignored(input: &str) -> bool {
    de::from_str::<serde::de::IgnoredAny>(input).is_ok()
}

fn deserialize_serde_json_value(input: &str) -> bool {
    de::from_str::<serde_json::Value>(input).is_ok()
}

fn run_parsing_target(label: &str, deserialize: fn(&str) -> bool) -> ParsingSummary {
    let mut summary = ParsingSummary::default();

    for case in &json_test_suite()
        .expect("JSONTestSuite availability checked by the test")
        .parsing
    {
        let accepted = deserialize(&case.input);

        if case.name.starts_with("y_") {
            if accepted {
                summary.must_accept_accepted += 1;
            } else {
                summary.must_accept_rejected += 1;
                summary.violations.push(format!(
                    "{} [{label}]: mandatory JSON was rejected",
                    case.name
                ));
            }
        } else if case.name.starts_with("n_") {
            if accepted {
                summary.must_reject_accepted += 1;
                summary.violations.push(format!(
                    "{} [{label}]: invalid JSON was accepted",
                    case.name
                ));
            } else {
                summary.must_reject_rejected += 1;
            }
        } else if accepted {
            summary.implementation_defined_accepted += 1;
        } else {
            summary.implementation_defined_rejected += 1;
        }
    }

    summary
}

fn serialize_compact(value: &Value) -> Result<String, Error> {
    ser::to_string(value)
}

fn serialize_pretty(value: &Value) -> Result<String, Error> {
    ser::to_string_pretty(value)
}

fn round_trip_equivalent(left: &Value, right: &Value) -> bool {
    match (left, right) {
        (Value::Array(left), Value::Array(right)) => {
            left.len() == right.len()
                && left
                    .iter()
                    .zip(right)
                    .all(|(left, right)| round_trip_equivalent(left, right))
        }
        (Value::Object(left), Value::Object(right)) => {
            left.len() == right.len()
                && left.iter().all(|(key, left)| {
                    right
                        .get(key)
                        .is_some_and(|right| round_trip_equivalent(left, right))
                })
        }
        (Value::NumericMap(left), Value::NumericMap(right)) => {
            left.len() == right.len()
                && left.iter().all(|(key, left)| {
                    right
                        .get(key)
                        .is_some_and(|right| round_trip_equivalent(left, right))
                })
        }
        (Value::Array(array), Value::Object(object))
        | (Value::Object(object), Value::Array(array)) => array.is_empty() && object.is_empty(),
        _ => left == right,
    }
}

fn run_serialization_target(
    label: &'static str,
    serialize: fn(&Value) -> Result<String, Error>,
) -> SerializationSummary {
    let suite = json_test_suite().expect("JSONTestSuite availability checked by the test");
    let cases = suite
        .parsing
        .iter()
        .filter(|case| case.name.starts_with("y_"))
        .chain(suite.transform.iter());
    let mut summary = SerializationSummary {
        label,
        ..SerializationSummary::default()
    };

    for case in cases {
        summary.cases += 1;

        let value = match de::from_str::<Value>(&case.input) {
            Ok(value) => value,
            Err(_) => {
                summary.skipped += 1;
                continue;
            }
        };

        let encoded = match catch_unwind(AssertUnwindSafe(|| serialize(&value))) {
            Ok(Ok(encoded)) => encoded,
            Ok(Err(error)) => {
                summary
                    .violations
                    .push(format!("{} [{label}]: {error}", case.name));
                continue;
            }
            Err(_) => {
                summary
                    .violations
                    .push(format!("{} [{label}]: serializer panicked", case.name));
                continue;
            }
        };
        summary.serialized += 1;
        summary.bytes += encoded.len();

        if serde_json::from_str::<serde_json::Value>(&encoded).is_ok() {
            summary.native_json += 1;
        } else {
            summary.violations.push(format!(
                "{} [{label}]: output is not standard JSON: {:?}",
                case.name, encoded
            ));
        }

        let reparsed = match de::from_str::<Value>(&encoded) {
            Ok(value) => value,
            Err(_) => {
                summary.violations.push(format!(
                    "{} [{label}]: output could not be reparsed",
                    case.name
                ));
                continue;
            }
        };
        summary.reparsed += 1;

        if round_trip_equivalent(&value, &reparsed) {
            summary.semantically_equal += 1;
        } else {
            let before = ser::to_string(&value).unwrap_or_else(|error| format!("<{error}>"));
            let after = ser::to_string(&reparsed).unwrap_or_else(|error| format!("<{error}>"));
            summary.violations.push(format!(
                "{} [{label}]: round trip changed the value: before={before}, after={after}",
                case.name,
            ));
        }
    }

    summary
}

fn all_rejected(results: impl IntoIterator<Item = Result<Value, Error>>) -> bool {
    results.into_iter().all(|result| result.is_err())
}

fn depth_input(depth: usize) -> String {
    format!("{}0{}", "[".repeat(depth), "]".repeat(depth))
}

fn serializes_to<T>(value: &T, expected: &str) -> bool
where
    T: serde::Serialize,
{
    ser::to_string(value).is_ok_and(|actual| actual == expected)
}

fn pretty_serializes_to<T>(value: &T, expected: &str) -> bool
where
    T: serde::Serialize,
{
    ser::to_string_pretty(value).is_ok_and(|actual| actual == expected)
}

fn run_configuration_matrix() -> Vec<(&'static str, bool)> {
    let numeric_map: BTreeMap<i32, String> = BTreeMap::from([
        (12_i32, "twelve".to_owned()),
        (33_i32, "thirty-three".to_owned()),
    ]);
    let string_map = BTreeMap::from([("name", "Ran"), ("level", "42")]);
    let invalid_numbers = ["+1", "01", "0x42", "NaN", "Infinity", "1e400"];

    vec![
        (
            "serialize integer NumericMap",
            serializes_to(&numeric_map, r#"[:12:"twelve",33:"thirty-three"]"#),
        ),
        (
            "deserialize integer NumericMap",
            de::from_str::<BTreeMap<i32, String>>(r#"[:12:"twelve",33:"thirty-three"]"#)
                .is_ok_and(|value| value == numeric_map),
        ),
        (
            "serialize string-keyed object",
            serializes_to(&string_map, r#"{"level":"42","name":"Ran"}"#),
        ),
        ("serialize array", serializes_to(&vec![1, 2, 3], "[1,2,3]")),
        (
            "serialize empty array as object",
            serializes_to(&Vec::<u32>::new(), "{}"),
        ),
        (
            "serialize empty object",
            serializes_to(&BTreeMap::<String, String>::new(), "{}"),
        ),
        (
            "serialize empty object pretty",
            pretty_serializes_to(&BTreeMap::<String, String>::new(), "{}"),
        ),
        (
            "serialize non-finite numbers as null",
            serializes_to(
                &[f64::NAN, f64::INFINITY, f64::NEG_INFINITY],
                "[null,null,null]",
            ),
        ),
        (
            "serialize pretty NumericMap",
            ser::to_string_pretty(&numeric_map).is_ok(),
        ),
        (
            "deserialize empty array forms",
            de::from_str::<Vec<u32>>("[]").is_ok()
                && de::from_str::<Vec<u32>>("{}").is_ok()
                && de::from_str::<Vec<u32>>("[:]").is_ok(),
        ),
        (
            "deserialize standard JSON into serde_json::Value",
            de::from_str::<serde_json::Value>(r#"{"a":[1,2,3],"b":true}"#).is_ok(),
        ),
        (
            "reject invalid number syntax",
            all_rejected(
                invalid_numbers
                    .iter()
                    .map(|input| de::from_str::<Value>(input)),
            ),
        ),
        (
            "reject trailing characters",
            de::from_str::<Value>("[1] trailing").is_err(),
        ),
        (
            "accept nesting below fixed depth limit",
            de::from_str::<Value>(&depth_input(100)).is_ok(),
        ),
        (
            "reject nesting above fixed depth limit",
            de::from_str::<Value>(&depth_input(500)).is_err(),
        ),
    ]
}

#[test]
fn json_test_suite_deserialization_statistics() {
    let suite = match json_test_suite() {
        Some(suite) => suite,
        None => return,
    };
    let targets: [(&str, fn(&str) -> bool); 3] = [
        ("nuan5json::Value", deserialize_value),
        ("serde::de::IgnoredAny", deserialize_ignored),
        ("serde_json::Value", deserialize_serde_json_value),
    ];
    let summaries: Vec<_> = targets
        .into_iter()
        .map(|(label, target)| (label, run_parsing_target(label, target)))
        .collect();

    println!(
        "\nRust JSONTestSuite deserialization: {} cases (y={}, n={}, i={})",
        suite.parsing.len(),
        suite
            .parsing
            .iter()
            .filter(|case| case.name.starts_with("y_"))
            .count(),
        suite
            .parsing
            .iter()
            .filter(|case| case.name.starts_with("n_"))
            .count(),
        suite
            .parsing
            .iter()
            .filter(|case| !case.name.starts_with("y_") && !case.name.starts_with("n_"))
            .count(),
    );
    println!(
        "{:<28} {:>10} {:>10} {:>10} {:>10}",
        "target", "y accepted", "n rejected", "i accepted", "violations"
    );

    for (label, summary) in &summaries {
        let must_accept = summary.must_accept_accepted + summary.must_accept_rejected;
        let must_reject = summary.must_reject_accepted + summary.must_reject_rejected;
        let implementation_defined =
            summary.implementation_defined_accepted + summary.implementation_defined_rejected;
        println!(
            "{:<28} {:>10} {:>10} {:>10} {:>10}",
            label,
            format!("{}/{}", summary.must_accept_accepted, must_accept),
            format!("{}/{}", summary.must_reject_rejected, must_reject),
            format!(
                "{}/{}",
                summary.implementation_defined_accepted, implementation_defined
            ),
            summary.violations.len(),
        );
    }

    let violations: Vec<_> = summaries
        .iter()
        .flat_map(|(_, summary)| summary.violations.iter())
        .collect();
    assert!(violations.is_empty(), "{violations:#?}");
}

#[test]
fn json_test_suite_serialization_statistics() {
    if json_test_suite().is_none() {
        return;
    }

    let summaries = [
        run_serialization_target("compact", serialize_compact),
        run_serialization_target("pretty", serialize_pretty),
    ];

    println!("\nRust JSONTestSuite serialization");
    println!(
        "{:<10} {:>8} {:>8} {:>10} {:>10} {:>14} {:>12} {:>10}",
        "mode",
        "cases",
        "skipped",
        "serialized",
        "reparsed",
        "semantic equal",
        "native JSON",
        "bytes"
    );

    for summary in &summaries {
        println!(
            "{:<10} {:>8} {:>8} {:>10} {:>10} {:>14} {:>12} {:>10}",
            summary.label,
            summary.cases,
            summary.skipped,
            summary.serialized,
            summary.reparsed,
            summary.semantically_equal,
            summary.native_json,
            summary.bytes,
        );
    }

    let violations: Vec<_> = summaries
        .iter()
        .flat_map(|summary| summary.violations.iter())
        .collect();
    assert!(violations.is_empty(), "{violations:#?}");
}

#[test]
fn supported_configuration_matrix() {
    let results = run_configuration_matrix();

    println!("\nRust supported configuration matrix");
    for (name, passed) in &results {
        println!("{:<52} {}", name, if *passed { "PASS" } else { "FAIL" });
    }

    let failures: Vec<_> = results
        .iter()
        .filter(|(_, passed)| !passed)
        .map(|(name, _)| *name)
        .collect();
    assert!(failures.is_empty(), "failed checks: {failures:#?}");
}
