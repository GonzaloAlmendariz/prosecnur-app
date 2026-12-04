// @vitest-environment happy-dom
// El armador con el modelo real ante comparaciones que mezclan unidades: el clic y el arrastre siguen un solo camino
// (hallazgo 6) y, cuando una hora deja como hueco el número que tenía enfrente, el aviso lo dice (hallazgo 5).
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { modelo } from "../modelo";
import { ctxC } from "../modelo/pruebas/contexto";
import type { ContextoArmador, Nodo } from "../tipos";
import { ArmadorPiezas } from "./ArmadorPiezas";
import { AVISO_HORA, NOTA_CIFRA_VACIADA, NOTA_CIFRAS_VACIADAS } from "./operaciones";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let ultimo: Nodo | null = null;

const T = (nombre: string, enunciado: string) => ({ nombre, enunciado, tipo: "time", repeticion: null });
const base = ctxC();
const calc: ContextoArmador = { ...base, preguntas: [...base.preguntas, T("hora_ini", "Hora de inicio"), T("hora_fin", "Hora de fin")] };

function Arnes({ inicial }: { inicial: Nodo | null }) {
  const [v, setV] = useState(inicial);
  return <ArmadorPiezas modelo={modelo} ctx={calc} modo="calculo" valor={v} onCambio={(x) => { ultimo = x as Nodo; setV(x as Nodo); }} />;
}

const montar = (inicial: Nodo | null) => {
  act(() => root.unmount());
  root = createRoot(host);
  ultimo = null;
  act(() => root.render(<Arnes inicial={inicial} />));
};
const q = <E extends Element = HTMLElement>(sel: string): E => {
  const el = document.querySelector<E>(sel);
  if (!el) throw new Error(`No está: ${sel}`);
  return el;
};
const clic = (el: Element) => act(() => { (el as HTMLElement).click(); });
const pregunta = (nombre: string): HTMLElement => {
  if (!document.querySelector(`[data-pieza="preg:${nombre}"]`)) clic(q("[data-paleta] .ver-mas"));
  return q(`[data-pieza="preg:${nombre}"]`);
};
const datos = { effectAllowed: "", dropEffect: "", setData: () => undefined, getData: () => "", setDragImage: () => undefined };
const arrastrar = (tipo: string, el: Element) => act(() => {
  const ev = new Event(tipo, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, "dataTransfer", { value: datos });
  el.dispatchEvent(ev);
});
const esperar = (ms = 40) => act(() => new Promise((r) => setTimeout(r, ms)));
const boton = (texto: string): HTMLButtonElement => {
  const b = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find((x) => x.textContent?.trim() === texto);
  if (!b) throw new Error(`No hay botón: ${texto}`);
  return b;
};
const soltar = (desde: Element, hasta: Element) => { arrastrar("dragstart", desde); arrastrar("dragover", hasta); arrastrar("drop", hasta); };

