use crate::error::{Error, ErrorCode};
use crate::value::number::Number;
use crate::value::Value;
use serde::de::{
  self, Deserialize, DeserializeSeed, EnumAccess, Expected, IntoDeserializer,
  MapAccess, SeqAccess, Unexpected, VariantAccess, Visitor,
};
use serde::forward_to_deserialize_any;
use std::borrow::Cow;
use std::collections::hash_map;
use std::collections::HashMap;
use std::fmt;
use std::slice;
use std::str::FromStr;

impl<'de> Deserialize<'de> for Value{
  #[inline]
  fn deserialize<D>(deserializer: D) -> Result<Value, D::Error>
  where
    D: serde::Deserializer<'de>,
  {
    struct ValueVisitor;

    impl<'de> Visitor<'de> for ValueVisitor{
      type Value = Value;

      fn expecting(&self, formatter: &mut fmt::Formatter) -> fmt::Result{
        formatter.write_str("any valid Nuan5JSON value")
      }

      fn visit_bool<E>(self, value: bool) -> Result<Value, E>{
        Ok(Value::Bool(value))
      }

      fn visit_i64<E>(self, value: i64) -> Result<Value, E>{
        Ok(Value::Number(value.into()))
      }

      fn visit_i128<E>(self, value: i128) -> Result<Value, E>
      where
        E: de::Error,
      {
        Number::from_i128(value)
          .map(Value::Number)
          .ok_or_else(|| de::Error::custom("number out of range"))
      }

      fn visit_u64<E>(self, value: u64) -> Result<Value, E>{
        Ok(Value::Number(value.into()))
      }

      fn visit_u128<E>(self, value: u128) -> Result<Value, E>
      where
        E: de::Error,
      {
        Number::from_u128(value)
          .map(Value::Number)
          .ok_or_else(|| de::Error::custom("number out of range"))
      }

      fn visit_f64<E>(self, value: f64) -> Result<Value, E>{
        Ok(Number::from_f64(value).map_or(Value::Null, Value::Number))
      }

      fn visit_str<E>(self, value: &str) -> Result<Value, E>{
        Ok(Value::String(value.to_owned()))
      }

      fn visit_string<E>(self, value: String) -> Result<Value, E>{
        Ok(Value::String(value))
      }

      fn visit_none<E>(self) -> Result<Value, E>{
        Ok(Value::Null)
      }

      fn visit_some<D>(self, deserializer: D) -> Result<Value, D::Error>
      where
        D: serde::Deserializer<'de>,
      {
        Deserialize::deserialize(deserializer)
      }

      fn visit_unit<E>(self) -> Result<Value, E>{
        Ok(Value::Null)
      }

      fn visit_seq<V>(self, mut visitor: V) -> Result<Value, V::Error>
      where
        V: SeqAccess<'de>,
      {
        let mut values = Vec::new();
        while let Some(value) = visitor.next_element()?{
          values.push(value);
        }
        Ok(Value::Array(values))
      }

      fn visit_map<V>(self, mut visitor: V) -> Result<Value, V::Error>
      where
        V: MapAccess<'de>,
      {
        match visitor.next_key_seed(KeyClassifier)?{
          None => Ok(Value::Object(HashMap::new())),
          Some(KeyClass::String(first_key)) => {
            let mut values = HashMap::new();
            values.insert(first_key, visitor.next_value()?);

            while let Some(key) = visitor.next_key_seed(KeyClassifier)?{
              let key = match key{
                KeyClass::String(key) => key,
                KeyClass::Number(key) => key.to_string(),
              };
              values.insert(key, visitor.next_value()?);
            }

            Ok(Value::Object(values))
          }
          Some(KeyClass::Number(first_key)) => {
            let mut values = HashMap::new();
            values.insert(first_key, visitor.next_value()?);

            while let Some(key) = visitor.next_key_seed(KeyClassifier)?{
              let key = match key{
                KeyClass::Number(key) => key,
                KeyClass::String(key) => parse_number_key(&key)
                  .map_err(de::Error::custom)?,
              };
              values.insert(key, visitor.next_value()?);
            }

            Ok(Value::NumericMap(values))
          }
        }
      }
    }

    deserializer.deserialize_any(ValueVisitor)
  }
}

impl FromStr for Value{
  type Err = Error;

  fn from_str(input: &str) -> Result<Value, Error>{
    crate::de::from_str(input)
  }
}

macro_rules! deserialize_number{
  ($method:ident) => {
    fn $method<V>(self, visitor: V) -> Result<V::Value, Error>
    where
      V: Visitor<'de>,
    {
      match self{
        Value::Number(number) => number.deserialize_any(visitor),
        _ => Err(self.invalid_type(&visitor)),
      }
    }
  };
}

