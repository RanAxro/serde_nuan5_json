use core::fmt::Display;
use std::collections::HashMap;
use serde::ser::{Impossible, Serialize};
use crate::error::{Error, ErrorCode};
use crate::value::{to_value, Value};
use crate::value::number::Number;

impl Serialize for Value {
  #[inline]
  fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
  where
    S: serde::Serializer,
  {
    match self{
      Value::Null => serializer.serialize_unit(),
      Value::Bool(b) => serializer.serialize_bool(*b),
      Value::Number(n) => n.serialize(serializer),
      Value::String(s) => serializer.serialize_str(s),
      Value::Array(v) => v.serialize(serializer),
      Value::Object(m) => {
        use serde::ser::SerializeMap;
        let mut map = serializer.serialize_map(Some(m.len()))?;
        for (k, v) in m {
          map.serialize_entry(k, v)?;
        }
        map.end()
      },
      Value::NumericMap(m) => {
        use serde::ser::SerializeMap;
        let mut map = serializer.serialize_map(Some(m.len()))?;
        for (k, v) in m {
          map.serialize_entry(k, v)?;
        }
        map.end()
      },
    }
  }
}

/// Serializer whose output is a `Value`.
pub struct Serializer;

impl serde::Serializer for Serializer{
  type Ok = Value;
  type Error = Error;

  type SerializeSeq = SerializeVec;
  type SerializeTuple = SerializeVec;
  type SerializeTupleStruct = SerializeVec;
  type SerializeTupleVariant = SerializeTupleVariant;
  type SerializeMap = SerializeMap;
  type SerializeStruct = SerializeMap;
  type SerializeStructVariant = SerializeStructVariant;

  #[inline]
  fn serialize_bool(self, value: bool) -> Result<Value, Self::Error>{
    Ok(Value::Bool(value))
  }

  #[inline]
  fn serialize_i8(self, value: i8) -> Result<Value, Self::Error>{
    self.serialize_i64(value as i64)
  }

  #[inline]
  fn serialize_i16(self, value: i16) -> Result<Value, Self::Error>{
    self.serialize_i64(value as i64)
  }

  #[inline]
  fn serialize_i32(self, value: i32) -> Result<Value, Self::Error>{
    self.serialize_i64(value as i64)
  }

  fn serialize_i64(self, value: i64) -> Result<Value, Self::Error>{
    Ok(Value::Number(value.into()))
  }

  fn serialize_i128(self, value: i128) -> Result<Value, Self::Error>{
    if let Ok(value) = u64::try_from(value) {
      Ok(Value::Number(value.into()))
    } else if let Ok(value) = i64::try_from(value) {
      Ok(Value::Number(value.into()))
    } else {
      Err(Error::syntax(ErrorCode::NumberOutOfRange, 0, 0))
    }
  }

  #[inline]
  fn serialize_u8(self, value: u8) -> Result<Value, Self::Error>{
    self.serialize_u64(value as u64)
  }

  #[inline]
  fn serialize_u16(self, value: u16) -> Result<Value, Self::Error>{
    self.serialize_u64(value as u64)
  }

  #[inline]
  fn serialize_u32(self, value: u32) -> Result<Value, Self::Error>{
    self.serialize_u64(value as u64)
  }

  #[inline]
  fn serialize_u64(self, value: u64) -> Result<Value, Self::Error>{
    Ok(Value::Number(value.into()))
  }

  fn serialize_u128(self, value: u128) -> Result<Value, Self::Error>{
    if let Ok(value) = u64::try_from(value) {
      Ok(Value::Number(value.into()))
    }else{
      Err(Error::syntax(ErrorCode::NumberOutOfRange, 0, 0))
    }
  }

  #[inline]
  fn serialize_f32(self, float: f32) -> Result<Value, Self::Error>{
    Ok(Value::from(float))
  }

  #[inline]
  fn serialize_f64(self, float: f64) -> Result<Value, Self::Error>{
    Ok(Value::from(float))
  }

  #[inline]
  fn serialize_char(self, value: char) -> Result<Value, Self::Error>{
    let mut s = String::new();
    s.push(value);
    Ok(Value::String(s))
  }

