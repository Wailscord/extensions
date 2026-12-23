export const MAX_BYTES = 10 * 1024 * 1024;

export async function readText(answer: Response, type: string | undefined): Promise<string> {
  if (!answer.ok) throw new Error(`Discord answered with status ${answer.status}.`);
  const charset = /charset\s*=\s*["']?([^\s;"']+)/i.exec(type ?? "")?.[1];
  let decoder = new TextDecoder();
  try { decoder = new TextDecoder(charset); }
  catch { decoder = new TextDecoder(); }
  return decoder.decode(await answer.arrayBuffer());
}
