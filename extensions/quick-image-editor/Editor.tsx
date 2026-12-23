import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { Button, FormItem, Modal, RadioGroup, Slider, Spinner, TabBar, Text } from "@wailscord/api";
import { BUBBLE, drawBubble, fitted, type BubbleOptions } from "./bubble";
import { discordColor, loadPicture, makeBubble, makePetpet } from "./images";
import { FRAMES, PETPET, delayOf, drawPetpet, type PetpetOptions } from "./petpet";

type Mode = "petpet" | "bubble";

const PREVIEW = 360;
const SIDES = [{ value: "above", label: "Above", description: "The picture says the message above yours." }, { value: "below", label: "Below", description: "The picture says the message below yours." }] as const;
const FILLS = [{ value: "transparent", label: "Transparent", description: "Fits every theme." }, { value: "discord", label: "Color of your chat", description: "Others see it in this color too." }] as const;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function Range({ label, unit, value, min, max, step = 1, change }: { label: string; unit: string; value: number; min: number; max: number; step?: number; change(value: number): void }) {
  return <FormItem title={`${label}: ${value}${unit}`}>
    <Slider aria-label={label} aria-valuetext={`${value}${unit}`} value={value} min={min} max={max} step={step} onChange={(next) => change(Math.round(next))} />
  </FormItem>;
}

function drag(move: (x: number, y: number) => void) {
  const follow = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    move((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLCanvasElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      follow(event);
    },
    onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) follow(event); },
  };
}

function PetpetPreview({ picture, options, change }: { picture: HTMLImageElement; options: PetpetOptions; change(next: Partial<PetpetOptions>): void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const grabbed = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    let frame = 0;
    const draw = () => drawPetpet(context, picture, frame++ % FRAMES, options);
    draw();
    const timer = setInterval(draw, delayOf(options.speed));
    return () => clearInterval(timer);
  }, [picture, options]);
  const move = drag((x, y) => change({ x: clamp(Math.round(100 * (x - grabbed.current.x)), -50, 50), y: clamp(Math.round(100 * (y - grabbed.current.y)), -50, 50) }));
  return <canvas ref={canvas} className="quick-image-editor-canvas" width={options.size} height={options.size} role="img" aria-label="Preview" {...move}
    onPointerDown={(event) => {
      const box = event.currentTarget.getBoundingClientRect();
      grabbed.current = { x: (event.clientX - box.left) / box.width - options.x / 100, y: (event.clientY - box.top) / box.height - options.y / 100 };
      move.onPointerDown(event);
    }} />;
}

function BubblePreview({ picture, options, change }: { picture: HTMLImageElement; options: BubbleOptions; change(next: Partial<BubbleOptions>): void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height } = fitted(picture.naturalWidth || 512, picture.naturalHeight || 512, 2 * PREVIEW);
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, width, height);
    context.drawImage(picture, 0, 0, width, height);
    drawBubble(context, width, height, options, discordColor());
  }, [picture, options, width, height]);
  return <canvas ref={canvas} className="quick-image-editor-canvas" width={width} height={height} role="img" aria-label="Preview" {...drag((x, y) => {
    const depth = options.height / 100, reach = options.side === "above" ? y : 1 - y;
    change({ tail: Math.round(clamp(x, 0, 1) * 100), length: Math.round(clamp((reach - depth) / (1 - depth), 0, 1) * 100) });
  })} />;
}

function PetpetForm({ options: { speed, size, scale, x, y }, change }: { options: PetpetOptions; change(next: Partial<PetpetOptions>): void }) {
  return <>
    <Range label="Speed" unit=" pictures per second" value={speed} min={5} max={50} change={(speed) => change({ speed })} />
    <Range label="GIF size" unit=" px" value={size} min={48} max={512} step={16} change={(size) => change({ size })} />
    <Range label="Picture size" unit="%" value={scale} min={50} max={150} change={(scale) => change({ scale })} />
    <Range label="Move sideways" unit="%" value={x} min={-50} max={50} change={(x) => change({ x })} />
    <Range label="Move up or down" unit="%" value={y} min={-50} max={50} change={(y) => change({ y })} />
  </>;
}

function BubbleForm({ options: { side, tail, length, height, fill }, change }: { options: BubbleOptions; change(next: Partial<BubbleOptions>): void }) {
  return <>
    <FormItem title="Bubble"><RadioGroup aria-label="Bubble" options={[...SIDES]} value={side} onChange={(side) => change({ side })} /></FormItem>
    <Range label="Bubble height" unit="%" value={height} min={10} max={60} change={(height) => change({ height })} />
    <Range label="Tail position" unit="%" value={tail} min={0} max={100} change={(tail) => change({ tail })} />
    <Range label="Tail length" unit="%" value={length} min={0} max={100} change={(length) => change({ length })} />
    <FormItem title="Color"><RadioGroup aria-label="Color" options={[...FILLS]} value={fill} onChange={(fill) => change({ fill })} /></FormItem>
  </>;
}

export function Editor({ file, onDone, onClose }: { file: File; onDone(next: File): void; onClose(): void }) {
  const [mode, setMode] = useState<Mode>("petpet");
  const [petpet, setPetpet] = useState(PETPET);
  const [bubble, setBubble] = useState(BUBBLE);
  const [picture, setPicture] = useState<HTMLImageElement>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const hint = useId();
  const report = (problem: unknown) => setError(problem instanceof Error ? problem.message : String(problem));

  useEffect(() => {
    let live = true;
    loadPicture(file).then((loaded) => { if (live) setPicture(loaded); }, report);
    return () => { live = false; };
  }, [file]);

  async function apply() {
    setBusy(true);
    setError("");
    await new Promise(requestAnimationFrame);
    try { onDone(await (mode === "petpet" ? makePetpet(file, file.name, petpet) : makeBubble(file, file.name, bubble))); }
    catch (problem) { report(problem); }
    finally { setBusy(false); }
  }

  const changePetpet = (next: Partial<PetpetOptions>) => setPetpet((old) => ({ ...old, ...next }));
  const changeBubble = (next: Partial<BubbleOptions>) => setBubble((old) => ({ ...old, ...next }));
  return <Modal title="Edit Picture" size="large" onClose={onClose} footer={<>
    <Button variant="secondary" onClick={onClose}>Cancel</Button>
    <Button disabled={!picture} submitting={busy} onClick={() => void apply()}>Use Picture</Button>
  </>}>
    <TabBar aria-label="Effect" items={[{ id: "petpet", label: "Headpat" }, { id: "bubble", label: "Speech Bubble" }]} selected={mode} onSelect={(id) => setMode(id as Mode)} />
    <div className="quick-image-editor">
      <div className="quick-image-editor-preview" aria-describedby={hint}>
        {!picture ? !error && <Spinner /> : mode === "petpet" ? <PetpetPreview picture={picture} options={petpet} change={changePetpet} />
          : <BubblePreview picture={picture} options={bubble} change={changeBubble} />}
        <Text id={hint} variant="body-xs/normal" color="text-muted">{mode === "petpet" ? "Drag the picture to move it." : "Drag to move the tail."}</Text>
        {error && <Text role="alert" variant="body-sm/normal" color="text-feedback-critical">{error}</Text>}
      </div>
      <div className="quick-image-editor-form">
        {mode === "petpet" ? <PetpetForm options={petpet} change={changePetpet} /> : <BubbleForm options={bubble} change={changeBubble} />}
      </div>
    </div>
  </Modal>;
}
