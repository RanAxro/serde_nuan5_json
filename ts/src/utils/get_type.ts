const OBJECTTOSTRING = Object.prototype.toString
export function getType(value: unknown): string{
  return OBJECTTOSTRING.call(value).slice(8, -1).toLowerCase();
}