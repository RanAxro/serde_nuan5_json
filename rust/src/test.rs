use std::collections::HashMap;
use crate::{de, ser};

#[test]
fn test_1(){
  let mut id_map = HashMap::<i32, String>::new();
  id_map.insert(12, String::from("test 12"));
  id_map.insert(17, String::from("test 17"));

  let id_map_ser = ser::to_string_pretty(&id_map).unwrap();
  println!("{}", id_map_ser);

  let mut object = HashMap::<String, String>::new();
  object.insert(String::from("key 12"), String::from("test 12"));
  object.insert(String::from("key 17"), String::from("test 17"));

  let object_ser = ser::to_string_pretty(&object).unwrap();
  println!("{}", object_ser);
}


#[test]
fn test_2(){
  let test: HashMap<i32, String> = de::from_str("[:123:\"abc\",33:\"def\"]").unwrap();
  println!("{:?}", test);

  let test: HashMap<i32, String> = de::from_str("[\"aaa\", \"bbb\"]").unwrap();
  println!("{:?}", test);

  let test: HashMap<i32, String> = de::from_str("[]").unwrap();
  println!("{:?}", test);

  let test: Vec<i32> = de::from_str("{}").unwrap();
  println!("{:?}", test);

  let test: Vec<i32> = de::from_str("[-1]").unwrap();
  println!("{:?}", test);

  let test: Vec<i32> = de::from_str("[:]").unwrap();
  println!("{:?}", test);
}

#[test]
fn test_top_level_numbers_at_eof(){
  assert_eq!(de::from_str::<i32>("0").unwrap(), 0);
  assert_eq!(de::from_str::<i32>("123").unwrap(), 123);
  assert_eq!(de::from_str::<i32>("-123").unwrap(), -123);
  assert_eq!(de::from_str::<f64>("1.5").unwrap(), 1.5);
  assert_eq!(de::from_str::<f64>("1e2").unwrap(), 100.0);
  assert_eq!(de::from_str::<f64>("0e9999999999").unwrap(), 0.0);
  assert!(de::from_str::<f64>("184467440737095516160").is_ok());
  assert!(de::from_str::<f64>("184467440737095516160.0").is_ok());

  assert_eq!(
    de::from_str::<i128>("123456789012345678901234567890").unwrap(),
    123456789012345678901234567890,
  );
  assert_eq!(
    de::from_str::<u128>("123456789012345678901234567890").unwrap(),
    123456789012345678901234567890,
  );
}

#[test]
fn test_ignored_top_level_numbers_at_eof(){
  let _: serde::de::IgnoredAny = de::from_str("123").unwrap();
  let _: serde::de::IgnoredAny = de::from_str("1.5").unwrap();
  let _: serde::de::IgnoredAny = de::from_str("1e2").unwrap();
}

#[test]
fn test_incomplete_numbers_still_fail(){
  assert!(de::from_str::<i32>("-").is_err());
  assert!(de::from_str::<f64>("1.").is_err());
  assert!(de::from_str::<f64>("1e").is_err());
  assert!(de::from_str::<f64>("1e+").is_err());
}
