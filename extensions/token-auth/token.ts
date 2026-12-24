export const cleanToken = (text: string) => text.trim().replace(/^(["'])(.*)\1$/, "$2").trim();
