import { useMemo, type ReactNode } from "react";
import { Checkbox, FormItem, TextInput } from "@wailscord/api";
import { BUBBLE, bubble, flipped, withRoom, type BubbleOptions } from "./bubble";
import { ARROWS, CIRCLE, captionLayout, circle, type CircleOptions } from "./circle";
import { Choice, ColorField, FillField, PlainOrColor, Range, clamp } from "./fields";
import { GEOMETRY, geometry, type GeometryOptions } from "./geometry";
import { HAND_BOX } from "./hand";
import { discordColor, makeLoop, makeStill } from "./images";
import { canvasOf, fitted, shrunk, type Loop, type Picture, type Still } from "./loop";
import { PETPET, handPlace, petpet, pictureBox, type PetpetOptions } from "./petpet";
import { SPINNING, spinning, type SpinningOptions } from "./spinning";
import { SPONGECUBE, spongecube, type SpongecubeOptions } from "./spongecube";
import { Stage, type Part } from "./Stage";

type Change<T> = (next: Partial<T> | ((old: T) => T)) => void;

interface FormProps<T> {
  options: T;
  change: Change<T>;
}

interface Definition<T> {
  id: string;
  label: string;
  initial: T;
  effect: { loop: Loop<T> } | { still: Still<T> };
  parts?(options: T, picture: Picture, change: Change<T>): Part[];
  form(props: FormProps<T>): ReactNode;
}

export interface Effect {
  id: string;
  label: string;
  view(props: { picture: Picture; options: object | undefined; change(update: (old: object | undefined) => object): void }): ReactNode;
  make(file: File, options: object | undefined): Promise<File>;
}

const PREVIEW = 360;
const round = (value: number) => Math.round(value * 10) / 10;
const growth = (width: number, height: number, oldWidth: number, oldHeight: number) => (width * oldWidth + height * oldHeight) / (oldWidth ** 2 + oldHeight ** 2);

function useStage<T>({ effect }: Definition<T>, picture: Picture, options: T) {
  return useMemo(() => {
    const chat = discordColor();
    if ("loop" in effect) {
      const { loop } = effect, own = loop.size(options, picture), size = fitted(own.width, own.height, PREVIEW);
      return { size, frames: loop.frames(options), delay: loop.delay(options), draw: loop.painter(picture, size, options, chat) };
    }
    const { still } = effect, shown = { ...picture, ...shrunk(picture.width, picture.height, 2 * PREVIEW) }, size = still.size(options, shown);
    return { size, frames: 1, delay: 0, draw: (context: CanvasRenderingContext2D) => {
      context.clearRect(0, 0, size.width, size.height);
      still.draw(context, shown, options, chat);
    } };
  }, [effect, picture, options]);
}

function View<T extends object>({ definition, picture, options, change }: { definition: Definition<T>; picture: Picture; options: T; change: Change<T> }) {
  const stage = useStage(definition, picture, options), Form = definition.form;
  return <>
    <div className="quick-image-editor-preview"><Stage {...stage} parts={definition.parts?.(options, picture, change) ?? []} /></div>
    <div className="quick-image-editor-form"><Form options={options} change={change} /></div>
  </>;
}

function effect<T extends object>(definition: Definition<T>): Effect {
  const { id, label, initial, effect } = definition;
  return {
    id, label,
    view: ({ picture, options = initial, change }) => <View key={id} definition={definition} picture={picture} options={options as T}
      change={(next) => change((old = initial) => typeof next === "function" ? next(old as T) : { ...old, ...next })} />,
    make: (file, options = initial) => "loop" in effect ? makeLoop(effect.loop, file, file.name, options as T) : makeStill(effect.still, file, file.name, options as T),
  };
}

const GifSize = ({ size, change }: { size: number; change(next: { size: number }): void }) =>
  <Range label="GIF size" unit=" px" value={size} min={48} max={512} step={16} change={(size) => change({ size })} />;
const TurnTime = ({ seconds, change }: { seconds: number; change(next: { seconds: number }): void }) =>
  <Range label="One turn" unit=" s" value={seconds} min={1} max={6} step={0.5} change={(seconds) => change({ seconds })} />;

