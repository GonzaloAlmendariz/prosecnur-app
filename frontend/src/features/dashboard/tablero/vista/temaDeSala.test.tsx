// @vitest-environment happy-dom
/**
 * El tema claro u oscuro de quien presenta: cambia el estilo con que se dibuja, nunca el recorrido; se recuerda en el
 * navegador y, si el navegador no deja guardarlo (modo privado, el archivo publicado abierto desde el disco), vale hasta
 * cerrar sin caerse.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CLAVE_DEL_TEMA, ContextoDeTema, estiloConTema, olvidarTemaDeSala, temaGuardado, useEstiloConTema, useTemaDeSala, type TemaDeSala } from "./temaDeSala";

const NEGADO = () => {
  throw new DOMException("The operation is insecure.", "SecurityError");
};

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  olvidarTemaDeSala();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  olvidarTemaDeSala();
});

describe("estilo con tema", () => {
  it("del recorrido deja el estilo; oscuro pasa a sala; claro solo cambia el de sala, al editorial", () => {
    expect(estiloConTema("editorial", "recorrido")).toBe("editorial");
    expect(estiloConTema("sala", "recorrido")).toBe("sala");
    expect(estiloConTema("acento", "oscuro")).toBe("sala");
    expect(estiloConTema("editorial", "oscuro")).toBe("sala");
    expect(estiloConTema("sala", "claro")).toBe("editorial");
    expect(estiloConTema("acento", "claro")).toBe("acento");
    expect(estiloConTema("editorial", "claro")).toBe("editorial");
  });
});

describe("tema de la sala", () => {
  let poner: ((t: TemaDeSala) => void) | null = null;
  function Sonda() {
    const [t, cambiar] = useTemaDeSala();
    poner = cambiar;
    return <span data-tema={t} />;
  }
  function Lamina() {
    return <span data-estilo={useEstiloConTema("editorial")} />;
  }

  it("se guarda en el navegador y lo leen todos los que lo usan", () => {
    const guardado = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) });
    act(() => root.render(<><Sonda /><Sonda /></>));
    expect([...host.querySelectorAll("[data-tema]")].map((x) => x.getAttribute("data-tema"))).toEqual(["recorrido", "recorrido"]);
    act(() => poner?.("oscuro"));
    expect([...host.querySelectorAll("[data-tema]")].map((x) => x.getAttribute("data-tema"))).toEqual(["oscuro", "oscuro"]);
    expect(guardado.get(CLAVE_DEL_TEMA)).toBe("oscuro");
    olvidarTemaDeSala();
    expect(temaGuardado()).toBe("oscuro");
  });

  it("un valor guardado que no es un tema se lee como el del recorrido", () => {
    vi.stubGlobal("localStorage", { getItem: () => "azul", setItem: () => undefined, removeItem: () => undefined });
    expect(temaGuardado()).toBe("recorrido");
  });

  it("si el navegador no deja leer ni guardar, vale hasta cerrar y la sala no se cae", () => {
    const setItem = vi.fn(NEGADO);
    vi.stubGlobal("localStorage", { getItem: NEGADO, setItem, removeItem: NEGADO });
    expect(temaGuardado()).toBe("recorrido");
    act(() => root.render(<Sonda />));
    expect(() => act(() => poner?.("claro"))).not.toThrow();
    expect(setItem).toHaveBeenCalledWith(CLAVE_DEL_TEMA, "claro");
    expect(host.querySelector("[data-tema]")?.getAttribute("data-tema")).toBe("claro");
  });

  it("la lámina solo cambia de estilo dentro de Presentar (con el contexto); fuera, dibuja el del recorrido", () => {
    act(() =>
      root.render(
        <>
          <Lamina />
          <ContextoDeTema.Provider value="oscuro">
            <Lamina />
          </ContextoDeTema.Provider>
        </>,
      ),
    );
    expect([...host.querySelectorAll("[data-estilo]")].map((x) => x.getAttribute("data-estilo"))).toEqual(["editorial", "sala"]);
  });
});
