// @vitest-environment happy-dom
//
// Lo que vuelve a dibujarse en el lienzo de Diseño con cada cambio (causas C y D de la revisión de fluidez):
// - seleccionar un bloque no vuelve a dibujar el gráfico de ninguno;
// - retitular un bloque vuelve a dibujar solo el suyo;
// - el recuadro de selección se dibuja sin que React vuelva a pintar el lienzo.
import { act, Profiler } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { COMPONENTES } from "../bloques/registro";
import { useSeleccionStore } from "../estado/useSeleccionStore";
import type { BloqueProps, CargaDeBloque } from "../modelo/contratoVista";
import { tableroVacio } from "../modelo/normalizar";
import type { Bloque, Consulta, Pagina, Resultado, Tablero } from "../modelo/tipos";
import { altoDeRejilla, pasosDeRejilla } from "./geometriaLienzo";
import { Lienzo } from "./Lienzo";
import { ANCHO_DEL_LECTOR } from "./zoom/escala";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const dibujos: string[] = [];
// Se pone antes del primer `componenteDe("barras")`: el registro envuelve el componente que encuentra.
COMPONENTES.barras = function GraficoContado({ bloque }: BloqueProps) {
  dibujos.push(bloque.id);
  return <div className="grafico-contado" />;
};

const consulta = (v: string): Consulta => ({ medida: "frecuencia", variables: [v], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null });
const bloque = (i: number): Bloque => ({
  id: `b${i}`, tipo: "barras", posicion: { col: (i % 2) * 6, fila: Math.floor(i / 2) * 4, ancho: 6, alto: 4 }, consulta: consulta(`p${i}`), aspecto: { titulo: `Bloque ${i}` }, interaccion: {}, animacion: {},
});
const BLOQUES = [0, 1, 2, 3].map(bloque);
const pagina = (bloques: Bloque[]): Pagina => ({ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques });
const tablero = (p: Pagina): Tablero => ({ ...tableroVacio(), bases: { predeterminada: "estudiantes", rotulos: {} }, paginas: [p] });
const resultado = { celdas: [], partes: [], avisos: [], base: 10 } as unknown as Resultado;
const CARGAS: Record<string, CargaDeBloque> = Object.fromEntries(BLOQUES.map((b) => [b.id, { estado: "listo", resultado }]));

let root: Root;
let host: HTMLDivElement;
let pintadas = 0;
const montar = (t: Tablero) =>
  act(() =>
    root.render(
      <MemoryRouter>
        <Profiler id="lienzo" onRender={() => { pintadas += 1; }}>
          <Lienzo tablero={t} pagina={t.paginas[0]} cargas={CARGAS} movimientoReducido />
        </Profiler>
      </MemoryRouter>,
    ),
  );

