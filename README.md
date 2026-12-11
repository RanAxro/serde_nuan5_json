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
  > This is merely a serialization behavior. `[]` and `[:]` are still valid.
* Definition: `s: unsigned int`  
  And: The maximum value of the SparseArray's keys `max`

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
  > In most cases, The value of the `s` in Infinity Nikki is `10`.
* If certain languages can indicate that an element of an `Array` does not exist, such as in `JavaScript` where the semantics of `undefined` indicates the absence of that element, then this rule should also be followed.

  Definition: `r: unsigned int`  
  And: 
    - The valid length of the Array `len` (The length of the array after ignoring the invalid elements at the end of the array)
    - The number of valid elements `n`

  if `r > 0 && len > n * r`. `Array` will be serialized as `SparseArray`

  > Note that this rule does not conflict with the previous one. When `max <= s`, the array will remain unchanged.

* If there are some values that are `null` in `SparseArray`, it will never be serialized as `Array`.
* For a JSON number whose value lies within the finite **IEEE 754 double-precision** range but whose significant digits exceed the precision a double can represent, the parser typically rounds it to the nearest representable double-precision value; values outside the finite range will overflow to `infinity`  
  > The largest valid number is `1.7976931348623157e308` and the smallest is `-1.7976931348623157e308`.
* During serialization, the **precision of the number** can be determined through a configuration. Indicates the number of significant digits to be retained when encoding numbers.  
The permitted range is from `1` to `16`.
  > In most cases, `14` is used as the default value in Infinity Nikki.
  
  > It is currently known that when serializing the data for home building, `16` is used.
* Serialization of *invalid number* support. The behavior of serializing `NaN` and `Infinity` is determined by a configuration item. 
  - Reject `NaN` and `Infinity`, and will return an error
  - Serialize `NaN` and `Infinity` to `null`
  - Serialize `NaN` and `Infinity` as literals `NaN`, `Infinity`, `-Infinity`
  > The default behavior in Infinity Nikki is the first option *Reject NaN and Infinity*.

  > It is worth noting that the serializer used by the Infinity Nikki has disabled the third option, but this does not affect the acceptance of `invalid number` during deserialization.
* Deserialization of *invalid number* support. By using a switch configuration item, it is determined whether `invalid number` are allowed during deserialization.  
**Invalid number include the following:**
  - The plus sign `+` before a number, such as `+1206`
  - Leading zeros in decimal numbers, such as `001206`
  - Hexadecimal numbers, such as `0x4B6`, `0x78.6`, `0x25Bp1`
  - `NaN`, including `(+)NaN` and `-NaN`
  - `Infinity`, including `(+)Inf(inity)` and `-Inf(inity)`
  - Does not distinguish between uppercase and lowercase letters, such as `inFINitY`
  > The default value in Infinity Nikki is `false`.


## Implements

This repo provides serialization and deserialization tools for the nuan5json in several languages.

* [rust](rust/README.md)
  - Serializer: Only Features I, II, V
  - Deserializer: Only Features I, III
* [typescript](ts/README.md)
  - Serializer: All Features
  - Deserializer: All Features
