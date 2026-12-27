// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLecturaDelEstado } from "./useLecturaDelEstado";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const alLeer = vi.fn<(estado: string) => void>();
const alFallar = vi.fn<(mensaje: string) => void>();
let hook: ReturnType<typeof useLecturaDelEstado<string>>;
let root: Root;

function Sonda() {
  hook = useLecturaDelEstado(alLeer, alFallar);
  return null;
}

/** Una petición que se responde a mano, para decidir cuál llega última. */
function peticion() {
  let responder!: (estado: string) => void;
  let fallar!: (causa: Error) => void;
  const promesa = new Promise<string>((si, no) => { responder = si; fallar = no; });
  return { pedir: () => promesa, responder, fallar };
}

const lanzar = (pedir: () => Promise<string>, silenciosa: boolean) => act(async () => { void hook.leer(pedir, silenciosa); });

beforeEach(() => {
  alLeer.mockClear();
  alFallar.mockClear();
  root = createRoot(document.createElement("div"));
  act(() => root.render(<Sonda />));
});

afterEach(() => act(() => root.unmount()));

describe("useLecturaDelEstado", () => {
  it("descarta la recarga vieja que llega después de la nueva", async () => {
    const vieja = peticion();
    const nueva = peticion();
    await lanzar(vieja.pedir, true);
    await lanzar(nueva.pedir, true);
    await act(async () => nueva.responder("dos fuentes"));
    await act(async () => vieja.responder("una fuente"));
    expect(alLeer.mock.calls).toEqual([["dos fuentes"]]);
  });

  it("el fallo de una recarga vieja no se anuncia", async () => {
    const vieja = peticion();
    const nueva = peticion();
    await lanzar(vieja.pedir, true);
    await lanzar(nueva.pedir, true);
    await act(async () => nueva.responder("dos fuentes"));
    await act(async () => vieja.fallar(new Error("sin conexión")));
    expect(alFallar).not.toHaveBeenCalled();
  });

  it("el fallo de la lectura vigente sí se anuncia y termina la carga", async () => {
    const unica = peticion();
    await lanzar(unica.pedir, false);
    await act(async () => unica.fallar(new Error("sin conexión")));
    expect(alFallar.mock.calls).toEqual([["sin conexión"]]);
    expect(hook.cargando).toBe(false);
  });

  it("una lectura silenciosa no enciende la carga ni al entrar ni al salir", async () => {
    const inicial = peticion();
    await lanzar(inicial.pedir, false);
    await act(async () => inicial.responder("una fuente"));
    const silenciosa = peticion();
    await lanzar(silenciosa.pedir, true);
    expect(hook.cargando).toBe(false);
    await act(async () => silenciosa.responder("dos fuentes"));
    expect(hook.cargando).toBe(false);
  });

  it("sigue cargando hasta que responde la vigente, aunque sea silenciosa", async () => {
    const visible = peticion();
    const silenciosa = peticion();
    await lanzar(visible.pedir, false);
    await lanzar(silenciosa.pedir, true);
    await act(async () => visible.responder("una fuente"));
    expect(hook.cargando).toBe(true);
    await act(async () => silenciosa.responder("dos fuentes"));
    expect(hook.cargando).toBe(false);
    expect(alLeer.mock.calls).toEqual([["dos fuentes"]]);
  });
});
