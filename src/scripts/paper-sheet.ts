// Turns a banknote over like a sheet of paper: it curves, catches the light and trembles a
// little when it lands. CSS can only turn flat things, so while it moves it is drawn on a canvas
// in narrow strips. At rest there are just the photos.

const STRIPS = 56;
const DISTANCE = 1200; // px from the eye to the table
const MARGIN = 0.3; // room around the banknote for the part that comes closer
const MAX_BEND = (62 * Math.PI) / 180; // how much each half curves in the middle of a turn
const ANGLE_SPRING = { stiffness: 95, damping: 17 };
const BEND_SPRING = { stiffness: 260, damping: 15 }; // loose, so the paper trembles
const LIGHT = { x: -0.45, z: 0.9 };

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const isStill = matchMedia("(prefers-reduced-motion: reduce)");

interface Side {
  image: HTMLCanvasElement;
  width: number;
  height: number;
}

export class PaperSheet {
  private angle = 0; // degrees, where it is now
  private target = 0;
  private rest = 0; // where it lies, or is about to: always half turns
  private speed = 0;
  private bend = 0; // radians
  private bendSpeed = 0;
  private lead = 1; // the edge that goes first: 1 right, -1 left
  private isHeld = false;
  private canvas?: HTMLCanvasElement;
  private sides: Side[] = [];
  private density = 1;
  private lastTime = 0;
  private timers: number[] = [];

  // The element holds both faces. It shows the back while it has the class `turned`.
  constructor(private element: HTMLElement) {}

  get showsBack() {
    return this.element.classList.contains("turned");
  }

  // Follows the finger, in degrees from the side that was showing
  hold(degrees: number) {
    this.stopHint();
    if (isStill.matches) return;
    this.isHeld = true;
    this.aim(this.rest + degrees);
  }

  // Lets it fall on the same side (0) or on the other one, turning left (-1) or right (1)
  drop(direction: number) {
    this.stopHint();
    this.isHeld = false;
    if (direction) this.element.classList.toggle("turned");
    if (isStill.matches) return;
    this.aim(this.rest + direction * 180);
  }

  // Lifts one edge for a moment, to show that it can be turned
  hint(delay: number) {
    if (isStill.matches) return;
    this.timers = [
      window.setTimeout(() => this.aim(-38), delay),
      window.setTimeout(() => this.aim(0), delay + 480),
    ];
  }

  private stopHint() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  private aim(degrees: number) {
    if (!this.isHeld && degrees % 180 === 0) this.rest = degrees;
    if (degrees !== this.angle) this.lead = degrees < this.angle ? 1 : -1;
    this.target = degrees;
    if (this.canvas || degrees === this.angle || !this.start()) return;
    this.lastTime = performance.now();
    requestAnimationFrame(this.step);
  }

  private start(): boolean {
    const faces = [...this.element.querySelectorAll<HTMLElement>(".face")];
    this.density = Math.min(2, devicePixelRatio || 1);
    this.sides = faces.map((face) => this.copyFace(face));
    if (this.sides.length < 2 || !this.sides[0].width) return false;
    const width = Math.max(...this.sides.map((side) => side.width)) * (1 + 2 * MARGIN);
    const height = Math.max(...this.sides.map((side) => side.height)) * (1 + 2 * MARGIN);
    const canvas = document.createElement("canvas");
    canvas.className = "sheet";
    canvas.width = Math.round(width * this.density);
    canvas.height = Math.round(height * this.density);
    canvas.style.width = `${canvas.width / this.density}px`;
    canvas.style.height = `${canvas.height / this.density}px`;
    this.canvas = canvas;
    this.draw();
    this.element.insertAdjacentElement("beforeend", canvas);
    this.element.classList.add("turning");
    return true;
  }

  private finish() {
    this.canvas?.remove();
    this.canvas = undefined;
    this.sides = [];
    this.element.classList.remove("turning");
    this.angle = this.target;
    this.speed = this.bend = this.bendSpeed = 0;
  }

  // A face as it looks at rest, with its folded corner
  private copyFace(face: HTMLElement): Side {
    const photo = face.querySelector("img")!;
    const width = photo.offsetWidth;
    const height = photo.offsetHeight;
    const image = document.createElement("canvas");
    image.width = Math.max(1, Math.round(width * this.density));
    image.height = Math.max(1, Math.round(height * this.density));
    const context = image.getContext("2d")!;
    context.scale(image.width / Math.max(1, width), image.height / Math.max(1, height));
    context.imageSmoothingQuality = "high";
    if (photo.complete && photo.naturalWidth > 0) {
      context.drawImage(photo, 0, 0, width, height);
    } else {
      context.fillStyle = "#f1e6d0"; // not loaded yet: blank paper
      context.fillRect(0, 0, width, height);
    }
    const fold = Number.parseFloat(getComputedStyle(face).getPropertyValue("--fold")) || 0;
    if (fold > 0) {
      context.clearRect(width - fold, height - fold, fold, fold);
      // The half of the square that is still banknote
      context.save();
      context.beginPath();
      context.moveTo(width - fold, height - fold);
      context.lineTo(width, height - fold);
      context.lineTo(width - fold, height);
      context.clip();
      const paper = context.createLinearGradient(width - fold, height - fold, width, height);
      paper.addColorStop(0, "#fffaf0");
      paper.addColorStop(0.28, "#f1e6d0");
      paper.addColorStop(0.42, "#d9c8a8");
      paper.addColorStop(0.5, "#b7a27f");
      context.fillStyle = paper;
      context.fillRect(width - fold, height - fold, fold, fold);
      context.restore();
    }
    return { image, width, height };
  }

