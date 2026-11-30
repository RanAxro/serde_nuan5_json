# Import
You can incorporate this library in the following ways: either by directly including it in your code, or by downloading it to your local machine and then importing it locally.
```toml
[dependencies]
your_crate = { git = "https://github.com/RanAxro/serde_nuan5_json.git", path = "rust" }
```

# Use
When you use something like `HashMap<i32, String>`, it will be serialized into the format of IdMap.

---

Unlike `serde_json`, my library does not provide a `Value` type; therefore, you must define your data models before use.  

Of course, I have provided some models in `src/structs` for your convenience.

---

Several methods are provided for ease of use:

**Serialization:**
- `to_string`
- `to_string_pretty`

**Deserialization:**
- `from_str`

---
## Regarding v1.0
Version 1.0 is an outdated version and is no longer supported.

Compared to v1.0
1. You no longer need to use IdMap. When you use `HashMap<i32, V>` and perform serialization, the serializer will automatically serialize your data according to the rules of IdMap.
2. The AdaptiveArray has also been removed. The deserializer will automatically serialize `{}` as an empty array. You just need to use `Vec<T>` normally.