macro_rules! deserialize_value_shared {
  () => {
    fn deserialize_option<V>(self, visitor: V) -> Result<V::Value, Error>
    where
      V: Visitor<'de>,
    {
      match self{
        Value::Null => visitor.visit_none(),
        _ => visitor.visit_some(self),
      }
    }

    fn deserialize_unit<V>(self, visitor: V) -> Result<V::Value, Error>
    where
      V: Visitor<'de>,
    {
      match self{
        Value::Null => visitor.visit_unit(),
        _ => Err(self.invalid_type(&visitor)),
      }
    }

    fn deserialize_unit_struct<V>(
      self,
      _name: &'static str,
      visitor: V,
    ) -> Result<V::Value, Error>
    where
      V: Visitor<'de>,
    {
      self.deserialize_unit(visitor)
    }

    fn deserialize_newtype_struct<V>(
      self,
      _name: &'static str,
      visitor: V,
    ) -> Result<V::Value, Error>
    where
      V: Visitor<'de>,
    {
      visitor.visit_newtype_struct(self)
    }

    fn deserialize_tuple<V>(self, _len: usize, visitor: V) -> Result<V::Value, Error>
    where
      V: Visitor<'de>,
    {
      self.deserialize_seq(visitor)
    }

    fn deserialize_tuple_struct<V>(
      self,
      _name: &'static str,
      _len: usize,
      visitor: V,
    ) -> Result<V::Value, Error>
    where
      V: Visitor<'de>,
    {
      self.deserialize_seq(visitor)
    }

    fn deserialize_ignored_any<V>(self, visitor: V) -> Result<V::Value, Error>
    where
      V: Visitor<'de>,
    {
      let _ = self;
      visitor.visit_unit()
    }
  };
}

impl<'de> serde::Deserializer<'de> for Value{
  type Error = Error;

  fn deserialize_any<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self{
      Value::Null => visitor.visit_unit(),
      Value::Bool(value) => visitor.visit_bool(value),
      Value::Number(number) => number.deserialize_any(visitor),
      Value::String(value) => visitor.visit_string(value),
      Value::Array(values) => visit_array(values, visitor),
      Value::Object(values) => visit_object(values, visitor),
      Value::NumericMap(values) => visit_numeric_map(values, visitor),
    }
  }

  deserialize_number!(deserialize_i8);
  deserialize_number!(deserialize_i16);
  deserialize_number!(deserialize_i32);
  deserialize_number!(deserialize_i64);
  deserialize_number!(deserialize_i128);
  deserialize_number!(deserialize_u8);
  deserialize_number!(deserialize_u16);
  deserialize_number!(deserialize_u32);
  deserialize_number!(deserialize_u64);
  deserialize_number!(deserialize_u128);
  deserialize_number!(deserialize_f32);
  deserialize_number!(deserialize_f64);
  deserialize_value_shared!();

  fn deserialize_bool<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self{
      Value::Bool(value) => visitor.visit_bool(value),
      _ => Err(self.invalid_type(&visitor)),
    }
  }

  fn deserialize_char<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    self.deserialize_string(visitor)
  }

  fn deserialize_str<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    self.deserialize_string(visitor)
  }

  fn deserialize_string<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self{
      Value::String(value) => visitor.visit_string(value),
      _ => Err(self.invalid_type(&visitor)),
    }
  }

  fn deserialize_bytes<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    self.deserialize_byte_buf(visitor)
  }

  fn deserialize_byte_buf<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self{
      Value::String(value) => visitor.visit_string(value),
      Value::Array(values) => visit_array(values, visitor),
      _ => Err(self.invalid_type(&visitor)),
    }
  }

  fn deserialize_seq<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self{
      Value::Array(values) => visit_array(values, visitor),
      _ => Err(self.invalid_type(&visitor)),
    }
  }

  fn deserialize_map<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self{
      Value::Object(values) => visit_object(values, visitor),
      Value::NumericMap(values) => visit_numeric_map(values, visitor),
      _ => Err(self.invalid_type(&visitor)),
    }
  }

  fn deserialize_struct<V>(
    self,
    _name: &'static str,
    _fields: &'static [&'static str],
    visitor: V,
  ) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self{
      Value::Array(values) => visit_array(values, visitor),
      Value::Object(values) => visit_object(values, visitor),
      Value::NumericMap(values) => visit_numeric_map(values, visitor),
      _ => Err(self.invalid_type(&visitor)),
    }
  }

  fn deserialize_enum<V>(
    self,
    _name: &'static str,
    _variants: &'static [&'static str],
    visitor: V,
  ) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    let (variant, value) = enum_parts_owned(self)?;
    visitor.visit_enum(EnumDeserializer { variant, value })
  }

  fn deserialize_identifier<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    self.deserialize_string(visitor)
  }

}

