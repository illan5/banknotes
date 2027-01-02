import { adminRequest } from "./admin-request";
import { detectCorners } from "./corners";
import { cropPhoto, encodePhoto, loadPhoto, rotatePhoto, type Point } from "./photo";

type Source = "camera" | "gallery";
type Side = "front" | "back";
type Step = "pick" | "crop" | "details";
interface Duplicate {
  id: number;
  label: string;
  photo: string | null;
}
interface Shot {
  cropped: Blob;
  original: Blob;
}

const START_CORNERS: Point[] = [[0.12, 0.3], [0.88, 0.3], [0.88, 0.7], [0.12, 0.7]];
const ARROWS: Record<string, Point> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const KEY_STEP = 0.004;
const LENS_ZOOM = 3; // times bigger than on the screen

class BanknoteEditor extends HTMLElement {
  private messages: Record<string, string> = {};
  private shots: Partial<Record<Side, Shot>> = {};
  private side: Side = "front";
  private source: Source = "camera";
  private photo?: HTMLCanvasElement;
  private original?: Blob; // the open photo already encoded, so cropping again loses no quality
  // Which saved photo each side shows, when it is not a new one
  private saved: Partial<Record<Side, Side>> = { front: "front", back: "back" };
  private corners: Point[] = [];
  private encoding: Promise<void> = Promise.resolve();
  private hasChanges = false;
  private hasSuggested = false;
  private edited = new Set<string>(); // fields typed by hand since the last suggestion

  connectedCallback() {
    this.messages = JSON.parse(this.dataset.messages!);
    const on = (selector: string, handler: () => void) =>
      this.find(selector).addEventListener("click", handler);

    for (const source of ["camera", "gallery"] as const) {
      const input = this.find<HTMLInputElement>(`[data-file="${source}"]`);
      on(`[data-open="${source}"]`, () => this.openSource(source));
      input.addEventListener("change", () => {
        const file = input.files?.[0];
        input.value = "";
        if (file) void this.openPhoto(file);
      });
    }
    on("[data-remove-back]", () => this.removeBack());
    on("[data-suggest]", () => void this.suggest());
    on("[data-skip]", () => this.show("details"));
    on("[data-retake]", () => this.pick(this.side));
    on("[data-rotate]", () => {
      this.original = undefined;
      this.setPhoto(rotatePhoto(this.photo!));
    });
    on("[data-swap]", () => this.swapSides());
    on('[data-recrop="front"]', () => void this.recrop("front"));
    on('[data-recrop="back"]', () => void this.recrop("back"));
    on("[data-crop]", () => void this.crop());
    on('[data-redo="front"]', () => this.pick("front"));
    on('[data-redo="back"]', () => this.pick("back"));

    this.setUpCorners();
    this.setUpForm();
    this.setUpDelete();
    this.setUpDuplicate();
    addEventListener("beforeunload", (event) => {
      if (this.hasChanges) event.preventDefault();
    });
  }

  private openSource(source: Source) {
    this.source = source;
    this.find(`[data-file="${source}"]`).click();
  }

  private find<T = HTMLElement>(selector: string) {
    return this.querySelector(selector) as T;
  }

  private notify(message = "") {
    const notice = this.find(".notice");
    notice.textContent = message;
    notice.hidden = !message;
    if (message) notice.scrollIntoView({ block: "center" });
  }

  private show(step: Step) {
    this.notify();
    for (const section of this.querySelectorAll<HTMLElement>("[data-step]")) {
      section.hidden = section.dataset.step !== step;
    }
    scrollTo(0, 0);
    this.find(`[data-step="${step}"] h1`).focus({ preventScroll: true });
  }

  private hasPhoto(side: Side) {
    return this.find(`[data-shot="${side}"] img`).hasAttribute("src");
  }

  private removeBack() {
    delete this.shots.back;
    delete this.saved.back;
    this.hasChanges = true;
    this.showShot("back");
  }

