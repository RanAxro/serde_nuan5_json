function hasCircularReference(value: unknown, path: WeakSet<object>): boolean{
  if(value === null || (typeof value !== "object" && typeof value !== "function")){
    return false;
  }

  const object = value as object;
  if(path.has(object)) return true;
  path.add(object);

  if(value instanceof Map){
    for(const [key, element] of value){
      if(hasCircularReference(key, path) || hasCircularReference(element, path)){
        return true;
      }
    }
  }else if(value instanceof Set){
    for(const element of value){
      if(hasCircularReference(element, path)) return true;
    }
  }else{
    for(const key of Object.keys(value)){
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if(descriptor === undefined) continue;

      let element: unknown;
      if("value" in descriptor){
        element = descriptor.value;
      }else{
        if(descriptor.get === undefined) continue;
        try{
          element = descriptor.get.call(value);
        }catch{
          continue;
        }
      }
      if(hasCircularReference(element, path)) return true;
    }
  }

  path.delete(object);
  return false;
}

export function detectCircularReferences(value: unknown): boolean{
  return hasCircularReference(value, new WeakSet());
}
