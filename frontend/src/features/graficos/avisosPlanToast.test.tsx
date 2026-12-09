// @vitest-environment happy-dom
// El toast de avisos del plan (R22, pasada 5): un remontaje inmediato del anfitrión (cambio de pestaña dentro de
// Gráficos, StrictMode) conserva el toast abierto en vez de cerrarlo y crear otro; salir de Gráficos lo cierra sin
// darlo por visto, y al volver se anuncia de nuevo.
import { StrictMode, act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function almacen(inicial: Record<string, string> = {}) {
  const m = new Map(Object.entries(inicial));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
    clear: () => m.clear(),
  };
}

async function preparar() {
  vi.resetModules();
  vi.stubGlobal("localStorage", almacen({ "pulso.sessionId": "s1" }));
  vi.stubGlobal("sessionStorage", almacen());
  const { publicarAvisosConfig } = await import("../../api/graficosAvisosConfig");
  const plan = await import("./avisosPlan");
  const { useToasterStore } = await import("../../components/toasterStore");
  publicarAvisosConfig("s1", ["Lámina 3 migrada"]);
  function Anfitrion() {
    plan.useAnuncioAvisosPlan();
    return null;
  }
  const toasts = () => useToasterStore.getState().toasts.filter((t) => t.mensaje.startsWith("El plan de gráficos"));
  return { plan, Anfitrion, toasts };
}

let host: HTMLDivElement;
let root: Root | null = null;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host.remove();
  vi.unstubAllGlobals();
});

describe("toast de avisos del plan", () => {
  it("en StrictMode sale una vez y sigue abierto", async () => {
    const { plan, Anfitrion, toasts } = await preparar();
    root = createRoot(host);
    await act(async () => { root!.render(<StrictMode><Anfitrion /></StrictMode>); });
    await act(async () => { await new Promise((r) => setTimeout(r, 5)); });
    expect(toasts()).toHaveLength(1);
    expect(plan.useAvisosPlan.getState().visto).toBe(false);
  });

  it("un remontaje inmediato (cambio de pestaña) conserva el mismo toast", async () => {
    const { Anfitrion, toasts } = await preparar();
    root = createRoot(host);
    await act(async () => { root!.render(<Anfitrion key="a" />); });
    const id = toasts()[0]?.id;
    await act(async () => { root!.render(<Anfitrion key="b" />); });
    await act(async () => { await new Promise((r) => setTimeout(r, 5)); });
    expect(toasts().map((t) => t.id)).toEqual([id]);
  });

  it("salir de Gráficos lo cierra sin darlo por visto, y al volver se anuncia otra vez", async () => {
    const { plan, Anfitrion, toasts } = await preparar();
    root = createRoot(host);
    await act(async () => { root!.render(<Anfitrion />); });
    expect(toasts()).toHaveLength(1);
    await act(async () => { root!.render(null); });
    await act(async () => { await new Promise((r) => setTimeout(r, 5)); });
    expect(toasts()).toHaveLength(0);
    expect(plan.useAvisosPlan.getState().visto).toBe(false);
    await act(async () => { root!.render(<Anfitrion />); });
    expect(toasts()).toHaveLength(1);
  });
});