  // Shows the crop on the form, or nothing if there is none
  private showShot(side: Side, cropped?: Blob) {
    const image = this.find<HTMLImageElement>(`[data-shot="${side}"] img`);
    URL.revokeObjectURL(image.src);
    if (cropped) image.src = URL.createObjectURL(cropped);
    else image.removeAttribute("src");
    image.hidden = !cropped;
    this.find(`[data-redo="${side}"]`).textContent = this.messages[cropped ? "change" : "add"];
    this.find(`[data-recrop="${side}"]`).hidden = !cropped;
    if (side === "back") this.find("[data-remove-back]").hidden = !cropped;
    this.find("[data-swap]").hidden = !this.hasPhoto("front") || !this.hasPhoto("back");
  }

  private swapSides() {
    const [front, back] = ["front", "back"].map((side) =>
      this.find<HTMLImageElement>(`[data-shot="${side}"] img`),
    );
    [front.src, back.src] = [back.src, front.src];
    this.shots = { front: this.shots.back, back: this.shots.front };
    this.saved = { front: this.saved.back, back: this.saved.front };
    this.hasChanges = true;
  }

  // Opens the full photo behind a crop
  private async recrop(side: Side) {
    const button = this.find<HTMLButtonElement>(`[data-recrop="${side}"]`);
    button.disabled = true;
    this.notify();
    try {
      let original = this.shots[side]?.original;
      if (!original) {
        let response = await adminRequest(`${this.dataset.url}/original/${this.saved[side]}`, "GET");
        if (!response) return this.notify(this.messages.signedOut);
        // Without the full photo, there is still the crop to trim
        if (response.status === 404) {
          response = await fetch(this.find<HTMLImageElement>(`[data-shot="${side}"] img`).src);
        }
        if (!response.ok) throw new Error("The photo is not available");
        original = await response.blob();
      }
      this.side = side;
      await this.openPhoto(original);
      this.original = original;
    } catch {
      this.notify(this.messages.loadFailed);
    } finally {
      button.disabled = false;
    }
  }

  private pick(side: Side) {
    this.side = side;
    this.find("[data-pick-title]").textContent = this.messages[`${side}Title`];
    this.find("[data-pick-text]").textContent = this.messages[`${side}Text`];
    // Without a front photo there is nothing to go back to
    const hasPhoto = this.hasPhoto(side);
    const skip = this.find("[data-skip]");
    skip.hidden = side === "front" && !hasPhoto;
    skip.textContent = this.messages[hasPhoto ? "keepPhoto" : "skipBack"];
    this.show("pick");
  }

  private async openPhoto(file: Blob) {
    this.original = undefined;
    try {
      this.setPhoto(await loadPhoto(file));
    } catch {
      return this.notify(this.messages.badPhoto);
    }
    this.find("[data-crop-title]").textContent =
      this.messages[this.side === "front" ? "cropFront" : "cropBack"];
    this.show("crop");
  }

  private setPhoto(photo: HTMLCanvasElement) {
    this.photo?.remove();
    this.photo = photo;
    this.find(".stage").insertAdjacentElement("afterbegin", photo);
    const detected = detectCorners(photo);
    this.corners = detected ?? START_CORNERS.map(([x, y]): Point => [x, y]);
    this.find("[data-crop-text]").textContent = this.messages[detected ? "cropDetected" : "cropText"];
    this.drawCorners();
  }

  private drawCorners() {
    this.querySelectorAll<HTMLElement>(".corner").forEach((handle, i) => {
      handle.style.left = `${this.corners[i][0] * 100}%`;
      handle.style.top = `${this.corners[i][1] * 100}%`;
    });
    const path = `M${this.corners.map(([x, y]) => `${x * 100} ${y * 100}`).join("L")}Z`;
    this.querySelector("[data-outline]")!.setAttribute("d", path);
    this.querySelector("[data-shade]")!.setAttribute("d", `M0 0H100V100H0Z${path}`);
  }

