import { adminRequest } from "./admin-request";
import { encodePhoto, loadPhoto } from "./photo";

const WIDTH = 600;
const HEIGHT = 760; // same shape as PassportPhoto
const KEY_STEP = 12;

class PortraitEditor extends HTMLElement {
  private messages: Record<string, string> = {};
  private photo?: HTMLCanvasElement;
  private canvas = document.createElement("canvas");
  // Centre of the frame, in pixels of the photo
  private x = 0;
  private y = 0;

  connectedCallback() {
    this.messages = JSON.parse(this.dataset.messages!);
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
    const input = this.find<HTMLInputElement>('input[type="file"]');
    this.find("[data-choose]").addEventListener("click", () => input.click());
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      input.value = "";
      if (file) void this.open(file);
    });
    this.zoom.addEventListener("input", () => this.draw());
    this.find("[data-save]").addEventListener("click", () => void this.save());
    this.querySelector("[data-remove]")?.addEventListener("click", () => void this.send("DELETE"));
    this.setUpDrag();
    addEventListener("beforeunload", (event) => {
      if (this.photo) event.preventDefault();
    });
  }

  private find<T = HTMLElement>(selector: string) {
    return this.querySelector(selector) as T;
  }

  private get zoom() {
    return this.find<HTMLInputElement>('input[type="range"]');
  }

  // Pixels of the photo for each pixel of the canvas
  private get scale() {
    const { width, height } = this.photo!;
    return Math.min(width / WIDTH, height / HEIGHT) / Number(this.zoom.value);
  }

  private notify(message = "") {
    const notice = this.find(".notice");
    notice.textContent = message;
    notice.hidden = !message;
  }

  private async open(file: File) {
    this.notify();
    try {
      this.photo = await loadPhoto(file);
    } catch {
      return this.notify(this.messages.badPhoto);
    }
    this.x = this.photo.width / 2;
    this.y = this.photo.height / 2;
    this.zoom.value = "1";
    this.find(".frame img, .frame canvas").replaceWith(this.canvas);
    this.find(".frame").classList.add("editing");
    this.find(".frame").tabIndex = 0;
    this.find("[data-intro]").hidden = true;
    for (const name of ["help", "zoom", "save"]) this.find(`[data-${name}]`).hidden = false;
    this.find("[data-choose]").classList.add("plain");
    this.draw();
  }

  private draw() {
    const photo = this.photo!;
    const width = WIDTH * this.scale;
    const height = HEIGHT * this.scale;
    // The photo always fills the frame
    this.x = Math.min(photo.width - width / 2, Math.max(width / 2, this.x));
    this.y = Math.min(photo.height - height / 2, Math.max(height / 2, this.y));
    const context = this.canvas.getContext("2d")!;
    context.fillStyle = "#fff"; // behind transparent images
    context.fillRect(0, 0, WIDTH, HEIGHT);
    context.imageSmoothingQuality = "high";
    context.drawImage(photo, this.x - width / 2, this.y - height / 2, width, height, 0, 0, WIDTH, HEIGHT);
  }

  // Moves the photo by a distance in pixels of the canvas
  private move(dx: number, dy: number) {
    this.x -= dx * this.scale;
    this.y -= dy * this.scale;
    this.draw();
  }

  private setUpDrag() {
    const frame = this.find(".frame");
    let last = [0, 0];
    frame.addEventListener("pointerdown", (event) => {
      if (!this.photo || !event.isPrimary) return;
      frame.setPointerCapture(event.pointerId);
      last = [event.clientX, event.clientY];
    });
    frame.addEventListener("pointermove", (event) => {
      if (!frame.hasPointerCapture(event.pointerId)) return;
      const ratio = WIDTH / this.canvas.clientWidth;
      this.move((event.clientX - last[0]) * ratio, (event.clientY - last[1]) * ratio);
      last = [event.clientX, event.clientY];
    });
    frame.addEventListener("keydown", (event) => {
      const arrows: Record<string, [number, number]> = {
        ArrowLeft: [-KEY_STEP, 0],
        ArrowRight: [KEY_STEP, 0],
        ArrowUp: [0, -KEY_STEP],
        ArrowDown: [0, KEY_STEP],
      };
      if (!this.photo || !arrows[event.key]) return;
      event.preventDefault();
      this.move(...arrows[event.key]);
    });
  }

  private async save() {
    const data = new FormData();
    data.set("photo", await encodePhoto(this.canvas, 0.88), "photo");
    await this.send("PUT", data);
  }

  private async send(method: string, body?: FormData) {
    this.notify();
    const buttons = this.querySelectorAll<HTMLButtonElement>("button");
    buttons.forEach((button) => (button.disabled = true));
    this.find("[data-working]").hidden = method !== "PUT";
    try {
      const response = await adminRequest(this.dataset.url!, method, body, this.dataset.token);
      if (!response) return this.notify(this.messages.signedOut);
      if (response.status === 404) return this.notify(this.messages.expired);
      if (!response.ok) return this.notify(this.messages.failed);
      const drawing = response.status === 200 ? await response.blob() : null;
      this.photo = undefined;
      this.dispatchEvent(new CustomEvent<Blob | null>("saved", { detail: drawing }));
    } catch {
      this.notify(this.messages.failed);
    } finally {
      buttons.forEach((button) => (button.disabled = false));
      this.find("[data-working]").hidden = true;
    }
  }
}

customElements.define("portrait-editor", PortraitEditor);