const headpat = effect<PetpetOptions>({
  id: "petpet", label: "Headpat", initial: PETPET, effect: { loop: petpet },
  parts(options, picture, change) {
    const unit = { ...options, size: 1 }, box = pictureBox(0, picture, unit), hand = handPlace(0, picture, unit);
    const center = { x: box.left + box.width / 2, y: box.top + box.height / 2 }, middle = { x: HAND_BOX.left + HAND_BOX.width / 2, y: HAND_BOX.top + HAND_BOX.height / 2 };
    const over = { x: hand.x + middle.x * hand.scale, y: hand.y + middle.y * hand.scale }, wide = HAND_BOX.width * hand.scale, high = HAND_BOX.height * hand.scale;
    return [{
      id: "picture", label: "Picture", ...center, width: box.width, height: box.height,
      move: (x, y) => change({ x: round(clamp(options.x + (x - center.x) * 100, -80, 80)), y: round(clamp(options.y + (y - center.y) * 100, -100, 80)) }),
      resize(width, height) {
        const scale = Math.round(clamp(options.scale * growth(width, height, box.width, box.height), 20, 200));
        change({ scale, y: round(options.y + box.height * (scale / options.scale - 1) * 50) });
      },
    }, {
      id: "hand", label: "Hand", ...over, width: wide, height: high,
      move: (x, y) => change({ handX: round(clamp(options.handX + (x - over.x) * 100, -100, 100)), handY: round(clamp(options.handY + (y - over.y) * 100, -100, 100)) }),
      resize(width, height) {
        const handScale = Math.round(clamp(options.handScale * growth(width, height, wide, high), 20, 200)), grown = (handScale / options.handScale - 1) * hand.scale * 100;
        change({ handScale, handX: round(options.handX - middle.x * grown), handY: round(options.handY - middle.y * grown) });
      },
    }];
  },
  form: ({ options: { speed, size }, change }) => <>
    <Range label="Speed" unit=" pictures per second" value={speed} min={5} max={50} change={(speed) => change({ speed })} />
    <GifSize size={size} change={change} />
  </>,
});

const speech = effect<BubbleOptions>({
  id: "bubble", label: "Speech Bubble", initial: BUBBLE, effect: { still: bubble },
  parts(options, _, change) {
    const { side, room } = options, full = 100 + room, top = side === "above" ? room : 0;
    const down = (y: number) => (top + y) / full, up = (y: number) => y * full - top;
    return [{
      id: "bubble", label: "Bubble", look: "round", x: options.x / 100, y: down(options.y), width: options.width / 100, height: options.height / full,
      move: (x, y) => change({ x: round(clamp(x * 100, -20, 120)), y: round(clamp(up(y), -top - 20, full - top + 20)) }),
      resize: (width, height) => change({ width: round(clamp(width * 100, 10, 250)), height: round(clamp(height * full, 10, 250)) }),
    }, {
      id: "tail", label: "Tail", look: "dot", x: options.tailX / 100, y: down(options.tailY),
      move: (x, y) => change({ tailX: round(clamp(x * 100, 0, 100)), tailY: round(clamp(up(y), -top, full - top)) }),
    }, {
      id: "room", label: side === "above" ? "Room above the picture" : "Room below the picture", look: "bar", x: 0.5, y: side === "above" ? 0 : 1,
      move: (_, y) => change((old) => withRoom(old, Math.round(clamp(room + (side === "above" ? -y : y - 1) * full, 0, 100)))),
    }];
  },
  form: ({ options: { side, fill, room, roomFill }, change }) => <>
    <Choice label="Which message the picture says" value={side} options={[["above", "The one above yours"], ["below", "The one below yours"]]} change={(side) => change((old) => flipped(old, side))} />
    <FillField label="Bubble" value={fill} change={(fill) => change({ fill })} />
    <Range label={side === "above" ? "Room above the picture" : "Room below the picture"} unit="%" value={room} min={0} max={100} change={(room) => change((old) => withRoom(old, room))} />
    {room > 0 && <PlainOrColor label="Fill the room with" value={roomFill} standard="#ffffff" plain={[["repeat", "Edge of the picture"]]} change={(roomFill) => change({ roomFill })} />}
  </>,
});

let ruler: CanvasRenderingContext2D | undefined;

