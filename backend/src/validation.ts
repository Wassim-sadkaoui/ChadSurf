export class ApiError extends Error {
  constructor(publicStatus: number, message: string) {
    super(message);
    this.status = publicStatus;
  }
  readonly status: number;
}

export type Input = Record<string, unknown>;
export const invalid = (message: string): never => {
  throw new ApiError(400, message);
};

export function object(value: unknown): Input {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return invalid("Expected a JSON object");
  return value as Input;
}

export function string(
  value: unknown,
  field: string,
  min = 1,
  max = 200,
): string {
  if (
    typeof value !== "string" ||
    value.trim().length < min ||
    value.length > max
  )
    return invalid(`Invalid ${field}`);
  return value.trim();
}

export function choice<T extends string>(
  value: unknown,
  field: string,
  options: readonly T[],
): T {
  if (!options.includes(value as T)) return invalid(`Invalid ${field}`);
  return value as T;
}

export function count(value: unknown, field: string): number | null {
  if (value == null) return null;
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > 100000
  )
    return invalid(
      `Invalid ${field}: expected an integer from 0 to 100000 or null`,
    );
  return value;
}

export function instant(value: unknown, field: string) {
  const input = string(value, field);
  const match =
    /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.exec(
      input,
    );
  const time = Date.parse(input);
  if (
    !match ||
    !Number.isFinite(time) ||
    new Date(match[1] + "T00:00:00Z").toISOString().slice(0, 10) !== match[1]
  )
    return invalid(`Invalid ${field}: expected an ISO timestamp with timezone`);
  return new Date(time).toISOString();
}

export function boolean(value: unknown, field: string) {
  if (typeof value !== "boolean")
    return invalid(`Invalid ${field}: expected a boolean`);
  return value;
}

export function list<T>(
  value: unknown,
  field: string,
  parse: (value: unknown) => T,
) {
  if (!Array.isArray(value) || value.length > 30)
    return invalid(`Invalid ${field}`);
  return value.map(parse);
}