  // The finger hides the corner, so a magnifying glass shows it above
  private showLens(i: number) {
    const lens = this.find<HTMLCanvasElement>("[data-lens]");
    const photo = this.photo!;
    const shown = photo.getBoundingClientRect();
    const [x, y] = this.corners[i];
    lens.hidden = false;
    const size = lens.offsetWidth;
    const left = Math.min(shown.width - size / 2, Math.max(size / 2, x * shown.width));
    // Near the top there is no room above
    const above = y * shown.height - size - 34;
    const isOutside = shown.top + above < 0;
    lens.style.left = `${isOutside ? (x < 0.5 ? shown.width - size / 2 : size / 2) : left}px`;
    lens.style.top = `${isOutside ? Math.max(0, -shown.top) : above}px`;

    const density = Math.min(3, devicePixelRatio || 1);
    lens.width = lens.height = Math.round(size * density);
    const context = lens.getContext("2d")!;
    const scale = (shown.width / photo.width) * LENS_ZOOM * density;
    const middle = lens.width / 2;
    const place = ([px, py]: Point): Point => [
      middle + (px - x) * photo.width * scale,
      middle + (py - y) * photo.height * scale,
    ];
    context.fillStyle = "#1a0d04";
    context.fillRect(0, 0, lens.width, lens.height);
    context.drawImage(photo, ...place([0, 0]), photo.width * scale, photo.height * scale);
    context.beginPath();
    context.moveTo(...place(this.corners[(i + 3) % 4]));
    context.lineTo(middle, middle);
    context.lineTo(...place(this.corners[(i + 1) % 4]));
    context.strokeStyle = getComputedStyle(this).getPropertyValue("--mark");
    context.lineWidth = 2 * density;
    context.stroke();
  }

  private setUpCorners() {
    const lens = this.find("[data-lens]");
    const stage = this.find(".stage");
    this.querySelectorAll<HTMLElement>(".corner").forEach((handle, i) => {
      // Distance from the finger to the corner, so it does not jump when grabbed
      let grip: Point = [0, 0];
      const move = (x: number, y: number) => {
        const clamp = (value: number) => Math.min(1, Math.max(0, value));
        this.corners[i] = [clamp(x), clamp(y)];
        this.drawCorners();
        this.showLens(i);
      };
      const position = (event: PointerEvent): Point => {
        const box = stage.getBoundingClientRect();
        return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
      };
      handle.addEventListener("pointerdown", (event) => {
        handle.setPointerCapture(event.pointerId);
        const [x, y] = position(event);
        grip = [this.corners[i][0] - x, this.corners[i][1] - y];
        this.showLens(i);
      });
      for (const event of ["lostpointercapture", "blur"]) {
        handle.addEventListener(event, () => (lens.hidden = true));
      }
      handle.addEventListener("pointermove", (event) => {
        if (!handle.hasPointerCapture(event.pointerId)) return;
        const [x, y] = position(event);
        move(x + grip[0], y + grip[1]);
      });
      handle.addEventListener("keydown", (event) => {
        const arrow = ARROWS[event.key];
        if (!arrow) return;
        event.preventDefault();
        const [x, y] = this.corners[i];
        move(x + arrow[0] * KEY_STEP, y + arrow[1] * KEY_STEP);
      });
    });
  }

  private async crop() {
    const { side, photo } = this;
    const isFirst = !this.hasPhoto(side);
    const goesToBack = side === "front" && isFirst;
    const button = this.find<HTMLButtonElement>("[data-crop]");
    button.disabled = true;
    try {
      const cropped = cropPhoto(photo!, this.corners);
      if (!cropped) return this.notify(this.messages.badCorners);
      // After the first front photo comes the back. Browsers only open the camera during the
      // click, so it cannot wait for the encoding.
      if (goesToBack) {
        this.pick("back");
        this.openSource(this.source);
      }
      this.encoding = this.keepShot(side, cropped, photo!, this.original);
      await this.encoding;
      if (goesToBack) return;
      this.show("details");
      // A new banknote with both photos fills itself in: only once, because it costs money, and
      // not over something already typed
      const isNew = this.dataset.method === "POST";
      if (side === "back" && isNew && !this.hasSuggested && this.edited.size === 0) void this.suggest();
    } catch {
      if (goesToBack) this.pick("front");
      this.notify(this.messages.badPhoto);
    } finally {
      button.disabled = false;
    }
  }