  #[inline]
  fn serialize_str(self, value: &str) -> Result<Value, Self::Error>{
    Ok(Value::String(value.to_owned()))
  }

  fn serialize_bytes(self, value: &[u8]) -> Result<Value, Self::Error>{
    let vec = value.iter().map(|&b| Value::Number(b.into())).collect();
    Ok(Value::Array(vec))
  }

  #[inline]
  fn serialize_none(self) -> Result<Value, Self::Error>{
    self.serialize_unit()
  }

  #[inline]
  fn serialize_some<T>(self, value: &T) -> Result<Value, Self::Error>
  where
    T: ?Sized + Serialize,
  {
    value.serialize(self)
  }

  #[inline]
  fn serialize_unit(self) -> Result<Value, Self::Error>{
    Ok(Value::Null)
  }

  #[inline]
  fn serialize_unit_struct(self, _name: &'static str) -> Result<Value, Self::Error>{
    self.serialize_unit()
  }

  #[inline]
  fn serialize_unit_variant(
    self,
    _name: &'static str,
    _variant_index: u32,
    variant: &'static str,
  ) -> Result<Value, Self::Error>{
    self.serialize_str(variant)
  }

  #[inline]
  fn serialize_newtype_struct<T>(self, _name: &'static str, value: &T) -> Result<Value, Self::Error>
  where
    T: ?Sized + Serialize,
  {
    value.serialize(self)
  }

  fn serialize_newtype_variant<T>(
    self,
    _name: &'static str,
    _variant_index: u32,
    variant: &'static str,
    value: &T,
  ) -> Result<Value, Self::Error>
  where
    T: ?Sized + Serialize,
  {
    let mut values = HashMap::new();
    values.insert(String::from(variant), to_value(value)?);
    Ok(Value::Object(values))
  }

  fn serialize_seq(self, len: Option<usize>) -> Result<Self::SerializeSeq, Self::Error>{
    Ok(SerializeVec{
      vec: Vec::with_capacity(len.unwrap_or(0)),
    })
  }

  fn serialize_tuple(self, len: usize) -> Result<Self::SerializeTuple, Self::Error>{
    self.serialize_seq(Some(len))
  }

  fn serialize_tuple_struct(
    self,
    _name: &'static str,
    len: usize,
  ) -> Result<Self::SerializeTupleStruct, Self::Error>{
    self.serialize_seq(Some(len))
  }

  fn serialize_tuple_variant(
    self,
    _name: &'static str,
    _variant_index: u32,
    variant: &'static str,
    len: usize,
  ) -> Result<Self::SerializeTupleVariant, Self::Error>{
    Ok(SerializeTupleVariant{
      name: String::from(variant),
      vec: Vec::with_capacity(len),
    })
  }

  fn serialize_map(self, len: Option<usize>) -> Result<Self::SerializeMap, Self::Error>{
    Ok(SerializeMap::Uninitialized{ len })
  }

  fn serialize_struct(self, _name: &'static str, len: usize) -> Result<Self::SerializeStruct, Self::Error>{
    self.serialize_map(Some(len))
  }

  fn serialize_struct_variant(
    self,
    _name: &'static str,
    _variant_index: u32,
    variant: &'static str,
    _len: usize,
  ) -> Result<Self::SerializeStructVariant, Self::Error>{
    Ok(SerializeStructVariant{
      name: String::from(variant),
      map: HashMap::new(),
    })
  }

  fn collect_str<T>(self, value: &T) -> Result<Value, Self::Error>
  where
    T: ?Sized + Display,
  {
    Ok(Value::String(value.to_string()))
  }
}

pub struct SerializeVec{
  vec: Vec<Value>,
}

pub struct SerializeTupleVariant{
  name: String,
  vec: Vec<Value>,
}

pub enum SerializeMap{
  Uninitialized{
    len: Option<usize>,
  },
  Object{
    map: HashMap<String, Value>,
    next_key: Option<String>,
  },
  NumericMap{
    map: HashMap<Number, Value>,
    next_key: Option<Number>,
  },
}

pub struct SerializeStructVariant{
  name: String,
  map: HashMap<String, Value>,
}

impl serde::ser::SerializeSeq for SerializeVec{
  type Ok = Value;
  type Error = Error;