const suspect = effect<CircleOptions>({
  id: "circle", label: "Unnecessary Circle", initial: CIRCLE, effect: { still: circle },
  parts(options, picture, change) {
    const { x, y, width, height, arrows, fry, inner, outer, captionX, captionY, captionSize } = options, longest = Math.max(picture.width, picture.height);
    const text = captionLayout(ruler ??= canvasOf({ width: 1, height: 1 }).context, picture, options), wide = text.width / picture.width, high = text.height / picture.height;
    const flat = picture.width >= picture.height, across = longest / picture.width, along = longest / picture.height;
    const side = (flat ? x : y) < 50 ? 1 : -1;
    const radius = (id: "inner" | "outer", label: string, value: number, min: number, max: number): Part[] => [
      { id: `${id}-ring`, label, look: "ring", x: x / 100, y: y / 100, width: value * across / 50, height: value * along / 50 },
      {
        id, label, look: "dot", x: (x + (flat ? side * value : 0)) / 100, y: (y + (flat ? 0 : side * value)) / 100,
        move: (px, py) => change({ [id]: round(clamp((flat ? px * 100 - x : py * 100 - y) * side, min, max)) }),
      },
    ];
    return [
      ...fry ? [...radius("outer", "Fully fried from here", outer, inner, 150), ...radius("inner", "Clean up to here", inner, 0, outer)] : [],
      {
        id: "circle", label: "Circle", look: "round", x: x / 100, y: y / 100, width: width / 100, height: height / 100,
        move: (px, py) => change({ x: round(clamp(px * 100, 0, 100)), y: round(clamp(py * 100, 0, 100)) }),
        resize: (w, h) => change({ width: round(clamp(w * 100, 4, 150)), height: round(clamp(h * 100, 4, 150)) }),
      },
      ...options.caption.trim() ? [{
        id: "caption", label: "Caption", x: captionX / 100, y: captionY / 100, width: wide, height: high,
        move: (px: number, py: number) => change({ captionX: round(clamp(px * 100, 0, 100)), captionY: round(clamp(py * 100, 0, 100)) }),
        resize: (w: number, h: number) => change({ captionSize: round(clamp(captionSize * growth(w, h, wide, high), 3, 50)) }),
      }] : [],
      ...arrows.map((arrow, i): Part => ({
        id: `arrow-${i}`, label: `Arrow ${i + 1}`, look: "dot", x: arrow.x / 100, y: arrow.y / 100,
        move: (px, py) => change((old) => ({ ...old, arrows: old.arrows.with(i, { x: round(clamp(px * 100, 0, 100)), y: round(clamp(py * 100, 0, 100)) }) })),
      })),
    ];
  },
  form: ({ options: { color, line, arrows, caption, captionColor, fry, strength }, change }) => <>
    <FormItem title="Caption"><TextInput aria-label="Caption" value={caption} maxLength={120} onChange={(caption) => change({ caption })} /></FormItem>
    <div className="quick-image-editor-colors">
      <ColorField label="Caption color" value={captionColor} change={(captionColor) => change({ captionColor })} />
      <ColorField label="Circle color" value={color} change={(color) => change({ color })} />
    </div>
    <Range label="Arrows" unit="" value={arrows.length} min={0} max={ARROWS.length} change={(count) => change((old) => ({ ...old, arrows: [...old.arrows, ...ARROWS.slice(old.arrows.length)].slice(0, count) }))} />
    <Range label="Line width" unit="%" value={line} min={0.5} max={8} step={0.5} change={(line) => change({ line })} />
    <Checkbox checked={fry} onChange={(fry) => change({ fry })} description="Ruins the picture around the circle.">Deep fry</Checkbox>
    {fry && <Range label="Strength" unit="%" value={strength} min={10} max={100} change={(strength) => change({ strength })} />}
  </>,
});

const spin = effect<SpinningOptions>({
  id: "spinning", label: "Spinning", initial: SPINNING, effect: { loop: spinning },
  form: ({ options: { spin, seconds, size, fill }, change }) => <>
    <Choice label="Direction" value={spin} options={[["sideways", "Sideways"], ["forward", "Forward"]]} change={(spin) => change({ spin })} />
    <TurnTime seconds={seconds} change={change} />
    <GifSize size={size} change={change} />
    <FillField label="Background" value={fill} change={(fill) => change({ fill })} />
  </>,
});

const solid = effect<GeometryOptions>({
  id: "geometry", label: "Geometry", initial: GEOMETRY, effect: { loop: geometry },
  parts: ({ zoom, tilt }, _, change) => [{
    id: "shape", label: "Shape", x: 0.5, y: 0.5, width: 0.9 * zoom / 100, height: 0.9 * zoom / 100,
    move: (_, y) => change({ tilt: Math.round(clamp(tilt + (y - 0.5) * 180, -90, 90)) }),
    resize: (width, height) => change({ zoom: Math.round(clamp((width + height) / 2 / 0.9 * 100, 20, 200)) }),
  }],
  form: ({ options: { shape, spin, seconds, size, fill }, change }) => <>
    <Choice label="Shape" value={shape} options={[["cube", "Cube"], ["prism", "Prism"], ["pyramid", "Pyramid"], ["sphere", "Ball"], ["coin", "Coin"], ["cylinder", "Cylinder"], ["donut", "Donut"]]} change={(shape) => change({ shape })} />
    <Choice label="Direction" value={spin} options={[["sideways", "Sideways"], ["forward", "Forward"], ["tumble", "Both"]]} change={(spin) => change({ spin })} />
    <TurnTime seconds={seconds} change={change} />
    <GifSize size={size} change={change} />
    <FillField label="Background" value={fill} change={(fill) => change({ fill })} />
  </>,
});

const sadCube = effect<SpongecubeOptions>({
  id: "spongecube", label: "Spongecube", initial: SPONGECUBE, effect: { loop: spongecube },
  form: ({ options: { speed, size, fill }, change }) => <>
    <Range label="Speed" unit=" pictures per second" value={speed} min={5} max={30} change={(speed) => change({ speed })} />
    <GifSize size={size} change={change} />
    <FillField label="Background" value={fill} change={(fill) => change({ fill })} />
  </>,
});

export const EFFECTS: Effect[] = [headpat, speech, suspect, spin, solid, sadCube];