impl<'de> serde::Deserializer<'de> for &'de Value{
  type Error = Error;

  fn deserialize_any<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self{
      Value::Null => visitor.visit_unit(),
      Value::Bool(value) => visitor.visit_bool(*value),
      Value::Number(number) => number.deserialize_any(visitor),
      Value::String(value) => visitor.visit_borrowed_str(value),
      Value::Array(values) => visit_array_ref(values, visitor),
      Value::Object(values) => visit_object_ref(values, visitor),
      Value::NumericMap(values) => visit_numeric_map_ref(values, visitor),
    }
  }

  deserialize_number!(deserialize_i8);
  deserialize_number!(deserialize_i16);
  deserialize_number!(deserialize_i32);
  deserialize_number!(deserialize_i64);
  deserialize_number!(deserialize_i128);
  deserialize_number!(deserialize_u8);
  deserialize_number!(deserialize_u16);
  deserialize_number!(deserialize_u32);
  deserialize_number!(deserialize_u64);
  deserialize_number!(deserialize_u128);
  deserialize_number!(deserialize_f32);
  deserialize_number!(deserialize_f64);
  deserialize_value_shared!();

  fn deserialize_bool<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self{
      Value::Bool(value) => visitor.visit_bool(*value),
      _ => Err(self.invalid_type(&visitor)),
    }
  }

  fn deserialize_char<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    self.deserialize_str(visitor)
  }

  fn deserialize_str<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self{
      Value::String(value) => visitor.visit_borrowed_str(value),
      _ => Err(self.invalid_type(&visitor)),
    }
  }

  fn deserialize_string<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    self.deserialize_str(visitor)
  }

  fn deserialize_bytes<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self{
      Value::String(value) => visitor.visit_borrowed_str(value),
      Value::Array(values) => visit_array_ref(values, visitor),
      _ => Err(self.invalid_type(&visitor)),
    }
  }

  fn deserialize_byte_buf<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    self.deserialize_bytes(visitor)
  }

  fn deserialize_seq<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self{
      Value::Array(values) => visit_array_ref(values, visitor),
      _ => Err(self.invalid_type(&visitor)),
    }
  }

  fn deserialize_map<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self{
      Value::Object(values) => visit_object_ref(values, visitor),
      Value::NumericMap(values) => visit_numeric_map_ref(values, visitor),
      _ => Err(self.invalid_type(&visitor)),
    }
  }

  fn deserialize_struct<V>(
    self,
    _name: &'static str,
    _fields: &'static [&'static str],
    visitor: V,
  ) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self{
      Value::Array(values) => visit_array_ref(values, visitor),
      Value::Object(values) => visit_object_ref(values, visitor),
      Value::NumericMap(values) => visit_numeric_map_ref(values, visitor),
      _ => Err(self.invalid_type(&visitor)),
    }
  }

  fn deserialize_enum<V>(
    self,
    _name: &'static str,
    _variants: &'static [&'static str],
    visitor: V,
  ) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    let (variant, value) = enum_parts_ref(self)?;
    visitor.visit_enum(EnumDeserializer { variant, value })
  }

  fn deserialize_identifier<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    self.deserialize_str(visitor)
  }

}

impl<'de> IntoDeserializer<'de, Error> for Value{
  type Deserializer = Self;

  fn into_deserializer(self) -> Self::Deserializer{
    self
  }
}

impl<'de> IntoDeserializer<'de, Error> for &'de Value{
  type Deserializer = Self;

  fn into_deserializer(self) -> Self::Deserializer{
    self
  }
}

fn visit_sequence<'de, V>(
  mut deserializer: SeqDeserializer<'de>,
  len: usize,
  visitor: V,
) -> Result<V::Value, Error>
where
  V: Visitor<'de>,
{
  let result = visitor.visit_seq(&mut deserializer)?;
  if deserializer.iter.len() == 0 {
    Ok(result)
  }else{
    Err(de::Error::invalid_length(
      len,
      &"fewer elements in array",
    ))
  }
}

fn visit_map_access<'de, V>(
  mut deserializer: MapDeserializer<'de>,
  len: usize,
  visitor: V,
) -> Result<V::Value, Error>
where
  V: Visitor<'de>,
{
  let result = visitor.visit_map(&mut deserializer)?;
  if deserializer.iter.len() == 0 {
    Ok(result)
  }else{
    Err(de::Error::invalid_length(len, &"fewer elements in map"))
  }
}