  fn serialize_element<T>(&mut self, value: &T) -> Result<(), Self::Error>
  where
    T: ?Sized + Serialize,
  {
    self.vec.push(to_value(value)?);
    Ok(())
  }

  fn end(self) -> Result<Value, Self::Error>{
    Ok(Value::Array(self.vec))
  }
}

impl serde::ser::SerializeTuple for SerializeVec{
  type Ok = Value;
  type Error = Error;

  fn serialize_element<T>(&mut self, value: &T) -> Result<(), Self::Error>
  where
    T: ?Sized + Serialize,
  {
    serde::ser::SerializeSeq::serialize_element(self, value)
  }

  fn end(self) -> Result<Value, Self::Error>{
    serde::ser::SerializeSeq::end(self)
  }
}

impl serde::ser::SerializeTupleStruct for SerializeVec{
  type Ok = Value;
  type Error = Error;

  fn serialize_field<T>(&mut self, value: &T) -> Result<(), Self::Error>
  where
    T: ?Sized + Serialize,
  {
    serde::ser::SerializeSeq::serialize_element(self, value)
  }

  fn end(self) -> Result<Value, Self::Error>{
    serde::ser::SerializeSeq::end(self)
  }
}

impl serde::ser::SerializeTupleVariant for SerializeTupleVariant{
  type Ok = Value;
  type Error = Error;

  fn serialize_field<T>(&mut self, value: &T) -> Result<(), Self::Error>
  where
    T: ?Sized + Serialize,
  {
    self.vec.push(to_value(value)?);
    Ok(())
  }

  fn end(self) -> Result<Value, Self::Error>{
    let mut object = HashMap::new();

    object.insert(self.name, Value::Array(self.vec));

    Ok(Value::Object(object))
  }
}

impl serde::ser::SerializeMap for SerializeMap{
  type Ok = Value;
  type Error = Error;

  fn serialize_key<T>(&mut self, key: &T) -> Result<(), Self::Error>
  where
    T: ?Sized + Serialize,
  {
    if let SerializeMap::Uninitialized{ len } = self {
      let capacity = len.unwrap_or(0);
      match to_value(key)? {
        Value::Number(key) => {
          *self = SerializeMap::NumericMap{
            map: HashMap::with_capacity(capacity),
            next_key: Some(key),
          };
        }
        _ => {
          *self = SerializeMap::Object{
            map: HashMap::with_capacity(capacity),
            next_key: Some(key.serialize(MapKeySerializer)?),
          };
        }
      }
      return Ok(());
    }

    match self{
      SerializeMap::Uninitialized{ .. } => unreachable!(),
      SerializeMap::Object{ next_key, .. } => {
        *next_key = Some(key.serialize(MapKeySerializer)?);
        Ok(())
      }
      SerializeMap::NumericMap{ next_key, .. } => {
        match to_value(key)? {
          Value::Number(key) => {
            *next_key = Some(key);
            Ok(())
          }
          _ => Err(key_must_be_a_string()),
        }
      }
    }
  }

  fn serialize_value<T>(&mut self, value: &T) -> Result<(), Self::Error>
  where
    T: ?Sized + Serialize,
  {
    match self{
      SerializeMap::Uninitialized{ .. } => unreachable!(),
      SerializeMap::Object{ map, next_key } => {
        let key = next_key.take();
        // Panic because this indicates a bug in the program rather than an
        // expected failure.
        let key = key.expect("serialize_value called before serialize_key");
        map.insert(key, to_value(value)?);
        Ok(())
      }
      SerializeMap::NumericMap{ map, next_key } => {
        let key = next_key.take();
        // Panic because this indicates a bug in the program rather than an
        // expected failure.
        let key = key.expect("serialize_value called before serialize_key");
        map.insert(key, to_value(value)?);
        Ok(())
      }
    }
  }

