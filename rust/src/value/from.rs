use std::borrow::Cow;
use std::collections::HashMap;
use crate::value::number::Number;
use super::Value;

macro_rules! from_integer{
  ($($ty:ident)*) => {
    $(
      impl From<$ty> for Value{
        fn from(n: $ty) -> Self{
          Value::Number(n.into())
        }
      }
    )*
  };
}

from_integer!{
  i8 i16 i32 i64 isize
  u8 u16 u32 u64 usize
}

impl From<f32> for Value{
  /// Convert 32-bit floating point number to `Value::Number`, or
  /// `Value::Null` if infinite or NaN.
  fn from(f: f32) -> Self{
    Number::from_f32(f).map_or(Value::Null, Value::Number)
  }
}

impl From<f64> for Value{
  /// Convert 64-bit floating point number to `Value::Number`, or
  /// `Value::Null` if infinite or NaN.
  fn from(f: f64) -> Self{
    Number::from_f64(f).map_or(Value::Null, Value::Number)
  }
}

impl From<bool> for Value {
  /// Convert boolean to `Value::Bool`.
  fn from(f: bool) -> Self{
    Value::Bool(f)
  }
}

impl From<String> for Value {
  /// Convert `String` to `Value::String`.
  fn from(f: String) -> Self{
    Value::String(f)
  }
}

impl From<&str> for Value{
  /// Convert string slice to `Value::String`.
  fn from(f: &str) -> Self{
    Value::String(f.to_owned())
  }
}

impl<'a> From<Cow<'a, str>> for Value{
  /// Convert copy-on-write string to `Value::String`.
  fn from(f: Cow<'a, str>) -> Self{
    Value::String(f.into_owned())
  }
}

impl From<Number> for Value{
  /// Convert `Number` to `Value::Number`.
  fn from(f: Number) -> Self{
    Value::Number(f)
  }
}

impl From<HashMap<String, Value>> for Value{
  /// Convert map (with string keys) to `Value::Object`.
  fn from(f: HashMap<String, Value>) -> Self{
    Value::Object(f)
  }
}

impl<T: Into<Value>> From<Vec<T>> for Value{
  /// Convert a `Vec` to `Value::Array`.
  fn from(f: Vec<T>) -> Self{
    Value::Array(f.into_iter().map(Into::into).collect())
  }
}

impl<T: Into<Value>, const N: usize> From<[T; N]> for Value{
  fn from(array: [T; N]) -> Self{
    Value::Array(array.into_iter().map(Into::into).collect())
  }
}

impl<T: Clone + Into<Value>> From<&[T]> for Value{
  /// Convert a slice to `Value::Array`.
  fn from(f: &[T]) -> Self{
    Value::Array(f.iter().cloned().map(Into::into).collect())
  }
}

impl<T: Into<Value>> FromIterator<T> for Value{
  /// Create a `Value::Array` by collecting an iterator of array elements.
  fn from_iter<I: IntoIterator<Item = T>>(iter: I) -> Self{
    Value::Array(iter.into_iter().map(Into::into).collect())
  }
}

impl<K: Into<String>, V: Into<Value>> FromIterator<(K, V)> for Value{
  /// Create a `Value::Object` by collecting an iterator of key-value pairs.
  fn from_iter<I: IntoIterator<Item = (K, V)>>(iter: I) -> Self{
    Value::Object(
      iter.into_iter()
        .map(|(k, v)| (k.into(), v.into()))
        .collect(),
    )
  }
}

impl From<()> for Value{
  /// Convert `()` to `Value::Null`.
  fn from((): ()) -> Self{
    Value::Null
  }
}

impl<T> From<Option<T>> for Value
where
  T: Into<Value>,
{
  fn from(opt: Option<T>) -> Self{
    match opt{
      None => Value::Null,
      Some(value) => Into::into(value),
    }
  }
}
