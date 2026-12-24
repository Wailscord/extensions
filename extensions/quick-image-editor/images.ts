import { animation, encodeGif, type Frame } from "./gif";
import { canvasOf, shrunk, type Loop, type Picture, type Still } from "./loop";

const LONGEST = 1600;

export async function loadPicture(file: Blob): Promise<Picture> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { image, width: image.naturalWidth || 512, height: image.naturalHeight || 512 };
  } catch {
    throw new Error("This picture can't be opened.");
  } finally {
    URL.revokeObjectURL(url);
  }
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

const pixels = (context: CanvasRenderingContext2D, width: number, height: number) => context.getImageData(0, 0, width, height).data as Frame["data"];

export async function makeLoop<T>(loop: Loop<T>, source: Blob, name: string, options: T): Promise<File> {
  const picture = await loadPicture(source), size = loop.size(options, picture), { context } = canvasOf(size);
  const draw = loop.painter(picture, size, options, discordColor()), delay = loop.delay(options);
  const frames = Array.from({ length: loop.frames(options) }, (_, i): Frame => {
    draw(context, i);
    return { data: pixels(context, size.width, size.height), delay };
  });
  return new File([await encodeGif(size.width, size.height, frames)], rename(name, loop.suffix, "gif"), { type: "image/gif" });
}

export async function makeStill<T>(still: Still<T>, source: Blob, name: string, options: T): Promise<File> {
  const chat = discordColor();
  const moving = source.type === "image/gif" ? animation(await source.arrayBuffer()) : undefined;
  if (moving) {
    const { width, height } = moving, input = canvasOf(moving), size = still.size(options, moving), { context } = canvasOf(size);
    const frames = moving.frames.map(({ data, delay }): Frame => {
      input.context.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
      context.clearRect(0, 0, size.width, size.height);
      still.draw(context, { image: input.canvas, width, height }, options, chat);
      return { data: pixels(context, size.width, size.height), delay };
    });
    return new File([await encodeGif(size.width, size.height, frames)], rename(name, still.suffix, "gif"), { type: "image/gif" });
  }
  const opened = await loadPicture(source), picture = { ...opened, ...shrunk(opened.width, opened.height, LONGEST) };
  const { canvas, context } = canvasOf(still.size(options, picture));
  still.draw(context, picture, options, chat);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The picture could not be saved.");
  return new File([blob], rename(name, still.suffix, "png"), { type: "image/png" });
}