  fn end(self) -> Result<Value, Self::Error>{
    match self{
      SerializeMap::Uninitialized{ .. } => Ok(Value::Object(HashMap::new())),
      SerializeMap::Object{ map, .. } => Ok(Value::Object(map)),
      SerializeMap::NumericMap{ map, .. } => Ok(Value::NumericMap(map)),
    }
  }
}

struct MapKeySerializer;

fn key_must_be_a_string() -> Error{
  Error::syntax(ErrorCode::KeyMustBeAStringOrANumber, 0, 0)
}

fn float_key_must_be_finite() -> Error{
  Error::syntax(ErrorCode::FloatKeyMustBeFinite, 0, 0)
}

impl serde::Serializer for MapKeySerializer{
  type Ok = String;
  type Error = Error;

  type SerializeSeq = Impossible<String, Error>;
  type SerializeTuple = Impossible<String, Error>;
  type SerializeTupleStruct = Impossible<String, Error>;
  type SerializeTupleVariant = Impossible<String, Error>;
  type SerializeMap = Impossible<String, Error>;
  type SerializeStruct = Impossible<String, Error>;
  type SerializeStructVariant = Impossible<String, Error>;

  fn serialize_bool(self, value: bool) -> Result<String, Self::Error>{
    Ok(if value { "true" } else { "false" }.to_owned())
  }

  fn serialize_i8(self, value: i8) -> Result<String, Self::Error>{
    Ok(itoa::Buffer::new().format(value).to_owned())
  }

  fn serialize_i16(self, value: i16) -> Result<String, Self::Error>{
    Ok(itoa::Buffer::new().format(value).to_owned())
  }

  fn serialize_i32(self, value: i32) -> Result<String, Self::Error>{
    Ok(itoa::Buffer::new().format(value).to_owned())
  }

  fn serialize_i64(self, value: i64) -> Result<String, Self::Error>{
    Ok(itoa::Buffer::new().format(value).to_owned())
  }

  fn serialize_i128(self, value: i128) -> Result<String, Self::Error>{
    Ok(itoa::Buffer::new().format(value).to_owned())
  }

  fn serialize_u8(self, value: u8) -> Result<String, Self::Error>{
    Ok(itoa::Buffer::new().format(value).to_owned())
  }

  fn serialize_u16(self, value: u16) -> Result<String, Self::Error>{
    Ok(itoa::Buffer::new().format(value).to_owned())
  }

  fn serialize_u32(self, value: u32) -> Result<String, Self::Error>{
    Ok(itoa::Buffer::new().format(value).to_owned())
  }

  fn serialize_u64(self, value: u64) -> Result<String, Self::Error>{
    Ok(itoa::Buffer::new().format(value).to_owned())
  }

  fn serialize_u128(self, value: u128) -> Result<String, Self::Error>{
    Ok(itoa::Buffer::new().format(value).to_owned())
  }

  fn serialize_f32(self, value: f32) -> Result<String, Self::Error>{
    if value.is_finite() {
      Ok(zmij::Buffer::new().format_finite(value).to_owned())
    }else{
      Err(float_key_must_be_finite())
    }
  }

  fn serialize_f64(self, value: f64) -> Result<String, Self::Error>{
    if value.is_finite() {
      Ok(zmij::Buffer::new().format_finite(value).to_owned())
    }else{
      Err(float_key_must_be_finite())
    }
  }

  #[inline]
  fn serialize_char(self, value: char) -> Result<String, Self::Error>{
    Ok({
      let mut s = String::new();
      s.push(value);
      s
    })
  }

  #[inline]
  fn serialize_str(self, value: &str) -> Result<String, Self::Error>{
    Ok(value.to_owned())
  }

  fn serialize_bytes(self, _value: &[u8]) -> Result<String, Self::Error>{
    Err(key_must_be_a_string())
  }

  fn serialize_none(self) -> Result<String, Self::Error>{
    Err(key_must_be_a_string())
  }

  fn serialize_some<T>(self, _value: &T) -> Result<String, Self::Error>
  where
    T: ?Sized + Serialize,
  {
    Err(key_must_be_a_string())
  }

  fn serialize_unit(self) -> Result<String, Self::Error>{
    Err(key_must_be_a_string())
  }

  fn serialize_unit_struct(self, _name: &'static str) -> Result<String, Self::Error>{
    Err(key_must_be_a_string())
  }

  #[inline]
  fn serialize_unit_variant(
    self,
    _name: &'static str,
    _variant_index: u32,
    variant: &'static str,
  ) -> Result<String, Self::Error>{
    Ok(variant.to_owned())
  }

