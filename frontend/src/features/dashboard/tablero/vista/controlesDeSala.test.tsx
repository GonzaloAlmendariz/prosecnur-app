// @vitest-environment happy-dom
/**
 * Dónde van los controles de Presentar, cuando el navegador no deja usar su almacenamiento (modo privado, el archivo
 * publicado abierto desde el disco): leer y guardar lanzan, y la sala sigue. La elección vale hasta cerrar, sin recordarse
 * (revisión de contratos, K14).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CLAVE_DE_LOS_CONTROLES, controlesGuardados, useControlesDeSala, type ControlesDeSala } from "./controlesDeSala";

const NEGADO = () => {
  throw new DOMException("The operation is insecure.", "SecurityError");
};

let host: HTMLDivElement;
let root: Root;
let poner: ((c: ControlesDeSala) => void) | null = null;
let visto: ControlesDeSala | null = null;

function Sonda() {
  const [c, cambiar] = useControlesDeSala();
  visto = c;
  poner = cambiar;
  return <span data-controles={c} />;
}

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  poner = null;
  visto = null;
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe("controles de la sala sin almacenamiento", () => {
  it("si leer lanza, los controles van en la barra", () => {
    vi.stubGlobal("localStorage", { getItem: NEGADO, setItem: NEGADO, removeItem: NEGADO });
    expect(controlesGuardados()).toBe("barra");
  });

  it("si guardar lanza, la elección se usa igual hasta cerrar y la sala no se cae", () => {
    const setItem = vi.fn(NEGADO);
    vi.stubGlobal("localStorage", { getItem: NEGADO, setItem, removeItem: NEGADO });
    act(() => root.render(<Sonda />));
    expect(visto).toBe("barra");
    expect(() => act(() => poner?.("esfera"))).not.toThrow();
    expect(setItem).toHaveBeenCalledWith(CLAVE_DE_LOS_CONTROLES, "esfera");
    expect(visto).toBe("esfera");
    expect(host.querySelector("[data-controles]")?.getAttribute("data-controles")).toBe("esfera");
    // De vuelta a la barra, igual.
    expect(() => act(() => poner?.("barra"))).not.toThrow();
    expect(visto).toBe("barra");
  });

  it("con almacenamiento, la elección guardada se lee y otra cosa escrita ahí es la barra", () => {
    const guardado = new Map<string, string>([[CLAVE_DE_LOS_CONTROLES, "esfera"]]);
    vi.stubGlobal("localStorage", { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) });
    expect(controlesGuardados()).toBe("esfera");
    guardado.set(CLAVE_DE_LOS_CONTROLES, "otra cosa");
    expect(controlesGuardados()).toBe("barra");
  });
});
