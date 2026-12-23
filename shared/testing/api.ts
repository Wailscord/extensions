export const defineExtension = <T>(activate: T) => activate;
export const cx = (...parts: unknown[]) => parts.filter(Boolean).join(" ");
