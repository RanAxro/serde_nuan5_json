use serde::{de, Deserialize, Deserializer, Serialize, Serializer};
use serde::de::DeserializeOwned;


#[derive(Serialize, Deserialize)]
#[serde(untagged)]
pub enum OptionMap<T>{
  None {},
  Some(T),
}

pub enum OptionValue<T: Serialize + DeserializeOwned>{
  Value(T),
  None,
}

impl<T: Serialize + DeserializeOwned> Serialize for OptionValue<T>{
  fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
  where
    S: Serializer
  {
    match self{
      OptionValue::Value(v) => v.serialize(serializer),
      OptionValue::None => "".serialize(serializer),
    }
  }
}

impl<'de, T: Serialize + DeserializeOwned> Deserialize<'de> for OptionValue<T>{
  fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
  where
    D: Deserializer<'de>
  {
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum TemporaryOptionValue<T>{
      Value(T),
      None(String),
    }
    let value: TemporaryOptionValue<T> = de::Deserialize::deserialize(deserializer)?;
    Ok(match value{
      TemporaryOptionValue::Value(v) => {
        OptionValue::Value(v)
      },
      TemporaryOptionValue::None(_) => {
        OptionValue::None
      },
    })
  }
}