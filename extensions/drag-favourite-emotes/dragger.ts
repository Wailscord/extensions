import type { PointerEvent } from "react";

export const CELL = "data-drag-favourite-emotes";
const THRESHOLD = 5, EDGE = 32, SPEED = 8;

export interface DragView {
  picture: string;
  x: number;
  y: number;
  marker?: { x: number; y: number; height: number };
}

type Drop = (key: string, target: string, after: boolean) => void;

function scrollParent(from: HTMLElement): HTMLElement | undefined {
  for (let node = from.parentElement; node; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
  }
}

function placeAt(x: number, y: number) {
  const cell = document.elementFromPoint(x, y)?.closest<HTMLElement>(`[${CELL}]`);
  const target = cell?.getAttribute(CELL);
  if (!cell || !target) return;
  const box = cell.getBoundingClientRect();
  const right = x > box.left + box.width / 2;
  return { target, after: right !== (document.dir === "rtl"), marker: { x: right ? box.right : box.left, y: box.top, height: box.height } };
}

function swallowClick() {
  const stop = (event: Event) => { event.preventDefault(); event.stopPropagation(); };
  window.addEventListener("click", stop, { capture: true, once: true });
  setTimeout(() => window.removeEventListener("click", stop, true));
}

export class Dragger {
  private view?: DragView;
  private stop?: AbortController;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly drop: Drop) {}

  get = () => this.view;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  cancel = () => {
    this.stop?.abort();
    this.show(undefined);
  };

  start(event: PointerEvent<HTMLElement>, key: string, picture: string) {
    if (event.button !== 0 || event.pointerType === "touch") return;
    this.cancel();
    const { clientX, clientY } = event;
    const scroller = scrollParent(event.currentTarget);
    this.stop = new AbortController();
    const { signal } = this.stop;
    window.addEventListener("pointermove", ({ clientX: x, clientY: y }) => {
      if (!this.view && Math.hypot(x - clientX, y - clientY) < THRESHOLD) return;
      const started = !this.view;
      this.show({ picture, x, y, marker: placeAt(x, y)?.marker });
      if (started && scroller) this.scroll(scroller, signal);
    }, { signal });
    window.addEventListener("pointerup", ({ clientX: x, clientY: y }) => {
      const place = this.view && placeAt(x, y);
      if (this.view) swallowClick();
      this.cancel();
      if (place) this.drop(key, place.target, place.after);
    }, { signal });
    window.addEventListener("pointercancel", this.cancel, { signal });
    window.addEventListener("keydown", (pressed) => {
      if (pressed.key !== "Escape" || !this.view) return;
      pressed.preventDefault();
      pressed.stopPropagation();
      this.cancel();
    }, { signal, capture: true });
  }

  private scroll(scroller: HTMLElement, signal: AbortSignal) {
    const step = () => {
      if (signal.aborted || !this.view) return;
      const { top, bottom } = scroller.getBoundingClientRect();
      const { x, y } = this.view;
      const speed = y < top + EDGE ? -SPEED : y > bottom - EDGE ? SPEED : 0;
      if (speed) {
        scroller.scrollBy(0, speed);
        this.show({ ...this.view, marker: placeAt(x, y)?.marker });
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  private show(view: DragView | undefined) {
    if (view === this.view) return;
    this.view = view;
    for (const listener of this.listeners) listener();
  }
}