fn visit_array<'de, V>(values: Vec<Value>, visitor: V) -> Result<V::Value, Error>
where
  V: Visitor<'de>,
{
  let len = values.len();
  visit_sequence(SeqDeserializer::owned(values), len, visitor)
}

fn visit_array_ref<'de, V>(values: &'de [Value], visitor: V) -> Result<V::Value, Error>
where
  V: Visitor<'de>,
{
  let len = values.len();
  visit_sequence(SeqDeserializer::borrowed(values), len, visitor)
}

fn visit_object<'de, V>(
  values: HashMap<String, Value>,
  visitor: V,
) -> Result<V::Value, Error>
where
  V: Visitor<'de>,
{
  let len = values.len();
  visit_map_access(MapDeserializer::owned_object(values), len, visitor)
}

fn visit_object_ref<'de, V>(
  values: &'de HashMap<String, Value>,
  visitor: V,
) -> Result<V::Value, Error>
where
  V: Visitor<'de>,
{
  let len = values.len();
  visit_map_access(MapDeserializer::borrowed_object(values), len, visitor)
}

fn visit_numeric_map<'de, V>(
  values: HashMap<Number, Value>,
  visitor: V,
) -> Result<V::Value, Error>
where
  V: Visitor<'de>,
{
  let len = values.len();
  visit_map_access(MapDeserializer::owned_numeric(values), len, visitor)
}

fn visit_numeric_map_ref<'de, V>(
  values: &'de HashMap<Number, Value>,
  visitor: V,
) -> Result<V::Value, Error>
where
  V: Visitor<'de>,
{
  let len = values.len();
  visit_map_access(MapDeserializer::borrowed_numeric(values), len, visitor)
}

enum VariantValue<'de>{
  Owned(Value),
  Borrowed(&'de Value),
}

fn enum_parts_owned<'de>(value: Value) -> Result<(Cow<'de, str>, Option<VariantValue<'de>>), Error>{
  match value {
    Value::Object(values) => {
      let (variant, value) = single_map_entry(values)?;
      Ok((Cow::Owned(variant), Some(VariantValue::Owned(value))))
    }
    Value::String(variant) => Ok((Cow::Owned(variant), None)),
    other => Err(de::Error::invalid_type(
      other.unexpected(),
      &"string or map",
    )),
  }
}

fn enum_parts_ref(value: &'_ Value) -> Result<(Cow<'_, str>, Option<VariantValue<'_>>), Error>{
  match value {
    Value::Object(values) => {
      let (variant, value) = single_map_entry_ref(values)?;
      Ok((Cow::Borrowed(variant), Some(VariantValue::Borrowed(value))))
    }
    Value::String(variant) => Ok((Cow::Borrowed(variant), None)),
    other => Err(de::Error::invalid_type(
      other.unexpected(),
      &"string or map",
    )),
  }
}

fn single_map_entry<K, V>(values: HashMap<K, V>) -> Result<(K, V), Error>{
  let mut values = values.into_iter();
  let entry = values.next().ok_or_else(|| {
    de::Error::invalid_value(Unexpected::Map, &"map with a single key")
  })?;
  if values.next().is_some() {
    return Err(de::Error::invalid_value(
      Unexpected::Map,
      &"map with a single key",
    ));
  }
  Ok(entry)
}

fn single_map_entry_ref<K, V>(values: &HashMap<K, V>) -> Result<(&K, &V), Error>{
  let mut values = values.iter();
  let entry = values.next().ok_or_else(|| {
    de::Error::invalid_value(Unexpected::Map, &"map with a single key")
  })?;
  if values.next().is_some() {
    return Err(de::Error::invalid_value(
      Unexpected::Map,
      &"map with a single key",
    ));
  }
  Ok(entry)
}

struct EnumDeserializer<'de>{
  variant: Cow<'de, str>,
  value: Option<VariantValue<'de>>,
}

impl<'de> EnumAccess<'de> for EnumDeserializer<'de>{
  type Error = Error;
  type Variant = VariantDeserializer<'de>;

  fn variant_seed<V>(self, seed: V) -> Result<(V::Value, Self::Variant), Error>
  where
    V: DeserializeSeed<'de>,
  {
    let variant = self.variant.into_owned().into_deserializer();
    seed.deserialize(variant)
      .map(|value| (value, VariantDeserializer { value: self.value }))
  }
}

struct VariantDeserializer<'de>{
  value: Option<VariantValue<'de>>,
}

