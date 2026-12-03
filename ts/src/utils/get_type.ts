const OBJECT_TO_STRING = Object.prototype.toString
export function getType(value: unknown): string{
  return OBJECT_TO_STRING.call(value).slice(8, -1).toLowerCase();
}