export type Dict = Record<string, unknown>;

export type Callback = (...args: Array<unknown>) => unknown;

export function isObject(value: unknown): value is Dict {
    return typeof value === 'object' && value !== null;
}

export const truthy: (value: unknown) => boolean = Boolean;

export function copyOptions(options?: object): Dict {
    return { ...options };
}

export function flag(value: unknown): boolean {
    return typeof value === 'boolean' ? value : false;
}

export function spaces(value: unknown): number | string {
    return typeof value === 'number' || typeof value === 'string' ? value : 0;
}

export function alwaysArray(value: unknown): boolean | Array<unknown> {
    return typeof value === 'boolean' || Array.isArray(value) ? value : false;
}

export function keyName(value: unknown, key: string, compact: boolean): string {
    if (typeof value === 'string') return value;
    return compact ? `_${key}` : key;
}

export function callback(value: unknown): Callback | undefined {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    return typeof value === 'function' ? value as Callback : undefined;
}

export function str(value: unknown): string {
    return typeof value === 'string' ? value : String(value);
}