  private async keepShot(
    side: Side,
    cropped: HTMLCanvasElement,
    photo: HTMLCanvasElement,
    original?: Blob,
  ) {
    await this.encoding.catch(() => {}); // the front may still be on its way
    const shot: Shot = {
      cropped: await encodePhoto(cropped, 0.88),
      original: original ?? (await encodePhoto(photo, 0.82)),
    };
    this.hasChanges = true;
    this.shots[side] = shot;
    delete this.saved[side];
    this.showShot(side, shot.cropped);
  }

  private setUpForm() {
    const form = this.find<HTMLFormElement>("form");
    const country = this.find<HTMLSelectElement>('[name="country"]');
    const currency = this.find<HTMLSelectElement>('[name="currency"]');
    country.addEventListener("change", () => {
      currency.value = country.selectedOptions[0]?.dataset.currency ?? "";
    });
    form.addEventListener("input", (event) => {
      this.hasChanges = true;
      const { name } = event.target as HTMLInputElement;
      this.edited.add(name);
      if (name === "country") this.edited.add("currency"); // it follows the country
      const english = this.find<HTMLTextAreaElement>('[name="description_en"]');
      if (name === "description") this.find("[data-check-english]").hidden = !english.value.trim();
      if (name === "description_en") this.find("[data-check-english]").hidden = true;
    });
    // Enter in a field must not publish by accident
    form.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const status = (event.submitter as HTMLButtonElement | null)?.value ?? "draft";
      void this.save(form, status);
    });
  }

  // Replaces what the form has. A field without a suggestion, or typed while waiting, stays as it was.
  private async suggest() {
    const status = this.find("[data-suggest-status]");
    const say = (message: string) => (status.textContent = this.messages[message]);

    const button = this.find<HTMLButtonElement>("[data-suggest]");
    const loader = this.find("[data-loader]");
    button.disabled = true;
    loader.hidden = false;
    this.edited.clear();
    this.hasSuggested = true;
    say("suggesting");
    try {
      await this.encoding;
      const data = new FormData();
      for (const side of ["front", "back"] as const) {
        if (!this.hasPhoto(side)) continue;
        // A photo just cropped or one already saved
        const { src } = this.find<HTMLImageElement>(`[data-shot="${side}"] img`);
        data.set(side, await (await fetch(src)).blob(), side);
      }
      const response = await adminRequest("/admin/api/analyze", "POST", data);
      if (!response) return say("signedOut");
      if (!response.ok) return say("suggestFailed");
      const { sources, ...suggestion } = (await response.json()) as {
        sources: { url: string; title: string }[];
        [field: string]: unknown;
      };
      this.showSources(sources);
      let filled = 0;
      for (const name of ["country", "currency", "denomination", "year", "serial", "description", "description_en"]) {
        const value = suggestion[name];
        if (typeof value !== "string" || this.edited.has(name)) continue;
        this.find<HTMLInputElement>(`form [name="${name}"]`).value = value;
        filled++;
      }
      if (filled > 0) this.hasChanges = true;
      say(filled > 0 ? "suggested" : "suggestedNothing");
    } catch {
      say("suggestFailed");
    } finally {
      loader.hidden = true;
      button.disabled = false;
    }
  }

  // The pages behind the suggestion, to check it. They are not saved.
  private showSources(sources: { url: string; title: string }[]) {
    this.find("[data-sources]").hidden = sources.length === 0;
    this.find("[data-sources] ul").replaceChildren(
      ...sources.map(({ url, title }) => {
        const link = document.createElement("a");
        link.href = url;
        link.textContent = title || url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        const item = document.createElement("li");
        item.insertAdjacentElement("beforeend", link);
        return item;
      }),
    );
  }

  private async save(form: HTMLFormElement, status: string, answer?: { name: string; value: string }) {
    this.notify();
    await this.encoding.catch(() => {});
    const data = new FormData(form);
    data.set("status", status);
    if (answer) data.set(answer.name, answer.value);
    for (const [side, shot] of Object.entries(this.shots)) {
      if (!shot) continue;
      data.set(side, shot.cropped, side);
      data.set(`${side}_original`, shot.original, `${side}_original`);
    }
    if (this.saved.front === "back") data.set("front_from", "back");
    if (this.saved.back === "front") data.set("back_from", "front");
    if (!this.hasPhoto("back")) data.set("remove_back", "1");
    this.setSaving(true);
    try {
      const response = await this.send(this.dataset.method!, data);
      if (!response) return;
      const result = (await response.json()) as {
        id?: number;
        invalid?: string[];
        duplicate?: Duplicate;
      };
      for (const field of form.querySelectorAll("[name]")) {
        const isInvalid = result.invalid?.includes(field.getAttribute("name")!) ?? false;
        field.setAttribute("aria-invalid", String(isInvalid));
      }
      if (result.invalid?.some((field) => field === "front" || field === "back")) {
        return this.notify(this.messages.badPhoto);
      }
      if (result.duplicate) return this.askAboutDuplicate(result.duplicate, status);
      if (!response.ok) {
        return this.notify(this.messages[response.status === 422 ? "invalid" : "failed"]);
      }
      this.hasChanges = false;
      location.assign(status === "published" ? `/banknotes/${result.id}` : "/admin");
    } catch {
      this.notify(this.messages.failed);
    } finally {
      this.setSaving(false);
    }
  }

  private askAboutDuplicate({ id, label, photo }: Duplicate, status: string) {
    const dialog = this.find<HTMLDialogElement>(".duplicate");
    const link = this.find<HTMLAnchorElement>("[data-duplicate-link]");
    link.textContent = label;
    link.href = `/admin/banknotes/${id}`;
    const image = dialog.querySelector("img")!;
    image.hidden = !photo;
    if (photo) image.src = photo;
    dialog.dataset.id = String(id);
    dialog.dataset.status = status;
    dialog.returnValue = "";
    dialog.showModal();
  }

  private setUpDuplicate() {
    const dialog = this.find<HTMLDialogElement>(".duplicate");
    dialog.addEventListener("close", () => {
      const save = (name: string, value: string) =>
        void this.save(this.find<HTMLFormElement>("form"), dialog.dataset.status!, { name, value });
      if (dialog.returnValue === "both") {
        save("keep_both", "1");
      } else if (dialog.returnValue === "replace") {
        save("replaces", dialog.dataset.id!);
      } else if (dialog.returnValue === "discard") {
        this.hasChanges = false;
        location.assign("/admin");
      }
    });
  }

  private setSaving(isSaving: boolean) {
    this.querySelectorAll<HTMLButtonElement>("form button, [data-delete]").forEach(
      (button) => (button.disabled = isSaving),
    );
    this.find("[data-saving]").hidden = !isSaving;
  }

  private async send(method: string, body?: FormData) {
    const response = await adminRequest(this.dataset.url!, method, body);
    if (!response) this.notify(this.messages.signedOut);
    return response;
  }

  private setUpDelete() {
    const dialog = this.querySelector<HTMLDialogElement>(".delete-dialog");
    if (!dialog) return;
    this.find("[data-delete]").addEventListener("click", () => {
      dialog.returnValue = "";
      dialog.showModal();
    });
    dialog.addEventListener("close", () => {
      if (dialog.returnValue === "delete") void this.delete();
    });
  }

  private async delete() {
    this.notify();
    this.setSaving(true);
    try {
      const response = await this.send("DELETE");
      if (!response) return;
      // 404: somebody else has already deleted it
      if (!response.ok && response.status !== 404) return this.notify(this.messages.failed);
      this.hasChanges = false;
      location.assign("/admin");
    } catch {
      this.notify(this.messages.failed);
    } finally {
      this.setSaving(false);
    }
  }
}

customElements.define("banknote-editor", BanknoteEditor);