impl<'de> VariantAccess<'de> for VariantDeserializer<'de>{
  type Error = Error;

  fn unit_variant(self) -> Result<(), Error>{
    match self.value {
      Some(VariantValue::Owned(value)) => Deserialize::deserialize(value),
      Some(VariantValue::Borrowed(value)) => Deserialize::deserialize(value),
      None => Ok(()),
    }
  }

  fn newtype_variant_seed<T>(self, seed: T) -> Result<T::Value, Error>
  where
    T: DeserializeSeed<'de>,
  {
    match self.value {
      Some(VariantValue::Owned(value)) => seed.deserialize(value),
      Some(VariantValue::Borrowed(value)) => seed.deserialize(value),
      None => Err(de::Error::invalid_type(
        Unexpected::UnitVariant,
        &"newtype variant",
      )),
    }
  }

  fn tuple_variant<V>(self, _len: usize, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self.value {
      Some(VariantValue::Owned(Value::Array(values))) if values.is_empty() => {
        visitor.visit_unit()
      }
      Some(VariantValue::Borrowed(Value::Array(values))) if values.is_empty() => {
        visitor.visit_unit()
      }
      Some(VariantValue::Owned(Value::Array(values))) => {
        visit_array(values, visitor)
      }
      Some(VariantValue::Borrowed(Value::Array(values))) => {
        visit_array_ref(values, visitor)
      }
      Some(VariantValue::Owned(other)) => Err(de::Error::invalid_type(
        other.unexpected(),
        &"tuple variant",
      )),
      Some(VariantValue::Borrowed(other)) => Err(de::Error::invalid_type(
        other.unexpected(),
        &"tuple variant",
      )),
      None => Err(de::Error::invalid_type(
        Unexpected::UnitVariant,
        &"tuple variant",
      )),
    }
  }

  fn struct_variant<V>(
    self,
    _fields: &'static [&'static str],
    visitor: V,
  ) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self.value {
      Some(VariantValue::Owned(Value::Object(values))) => {
        visit_object(values, visitor)
      }
      Some(VariantValue::Borrowed(Value::Object(values))) => {
        visit_object_ref(values, visitor)
      }
      Some(VariantValue::Owned(other)) => Err(de::Error::invalid_type(
        other.unexpected(),
        &"struct variant",
      )),
      Some(VariantValue::Borrowed(other)) => Err(de::Error::invalid_type(
        other.unexpected(),
        &"struct variant",
      )),
      None => Err(de::Error::invalid_type(
        Unexpected::UnitVariant,
        &"struct variant",
      )),
    }
  }
}

enum SeqNext<'de>{
  Owned(Value),
  Borrowed(&'de Value),
}

enum SeqIter<'de>{
  Owned(std::vec::IntoIter<Value>),
  Borrowed(slice::Iter<'de, Value>),
}

impl<'de> SeqIter<'de>{
  fn next(&mut self) -> Option<SeqNext<'de>>{
    match self{
      SeqIter::Owned(iter) => iter.next().map(SeqNext::Owned),
      SeqIter::Borrowed(iter) => iter.next().map(SeqNext::Borrowed),
    }
  }

  fn len(&self) -> usize{
    match self{
      SeqIter::Owned(iter) => iter.len(),
      SeqIter::Borrowed(iter) => iter.len(),
    }
  }
}

struct SeqDeserializer<'de>{
  iter: SeqIter<'de>,
}

impl<'de> SeqDeserializer<'de>{
  fn owned(values: Vec<Value>) -> Self{
    SeqDeserializer {
      iter: SeqIter::Owned(values.into_iter()),
    }
  }

  fn borrowed(values: &'de [Value]) -> Self{
    SeqDeserializer {
      iter: SeqIter::Borrowed(values.iter()),
    }
  }
}

impl<'de> SeqAccess<'de> for SeqDeserializer<'de>{
  type Error = Error;

  fn next_element_seed<T>(&mut self, seed: T) -> Result<Option<T::Value>, Error>
  where
    T: DeserializeSeed<'de>,
  {
    match self.iter.next() {
      Some(SeqNext::Owned(value)) => seed.deserialize(value).map(Some),
      Some(SeqNext::Borrowed(value)) => seed.deserialize(value).map(Some),
      None => Ok(None),
    }
  }

  fn size_hint(&self) -> Option<usize>{
    Some(self.iter.len())
  }
}

enum MapValue<'de>{
  Owned(Value),
  Borrowed(&'de Value),
}

enum MapNext<'de>{
  String(Cow<'de, str>, MapValue<'de>),
  Number(Cow<'de, Number>, MapValue<'de>),
}

