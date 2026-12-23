import { drawBubble, fitted, type BubbleOptions } from "./bubble";
import { animation, encodeGif, type Frame } from "./gif";
import { FRAMES, delayOf, drawPetpet, type PetpetOptions } from "./petpet";

const LONGEST = 1600;

export async function loadPicture(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    return picture;
  } catch {
    throw new Error("This picture can't be opened.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("The system can't draw this picture.");
  return { canvas, context };
}

const rename = (name: string, suffix: string, extension: string) => `${name.replace(/\.[^.]*$/, "")}-${suffix}.${extension}`;

export function discordColor(): string {
  const probe = document.createElement("div");
  probe.style.backgroundColor = "var(--background-base-lower)";
  document.body.append(probe);
  const color = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return color;
}

export async function makePetpet(source: Blob, name: string, options: PetpetOptions): Promise<File> {
  const picture = await loadPicture(source), { size, speed } = options;
  const { context } = canvasOf(size, size), delay = delayOf(speed);
  const frames = Array.from({ length: FRAMES }, (_, i): Frame => {
    drawPetpet(context, picture, i, options);
    return { data: context.getImageData(0, 0, size, size).data as Frame["data"], delay };
  });
  return new File([await encodeGif(size, size, frames)], rename(name, "headpat", "gif"), { type: "image/gif" });
}

export async function makeBubble(source: Blob, name: string, options: BubbleOptions): Promise<File> {
  const color = discordColor();
  const moving = source.type === "image/gif" ? animation(await source.arrayBuffer()) : undefined;
  if (moving) {
    const { width, height } = moving, { context } = canvasOf(width, height);
    const frames = moving.frames.map(({ data, delay }): Frame => {
      context.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
      drawBubble(context, width, height, options, color);
      return { data: context.getImageData(0, 0, width, height).data as Frame["data"], delay };
    });
    return new File([await encodeGif(width, height, frames)], rename(name, "bubble", "gif"), { type: "image/gif" });
  }
  const picture = await loadPicture(source);
  const { width, height } = fitted(picture.naturalWidth || 512, picture.naturalHeight || 512, LONGEST);
  const { canvas, context } = canvasOf(width, height);
  context.drawImage(picture, 0, 0, width, height);
  drawBubble(context, width, height, options, color);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The picture could not be saved.");
  return new File([blob], rename(name, "bubble", "png"), { type: "image/png" });
}
