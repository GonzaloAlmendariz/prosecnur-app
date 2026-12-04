// @vitest-environment happy-dom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ContextoArmador, Nodo, Restriccion } from "../tipos";
import { ArmadorPiezas } from "./ArmadorPiezas";
import { ctxCalculo, ctxNumero, ctxVarias, modeloFalso } from "./__fixtures__/modeloFalso";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let ultimo: Restriccion | Nodo | null = null;

function ArnesRestriccion({ inicial, ctx }: { inicial: Restriccion; ctx: ContextoArmador }) {
  const [v, setV] = useState(inicial);
  return <ArmadorPiezas modelo={modeloFalso} ctx={ctx} modo="restriccion" valor={v} onCambio={(x) => { ultimo = x; setV(x); }} />;
}
function ArnesCalculo({ inicial }: { inicial: Nodo | null }) {
  const [v, setV] = useState(inicial);
  return <ArmadorPiezas modelo={modeloFalso} ctx={ctxCalculo} modo="calculo" valor={v} onCambio={(x) => { ultimo = x; setV(x); }} />;
}

const montar = (el: React.ReactElement) => act(() => root.render(el));
const q = <T extends Element = HTMLElement>(sel: string, base: ParentNode = document): T => {
  const el = base.querySelector<T>(sel);
  if (!el) throw new Error(`No está: ${sel}`);
  return el;
};
const boton = (nombre: string, base: ParentNode = document): HTMLButtonElement => {
  const b = Array.from(base.querySelectorAll<HTMLButtonElement>("button")).find((x) => x.getAttribute("aria-label") === nombre || x.textContent?.trim() === nombre);
  if (!b) throw new Error(`No hay botón: ${nombre}`);
  return b;
};
const clic = (el: Element) => act(() => { (el as HTMLElement).click(); });
const tecla = (el: Element, key: string, extra: KeyboardEventInit = {}) =>
  act(() => { el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...extra })); });
const esperar = (ms = 20) => act(() => new Promise((r) => setTimeout(r, ms)));
const movimientoReducido = (si: boolean) => {
  window.matchMedia = ((media: string) => ({
    matches: si && media.includes("reduced-motion"), media, onchange: null,
    addListener: () => undefined, removeListener: () => undefined, addEventListener: () => undefined,
    removeEventListener: () => undefined, dispatchEvent: () => false,
  })) as typeof window.matchMedia;
};

