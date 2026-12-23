import type { Config } from "./config";
import { Neko, follow, type Point } from "./motion";
import nekoSheet from "./neko.gif?inline";
import { PIXEL_SPRITES, pixelSheet } from "./sprites";

const FRAME_MS = 100;
const PIXELS_PER_SPEED = 30;

function element(tag: string, className: string) {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function strip(url: string, frames: number, size: number, pixelated: boolean) {
  const node = element("div", "cursor-buddy-strip");
  node.style.backgroundImage = `url(${JSON.stringify(url)})`;
  node.style.backgroundSize = `${frames * 100}% 100%`;
  node.style.imageRendering = pixelated ? "pixelated" : "auto";
  node.style.width = node.style.height = `${size}px`;
  return node;
}

export class Engine {
  private readonly root = element("div", "cursor-buddy");
  private readonly body = element("div", "cursor-buddy-body");
  private readonly pointer: Point = { x: innerWidth / 2, y: innerHeight / 2 };
  private position: Point = { x: 64, y: 64 };
  private config: Config;
  private sprite?: { node: HTMLElement; frames: number; cat?: Neko };
  private request = 0;
  private last = 0;
  private lastFrame = 0;
  private frame = 0;

  constructor(config: Config, private readonly calm: () => boolean) {
    this.config = config;
    this.root.ariaHidden = "true";
    this.root.append(this.body);
    this.update(config);
  }

  update(config: Config) {
    this.config = config;
    this.stop();
    if (!config.enabled) return;
    this.render();
    this.body.dataset.animation = this.calm() ? "none" : config.animation;
    document.body.append(this.root);
    window.addEventListener("pointermove", this.track, { passive: true });
    window.addEventListener("pointerdown", this.track, { passive: true });
    this.last = performance.now();
    this.request = requestAnimationFrame(this.tick);
  }

  stop() {
    cancelAnimationFrame(this.request);
    window.removeEventListener("pointermove", this.track);
    window.removeEventListener("pointerdown", this.track);
    this.root.remove();
  }

  private readonly track = ({ clientX, clientY }: PointerEvent) => {
    this.pointer.x = clientX;
    this.pointer.y = clientY;
  };

  private render() {
    const { buddy, size } = this.config;
    if (buddy.kind === "preset" && buddy.preset === "neko") {
      const node = strip(nekoSheet, 8, size, true);
      node.style.backgroundSize = "800% 400%";
      this.sprite = { node, frames: 0, cat: new Neko() };
    } else if (buddy.kind === "preset") {
      const { url, frames } = pixelSheet(PIXEL_SPRITES.includes(buddy.preset) ? buddy.preset : PIXEL_SPRITES[0]);
      this.sprite = { node: strip(url, frames, size, true), frames };
    } else if (buddy.kind === "picture" && (buddy.frames ?? 1) > 1) {
      this.sprite = { node: strip(buddy.url, buddy.frames ?? 1, size, false), frames: buddy.frames ?? 1 };
    } else {
      const node = element(buddy.kind === "emoji" ? "span" : "img", "cursor-buddy-picture");
      if (node instanceof HTMLImageElement && buddy.kind === "picture") node.src = buddy.url;
      if (buddy.kind === "emoji") node.textContent = buddy.text;
      node.style.fontSize = node.style.maxWidth = node.style.maxHeight = `${size}px`;
      this.sprite = { node, frames: 0 };
    }
    this.root.style.width = this.root.style.height = `${size}px`;
    this.body.replaceChildren(this.sprite.node);
  }

  private step(elapsed: number) {
    const { motion, size, speed, distance } = this.config;
    if (motion === "follow") return follow(this.position, this.pointer, speed * PIXELS_PER_SPEED * elapsed / 1000, distance, { width: innerWidth, height: innerHeight, size });
    const target = motion === "corner" ? { x: innerWidth - size, y: innerHeight - size } : { x: this.pointer.x + size / 2 + distance / 2, y: this.pointer.y + size / 2 + distance / 2 };
    return { ...target, moving: false, dx: 0, dy: 0 };
  }

  private readonly tick = (now: number) => {
    this.request = requestAnimationFrame(this.tick);
    const step = this.step(Math.min(now - this.last, FRAME_MS));
    this.last = now;
    this.position = { x: step.x, y: step.y };
    const { size, buddy } = this.config;
    this.root.style.transform = `translate(${Math.round(step.x - size / 2)}px, ${Math.round(step.y - size / 2)}px)`;
    if (step.moving && buddy.kind === "preset" && buddy.preset !== "neko" && Math.abs(step.dx) > 0.2) this.body.style.scale = step.dx < 0 ? "-1 1" : "1 1";
    if (now - this.lastFrame < FRAME_MS || !this.sprite) return;
    this.lastFrame = now;
    this.frame++;
    const { node, frames, cat } = this.sprite;
    if (cat) {
      const [column, row] = cat.next(step);
      node.style.backgroundPosition = `${column / 7 * 100}% ${row / 3 * 100}%`;
    } else if (frames > 1 && !this.calm()) node.style.backgroundPosition = `${Math.floor(this.frame / 3) % frames / (frames - 1) * 100}% 0`;
  };
}