enum MapIter<'de>{
  OwnedString(hash_map::IntoIter<String, Value>),
  OwnedNumber(hash_map::IntoIter<Number, Value>),
  BorrowedString(hash_map::Iter<'de, String, Value>),
  BorrowedNumber(hash_map::Iter<'de, Number, Value>),
}

impl<'de> MapIter<'de>{
  fn next(&mut self) -> Option<MapNext<'de>>{
    match self{
      MapIter::OwnedString(iter) => iter.next().map(|(key, value)| {
        MapNext::String(Cow::Owned(key), MapValue::Owned(value))
      }),
      MapIter::OwnedNumber(iter) => iter.next().map(|(key, value)| {
        MapNext::Number(Cow::Owned(key), MapValue::Owned(value))
      }),
      MapIter::BorrowedString(iter) => iter.next().map(|(key, value)| {
        MapNext::String(Cow::Borrowed(key.as_str()), MapValue::Borrowed(value))
      }),
      MapIter::BorrowedNumber(iter) => iter.next().map(|(key, value)| {
        MapNext::Number(Cow::Borrowed(key), MapValue::Borrowed(value))
      }),
    }
  }

  fn len(&self) -> usize{
    match self{
      MapIter::OwnedString(iter) => iter.len(),
      MapIter::OwnedNumber(iter) => iter.len(),
      MapIter::BorrowedString(iter) => iter.len(),
      MapIter::BorrowedNumber(iter) => iter.len(),
    }
  }
}

struct MapDeserializer<'de>{
  iter: MapIter<'de>,
  value: Option<MapValue<'de>>,
}

impl<'de> MapDeserializer<'de>{
  fn owned_object(values: HashMap<String, Value>) -> Self{
    MapDeserializer{
      iter: MapIter::OwnedString(values.into_iter()),
      value: None,
    }
  }

  fn borrowed_object(values: &'de HashMap<String, Value>) -> Self{
    MapDeserializer{
      iter: MapIter::BorrowedString(values.iter()),
      value: None,
    }
  }

  fn owned_numeric(values: HashMap<Number, Value>) -> Self{
    MapDeserializer{
      iter: MapIter::OwnedNumber(values.into_iter()),
      value: None,
    }
  }

  fn borrowed_numeric(values: &'de HashMap<Number, Value>) -> Self{
    MapDeserializer{
      iter: MapIter::BorrowedNumber(values.iter()),
      value: None,
    }
  }
}

impl<'de> MapAccess<'de> for MapDeserializer<'de>{
  type Error = Error;

  fn next_key_seed<T>(&mut self, seed: T) -> Result<Option<T::Value>, Error>
  where
    T: DeserializeSeed<'de>,
  {
    let key = match self.iter.next(){
      Some(MapNext::String(key, value)) => {
        self.value = Some(value);
        MapKeyDeserializer::String(key)
      }
      Some(MapNext::Number(key, value)) => {
        self.value = Some(value);
        MapKeyDeserializer::Number(key)
      }
      None => return Ok(None),
    };

    seed.deserialize(key).map(Some)
  }

  fn next_value_seed<T>(&mut self, seed: T) -> Result<T::Value, Error>
  where
    T: DeserializeSeed<'de>,
  {
    match self.value.take(){
      Some(MapValue::Owned(value)) => seed.deserialize(value),
      Some(MapValue::Borrowed(value)) => seed.deserialize(value),
      None => Err(de::Error::custom("value is missing")),
    }
  }

  fn size_hint(&self) -> Option<usize>{
    Some(self.iter.len())
  }
}

enum MapKeyDeserializer<'de>{
  String(Cow<'de, str>),
  Number(Cow<'de, Number>),
}

impl<'de> MapKeyDeserializer<'de>{
  fn into_string(self) -> Cow<'de, str>{
    match self{
      MapKeyDeserializer::String(key) => key,
      MapKeyDeserializer::Number(key) => Cow::Owned(key.as_ref().to_string()),
    }
  }
}

fn invalid_numeric_key() -> Error{
  Error::syntax(ErrorCode::ExpectedNumericKey, 0, 0)
}

macro_rules! deserialize_map_number {
  ($method:ident, $ty:ty, $visit:ident) => {
    fn $method<V>(self, visitor: V) -> Result<V::Value, Error>
    where
      V: Visitor<'de>,
    {
      match self{
        MapKeyDeserializer::String(key) => key
          .parse::<$ty>()
          .map_err(|_| invalid_numeric_key())
          .and_then(|value| visitor.$visit(value)),
        MapKeyDeserializer::Number(key) => key.as_ref().$method(visitor),
      }
    }
  };
}