  #[inline]
  fn serialize_newtype_struct<T>(self, _name: &'static str, value: &T) -> Result<String, Self::Error>
  where
    T: ?Sized + Serialize,
  {
    value.serialize(self)
  }

  fn serialize_newtype_variant<T>(
    self,
    _name: &'static str,
    _variant_index: u32,
    _variant: &'static str,
    _value: &T,
  ) -> Result<String, Self::Error>
  where
    T: ?Sized + Serialize,
  {
    Err(key_must_be_a_string())
  }

  fn serialize_seq(self, _len: Option<usize>) -> Result<Self::SerializeSeq, Self::Error>{
    Err(key_must_be_a_string())
  }

  fn serialize_tuple(self, _len: usize) -> Result<Self::SerializeTuple, Self::Error>{
    Err(key_must_be_a_string())
  }

  fn serialize_tuple_struct(
    self,
    _name: &'static str,
    _len: usize,
  ) -> Result<Self::SerializeTupleStruct, Self::Error>{
    Err(key_must_be_a_string())
  }

  fn serialize_tuple_variant(
    self,
    _name: &'static str,
    _variant_index: u32,
    _variant: &'static str,
    _len: usize,
  ) -> Result<Self::SerializeTupleVariant, Self::Error>{
    Err(key_must_be_a_string())
  }

  fn serialize_map(self, _len: Option<usize>) -> Result<Self::SerializeMap, Self::Error>{
    Err(key_must_be_a_string())
  }

  fn serialize_struct(self, _name: &'static str, _len: usize) -> Result<Self::SerializeStruct, Self::Error>{
    Err(key_must_be_a_string())
  }

  fn serialize_struct_variant(
    self,
    _name: &'static str,
    _variant_index: u32,
    _variant: &'static str,
    _len: usize,
  ) -> Result<Self::SerializeStructVariant, Self::Error>{
    Err(key_must_be_a_string())
  }

  fn collect_str<T>(self, value: &T) -> Result<String, Self::Error>
  where
    T: ?Sized + Display,
  {
    Ok(value.to_string())
  }
}

impl serde::ser::SerializeStruct for SerializeMap{
  type Ok = Value;
  type Error = Error;

  fn serialize_field<T>(&mut self, key: &'static str, value: &T) -> Result<(), Self::Error>
  where
    T: ?Sized + Serialize,
  {
    match self{
      SerializeMap::Object{ .. } | SerializeMap::Uninitialized{ .. } => {
        serde::ser::SerializeMap::serialize_entry(self, key, value)
      }
      SerializeMap::NumericMap { .. } => unreachable!(),
    }
  }

  fn end(self) -> Result<Value, Self::Error>{
    match self{
      SerializeMap::Object { .. } | SerializeMap::Uninitialized { .. } => {
        serde::ser::SerializeMap::end(self)
      }
      SerializeMap::NumericMap { .. } => unreachable!(),
    }
  }
}

impl serde::ser::SerializeStructVariant for SerializeStructVariant{
  type Ok = Value;
  type Error = Error;

  fn serialize_field<T>(&mut self, key: &'static str, value: &T) -> Result<(), Self::Error>
  where
    T: ?Sized + Serialize,
  {
    self.map.insert(String::from(key), to_value(value)?);
    Ok(())
  }

  fn end(self) -> Result<Value, Self::Error>{
    let mut object = HashMap::new();

    object.insert(self.name, Value::Object(self.map));

    Ok(Value::Object(object))
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn numeric_map_keys_become_numeric_map() {
    let mut map = HashMap::new();
    map.insert(1u32, "one");
    map.insert(2u32, "two");

    assert!(matches!(to_value(map).unwrap(), Value::NumericMap(_)));
  }

  #[test]
  fn string_map_keys_become_object() {
    let mut map = HashMap::new();
    map.insert("one", 1u32);
    map.insert("two", 2u32);

    assert!(matches!(to_value(map).unwrap(), Value::Object(_)));
  }

  #[test]
  fn empty_map_becomes_object() {
    let map = HashMap::<String, u32>::new();
    assert!(matches!(to_value(map).unwrap(), Value::Object(_)));
  }
}
