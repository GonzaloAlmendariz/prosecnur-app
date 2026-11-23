// @vitest-environment happy-dom
/**
 * Cmd o Ctrl Z en la vista de armado (punto 2 de la revisión): deshace y rehace con el historial del tablero, salvo
 * con el foco en un campo de texto (manda el deshacer del campo) o con un diálogo encima.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { esMac } from "../../../../lib/teclado";
import { useTableroStore } from "../estado/useTableroStore";
import { teclaDeDeshacer, useDeshacerConTeclado } from "./deshacerConTeclado";

const tecla = (key: string, extra: Partial<{ shiftKey: boolean; metaKey: boolean; ctrlKey: boolean; altKey: boolean }> = {}) => ({ key, shiftKey: false, metaKey: false, ctrlKey: false, altKey: false, ...extra });
const fuera = { enCampo: false, encima: false };

describe("qué pide cada tecla", () => {
  it("Cmd Z deshace y Mayús Cmd Z rehace en macOS; Ctrl Z, Ctrl Mayús Z y Ctrl Y en Windows", () => {
    expect(teclaDeDeshacer(tecla("z", { metaKey: true }), { ...fuera, mac: true })).toBe("deshacer");
    expect(teclaDeDeshacer(tecla("Z", { metaKey: true, shiftKey: true }), { ...fuera, mac: true })).toBe("rehacer");
    expect(teclaDeDeshacer(tecla("z", { ctrlKey: true }), { ...fuera, mac: false })).toBe("deshacer");
    expect(teclaDeDeshacer(tecla("y", { ctrlKey: true }), { ...fuera, mac: false })).toBe("rehacer");
    expect(teclaDeDeshacer(tecla("y", { metaKey: true }), { ...fuera, mac: true })).toBeNull();
    expect(teclaDeDeshacer(tecla("z"), { ...fuera, mac: true })).toBeNull();
  });

  it("en un campo de texto o con un diálogo encima, la tecla no es del tablero", () => {
    expect(teclaDeDeshacer(tecla("z", { metaKey: true }), { enCampo: true, encima: false, mac: true })).toBeNull();
    expect(teclaDeDeshacer(tecla("z", { metaKey: true }), { enCampo: false, encima: true, mac: true })).toBeNull();
  });
});

describe("el atajo montado", () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.restoreAllMocks();
  });

  function Sonda({ activo }: { activo: boolean }) {
    useDeshacerConTeclado(activo);
    return <textarea aria-label="Titular" />;
  }

  it("deshace y rehace con el historial del tablero; no en el campo de texto ni apagado", () => {
    const deshacer = vi.fn();
    const rehacer = vi.fn();
    vi.spyOn(useTableroStore, "getState").mockReturnValue({ ...useTableroStore.getState(), deshacer, rehacer });
    act(() => root.render(<Sonda activo />));
    const mod = esMac() ? { metaKey: true } : { ctrlKey: true };
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "z", bubbles: true, ...mod }));
    expect(deshacer).toHaveBeenCalledTimes(1);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "z", shiftKey: true, bubbles: true, ...mod }));
    expect(rehacer).toHaveBeenCalledTimes(1);
    host.querySelector("textarea")?.dispatchEvent(new KeyboardEvent("keydown", { key: "z", bubbles: true, ...mod }));
    expect(deshacer).toHaveBeenCalledTimes(1);
    act(() => root.render(<Sonda activo={false} />));
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "z", bubbles: true, ...mod }));
    expect(deshacer).toHaveBeenCalledTimes(1);
  });
});