macro_rules! deserialize_map_float {
  ($method:ident, $ty:ty, $visit:ident) => {
    fn $method<V>(self, visitor: V) -> Result<V::Value, Error>
    where
      V: Visitor<'de>,
    {
      match self{
        MapKeyDeserializer::String(key) => {
          let value = key.parse::<$ty>().map_err(|_| invalid_numeric_key())?;
          if value.is_finite() {
            visitor.$visit(value)
          }else{
            Err(invalid_numeric_key())
          }
        }
        MapKeyDeserializer::Number(key) => key.as_ref().$method(visitor),
      }
    }
  };
}

impl<'de> serde::Deserializer<'de> for MapKeyDeserializer<'de>{
  type Error = Error;

  fn deserialize_any<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self{
      MapKeyDeserializer::String(Cow::Borrowed(key)) => {
        visitor.visit_borrowed_str(key)
      }
      MapKeyDeserializer::String(Cow::Owned(key)) => visitor.visit_string(key),
      MapKeyDeserializer::Number(key) => key.as_ref().deserialize_any(visitor),
    }
  }

  deserialize_map_number!(deserialize_i8, i8, visit_i8);
  deserialize_map_number!(deserialize_i16, i16, visit_i16);
  deserialize_map_number!(deserialize_i32, i32, visit_i32);
  deserialize_map_number!(deserialize_i64, i64, visit_i64);
  deserialize_map_number!(deserialize_i128, i128, visit_i128);
  deserialize_map_number!(deserialize_u8, u8, visit_u8);
  deserialize_map_number!(deserialize_u16, u16, visit_u16);
  deserialize_map_number!(deserialize_u32, u32, visit_u32);
  deserialize_map_number!(deserialize_u64, u64, visit_u64);
  deserialize_map_number!(deserialize_u128, u128, visit_u128);

  fn deserialize_bool<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    let key = self.into_string();
    match key.as_ref() {
      "true" => visitor.visit_bool(true),
      "false" => visitor.visit_bool(false),
      _ => Err(de::Error::invalid_type(
        Unexpected::Str(key.as_ref()),
        &visitor,
      )),
    }
  }

  deserialize_map_float!(deserialize_f32, f32, visit_f32);
  deserialize_map_float!(deserialize_f64, f64, visit_f64);

  fn deserialize_char<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    self.deserialize_str(visitor)
  }

  fn deserialize_str<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    match self.into_string(){
      Cow::Borrowed(key) => visitor.visit_borrowed_str(key),
      Cow::Owned(key) => visitor.visit_string(key),
    }
  }

  fn deserialize_string<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    self.deserialize_str(visitor)
  }

  fn deserialize_option<V>(self, visitor: V) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    visitor.visit_some(self)
  }

  fn deserialize_newtype_struct<V>(
    self,
    _name: &'static str,
    visitor: V,
  ) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    visitor.visit_newtype_struct(self)
  }

  fn deserialize_enum<V>(
    self,
    name: &'static str,
    variants: &'static [&'static str],
    visitor: V,
  ) -> Result<V::Value, Error>
  where
    V: Visitor<'de>,
  {
    self.into_string()
      .into_owned()
      .into_deserializer()
      .deserialize_enum(name, variants, visitor)
  }

  forward_to_deserialize_any!{
    bytes byte_buf unit unit_struct seq tuple tuple_struct map struct
    identifier ignored_any
  }
}

enum KeyClass{
  String(String),
  Number(Number),
}

struct KeyClassifier;

impl<'de> DeserializeSeed<'de> for KeyClassifier{
  type Value = KeyClass;

  fn deserialize<D>(self, deserializer: D) -> Result<KeyClass, D::Error>
  where
    D: serde::Deserializer<'de>,
  {
    deserializer.deserialize_any(KeyClassVisitor)
  }
}

struct KeyClassVisitor;

impl<'de> Visitor<'de> for KeyClassVisitor{
  type Value = KeyClass;

  fn expecting(&self, formatter: &mut fmt::Formatter) -> fmt::Result{
    formatter.write_str("a string or numeric map key")
  }

  fn visit_i64<E>(self, value: i64) -> Result<KeyClass, E>{
    Ok(KeyClass::Number(value.into()))
  }

  fn visit_i128<E>(self, value: i128) -> Result<KeyClass, E>
  where
    E: de::Error,
  {
    Number::from_i128(value)
      .map(KeyClass::Number)
      .ok_or_else(|| de::Error::custom("number out of range"))
  }

  fn visit_u64<E>(self, value: u64) -> Result<KeyClass, E>{
    Ok(KeyClass::Number(value.into()))
  }

