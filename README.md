# serde_nuan5_json
### Serialization and deserialization of an Infinity Nikki type of JSON extended format

---

## Features
* A new type is introduced on top of the JSON format, with the form  
` [: 10008: false, 20001: true] `  
It starts with `[:` and ends with `]`, containing several key-value pairs separated by commas, where the key is of **positive integer** type. This format is called **IdMap**, and this JSON extension format is called **nuan5json**.

  for instance:
  ```json
  [:
    1001: "value1",
    1002: "value2"
  ]
  ```

* An empty `Array` or `IdMap` will always be serialized as `{}`.
* Definition: `s: unsigned int`  
  And: The maximum value of the keys `max`

  The default value of the `s` in Infinity Nikki is `10`. In most cases, they use this value.

  if `max <= s`. `IdMap A` will actually be serialized as `Array B`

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

## Implements

This repo provides serialization and deserialization tools for the nuan5json in several languages.

* [rust](rust/README.md)
* [typescript](ts/README.md)
