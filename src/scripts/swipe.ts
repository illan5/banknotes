const DRAG_START = 8; // px before a touch counts as a swipe

interface Swipe {
  canStart?: (event: PointerEvent) => boolean;
  move: (dx: number) => void;
  // -1 left, 1 right, 0 when it was too short or was interrupted
  end: (direction: number) => void;
}

// Horizontal swipes on an element. The click that follows a swipe is ignored.
export function onSwipe(element: HTMLElement, { canStart, move, end }: Swipe) {
  let start: { x: number; y: number; time: number } | null = null;
  let isDragging = false;
  let skipClick = false;

  element.addEventListener(
    "click",
    (event) => {
      if (!skipClick) return;
      skipClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    { capture: true },
  );
  element.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary) return;
    skipClick = false;
    if (event.button !== 0 || canStart?.(event) === false) return;
    start = { x: event.clientX, y: event.clientY, time: event.timeStamp };
  });
  element.addEventListener("pointermove", (event) => {
    if (!start || !event.isPrimary) return;
    const dx = event.clientX - start.x;
    if (!isDragging) {
      if (event.buttons === 0) start = null; // the mouse was released somewhere else
      if (!start || Math.abs(dx) < DRAG_START || Math.abs(dx) < Math.abs(event.clientY - start.y)) return;
      isDragging = true;
      element.setPointerCapture(event.pointerId);
    }
    move(dx);
  });
  const finish = (event: PointerEvent, isCancelled: boolean) => {
    if (!event.isPrimary) return;
    if (start && isDragging) {
      const dx = event.clientX - start.x;
      const speed = Math.abs(dx) / Math.max(1, event.timeStamp - start.time);
      const isLong = Math.abs(dx) > element.offsetWidth * 0.25 || speed > 0.4;
      skipClick = true;
      end(!isCancelled && isLong ? Math.sign(dx) : 0);
    }
    start = null;
    isDragging = false;
  };
  element.addEventListener("pointerup", (event) => finish(event, false));
  element.addEventListener("pointercancel", (event) => finish(event, true));
  // Without this the browser drags the link or the image instead
  element.addEventListener("dragstart", (event) => event.preventDefault());
}
