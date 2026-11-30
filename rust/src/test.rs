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