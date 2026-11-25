// @vitest-environment happy-dom
/**
 * El reparto en el bloque comparado: el divisor es un `separator` con su valor y su nombre, se mueve con flechas,
 * Inicio, Fin y el doble toque; sin `reparto` el bloque lo guarda él mismo y con él lo pide a quien lo lleva. El control
 * de tres pasos marca el pedido y, apagado, dice su causa. Ningún reparto cambia una cifra.
 *
 * La caja se mide por layout: aquí se le da ancho (1000 px), letra (13 px) y filas de 40 px.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { normalizarResultado } from "../../../modelo/normalizar";
import type { Resultado } from "../../../modelo/tipos";
import { bloqueDePrueba, contextoDePrueba } from "../../pruebaDeBloques";
import { armarComparado } from "../comparado";
import { PuntosPorGrupo } from "../PuntosPorGrupo";
import { ControlDeReparto } from "./ControlDeReparto";
import type { Reparto } from "./reparto";

let host: HTMLDivElement;
let root: Root;
const propias = ["clientWidth", "offsetHeight", "offsetTop"].map((k) => [k, Object.getOwnPropertyDescriptor(HTMLElement.prototype, k)] as const);
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get(this: HTMLElement) { return this.classList.contains("tb-puntos") ? 1000 : 0; } });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get(this: HTMLElement) { return this.classList.contains("tb-puntos-fila") ? 40 : 0; } });
  Object.defineProperty(HTMLElement.prototype, "offsetTop", {
    configurable: true,
    get(this: HTMLElement) {
      if (!this.classList.contains("tb-puntos-fila")) return 0;
      return 80 + 40 * [...(this.parentElement?.querySelectorAll(":scope > .tb-puntos-fila") ?? [])].indexOf(this);
    },
  });
  host = document.createElement("div");
  host.style.fontSize = "13px";
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  for (const [k, d] of propias) if (d) Object.defineProperty(HTMLElement.prototype, k, d);
});

const OPC = ["Televisión", "Redes sociales", "Radio"];
const celda = (codigo: string, etiqueta: string, valor: number, base: number, seg: [string, string] | null) => ({
  codigo, etiqueta, segmento_codigo: seg?.[0] ?? null, segmento_etiqueta: seg?.[1] ?? null, valor, n: Math.round(valor * base), denominador: base, estado: "publicable",
});
const comun = { corte: [], ponderado: false, avisos: [], grupos: [], escala: "proporcion", orden_filas: "cuestionario" };
function datos() {
  const grupos: [string, string, number][] = [["1", "Norte", 444], ["2", "Centro", 357], ["3", "Sur", 234]];
  const r = normalizarResultado({ ...comun, medida: "cruce", variables: ["P1"], cruce: "SEG", proporciones_suman_uno: null, base: 1035, celdas: grupos.flatMap(([c, e, b], j) => OPC.map((o, i) => celda(String(i + 1), o, 0.6 - i * 0.2 + j * 0.03, b, [c, e]))) }) as Resultado;
  const total = normalizarResultado({ ...comun, medida: "frecuencia", variables: ["P1"], cruce: null, proporciones_suman_uno: false, base: 1035, celdas: OPC.map((o, i) => celda(String(i + 1), o, 0.62 - i * 0.2, 1035, null)) }) as Resultado;
  const b = bloqueDePrueba("multiple", { cruce: "SEG" });
  return { r, b, d: { ...armarComparado(r, total, b, { insuficiente: 30 }), resultadoTotal: total } };
}
const pintar = (reparto?: Reparto | null, alReparto?: (r: Reparto) => void) => {
  const { r, b, d } = datos();
  act(() => root.render(<PuntosPorGrupo bloque={b} carga={{ estado: "listo", resultado: r }} contexto={contextoDePrueba()} resaltado={null} datos={d} reparto={reparto} alReparto={alReparto} />));
};
const caja = () => host.querySelector<HTMLElement>(".tb-puntos");
const divisor = () => host.querySelector<HTMLElement>('[role="separator"]');
const tecla = (key: string) => act(() => divisor()?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
const cifras = () => [...host.querySelectorAll(".tb-tabla-equivalente td, .tb-solo-lector td")].map((x) => x.textContent);

describe("divisor en los puntos", () => {
  it("es un separator con foco, nombre y valor; las teclas lo llevan de imán en imán y el bloque guarda el reparto", () => {
    pintar();
    const d = divisor();
    expect(d).not.toBeNull();
    expect(d?.getAttribute("aria-label")).toBe("Reparto entre gráfico y tabla");
    expect(d?.getAttribute("tabindex")).toBe("0");
    expect(d?.getAttribute("aria-orientation")).toBe("vertical");
    expect([d?.getAttribute("aria-valuenow"), d?.getAttribute("aria-valuetext")]).toEqual(["50", "Ambos"]);
    const antes = cifras();
    tecla("ArrowRight");
    expect(caja()?.dataset.reparto).toBe("grafico");
    expect(divisor()?.getAttribute("aria-valuenow")).toBe("0");
    tecla("Home");
    expect(caja()?.dataset.reparto).toBe("tabla");
    expect(divisor()?.getAttribute("aria-valuetext")).toBe("Tabla");
    act(() => divisor()?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
    expect(caja()?.dataset.reparto).toBe("ambos");
    // Ningún reparto cambia una cifra.
    expect(cifras()).toEqual(antes);
  });

  it("con reparto de fuera, lo pide a quien lo lleva y dibuja el que le pasan", () => {
    const pide = vi.fn();
    pintar("tabla", pide);
    expect(caja()?.dataset.reparto).toBe("tabla");
    tecla("End");
    expect(pide).toHaveBeenCalledWith("grafico");
    pintar("grafico", pide);
    expect(caja()?.dataset.reparto).toBe("grafico");
    // En Gráfico, la leyenda dice los grupos con su base y el Total.
    expect(host.querySelector(".tb-puntos-leyenda")?.textContent?.replace(/[  ]/g, " ")).toContain("Norte, 444 casos");
  });
});

describe("control de tres pasos", () => {
  it("marca el pedido, avisa si Ambos no cabe y, apagado, no elige y dice su causa", () => {
    const elegir = vi.fn();
    act(() => root.render(<ControlDeReparto pedido="ambos" visto="grafico" alElegir={elegir} />));
    const botones = [...host.querySelectorAll("button")];
    expect(botones.map((b) => b.textContent)).toEqual(["Gráfico", "Ambos", "Tabla"]);
    expect(botones.map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "true", "false"]);
    expect(host.querySelector('[role="group"]')?.getAttribute("title")).toBe("En este ancho no caben los dos.");
    act(() => botones[2].click());
    expect(elegir).toHaveBeenCalledWith("tabla");
    act(() => root.render(<ControlDeReparto pedido="ambos" alElegir={elegir} motivo="Las cifras ya están en sus celdas." />));
    act(() => host.querySelectorAll("button")[0].click());
    expect(elegir).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain("Las cifras ya están en sus celdas.");
  });
});