beforeEach(() => {
  ultimo = null;
  movimientoReducido(true);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

const cmp = (op: Nodo["op"], v: number): Nodo => ({ k: "cmp", a: { k: "resp" }, op, b: { k: "num", v } });

describe("ArmadorPiezas", () => {
  test("la pieza se coloca en el hueco elegido y el siguiente hueco queda elegido", () => {
    montar(<ArnesRestriccion inicial={{ regla: null, cuando: null }} ctx={ctxNumero} />);
    const hueco = q('[data-hueco="regla"]');
    expect(hueco.getAttribute("aria-pressed")).toBe("false");
    clic(hueco);
    expect(q('[data-hueco="regla"]').getAttribute("aria-pressed")).toBe("true");
    expect(q(".destino").textContent).toBe("Se coloca en el hueco elegido.");
    clic(boton("Condición: se cumple alguna"));
    expect((ultimo as Restriccion).regla).toEqual({ k: "o", items: [null, null] });
    const siguiente = q('[data-hueco="regla.items.0"]');
    expect(siguiente.getAttribute("aria-pressed")).toBe("true");
    expect(siguiente.textContent).toBe("Elegir una pieza de la paleta");
    // La siguiente pieza cae en ese hueco y deja elegido el próximo, si lo hay.
    clic(boton("Condición: está entre"));
    expect(((ultimo as Restriccion).regla?.items ?? [])[0]?.k).toBe("entre");
  });

  test("el anuncio para lectores de pantalla queda oculto a la vista y se llena al agregar una pieza", async () => {
    montar(<ArnesRestriccion inicial={{ regla: null, cuando: null }} ctx={ctxNumero} />);
    const anuncio = q("[data-anuncio]");
    expect(anuncio.getAttribute("aria-live")).toBe("polite");
    expect(anuncio.classList.contains("pulso-sr-only")).toBe(true);
    // La "y" de "está entre" que solo se lee también va oculta.
    clic(boton("Condición: está entre"));
    await esperar(40);
    expect(q("[data-anuncio]").textContent).toBe("Se agregó: está entre.");
    const y = Array.from(document.querySelectorAll('[data-camino="regla"] > span')).find((e) => e.textContent === "y");
    expect(y?.classList.contains("pulso-sr-only")).toBe(true);
    expect(document.querySelectorAll(".armador-piezas .sr")).toHaveLength(0);
  });

  test("un valor fuera de una condición avisa en la paleta y no se coloca", () => {
    montar(<ArnesRestriccion inicial={{ regla: null, cuando: null }} ctx={ctxNumero} />);
    clic(boton("Valor: un número"));
    expect(ultimo).toBeNull();
    expect(q(".destino").textContent).toBe("Esta pieza va dentro de una condición: elegir primero un hueco.");
  });

  test("el desplegable se abre y se elige con el teclado", () => {
    montar(<ArnesRestriccion inicial={{ regla: cmp(">", 5), cuando: null }} ctx={ctxNumero} />);
    const disparador = q<HTMLButtonElement>('[data-dd="regla.op"]');
    expect(disparador.getAttribute("aria-label")).toBe("Comparación: es mayor que");
    tecla(disparador, "ArrowDown");
    const lista = q('[role="listbox"]');
    expect(disparador.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(lista);
    const activo = () => document.getElementById(lista.getAttribute("aria-activedescendant") ?? "")?.textContent;
    expect(activo()).toBe("es mayor que");
    tecla(lista, "ArrowDown");
    expect(activo()).toBe("es mayor o igual que");
    tecla(lista, "Enter");
    expect((ultimo as Restriccion).regla?.op).toBe(">=");
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(document.activeElement).toBe(q('[data-dd="regla.op"]'));
  });

  test("el selector de varias marca sin cerrarse y se cierra con Listo", () => {
    montar(<ArnesRestriccion inicial={{ regla: { k: "sola", ops: [] }, cuando: null }} ctx={ctxVarias} />);
    clic(q('[data-multi="regla.ops"]'));
    const lista = q('[role="listbox"]');
    expect(lista.getAttribute("aria-multiselectable")).toBe("true");
    const opcion = (t: string) => Array.from(document.querySelectorAll('[role="option"]')).find((o) => o.textContent?.startsWith(t)) as HTMLElement;
    clic(opcion("Ninguno de los anteriores"));
    clic(opcion("No sabe"));
    expect((ultimo as Restriccion).regla?.ops).toEqual(["ninguno", "nosabe"]);
    expect(q(".multi__pie").textContent).toContain("2 elegidas");
    expect(opcion("No sabe").getAttribute("aria-selected")).toBe("true");
    clic(boton("Listo"));
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(q('[data-multi="regla.ops"]').textContent).toBe("Ninguno de los anteriores o No sabe");
    expect(q('[data-camino="regla"]').textContent).toContain("no se marcan junto con otras");
  });

  test("Deshacer vuelve atrás con el botón y con Ctrl + Z", () => {
    montar(<ArnesRestriccion inicial={{ regla: null, cuando: null }} ctx={ctxNumero} />);
    const deshacer = boton("Deshacer");
    expect(deshacer.disabled).toBe(true);
    clic(boton("Condición: está entre"));
    expect((ultimo as Restriccion).regla?.k).toBe("entre");
    clic(boton("Deshacer"));
    expect((ultimo as Restriccion).regla).toBeNull();
    clic(boton("Condición: es mayor, menor o igual que"));
    expect((ultimo as Restriccion).regla?.k).toBe("cmp");
    tecla(q(".armador-piezas"), "z", { ctrlKey: true });
    expect((ultimo as Restriccion).regla).toBeNull();
    expect(boton("Deshacer").disabled).toBe(true);
  });

  test("Ctrl + Z dentro del armador deshace una sola vez; fuera de él queda para el libro", () => {
    // La página del editor deshace el libro con un listener en window (XlsformEditorPage); hallazgo del verificador,
    // 2026-12-03: el mismo Ctrl + Z deshacía el armador y además el libro, y la fila quedaba distinta del lienzo.
    let delLibro = 0;
    const libro = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") delLibro++; };
    window.addEventListener("keydown", libro);
    try {
      montar(<ArnesRestriccion inicial={{ regla: null, cuando: null }} ctx={ctxNumero} />);
      clic(boton("Condición: está entre"));
      tecla(q(".armador-piezas"), "z", { ctrlKey: true });
      expect((ultimo as Restriccion).regla).toBeNull();
      expect(delLibro).toBe(0);
      clic(boton("Condición: está entre"));
      tecla(document.body, "z", { ctrlKey: true });
      expect((ultimo as Restriccion).regla?.k).toBe("entre");
      expect(delLibro).toBe(1);
    } finally {
      window.removeEventListener("keydown", libro);
    }
  });

  test("quitar un requisito cierra la fila y la pila de uno se deshace", () => {
    montar(<ArnesRestriccion inicial={{ regla: { k: "y", items: [cmp(">", 0), cmp("<=", 300)] }, cuando: null }} ctx={ctxNumero} />);
    expect(document.querySelectorAll(".req-fila")).toHaveLength(2);
    expect(q('[data-camino-req="regla.items.1"]').getAttribute("aria-label")).toBe("Requisito 2 de 2");
    const quitar = q('[data-camino="regla.items.0"] > .pz__x');
    expect(quitar.getAttribute("aria-label")).toBe("Quitar la pieza");
    clic(quitar);
    expect((ultimo as Restriccion).regla).toEqual(cmp("<=", 300));
    expect(document.querySelectorAll(".req-fila")).toHaveLength(1);
  });

  test("Alt y flecha mueven un requisito dentro de su pila", () => {
    montar(<ArnesRestriccion inicial={{ regla: { k: "y", items: [cmp(">", 0), cmp("<=", 300)] }, cuando: null }} ctx={ctxNumero} />);
    tecla(q('[data-camino-req="regla.items.1"]'), "ArrowUp", { altKey: true });
    expect((ultimo as Restriccion).regla?.items?.map((i) => i?.op)).toEqual(["<=", ">"]);
  });

  test("+ Exigir solo cuando… abre su pila con el hueco elegido y se quita entera", () => {
    montar(<ArnesRestriccion inicial={{ regla: cmp(">", 0), cuando: null }} ctx={ctxNumero} />);
    clic(boton("+ Exigir solo cuando…"));
    expect(q('[data-hueco="cuando"]').getAttribute("aria-pressed")).toBe("true");
    clic(boton("Condición: está entre"));
    expect((ultimo as Restriccion).cuando?.k).toBe("entre");
    // La × es hija de la cabecera "Se exige solo cuando", en su misma fila; no flota sobre la pila.
    const x = boton("Quitar la condición de cuándo se exige");
    expect(x.parentElement?.classList.contains("sombrero")).toBe(true);
    expect(x.parentElement?.querySelector(":scope > span")?.textContent).toBe("Se exige solo cuando");
    clic(boton("Quitar la condición de cuándo se exige"));
    expect((ultimo as Restriccion).cuando).toBeNull();
    expect(boton("+ Exigir solo cuando…")).toBeTruthy();
  });

  test("Cálculos: cabecera con el nombre del cálculo y según el caso con sus huecos", () => {
    montar(<ArnesCalculo inicial={null} />);
    expect(q(".sombrero--pestana").textContent).toBe("Resultado de indice");
    expect(boton("Falta 1 hueco, ir al primero")).toBeTruthy();
    clic(boton("Valor: según el caso"));
    expect(ultimo).toEqual({ k: "si", casos: [{ c: null, v: null }], sino: null });
    expect(q('[data-hueco="expr.casos.0.c"]').getAttribute("aria-pressed")).toBe("true");
    expect(boton("Faltan 3 huecos, ir al primero")).toBeTruthy();
    expect(q('[role="group"][aria-label="Según el caso"]').textContent).toContain("en otro caso, el resultado es");
  });

  test("la ayuda se abre con ?, muestra el estado final con movimiento reducido y se cierra con Escape", async () => {
    montar(<ArnesRestriccion inicial={{ regla: null, cuando: null }} ctx={ctxNumero} />);
    const pregunta = boton("Ayuda: está entre");
    clic(pregunta);
    const dialogo = q('[role="dialog"]');
    expect(dialogo.getAttribute("aria-label")).toBe("Ayuda: está entre");
    expect(pregunta.getAttribute("aria-expanded")).toBe("true");
    await esperar();
    expect(document.activeElement).toBe(dialogo);
    expect(q(".ayuda__forma", dialogo).textContent).toBe("Encaja en un hueco de condición");
    const lee = q<HTMLParagraphElement>(".ayuda__lee", dialogo);
    expect(lee.hidden).toBe(false);
    expect(lee.textContent).toBe("Se lee: la respuesta está entre 18 y 65");
    expect(q(".ayuda__lienzo", dialogo).querySelector('[data-camino="__ay"]')).not.toBeNull();
    expect(q(".ayuda__lienzo", dialogo).hasAttribute("inert")).toBe(true);
    expect(q(".ayuda__datos-tit", dialogo).textContent).toBe("Ejemplo con datos");
    expect(q("dd.ayuda__res", dialogo).textContent).toBe("Se acepta");
    // Fuera del ejemplo inerte, el único botón es "Ver de nuevo": no hay botón para usar el ejemplo.
    expect(Array.from(dialogo.querySelectorAll("button")).filter((b) => !b.closest(".ayuda__lienzo")).map((b) => b.textContent)).toEqual(["Ver de nuevo"]);
    tecla(dialogo, "Escape");
    // El foco vuelve al "?" en el acto; la ventana sale con el fundido del Popover del kit (110 ms).
    expect(document.activeElement).toBe(boton("Ayuda: está entre"));
    expect(pregunta.getAttribute("aria-expanded")).toBe("true");
    await esperar(150);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(pregunta.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(boton("Ayuda: está entre"));
  });

  test("con movimiento, la ayuda arma el ejemplo paso a paso antes de mostrar la lectura", async () => {
    movimientoReducido(false);
    vi.useFakeTimers();
    try {
      montar(<ArnesRestriccion inicial={{ regla: null, cuando: null }} ctx={ctxNumero} />);
      clic(boton("Ayuda: está entre"));
      const dialogo = q('[role="dialog"]');
      expect(q<HTMLParagraphElement>(".ayuda__lee", dialogo).hidden).toBe(true);
      await act(async () => { vi.advanceTimersByTime(200); });
      expect(dialogo.querySelector('[data-hueco="__ay.a"]')).not.toBeNull();
      await act(async () => { vi.advanceTimersByTime(1000); });
      expect(dialogo.querySelector('[data-hueco="__ay.a"]')).toBeNull();
      await act(async () => { vi.advanceTimersByTime(500); });
      expect(q<HTMLParagraphElement>(".ayuda__lee", dialogo).hidden).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  test("si la búsqueda deja fuera la ficha con la ayuda abierta, la ayuda se cierra y no vuelve sola", async () => {
    montar(<ArnesRestriccion inicial={{ regla: null, cuando: null }} ctx={ctxNumero} />);
    clic(boton("Ayuda: está entre"));
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    const buscar = q<HTMLInputElement>('input[aria-label="Buscar piezas"]');
    const escribir = (t: string) => act(() => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      set?.call(buscar, t);
      buscar.dispatchEvent(new Event("input", { bubbles: true }));
    });
    escribir("xyz");
    escribir("");
    await esperar(150);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(boton("Ayuda: está entre").getAttribute("aria-expanded")).toBe("false");
  });

  test("el buscador filtra la paleta y dice cuando no hay coincidencias", () => {
    montar(<ArnesRestriccion inicial={{ regla: null, cuando: null }} ctx={ctxNumero} />);
    const buscar = q<HTMLInputElement>('input[aria-label="Buscar piezas"]');
    const escribir = (t: string) => act(() => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      set?.call(buscar, t);
      buscar.dispatchEvent(new Event("input", { bubbles: true }));
    });
    escribir("rango");
    expect(Array.from(document.querySelectorAll(".paleta [data-pieza]")).map((b) => b.getAttribute("data-pieza"))).toEqual(["entre"]);
    escribir("xyz");
    expect(q(".sin-resultados").textContent).toBe("Ninguna pieza coincide con la búsqueda.");
  });
});
