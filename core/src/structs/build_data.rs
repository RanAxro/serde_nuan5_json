use std::collections::HashMap;
use serde::{Serialize, Deserialize};


#[derive(Serialize, Deserialize)]
#[serde(untagged)]
pub enum BuildData{
  V1(BuildDataV1),
  V2(BuildDataV2),
}

#[derive(Serialize, Deserialize)]
pub struct BuildDataV1{
  #[serde(rename = "NeedRestore")]
  pub need_restore: bool,

  #[serde(rename = "PlaceInfo")]
  pub place_info: Vec<PlaceInfo>,
}

#[derive(Serialize, Deserialize)]
#[serde(untagged)]
pub enum ColorMap{
  Map(HashMap<String, i32>),
  Vec(Vec<Option<i32>>),
}

#[derive(Serialize, Deserialize)]
pub struct PlaceInfo{
  #[serde(rename = "InstanceID")]
  pub instance_id: i32,

  #[serde(rename = "GroupID")]
  pub group_id: i32,

  #[serde(rename = "ItemID")]
  pub item_id: i32,

  #[serde(rename = "AttachID")]
  pub attach_id: i32,

  #[serde(rename = "ColorMap")]
  pub color_map: ColorMap,

  #[serde(rename = "TempInfo")]
  pub temp_info: TempInfo,

  #[serde(rename = "Location")]
  pub location: Location,

  #[serde(rename = "Rotation")]
  pub rotation: Rotation,

  #[serde(rename = "Scale")]
  pub scale: Scale,
}

#[derive(Default)]
#[derive(Serialize, Deserialize)]
pub struct TempInfo{
  #[serde(skip_serializing_if = "Option::is_none")]
  pub points: Option<Vec<Vec<f64>>>,
}

#[derive(Serialize, Deserialize)]
pub struct Location{
  #[serde(rename = "X")]
  pub x: f32,

  #[serde(rename = "Y")]
  pub y: f32,

  #[serde(rename = "Z")]
  pub z: f32,
}

#[derive(Serialize, Deserialize)]
pub struct Rotation{
  #[serde(rename = "Pitch")]
  pub pitch: f32,

  #[serde(rename = "Yaw")]
  pub yaw: f32,

  #[serde(rename = "Roll")]
  pub roll: f32,
}

#[derive(Serialize, Deserialize)]
pub struct Scale{
  #[serde(rename = "X")]
  pub x: f32,

  #[serde(rename = "Y")]
  pub y: f32,

  #[serde(rename = "Z")]
  pub z: f32,
}



#[derive(Serialize, Deserialize)]
pub struct BuildDataV2{
  #[serde(rename = "NeedRestore")]
  pub need_restore: bool,

  #[serde(rename = "Snapshots")]
  pub snapshots: Vec<Snapshot>,
}

#[derive(Serialize, Deserialize)]
pub struct Snapshot{
  #[serde(rename = "instanceID")]
  pub instance_id: i32,

  #[serde(rename = "furnitureInfo")]
  pub furniture_info: FurnitureInfo,

  #[serde(default)]
  pub extra: Extra,

  #[serde(rename = "bIsAdd")]
  pub b_is_add: bool,
}

#[derive(Serialize, Deserialize)]
pub struct FurnitureInfo{
  pub cfg_item_id: i32,
  pub attach_id: i32,
  pub trans: Transform,
  pub colors: Vec<i32>,
  pub group_id: i32,
}

#[derive(Serialize, Deserialize)]
pub struct Transform{
  #[serde(default)]
  pub position: Vec3,

  #[serde(default)]
  pub rotation: Vec3,

  #[serde(default)]
  pub scale: Vec3,
}

#[derive(Default)]
#[derive(Serialize, Deserialize)]
pub struct Vec3{
  pub x: f64,
  pub y: f64,
  pub z: f64,
}

#[derive(Default)]
#[derive(Serialize, Deserialize)]
pub struct Extra{
  #[serde(default, rename = "TempInfo")]
  pub temp_info: TempInfo,

  #[serde(default, rename = "CV", skip_serializing_if = "Option::is_none")]
  pub cv: Option<i32>,

  #[serde(default, rename = "X6StateMachineID", skip_serializing_if = "Option::is_none")]
  pub x6_state_machine_id: Option<i32>,
}