  fn visit_u128<E>(self, value: u128) -> Result<KeyClass, E>
  where
    E: de::Error,
  {
    Number::from_u128(value)
      .map(KeyClass::Number)
      .ok_or_else(|| de::Error::custom("number out of range"))
  }

  fn visit_f64<E>(self, value: f64) -> Result<KeyClass, E>
  where
    E: de::Error,
  {
    Number::from_f64(value)
      .map(KeyClass::Number)
      .ok_or_else(|| de::Error::custom("numeric map key must be finite"))
  }

  fn visit_str<E>(self, value: &str) -> Result<KeyClass, E>{
    Ok(KeyClass::String(value.to_owned()))
  }

  fn visit_string<E>(self, value: String) -> Result<KeyClass, E>{
    Ok(KeyClass::String(value))
  }
}

fn parse_number_key(key: &str) -> Result<Number, String>{
  if let Ok(value) = key.parse::<i64>() {
    return Ok(value.into());
  }
  if let Ok(value) = key.parse::<u64>() {
    return Ok(value.into());
  }
  if let Ok(value) = key.parse::<f64>() {
    if let Some(value) = Number::from_f64(value) {
      return Ok(value);
    }
  }
  Err(format!("invalid numeric map key: {key}"))
}

impl Value{
  fn invalid_type<E>(&self, expected: &dyn Expected) -> E
  where
    E: de::Error,
  {
    de::Error::invalid_type(self.unexpected(), expected)
  }

  fn unexpected(&self) -> Unexpected<'_>{
    match self{
      Value::Null => Unexpected::Unit,
      Value::Bool(value) => Unexpected::Bool(*value),
      Value::Number(number) => number.unexpected(),
      Value::String(value) => Unexpected::Str(value),
      Value::Array(_) | Value::NumericMap(_) | Value::Object(_) => Unexpected::Map,
    }
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use crate::value::{from_value, to_value};
  use serde::{Deserialize, Serialize};

  #[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
  struct Record {
    name: String,
    count: u32,
    tags: Vec<String>,
    enabled: Option<bool>,
  }

  #[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
  enum Shape {
    Empty,
    Point(i32),
    Pair(i32, i32),
    Named { width: u32, height: u32 },
  }

  #[test]
  fn value_round_trips_struct() {
    let record = Record {
      name: "sample".to_owned(),
      count: 3,
      tags: vec!["a".to_owned(), "b".to_owned()],
      enabled: Some(true),
    };

    let value = to_value(record.clone()).unwrap();
    let decoded: Record = from_value(value).unwrap();
    assert_eq!(decoded, record);
  }

  #[test]
  fn value_round_trips_enum_variants() {
    for shape in [
      Shape::Empty,
      Shape::Point(7),
      Shape::Pair(2, 5),
      Shape::Named {
        width: 10,
        height: 20,
      },
    ] {
      let value = to_value(shape.clone()).unwrap();
      let decoded: Shape = from_value(value).unwrap();
      assert_eq!(decoded, shape);
    }
  }

  #[test]
  fn object_deserializes_to_string_keyed_map() {
    let value = Value::Object(HashMap::from([
      ("one".to_owned(), Value::Number(1u64.into())),
      ("two".to_owned(), Value::Number(2u64.into())),
    ]));

    let decoded: HashMap<String, u64> = from_value(value).unwrap();
    assert_eq!(decoded.get("one"), Some(&1));
    assert_eq!(decoded.get("two"), Some(&2));
  }

  #[test]
  fn numeric_map_deserializes_to_number_keyed_map() {
    let value = Value::NumericMap(HashMap::from([
      (
        Number::from(1u64),
        Value::String("one".to_owned()),
      ),
      (
        Number::from(2u64),
        Value::String("two".to_owned()),
      ),
    ]));

    let decoded: HashMap<u64, String> = from_value(value).unwrap();
    assert_eq!(decoded.get(&1), Some(&"one".to_owned()));
    assert_eq!(decoded.get(&2), Some(&"two".to_owned()));
  }

  #[test]
  fn borrowed_value_can_deserialize_borrowed_string() {
    let value = Value::String("borrowed".to_owned());
    let decoded: &str = Deserialize::deserialize(&value).unwrap();
    assert_eq!(decoded, "borrowed");
  }

  #[test]
  fn parser_builds_object_and_numeric_map_variants() {
    let object: Value = crate::de::from_str(r#"{"name":"value"}"#).unwrap();
    assert!(matches!(object, Value::Object(_)));

    let numeric: Value = crate::de::from_str(r#"[:1:"one",2:"two"]"#).unwrap();
    assert!(matches!(numeric, Value::NumericMap(_)));
  }
}
