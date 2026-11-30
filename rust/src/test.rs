use std::collections::HashMap;
use crate::ser;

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