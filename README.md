# serde_nuan5_json
### Serialization and deserialization of an Infinity Nikki type of JSON extended format

---

## Features
* A new type has been introduced above the JSON format. This format starts with `[:` and ends with `]`, containing multiple key-value pairs separated by commas, where the keys are of the **number** type. This format is called **NumericMap (or NumericKeyedMap)**. When the keys are of the **positive integer** type, this format will degenerate into **SparseArray**. And this JSON extension format is called **nuan5json**.

  For instance:

  NumericMap:
  ```json
  [:
    11: "value1",
    0: "value2",
    -7: "value3",
    3.14: "value4",
    2e3: "value5",
    -4E-5: "value6"
  ]
  ```
  SparseArray:
  ```json
  [:
    1: "value1",
    2: "value2",
    40: "value3"
  ]
  ```

* An empty `Array` or `NumericMap` will always be serialized as `{}`.
* Definition: `s: unsigned int`  
  And: The maximum value of the SparseArray's keys `max`

  In most cases, The value of the `s` in Infinity Nikki is `10`.

  if `max <= s`. `SparseArray A` will actually be serialized as `Array B`

  The value of `A[i]` will be filled into `B[i-1]`, and finally, the empty space in `B` will be filled with `null`.
  ```json
  // A
  [:
    2: "v2",
    3: "v3",
    6: "v6,
  ]
  ```
  ```json
  // B
  [null, "v2", "v3", null, null, "v6"]
  ```
* If there are some values that are `null` in `SparseArray`, it will never be serialized as `Array`.

## Implements

This repo provides serialization and deserialization tools for the nuan5json in several languages.

* [rust](rust/README.md)
* [typescript](ts/README.md)