beforeEach(() => {
  window.matchMedia = ((media: string) => ({
    matches: media.includes("reduced-motion"), media, onchange: null, addListener: () => undefined, removeListener: () => undefined,
    addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

const notaMayor: Nodo = { k: "cmp", a: { k: "preg", id: "n_miembros" }, op: ">", b: { k: "num", v: 0 } };
const esperado: Nodo = { k: "cmp", a: { k: "preg", id: "hora_fin" }, op: ">", b: null };

describe("una hora frente a un número: el clic y el arrastre hacen lo mismo", () => {
  test("por clic, reemplazar la pregunta por una hora deja el número como hueco elegido y lo avisa", () => {
    montar(notaMayor);
    clic(q('.lienzo [data-camino="expr.a"]'));
    clic(pregunta("hora_fin"));
    expect(ultimo).toEqual(esperado);
    expect(q(".destino").textContent).toBe(NOTA_CIFRA_VACIADA);
    expect(q('[data-hueco="expr.b"]').getAttribute("aria-pressed")).toBe("true");
  });

  test("por arrastre, soltar la hora sobre la pregunta ya puesta hace lo mismo", () => {
    montar(notaMayor);
    soltar(pregunta("hora_fin"), q('.lienzo .pz[data-silueta=valor][data-camino="expr.a"]'));
    expect(ultimo).toEqual(esperado);
    expect(q(".destino").textContent).toBe(NOTA_CIFRA_VACIADA);
    expect(q('[data-hueco="expr.b"]').getAttribute("aria-pressed")).toBe("true");
  });

  test("por arrastre, mover una hora ya puesta a un hueco frente a un número hace lo mismo", () => {
    const inicial: Nodo = { k: "si", casos: [{ c: { k: "cmp", a: null, op: ">", b: { k: "num", v: 0 } }, v: { k: "preg", id: "hora_fin" } }], sino: null };
    montar(inicial);
    soltar(q('[data-mover="expr.casos.0.v"]'), q('[data-hueco="expr.casos.0.c.a"]'));
    expect(ultimo).toEqual({ k: "si", casos: [{ c: esperado, v: null }], sino: null });
    expect(q(".destino").textContent).toBe(NOTA_CIFRA_VACIADA);
  });

  test("un número contra una hora ya puesta sigue rechazado por clic y por arrastre", () => {
    const horaMayor: Nodo = { k: "cmp", a: { k: "preg", id: "hora_fin" }, op: ">", b: { k: "preg", id: "hora_ini" } };
    montar(horaMayor);
    clic(q('.lienzo [data-camino="expr.b"]'));
    clic(q('[data-paleta] [data-pieza="num"]'));
    expect(ultimo).toBeNull();
    expect(q(".destino").textContent).toBe(AVISO_HORA);
    montar(horaMayor);
    soltar(q('[data-paleta] [data-pieza="num"]'), q('.lienzo .pz[data-silueta=valor][data-camino="expr.b"]'));
    expect(ultimo).toBeNull();
    expect(q(".destino").textContent).toBe(AVISO_HORA);
  });
});

describe("la nota de la hora: una sola región y se va al deshacer", () => {
  const casos: [string, () => void, string][] = [
    ["clic", () => { clic(q('.lienzo [data-camino="expr.a"]')); clic(pregunta("hora_fin")); }, "Se agregó: Hora de fin."],
    ["arrastre", () => soltar(pregunta("hora_fin"), q('.lienzo .pz[data-silueta=valor][data-camino="expr.a"]')), "Se reemplazó por: Hora de fin."],
  ];
  for (const [nombre, hacer, anuncio] of casos) {
    test(`por ${nombre}: el anuncio no repite la nota y Deshacer la quita`, async () => {
      montar(notaMayor);
      hacer();
      await esperar();
      expect(q(".destino").textContent, nombre).toBe(NOTA_CIFRA_VACIADA);
      expect(q("[data-anuncio]").textContent, nombre).toBe(anuncio);
      expect(q("[data-anuncio]").textContent, nombre).not.toContain("hora se ordena");
      clic(boton("Deshacer"));
      expect(ultimo, nombre).toEqual(notaMayor);
      expect(q(".destino").textContent, nombre).not.toContain("hora se ordena");
    });
  }

  test("al mover, la nota no se anuncia en la otra región", async () => {
    const inicial: Nodo = { k: "si", casos: [{ c: { k: "cmp", a: null, op: ">", b: { k: "num", v: 0 } }, v: { k: "preg", id: "hora_fin" } }], sino: null };
    montar(inicial);
    soltar(q('[data-mover="expr.casos.0.v"]'), q('[data-hueco="expr.casos.0.c.a"]'));
    await esperar();
    expect(q(".destino").textContent).toBe(NOTA_CIFRA_VACIADA);
    expect(q("[data-anuncio]").textContent).not.toContain("hora se ordena");
  });

  test("en está entre, la nota habla de los dos extremos", () => {
    montar({ k: "entre", a: { k: "preg", id: "n_miembros" }, lo: { k: "num", v: 1 }, hi: { k: "num", v: 10 } });
    clic(q('.lienzo [data-camino="expr.a"]'));
    clic(pregunta("hora_fin"));
    expect(ultimo).toEqual({ k: "entre", a: { k: "preg", id: "hora_fin" }, lo: null, hi: null });
    expect(q(".destino").textContent).toBe(NOTA_CIFRAS_VACIADAS);
  });
});
