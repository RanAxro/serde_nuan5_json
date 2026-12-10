use std::collections::HashMap;
use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};
use serde::de::DeserializeOwned;
use serde::Serialize;
use crate::error::Error;
use crate::value::number::Number;
use crate::value::ser::Serializer;

pub mod number;
pub mod from;
pub mod ser;
pub mod de;


/// Represents any valid Nuan5JSON value.
#[derive(Clone, Eq, PartialEq)]
pub enum Value{
  Null,
  Bool(bool),
  Number(Number),
  String(String),
  Array(Vec<Value>),
  Object(HashMap<String, Value>),
  NumericMap(HashMap<Number, Value>),
}

impl Hash for Value{
  fn hash<H: Hasher>(&self, state: &mut H){
    match self {
      Value::Null => 0u8.hash(state),
      Value::Bool(value) => {
        1u8.hash(state);
        value.hash(state);
      }
      Value::Number(value) => {
        2u8.hash(state);
        value.hash(state);
      }
      Value::String(value) => {
        3u8.hash(state);
        value.hash(state);
      }
      Value::Array(value) => {
        4u8.hash(state);
        value.hash(state);
      }
      Value::Object(value) => {
        5u8.hash(state);
        hash_unordered_map(value, state);
      }
      Value::NumericMap(value) => {
        6u8.hash(state);
        hash_unordered_map(value, state);
      }
    }
  }
}

fn hash_unordered_map<K, V, H>(map: &HashMap<K, V>, state: &mut H)
where
  K: Eq + Hash,
  V: Hash,
  H: Hasher,
{
  map.len().hash(state);

  // HashMap equality ignores iteration order, so the entry hashes must too.
  let mut combined = 0u64;
  for (key, value) in map {
    let mut entry_state = DefaultHasher::new();
    key.hash(&mut entry_state);
    value.hash(&mut entry_state);
    combined ^= entry_state.finish();
  }
  combined.hash(state);
}

pub fn to_value<T>(value: T) -> Result<Value, Error>
where
  T: Serialize,
{
  value.serialize(Serializer)
}

pub fn from_value<T>(value: Value) -> Result<T, Error>
where
  T: DeserializeOwned,
{
  T::deserialize(value)
}
