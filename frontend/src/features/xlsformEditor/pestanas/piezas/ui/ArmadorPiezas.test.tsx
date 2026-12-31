// @vitest-environment happy-dom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ContextoArmador, Nodo, Restriccion } from "../tipos";
import { ArmadorPiezas } from "./ArmadorPiezas";
import { ctxCalculo, ctxNumero, ctxVarias, modeloFalso } from "./__fixtures__/modeloFalso";
import { AVISO_ORDEN_TEXTO_LARGO } from "./operaciones";
import { modelo as modeloReal } from "../modelo";
import { ctxC, ctxR } from "../modelo/pruebas/contexto";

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
    expect(q(".destino").textContent).toBe("Se coloca en el espacio elegido.");
    clic(boton("Condición: se cumple alguna"));
    expect((ultimo as Restriccion).regla).toEqual({ k: "o", items: [null, null] });
    const siguiente = q('[data-hueco="regla.items.0"]');
    expect(siguiente.getAttribute("aria-pressed")).toBe("true");
    expect(siguiente.textContent).toBe("Elegir un bloque de la paleta");
    // La siguiente pieza cae en ese hueco y deja elegido el próximo, si lo hay.
    clic(boton("Condición: está entre"));
    expect(((ultimo as Restriccion).regla?.items ?? [])[0]?.k).toBe("entre");
  });

  test("el anuncio para lectores de pantalla queda oculto a la vista y se llena al agregar una pieza", async () => {
    montar(<ArnesRestriccion inicial={{ regla: null, cuando: null }} ctx={ctxNumero} />);
    const anuncio = q("[data-anuncio]");
    expect(anuncio.getAttribute("aria-live")).toBe("polite");
    expect(anuncio.classList.contains("pulso-sr-only")).toBe(true);
    // La "y" de "está entre" se ve: la pieza se lee como frase, "está entre 18 y 90" (2026-12-07).
    clic(boton("Condición: está entre"));
    await esperar(40);
    expect(q("[data-anuncio]").textContent).toBe("Se agregó: está entre.");
    const y = Array.from(document.querySelectorAll('[data-camino="regla"] > span')).find((e) => e.textContent === "y");
    expect(y).toBeDefined();
    expect(y?.classList.contains("pulso-sr-only")).toBe(false);
    expect(document.querySelectorAll(".armador-piezas .sr")).toHaveLength(0);
  });

  test("un valor fuera de una condición avisa en la paleta y no se coloca", () => {
    montar(<ArnesRestriccion inicial={{ regla: null, cuando: null }} ctx={ctxNumero} />);
    clic(boton("Valor: un número"));
    expect(ultimo).toBeNull();
    expect(q(".destino").textContent).toBe("Este bloque va dentro de una condición: elegir primero un espacio.");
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

  test("las piezas de cantidad dicen en la respuesta y el verbo concuerda con los puntos", () => {
    const Arnes = ({ inicial }: { inicial: Restriccion }) => {
      const [v, setV] = useState(inicial);
      return <ArmadorPiezas modelo={modeloReal} ctx={ctxR("servicios")} modo="restriccion" valor={v} onCambio={(x) => setV(x as Restriccion)} />;
    };
    montar(<Arnes inicial={{ regla: { k: "max", n: 1 }, cuando: null }} />);
    const regla = () => q('[data-camino="regla"]').textContent?.replace(/\s+/g, " ") ?? "";
    expect(regla()).toContain("en la respuesta se marca como máximo");
    expect(regla()).toContain("1 opción");
    clic(boton("3 opciones"));
    expect(regla()).toContain("en la respuesta se marcan como máximo");
    expect(regla()).toContain("3 opciones");
    montar(<Arnes key="sola" inicial={{ regla: { k: "sola", ops: ["ninguno"] }, cuando: null }} />);
    expect(regla()).toMatch(/^en la respuesta,.*no se marca junto con otras/);
  });

  test("con tres elegidas el selector resume y su nombre accesible y su título traen la lista completa", () => {
    montar(<ArnesRestriccion inicial={{ regla: { k: "sola", ops: [] }, cuando: null }} ctx={ctxVarias} />);
    const disparador = () => q('[data-multi="regla.ops"]');
    clic(disparador());
    const opcion = (t: string) => Array.from(document.querySelectorAll('[role="option"]')).find((o) => o.textContent?.startsWith(t)) as HTMLElement;
    clic(opcion("Agua"));
    clic(opcion("Luz"));
    expect(disparador().getAttribute("title")).toBeNull();
    expect(disparador().getAttribute("aria-label")).toMatch(/: Agua o Luz$/);
    clic(opcion("Ninguno de los anteriores"));
    clic(boton("Listo"));
    expect(disparador().textContent).toBe("Agua y 2\u00a0más");
    expect(disparador().getAttribute("aria-label")).toMatch(/: Agua o Luz o Ninguno de los anteriores$/);
    expect(disparador().getAttribute("title")).toBe("Agua o Luz o Ninguno de los anteriores");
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
    expect(quitar.getAttribute("aria-label")).toBe("Quitar el bloque");
    clic(quitar);
    expect((ultimo as Restriccion).regla).toEqual(cmp("<=", 300));
    expect(document.querySelectorAll(".req-fila")).toHaveLength(1);
  });

  test("Alt y flecha mueven un requisito dentro de su pila", () => {
    montar(<ArnesRestriccion inicial={{ regla: { k: "y", items: [cmp(">", 0), cmp("<=", 300)] }, cuando: null }} ctx={ctxNumero} />);
    tecla(q('[data-camino-req="regla.items.1"]'), "ArrowUp", { altKey: true });
    expect((ultimo as Restriccion).regla?.items?.map((i) => i?.op)).toEqual(["<=", ">"]);
  });

  test("+ Exigir con condición abre su pila con el hueco elegido y se quita entera", () => {
    montar(<ArnesRestriccion inicial={{ regla: cmp(">", 0), cuando: null }} ctx={ctxNumero} />);
    clic(boton("+ Exigir con condición"));
    expect(q('[data-hueco="cuando"]').getAttribute("aria-pressed")).toBe("true");
    clic(boton("Condición: está entre"));
    expect((ultimo as Restriccion).cuando?.k).toBe("entre");
    // La × es hija de la cabecera "Se exige solo cuando", en su misma fila; no flota sobre la pila.
    const x = boton("Quitar la condición de cuándo se exige");
    expect(x.parentElement?.classList.contains("sombrero")).toBe(true);
    expect(x.parentElement?.querySelector(":scope > span")?.textContent).toBe("Se exige solo cuando");
    clic(boton("Quitar la condición de cuándo se exige"));
    expect((ultimo as Restriccion).cuando).toBeNull();
    expect(boton("+ Exigir con condición")).toBeTruthy();
  });

  test("Cálculos: cabecera con el nombre del cálculo y según el caso con sus huecos", () => {
    montar(<ArnesCalculo inicial={null} />);
    expect(q(".sombrero--pestana").textContent).toBe("Resultado de indice");
    clic(boton("Valor: según el caso"));
    expect(ultimo).toEqual({ k: "si", casos: [{ c: null, v: null }], sino: null });
    expect(q('[data-hueco="expr.casos.0.c"]').getAttribute("aria-pressed")).toBe("true");
    expect(boton("Faltan 3 por completar, ir al primero")).toBeTruthy();
    expect(q('[role="group"][aria-label="Según el caso"]').textContent).toContain("en otro caso, el resultado es");
  });

  test("Cálculos vacío: guía para empezar y ningún aviso de faltantes antes de colocar nada", () => {
    montar(<ArnesCalculo inicial={null} />);
    expect(document.querySelector(".chip--aviso")).toBeNull();
    expect(q(".lienzo .vacio-guia").textContent).toBe("Arrastrar un valor de la paleta al espacio, o elegir el espacio y luego el bloque.");
    clic(boton("Valor: según el caso"));
    expect(document.querySelector(".vacio-guia")).toBeNull();
  });

  test("un selector de varias sin ninguna elegida cuenta como faltante y dice qué recibe", () => {
    montar(<ArnesRestriccion inicial={{ regla: { k: "sola", ops: [] }, cuando: null }} ctx={ctxVarias} />);
    const multi = q('[data-multi="regla.ops"]');
    expect(multi.textContent).toBe("Elegir opciones");
    expect(multi.querySelector(".multi__n")).toBeNull();
    clic(boton("Falta 1 por completar, ir al primero"));
    expect(document.activeElement).toBe(q('[data-multi="regla.ops"]'));
  });

  test("ir al primero sigue el orden de lectura, sea hueco o selector sin elegir", () => {
    const sola: Nodo = { k: "sola", ops: [] };
    montar(<ArnesRestriccion inicial={{ regla: { k: "y", items: [null, sola] }, cuando: null }} ctx={ctxVarias} />);
    clic(boton("Faltan 2 por completar, ir al primero"));
    expect(document.activeElement).toBe(q('[data-hueco="regla.items.0"]'));
    expect(q('[data-hueco="regla.items.0"]').getAttribute("aria-pressed")).toBe("true");
    act(() => root.unmount());
    root = createRoot(host);
    montar(<ArnesRestriccion inicial={{ regla: { k: "y", items: [sola, null] }, cuando: null }} ctx={ctxVarias} />);
    clic(boton("Faltan 2 por completar, ir al primero"));
    expect(document.activeElement).toBe(q('[data-multi="regla.items.0.ops"]'));
  });

  test("ir al primero, con el ratón, enciende el anillo de foco del destino (H7)", () => {
    const foco = vi.spyOn(HTMLElement.prototype, "focus");
    montar(<ArnesRestriccion inicial={{ regla: { k: "y", items: [null, { k: "sola", ops: [] }] }, cuando: null }} ctx={ctxVarias} />);
    foco.mockClear();
    clic(boton("Faltan 2 por completar, ir al primero"));
    expect(foco).toHaveBeenCalledWith({ focusVisible: true });
    expect(foco.mock.contexts.at(-1)).toBe(q('[data-hueco="regla.items.0"]'));
    foco.mockRestore();
  });

  test("cambiar el operador a mayor con un texto a un lado no se aplica y avisa (8)", () => {
    const ctxTexto: ContextoArmador = { ...ctxNumero, actual: { nombre: "nombre", enunciado: "Nombre", tipo: "text", repeticion: null } };
    montar(<ArnesRestriccion inicial={{ regla: cmp("=", 3), cuando: null }} ctx={ctxTexto} />);
    const disparador = q<HTMLButtonElement>('[data-dd="regla.op"]');
    tecla(disparador, "ArrowDown");
    const lista = q('[role="listbox"]');
    tecla(lista, "ArrowDown");
    tecla(lista, "ArrowDown");
    tecla(lista, "Enter");
    expect(ultimo).toBeNull();
    expect(q('[data-dd="regla.op"]').getAttribute("aria-label")).toBe("Comparación: es igual a");
    expect(q(".destino").textContent).toBe(AVISO_ORDEN_TEXTO_LARGO);
    // En un número el mismo cambio sí se aplica.
    act(() => root.unmount());
    root = createRoot(host);
    montar(<ArnesRestriccion inicial={{ regla: cmp("=", 3), cuando: null }} ctx={ctxNumero} />);
    tecla(q('[data-dd="regla.op"]'), "ArrowDown");
    tecla(q('[role="listbox"]'), "ArrowDown");
    tecla(q('[role="listbox"]'), "ArrowDown");
    tecla(q('[role="listbox"]'), "Enter");
    expect((ultimo as Restriccion).regla?.op).toBe(">");
  });

  test("mover la respuesta de un texto por arrastre a una comparación de orden no se aplica y avisa (8)", () => {
    const ctxTexto: ContextoArmador = { ...ctxNumero, actual: { nombre: "nombre", enunciado: "Nombre", tipo: "text", repeticion: null } };
    const regla: Nodo = { k: "y", items: [cmp("=", 1), { k: "cmp", a: null, op: ">", b: { k: "num", v: 3 } }] };
    montar(<ArnesRestriccion inicial={{ regla, cuando: null }} ctx={ctxTexto} />);
    const datos = { effectAllowed: "", dropEffect: "", setData: () => undefined, getData: () => "", setDragImage: () => undefined };
    const arrastrar = (tipo: string, el: Element) => act(() => {
      const ev = new Event(tipo, { bubbles: true, cancelable: true });
      Object.defineProperty(ev, "dataTransfer", { value: datos });
      el.dispatchEvent(ev);
    });
    const mover = () => {
      arrastrar("dragstart", q('[data-mover="regla.items.0.a"]'));
      arrastrar("dragover", q('[data-hueco="regla.items.1.a"]'));
      arrastrar("drop", q('[data-hueco="regla.items.1.a"]'));
    };
    mover();
    expect(ultimo).toBeNull();
    expect(q(".destino").textContent).toBe(AVISO_ORDEN_TEXTO_LARGO);
    // En un número el mismo arrastre sí mueve la pieza: el arnés del arrastre funciona.
    act(() => root.unmount());
    root = createRoot(host);
    montar(<ArnesRestriccion inicial={{ regla, cuando: null }} ctx={ctxNumero} />);
    mover();
    expect((ultimo as Restriccion).regla?.items?.[1]?.a).toEqual({ k: "resp" });
  });

  test("arrastre: insertar junto, la franja, el + de la pila y el de un grupo avisan y no aplican una comparación de orden contra texto (8)", () => {
    // El modelo falso crea "es mayor, menor o igual que" con la respuesta contra 0: en un texto, orden contra texto.
    const ctxTexto: ContextoArmador = { ...ctxNumero, actual: { nombre: "nombre", enunciado: "Nombre", tipo: "text", repeticion: null } };
    const datos = { effectAllowed: "", dropEffect: "", setData: () => undefined, getData: () => "", setDragImage: () => undefined };
    const arrastrar = (tipo: string, el: Element, extra: Record<string, number> = {}) => act(() => {
      const ev = new Event(tipo, { bubbles: true, cancelable: true });
      Object.defineProperty(ev, "dataTransfer", { value: datos });
      for (const [k, v] of Object.entries(extra)) Object.defineProperty(ev, k, { value: v });
      el.dispatchEvent(ev);
    });
    const soltar = (hasta: Element, extra: Record<string, number> = {}) => {
      const ficha = q('[data-paleta] [data-pieza="cmp"]');
      arrastrar("dragstart", ficha); arrastrar("dragover", hasta, extra); arrastrar("drop", hasta, extra);
    };
    const pila: Nodo = { k: "y", items: [cmp("=", 1), cmp("!=", 9)] };
    const casos: [string, Restriccion, () => Element, Record<string, number>][] = [
      ["insertar junto", { regla: pila, cuando: null }, () => q('.lienzo [data-camino="regla.items.0"]'), { clientY: -1000 }],
      ["franja", { regla: cmp("=", 1), cuando: null }, () => q(".fantasma[data-franja]"), {}],
      ["+ de la pila", { regla: pila, cuando: null }, () => q(".fantasma[data-mas]"), {}],
      ["+ de un grupo", { regla: { k: "o", items: [cmp("=", 1), cmp("!=", 9)] }, cuando: null }, () => q(".grupo__mas"), {}],
    ];
    for (const [nombre, inicial, destino, extra] of casos) {
      for (const [ctx, valido] of [[ctxTexto, false], [ctxNumero, true]] as const) {
        act(() => root.unmount());
        root = createRoot(host);
        ultimo = null;
        montar(<ArnesRestriccion inicial={inicial} ctx={ctx} />);
        soltar(destino(), extra);
        if (valido) {
          // Control: en un número la misma soltada se aplica, así que el camino del arrastre sí se recorrió.
          expect(ultimo, `${nombre} en número`).not.toBeNull();
        } else {
          expect(ultimo, nombre).toBeNull();
          expect(q(".destino").textContent, nombre).toBe(AVISO_ORDEN_TEXTO_LARGO);
        }
      }
    }
  });

  test("en un cálculo con el modelo real se arma la hora de fin mayor que la de inicio en el orden normal (hallazgo 1)", () => {
    const T = (nombre: string, enunciado: string) => ({ nombre, enunciado, tipo: "time", repeticion: null });
    const c = ctxC();
    const calc: ContextoArmador = { ...c, preguntas: [...c.preguntas, T("hora_ini", "Hora de inicio"), T("hora_fin", "Hora de fin")] };
    function Arnes() {
      const [v, setV] = useState<Nodo | null>(null);
      return <ArmadorPiezas modelo={modeloReal} ctx={calc} modo="calculo" valor={v} onCambio={(x) => { ultimo = x as Nodo; setV(x as Nodo); }} />;
    }
    montar(<Arnes />);
    clic(q('[data-hueco="expr"]'));
    clic(q('[data-paleta] [data-pieza="cmp"]'));
    expect(q('[data-hueco="expr.a"]').getAttribute("aria-pressed")).toBe("true");
    if (!document.querySelector('[data-pieza="preg:hora_fin"]')) clic(q("[data-paleta] .ver-mas"));
    clic(q('[data-pieza="preg:hora_fin"]'));
    // La comparación nace vacía: el operador lo elige el analista.
    expect(ultimo).toEqual({ k: "cmp", a: { k: "preg", id: "hora_fin" }, op: undefined, b: null });
    clic(q('[data-hueco="expr.b"]'));
    clic(q('[data-pieza="preg:hora_ini"]'));
    clic(q('[data-dd="expr.op"]'));
    clic(Array.from(document.querySelectorAll('[role="option"]')).find((o) => o.textContent?.startsWith("es mayor que")) as HTMLElement);
    expect(modeloReal.aXlsform(ultimo as Nodo, calc)).toMatchObject({ texto: "${hora_fin} > ${hora_ini}", completa: true });
  });

  test("con el modelo real, las piezas nuevas se arman desde la paleta y se pintan con su frase (inventario 06.12)", () => {
    const calc = ctxC();
    function Arnes({ inicial }: { inicial: Nodo | null }) {
      const [v, setV] = useState<Nodo | null>(inicial);
      return <ArmadorPiezas modelo={modeloReal} ctx={calc} modo="calculo" valor={v} onCambio={(x) => { ultimo = x as Nodo; setV(x as Nodo); }} />;
    }
    montar(<Arnes inicial={modeloReal.deXlsform("max(${hombres}, ${mujeres}, 1)", calc)} />);
    const marco = q(".pz--lista");
    expect(marco.textContent).toContain("el mayor de");
    expect(Array.from(marco.querySelectorAll(".req__con")).map((c) => c.textContent)).toEqual(["", "y", "y"]);
    act(() => root.unmount());
    root = createRoot(host);
    montar(<Arnes inicial={null} />);
    clic(q('[data-hueco="expr"]'));
    clic(q('[data-paleta] [data-pieza="haceDias"]'));
    expect(ultimo).toEqual({ k: "haceDias", n: undefined });
    expect(document.body.textContent).toContain("hoy menos");
  });

  test("el lienzo declara que es dueño de su vacío (C1)", () => {
    montar(<ArnesRestriccion inicial={{ regla: null, cuando: null }} ctx={ctxNumero} />);
    expect(q(".armador-piezas .lienzo").getAttribute("data-qa-geometry-capacity")).toBe("owned");
  });

  test("cada lista de la paleta declara su grupo intrínseco y la barra de rango va exenta como control (C1)", () => {
    montar(<ArnesRestriccion inicial={{ regla: { k: "entre", a: { k: "resp" }, lo: { k: "num", v: 18 }, hi: { k: "num", v: 65 } }, cuando: null }} ctx={ctxNumero} />);
    const listas = Array.from(document.querySelectorAll<HTMLElement>(".paleta .piezas"));
    expect(listas.length).toBeGreaterThan(0);
    for (const lista of listas) {
      expect(lista.getAttribute("data-qa-geometry-group")).toMatch(/^xlsform\/armador-paleta\/[a-z-]+$/);
      expect(lista.getAttribute("data-qa-geometry-contract")).toBe("intrinsic");
    }
    expect(new Set(listas.map((l) => l.getAttribute("data-qa-geometry-group"))).size).toBe(listas.length);
    expect(q(".rango").getAttribute("data-qa-geometry-exento")).toBe("manijas de la barra de rango");
    expect(document.querySelectorAll(".rango .rango__mango")).toHaveLength(2);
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
    expect(q(".ayuda__forma", dialogo).textContent).toBe("Encaja en un espacio de condición");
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
      // La lectura espera oculta pero ocupa su lugar, y un molde con el ejemplo terminado reserva el alto de la escena:
      // la ventana no crece mientras se arma el ejemplo.
      const lee = q<HTMLParagraphElement>(".ayuda__lee", dialogo);
      expect(lee.hidden).toBe(false);
      expect(lee.classList.contains("ayuda--reservada")).toBe(true);
      expect(lee.getAttribute("aria-hidden")).toBe("true");
      expect(lee.textContent).toBe("Se lee: la respuesta está entre 18 y 65");
      expect(q(".ayuda__fin", dialogo).classList.contains("ayuda--reservada")).toBe(true);
      const molde = q(".ayuda__escena > .ayuda__molde", dialogo);
      expect(molde.getAttribute("aria-hidden")).toBe("true");
      expect(molde.querySelector('[data-camino="__molde"]')).not.toBeNull();
      expect(molde.querySelector("[data-hueco]")).toBeNull();
      await act(async () => { vi.advanceTimersByTime(200); });
      expect(dialogo.querySelector('[data-hueco="__ay.a"]')).not.toBeNull();
      await act(async () => { vi.advanceTimersByTime(1000); });
      expect(dialogo.querySelector('[data-hueco="__ay.a"]')).toBeNull();
      await act(async () => { vi.advanceTimersByTime(500); });
      expect(lee.classList.contains("ayuda--reservada")).toBe(false);
      expect(lee.hasAttribute("aria-hidden")).toBe(false);
      expect(dialogo.querySelector(".ayuda__molde")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  test("si la búsqueda deja fuera la ficha con la ayuda abierta, la ayuda se cierra y no vuelve sola", async () => {
    montar(<ArnesRestriccion inicial={{ regla: null, cuando: null }} ctx={ctxNumero} />);
    clic(boton("Ayuda: está entre"));
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    const buscar = q<HTMLInputElement>('input[aria-label="Buscar bloques"]');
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

  test("abrir otra ayuda con el ? de la anterior fuera de la pantalla no entra en un bucle ni cierra la nueva", async () => {
    // Visto en la app: tras Escape y desplazar la paleta, abrir la tercera ayuda tiraba "Maximum update depth
    // exceeded". La ventana que sale vuelve a ubicarse en cada render y, con su "?" fuera de la pantalla, pide
    // cerrarse una y otra vez.
    const errores = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      montar(<ArnesRestriccion inicial={{ regla: null, cuando: null }} ctx={ctxNumero} />);
      clic(boton("Ayuda: está entre"));
      tecla(q('[role="dialog"]'), "Escape");
      await esperar(150);
      clic(boton("Ayuda: está entre"));
      expect(q('[role="dialog"]').getAttribute("aria-label")).toBe("Ayuda: está entre");
      // El "?" de "está entre" queda arriba, fuera de la pantalla.
      const fuera = { top: -400, bottom: -380, left: 900, right: 920, width: 20, height: 20, x: 900, y: -400 };
      boton("Ayuda: está entre").getBoundingClientRect = () => ({ ...fuera, toJSON: () => fuera }) as DOMRect;
      clic(boton("Ayuda: se cumple alguna"));
      await esperar(150);
      const dialogos = Array.from(document.querySelectorAll('[role="dialog"]'));
      expect(dialogos.map((d) => d.getAttribute("aria-label"))).toEqual(["Ayuda: se cumple alguna"]);
      expect(boton("Ayuda: se cumple alguna").getAttribute("aria-expanded")).toBe("true");
      expect(errores.mock.calls.map((c) => String(c[0])).filter((m) => /Maximum update depth/.test(m))).toEqual([]);
    } finally {
      errores.mockRestore();
    }
  });

  test("el buscador filtra la paleta y dice cuando no hay coincidencias", () => {
    montar(<ArnesRestriccion inicial={{ regla: null, cuando: null }} ctx={ctxNumero} />);
    const buscar = q<HTMLInputElement>('input[aria-label="Buscar bloques"]');
    const escribir = (t: string) => act(() => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      set?.call(buscar, t);
      buscar.dispatchEvent(new Event("input", { bubbles: true }));
    });
    escribir("rango");
    expect(Array.from(document.querySelectorAll(".paleta [data-pieza]")).map((b) => b.getAttribute("data-pieza"))).toEqual(["entre"]);
    escribir("xyz");
    expect(q(".sin-resultados").textContent).toBe("Ningún bloque coincide con la búsqueda.");
  });
});

describe("Rango con mínimo negativo", () => {
  const entre = (lo: number, hi: number): Restriccion => ({ regla: { k: "entre", a: { k: "resp" }, lo: { k: "num", v: lo }, hi: { k: "num", v: hi } }, cuando: null });
  const extremos = () => {
    const r = (ultimo as Restriccion).regla;
    return [r?.lo?.v, r?.hi?.v];
  };
  const pct = (el: HTMLElement, v: "--a" | "--b") => parseFloat(el.style.getPropertyValue(v));

  test("de -90 a 90 las dos manijas y el tramo quedan dentro de la pista", () => {
    montar(<ArnesRestriccion inicial={entre(-90, 90)} ctx={ctxNumero} />);
    const rango = q<HTMLElement>(".rango");
    const a = pct(rango, "--a"), b = pct(rango, "--b");
    expect(a).toBeGreaterThanOrEqual(0);
    expect(b).toBeLessThanOrEqual(100);
    expect(a).toBeLessThan(b);
    // Simétrico alrededor del cero: -90 y 90 quedan a la misma distancia del centro.
    expect(a + b).toBeCloseTo(100, 5);
    const desde = q<HTMLElement>('.rango__mango[data-m="lo"]');
    expect(Number(desde.getAttribute("aria-valuemin"))).toBeLessThanOrEqual(-90);
    expect(Number(desde.getAttribute("aria-valuemax"))).toBeGreaterThanOrEqual(90);
  });

  test("arrastrar y mover con flechas la manija inferior conserva los valores negativos", () => {
    montar(<ArnesRestriccion inicial={entre(-90, 90)} ctx={ctxNumero} />);
    const desde = q<HTMLElement>('.rango__mango[data-m="lo"]');
    tecla(desde, "ArrowLeft");
    expect(extremos()).toEqual([-91, 90]);
    const pista = { left: 0, right: 400, width: 400, top: 0, bottom: 20, height: 20, x: 0, y: 0 };
    const caja = desde.parentElement as HTMLElement;
    caja.getBoundingClientRect = () => ({ ...pista, toJSON: () => pista }) as DOMRect;
    const lo = Number(desde.getAttribute("aria-valuemin")), hi = Number(desde.getAttribute("aria-valuemax"));
    act(() => { desde.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 100, pointerId: 1 })); });
    // Un cuarto de la pista desde la izquierda.
    act(() => { q<HTMLElement>('.rango__mango[data-m="lo"]').dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: 100, pointerId: 1 })); });
    act(() => { q<HTMLElement>('.rango__mango[data-m="lo"]').dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: 100, pointerId: 1 })); });
    expect(extremos()).toEqual([Math.round(lo + (hi - lo) / 4), 90]);
    expect(extremos()[0]).toBeLessThan(0);
  });

  test("con mínimo cero la escala sigue empezando en cero", () => {
    montar(<ArnesRestriccion inicial={entre(18, 65)} ctx={ctxNumero} />);
    const desde = q<HTMLElement>('.rango__mango[data-m="lo"]');
    expect(desde.getAttribute("aria-valuemin")).toBe("0");
    // Hasta el máximo más un margen de 15 % del intervalo (hallazgo 35): la manija de 65 queda cerca del extremo.
    expect(desde.getAttribute("aria-valuemax")).toBe("72");
  });
});
