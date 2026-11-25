// @vitest-environment happy-dom
/**
 * El menú de esfera como componente: roles y nombres accesibles, el foco en la primera herramienta, las flechas en el orden
 * de la lista, del 1 al 9, el segundo nivel en el mismo sitio con la esfera como "Volver al menú", Esc un paso atrás, una
 * apagada que dice su causa y no hace nada, y un toque fuera que cierra. Sin movimiento (happy-dom no anima).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CERRAR_LAS_HERRAMIENTAS, MenuDeEsfera, VOLVER_AL_MENU } from "./MenuDeEsfera";
import { colocarOAgrupar, medidas, type Obstaculo } from "./posicionDeLaEsfera";
import type { AccionDeEsfera, AperturaDeEsfera, MotivoDeCierre } from "./tiposDeLaEsfera";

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
});

const NOMBRES = ["Comparar por", "Ver como", "Dos gráficos", "Frente al total", "Filtro", "Resaltar el mayor", "Ordenar", "Diferencias", "Guardar como escena", "Quitar la comparación", "Volver al total", "Copiar imagen"];
const APERTURA: AperturaDeEsfera = { x: 500, y: 300, caja: { x: 0, y: 0, w: 1000, h: 640 }, obstaculos: [], titulo: "Herramientas del gráfico" };

function pintar(acciones: AccionDeEsfera[]) {
  const cerrar = vi.fn<(m: MotivoDeCierre) => void>();
  const usar = vi.fn<(id: string) => void>();
  act(() => root.render(<MenuDeEsfera apertura={APERTURA} acciones={acciones} movimientoReducido alCerrar={cerrar} alUsar={usar} />));
  return { cerrar, usar };
}
const items = () => [...host.querySelectorAll<HTMLButtonElement>(".tb-esf-menu .tb-esf-item")];
const tecla = (key: string) => act(() => void document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));

describe("menú de esfera", () => {
  it("un menú con su nombre, sus herramientas con el suyo, y el foco en la primera", () => {
    const hacer = vi.fn();
    pintar([
      { id: "a", rotulo: "Comparar por", icono: "comparar", sub: () => [] },
      { id: "b", rotulo: "Frente al total", icono: "total", hacer },
      { id: "c", rotulo: "Volver al total", icono: "volver", causa: "No hay comparación, filtro ni resaltado que quitar." },
    ]);
    const menu = host.querySelector('[role="menu"]');
    expect(menu?.getAttribute("aria-label")).toBe("Herramientas del gráfico");
    expect(items().map((b) => [b.getAttribute("role"), b.getAttribute("aria-label")])).toEqual([
      ["menuitem", "Comparar por"],
      ["menuitem", "Frente al total"],
      ["menuitem", "Volver al total. No hay comparación, filtro ni resaltado que quitar."],
    ]);
    expect(items()[0].getAttribute("aria-haspopup")).toBe("menu");
    expect(items()[2].getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(items()[0]);
    expect(host.querySelector(".tb-esf-centro")?.getAttribute("aria-label")).toBe(CERRAR_LAS_HERRAMIENTAS);
    // Cada herramienta enseña el número que la elige.
    expect(items().map((b) => b.querySelector(".tb-esf-atajo")?.textContent)).toEqual(["1", "2", "3"]);
  });

  it("las flechas recorren en el orden de la lista y dan la vuelta; Inicio y Fin", () => {
    pintar(["Uno", "Dos", "Tres"].map((r, i) => ({ id: String(i), rotulo: r, icono: "punto" as const, hacer: () => undefined })));
    tecla("ArrowRight");
    expect(document.activeElement).toBe(items()[1]);
    tecla("ArrowDown");
    tecla("ArrowDown");
    expect(document.activeElement).toBe(items()[0]);
    tecla("ArrowLeft");
    expect(document.activeElement).toBe(items()[2]);
    tecla("Home");
    expect(document.activeElement).toBe(items()[0]);
    tecla("End");
    expect(document.activeElement).toBe(items()[2]);
  });

  it("una apagada dice su causa y no hace nada; una que se puede, hace lo suyo y cierra por elección", () => {
    const hacer = vi.fn();
    const { cerrar, usar } = pintar([
      { id: "x", rotulo: "Ver como", icono: "forma", causa: "Sin comparación no hay otra forma." },
      { id: "t", rotulo: "Frente al total", icono: "total", hacer },
    ]);
    act(() => items()[0].click());
    expect(host.querySelector(".tb-esf-causa")?.textContent).toBe("Sin comparación no hay otra forma.");
    expect(cerrar).not.toHaveBeenCalled();
    act(() => items()[1].click());
    expect(hacer).toHaveBeenCalledOnce();
    expect(cerrar).toHaveBeenCalledWith("eleccion");
    expect(usar).toHaveBeenCalledWith("t");
  });

  it("segundo nivel en el mismo sitio: la esfera es Volver al menú; Esc vuelve un paso y después cierra", () => {
    const elegir = vi.fn();
    const { cerrar, usar } = pintar([
      { id: "comparar", rotulo: "Comparar por", icono: "comparar", sub: () => [{ id: "sexo", rotulo: "Sexo", hacer: elegir }, { id: "zona", rotulo: "Zona", hacer: () => undefined }] },
      { id: "total", rotulo: "Frente al total", icono: "total", hacer: () => undefined },
    ]);
    act(() => items()[0].click());
    expect(items().map((b) => b.getAttribute("aria-label"))).toEqual(["Sexo", "Zona"]);
    expect(host.querySelector('[role="menu"]')?.getAttribute("aria-label")).toBe("Comparar por");
    expect(host.querySelector(".tb-esf-centro")?.getAttribute("aria-label")).toBe(VOLVER_AL_MENU);
    // Sin icono, el círculo dice su número.
    expect(items().map((b) => b.querySelector(".tb-esf-circ")?.textContent)).toEqual(["1", "2"]);
    tecla("Escape");
    expect(items().map((b) => b.getAttribute("aria-label"))).toEqual(["Comparar por", "Frente al total"]);
    expect(document.activeElement).toBe(items()[0]);
    expect(cerrar).not.toHaveBeenCalled();
    // Del 1 al 9: el 1 abre otra vez Comparar por; el 1 del segundo nivel elige Sexo.
    tecla("1");
    tecla("1");
    expect(elegir).toHaveBeenCalledOnce();
    expect(usar).toHaveBeenCalledWith("comparar");
    expect(cerrar).toHaveBeenCalledWith("eleccion");
  });

  it("Esc en el primer nivel cierra; un toque fuera también", () => {
    const { cerrar } = pintar([{ id: "a", rotulo: "Frente al total", icono: "total", hacer: () => undefined }]);
    tecla("Escape");
    expect(cerrar).toHaveBeenCalledWith("esc");
    act(() => root.unmount());
    root = createRoot(host);
    const otro = pintar([{ id: "a", rotulo: "Frente al total", icono: "total", hacer: () => undefined }]);
    // Un toque real: el clic que le sigue no llega a nadie.
    const alClic = vi.fn();
    document.body.addEventListener("click", alClic);
    act(() => void document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    act(() => void document.body.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    document.body.removeEventListener("click", alClic);
    expect(otro.cerrar).toHaveBeenCalledWith("fuera");
    expect(alClic).not.toHaveBeenCalled();
  });

  it("si no caben sin tapar un control, las últimas pasan a Más, que abre el resto en el mismo sitio", () => {
    const muchas = Array.from({ length: 12 }, (_x, i) => ({ id: `h${i}`, rotulo: NOMBRES[i], icono: "punto" as const, hacer: () => undefined }));
    // La sala de 1280x720 del prototipo, con sus controles, textos y datos; el primer punto donde no caben las doce.
    const w = 976;
    const caja = { x: -20, y: -10, w: w + 40, h: 549 + 60 };
    const k = w / 1280;
    const u = (x: number, y: number, a: number, b: number, tipo: Obstaculo["tipo"]): Obstaculo => ({ x: x * k, y: y * k, w: a * k, h: b * k, tipo });
    const obst = [u(72, 20, 700, 32, "control"), u(72, 52, 500, 56, "control"), u(72, 112, 560, 36, "control"), u(1080, 23, 128, 26, "control"), u(72, 652, 1136, 68, "control")];
    const puntos = [0.02, 0.5, 0.98].flatMap((fy) => [0.01, 0.5, 0.99].map((fx) => ({ x: (72 + 1136 * fx) * k, y: (168 + 464 * fy) * k })));
    const ancho = (t: string, letra: number) => t.length * letra * 0.56;
    const p = puntos.find((q) => (colocarOAgrupar({ centro: q, items: muchas, caja, obstaculos: obst, ancho, ...medidas(caja.w) })?.visibles ?? 12) < 12);
    expect(p).toBeDefined();
    if (!p) return;
    act(() => root.render(<MenuDeEsfera apertura={{ ...APERTURA, ...p, caja, obstaculos: obst }} acciones={muchas} movimientoReducido alCerrar={vi.fn()} />));
    const vistas = items().map((b) => b.dataset.esf);
    expect(vistas.length).toBeLessThan(12);
    expect(vistas[vistas.length - 1]).toBe("mas");
    act(() => items()[items().length - 1].click());
    expect(items().map((b) => b.dataset.esf)).toEqual(muchas.slice(vistas.length - 1).map((a) => a.id));
  });
});
