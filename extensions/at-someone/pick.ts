import { changeOutsideCode } from "../../shared/code";

const someone = /(?<![\w@])@someone\b/g;

export function drawFrom<T>(people: readonly T[]): () => T | undefined {
  let left: T[] = [];
  return () => {
    if (!left.length) left = [...people];
    return left.splice(Math.floor(Math.random() * left.length), 1)[0];
  };
}

export const mentionsSomeone = (text: string) => text.search(someone) >= 0;

export function replaceSomeone(text: string, draw: () => string | undefined): string {
  return changeOutsideCode(text, (part) => part.replaceAll(someone, (found) => {
    const id = draw();
    return id ? `<@${id}>` : found;
  }));
}