beforeEach(() => {
  useSeleccionStore.getState().reiniciar();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("lo que se vuelve a dibujar en el lienzo", () => {
  it("seleccionar un bloque, y luego otro, no vuelve a dibujar ningún gráfico", () => {
    const t = tablero(pagina(BLOQUES));
    montar(t);
    expect(host.querySelectorAll(".tablero-celda")).toHaveLength(4);
    dibujos.length = 0;
    act(() => useSeleccionStore.getState().seleccionar("b1"));
    act(() => useSeleccionStore.getState().seleccionar("b2"));
    expect(host.querySelector('[data-bloque="b2"]')?.classList.contains("is-seleccionada")).toBe(true);
    expect(host.querySelector('[data-bloque="b1"]')?.classList.contains("is-seleccionada")).toBe(false);
    expect(dibujos).toEqual([]);
  });

  it("retitular o redimensionar un bloque vuelve a dibujar solo ese bloque, y moverlo no dibuja ninguno", () => {
    const t = tablero(pagina(BLOQUES));
    montar(t);
    dibujos.length = 0;
    const retitulado = tablero(pagina([{ ...BLOQUES[0], aspecto: { titulo: "Otro título" } }, ...BLOQUES.slice(1)]));
    montar(retitulado);
    expect(dibujos).toEqual(["b0"]);
    dibujos.length = 0;
    const movido = tablero(pagina([retitulado.paginas[0].bloques[0], ...BLOQUES.slice(1, 3), { ...BLOQUES[3], posicion: { ...BLOQUES[3].posicion, fila: 9 } }]));
    montar(movido);
    // Solo cambió de lugar: su gráfico no se vuelve a dibujar; con otro tamaño, sí.
    expect(dibujos).toEqual([]);
    expect(host.querySelector<HTMLElement>('[data-bloque="b3"]')?.style.gridRow).toContain("10");
    const estirado = tablero(pagina([...movido.paginas[0].bloques.slice(0, 3), { ...movido.paginas[0].bloques[3], posicion: { ...movido.paginas[0].bloques[3].posicion, alto: 8 } }]));
    montar(estirado);
    expect(dibujos).toEqual(["b3"]);
  });

  it("el recuadro de selección se mueve sin volver a pintar el lienzo", () => {
    montar(tablero(pagina(BLOQUES)));
    const area = host.querySelector<HTMLElement>(".tablero-lienzo-area");
    if (!area) throw new Error("sin área del lienzo");
    const puntero = (tipo: string, x: number, y: number) => area.dispatchEvent(new PointerEvent(tipo, { bubbles: true, button: 0, clientX: x, clientY: y, pointerId: 1 }));
    act(() => void puntero("pointerdown", 5, 5));
    dibujos.length = 0;
    pintadas = 0;
    for (let i = 1; i <= 10; i += 1) act(() => void puntero("pointermove", 5 + i * 20, 5 + i * 15));
    const marco = host.querySelector<HTMLElement>(".tablero-marco-seleccion");
    expect(marco).not.toBeNull();
    expect(marco?.hidden).toBe(false);
    expect(marco?.style.width).toBe("200px");
    expect(marco?.style.height).toBe("150px");
    expect(dibujos).toEqual([]);
    // Ningún bloque queda dentro (en la prueba miden cero): la selección no cambia y el lienzo no se repinta.
    expect(pintadas).toBe(0);
    act(() => void puntero("pointerup", 205, 155));
    expect(host.querySelector<HTMLElement>(".tablero-marco-seleccion")?.hidden ?? true).toBe(true);
  });
});

describe("el aire bajo la página del editor", () => {
  it("el área deja espacio libre después de la página, fuera de la hoja y de la rejilla, y lo marca como el área que desplaza", () => {
    montar(tablero(pagina(BLOQUES)));
    const area = host.querySelector<HTMLElement>(".tablero-lienzo-area");
    const aire = host.querySelector<HTMLElement>(".tablero-lienzo-aire");
    const hoja = host.querySelector<HTMLElement>(".tablero-lienzo-hoja");
    expect(area?.hasAttribute("data-desplaza-al-arrastrar")).toBe(true);
    expect(aire?.parentElement).toBe(area);
    expect(hoja?.contains(aire ?? null)).toBe(false);
    expect(aire?.getAttribute("aria-hidden")).toBe("true");
    expect(Number.parseFloat(aire?.style.height ?? "0")).toBeGreaterThanOrEqual(280);
    // La rejilla mide sus 8 filas y la fila libre de siempre: el espacio libre no la alarga.
    const alto = `${altoDeRejilla(9, pasosDeRejilla(ANCHO_DEL_LECTOR))}px`;
    expect(host.querySelector<HTMLElement>(".tablero-lienzo-rejilla")?.style.height).toBe(alto);
  });

  it("una página sin bloques no lleva aire: su vacío ocupa la hoja", () => {
    montar(tablero(pagina([])));
    expect(host.querySelector(".tablero-lienzo-aire")).toBeNull();
  });
});