  private step = (time: number) => {
    if (!this.canvas) return;
    if (!this.element.isConnected) return this.finish();
    // Small steps keep the springs stable when a frame comes late
    let left = Math.min(0.05, Math.max(0, (time - this.lastTime) / 1000));
    this.lastTime = time;
    while (left > 0) {
      const dt = Math.min(0.008, left);
      left -= dt;
      const pull = this.isHeld ? { stiffness: 900, damping: 60 } : ANGLE_SPRING;
      this.speed += ((this.target - this.angle) * pull.stiffness - this.speed * pull.damping) * dt;
      this.angle += this.speed * dt;
      const curve = MAX_BEND * Math.abs(Math.sin(radians(this.angle)));
      this.bendSpeed += ((curve - this.bend) * BEND_SPRING.stiffness - this.bendSpeed * BEND_SPRING.damping) * dt;
      this.bend += this.bendSpeed * dt;
    }
    const isOver =
      !this.isHeld &&
      this.target % 180 === 0 &&
      Math.abs(this.target - this.angle) < 0.5 &&
      Math.abs(this.speed) < 6 &&
      Math.abs(this.bend) < 0.012 &&
      Math.abs(this.bendSpeed) < 0.25;
    if (isOver) return this.finish();
    this.draw();
    requestAnimationFrame(this.step);
  };

  private draw() {
    const canvas = this.canvas!;
    const context = canvas.getContext("2d")!;
    context.clearRect(0, 0, canvas.width, canvas.height);

    // Front and back photos never have exactly the same size: one becomes the other
    const turned = (1 - Math.cos(radians(this.angle))) / 2;
    const [front, back] = this.sides;
    const width = front.width + (back.width - front.width) * turned;
    const height = front.height + (back.height - front.height) * turned;

    // Follows the paper from its left edge, each strip a bit more turned than the one before
    const length = width / STRIPS;
    const points = [{ x: 0, z: 0 }];
    const directions: number[] = [];
    for (let i = 0; i < STRIPS; i++) {
      const s = (i + 0.5) / STRIPS - 0.5;
      // The edge that goes first curves more
      const curve = 2 * s + 0.5 * this.lead * (4 * s * s - 1 / 3);
      const direction = radians(this.angle) - this.bend * curve;
      directions.push(direction);
      const { x, z } = points[i];
      points.push({ x: x + Math.cos(direction) * length, z: z - Math.sin(direction) * length });
    }
    const middle = {
      x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
      z: points.reduce((sum, { z }) => sum + z, 0) / points.length,
    };
    const projected = points.map(({ x, z }) => {
      const scale = DISTANCE / (DISTANCE - (z - middle.z));
      return { x: Math.round(canvas.width / 2 + (x - middle.x) * scale * this.density), scale };
    });

    const order = directions.map((_, i) => i);
    order.sort((a, b) => points[a].z + points[a + 1].z - points[b].z - points[b + 1].z); // far first
    for (const i of order) {
      const [a, b] = [projected[i], projected[i + 1]];
      const isFront = b.x > a.x;
      const x = Math.min(a.x, b.x);
      const stripWidth = Math.abs(b.x - a.x);
      if (stripWidth === 0) continue;
      const { image } = isFront ? front : back;
      const sourceWidth = image.width / STRIPS;
      // The back is printed from right to left, as seen from the front
      const source = (isFront ? i : STRIPS - 1 - i) * sourceWidth;
      const stripHeight = height * ((a.scale + b.scale) / 2) * this.density;
      const y = (canvas.height - stripHeight) / 2;
      context.drawImage(image, source, 0, sourceWidth, image.height, x, y, stripWidth, stripHeight);

      const facing = isFront ? 1 : -1;
      const normal = { x: Math.sin(directions[i]) * facing, z: Math.cos(directions[i]) * facing };
      const light = (normal.x * LIGHT.x + normal.z * LIGHT.z) / LIGHT.z - 1; // 0 when it lies flat
      context.globalCompositeOperation = "source-atop"; // not over the cut corner
      context.fillStyle =
        light < 0 ? `rgb(30 15 4 / ${Math.min(0.5, -light * 0.42)})` : `rgb(255 250 235 / ${Math.min(0.3, light * 0.9)})`;
      context.fillRect(x, y, stripWidth, stripHeight);
      context.globalCompositeOperation = "source-over";
    }
  }
}
