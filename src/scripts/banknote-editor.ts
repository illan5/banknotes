import { adminRequest } from "./admin-request";
import { cropPhoto, encodePhoto, loadPhoto, rotatePhoto, type Point } from "./photo";

type Side = "front" | "back";
type Step = "pick" | "crop" | "details";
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

class BanknoteEditor extends HTMLElement {
  private messages: Record<string, string> = {};
  private shots: Partial<Record<Side, Shot>> = {};
  private side: Side = "front";
  private photo?: HTMLCanvasElement;
  private corners: Point[] = [];
  private removesBack = false;
  private hasChanges = false;

  connectedCallback() {
    this.messages = JSON.parse(this.dataset.messages!);
    const on = (selector: string, handler: () => void) =>
      this.find(selector).addEventListener("click", handler);

    for (const source of ["camera", "gallery"]) {
      const input = this.find<HTMLInputElement>(`[data-file="${source}"]`);
      on(`[data-open="${source}"]`, () => input.click());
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
    on("[data-rotate]", () => this.setPhoto(rotatePhoto(this.photo!)));
    on("[data-crop]", () => void this.crop());
    on('[data-redo="front"]', () => this.pick("front"));
    on('[data-redo="back"]', () => this.pick("back"));

    this.setUpCorners();
    this.setUpForm();
    this.setUpDelete();
    addEventListener("beforeunload", (event) => {
      if (this.hasChanges) event.preventDefault();
    });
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
    this.removesBack = true;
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
    if (side === "back") this.find("[data-remove-back]").hidden = !cropped;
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

  private async openPhoto(file: File) {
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
    this.corners = START_CORNERS.map(([x, y]): Point => [x, y]);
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

  private setUpCorners() {
    const stage = this.find(".stage");
    this.querySelectorAll<HTMLElement>(".corner").forEach((handle, i) => {
      // Distance from the finger to the corner, so it does not jump when grabbed
      let grip: Point = [0, 0];
      const move = (x: number, y: number) => {
        const clamp = (value: number) => Math.min(1, Math.max(0, value));
        this.corners[i] = [clamp(x), clamp(y)];
        this.drawCorners();
      };
      const position = (event: PointerEvent): Point => {
        const box = stage.getBoundingClientRect();
        return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
      };
      handle.addEventListener("pointerdown", (event) => {
        handle.setPointerCapture(event.pointerId);
        const [x, y] = position(event);
        grip = [this.corners[i][0] - x, this.corners[i][1] - y];
      });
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
    const button = this.find<HTMLButtonElement>("[data-crop]");
    button.disabled = true;
    try {
      const cropped = cropPhoto(this.photo!, this.corners);
      if (!cropped) return this.notify(this.messages.badCorners);
      const shot: Shot = {
        cropped: await encodePhoto(cropped, 0.88),
        original: await encodePhoto(this.photo!, 0.82),
      };
      const wasNew = !this.hasPhoto(this.side);
      this.hasChanges = true;
      this.shots[this.side] = shot;
      this.showShot(this.side, shot.cropped);
      // After the first front photo comes the back; otherwise, the form
      if (this.side === "front" && wasNew) this.pick("back");
      else this.show("details");
    } catch {
      this.notify(this.messages.badPhoto);
    } finally {
      button.disabled = false;
    }
  }

  private setUpForm() {
    const form = this.find<HTMLFormElement>("form");
    const country = this.find<HTMLSelectElement>('[name="country"]');
    const currency = this.find<HTMLSelectElement>('[name="currency"]');
    country.addEventListener("change", () => {
      currency.value = country.selectedOptions[0]?.dataset.currency ?? "";
    });
    form.addEventListener("input", () => (this.hasChanges = true));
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

  // Fills in the empty fields only, so it never replaces what somebody has written
  private async suggest() {
    const names = ["country", "currency", "denomination", "year", "description"];
    const emptyFields = () =>
      names
        .map((name) => this.find<HTMLInputElement>(`form [name="${name}"]`))
        .filter((field) => !field.value.trim());
    const status = this.find("[data-suggest-status]");
    const say = (message: string) => (status.textContent = this.messages[message]);
    if (emptyFields().length === 0) return say("noEmptyFields");

    const button = this.find<HTMLButtonElement>("[data-suggest]");
    button.disabled = true;
    say("suggesting");
    try {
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
      for (const field of emptyFields()) {
        const value = suggestion[field.name];
        if (typeof value !== "string") continue;
        field.value = value;
        if (field.value) filled++;
      }
      if (filled > 0) this.hasChanges = true;
      say(filled > 0 ? "suggested" : "suggestedNothing");
    } catch {
      say("suggestFailed");
    } finally {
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

  private async save(form: HTMLFormElement, status: string) {
    this.notify();
    const data = new FormData(form);
    data.set("status", status);
    for (const [side, shot] of Object.entries(this.shots)) {
      data.set(side, shot.cropped, side);
      data.set(`${side}_original`, shot.original, `${side}_original`);
    }
    if (this.removesBack && !this.shots.back) data.set("remove_back", "1");
    this.setSaving(true);
    try {
      const response = await this.send(this.dataset.method!, data);
      if (!response) return;
      const result = (await response.json()) as { id?: number; invalid?: string[] };
      for (const field of form.querySelectorAll("[name]")) {
        const isInvalid = result.invalid?.includes(field.getAttribute("name")!) ?? false;
        field.setAttribute("aria-invalid", String(isInvalid));
      }
      if (result.invalid?.some((field) => field === "front" || field === "back")) {
        return this.notify(this.messages.badPhoto);
      }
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
    const dialog = this.querySelector("dialog");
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
