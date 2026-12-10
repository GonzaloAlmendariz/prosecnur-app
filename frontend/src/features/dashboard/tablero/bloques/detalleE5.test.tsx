// @vitest-environment happy-dom
/**
 * Lector de E5 en los bloques: detalle del puntero al pasar o enfocar una
 * marca (enlazado con `aria-describedby`, fuera de la imagen exportada), marcas
 * atenuadas cuando la categoría resaltada es de la misma pregunta, Enter o
 * Espacio igual que el clic, acciones del bloque y la ficha del resaltado
 * después del rótulo "Filtros".
 */
import { act, type JSX } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BloqueProps, CargaDeBloque, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import type { Bloque, Resultado } from "../modelo/tipos";
import { BarraFiltros } from "../vista/BarraFiltros";
import { Barras } from "./Barras";
import { posicionDelDetalle } from "./detalleDelBloque";
import { Dona } from "./Dona";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";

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

const ctx = (extra: Partial<ContextoDeBloque> = {}): ContextoDeBloque => ({ ...contextoDePrueba(), ...extra });
const pintar = (C: (p: BloqueProps) => JSX.Element, b: Bloque, r: Resultado, contexto: ContextoDeBloque, resaltado: Resaltado = null, alResaltar?: (r: Resaltado) => void) =>
  act(() => root.render(<C bloque={b} carga={{ estado: "listo", resultado: r } as CargaDeBloque} contexto={contexto} resaltado={resaltado} alResaltar={alResaltar} />));
const entrar = (el: Element) => act(() => void el.dispatchEvent(new PointerEvent("pointerover", { bubbles: true })));

const b = bloqueDePrueba("barras", { variables: ["P1"] }, { titulo: "Dónde lo vio" });
const r = resultadoDePrueba("frecuencia", 560, [
  ["1", "Televisión", 0.6, 336, "publicable"],
  ["2", "Internet", 0.3, 168, "publicable"],
  ["3", "Radio", 0.1, 56, "publicable"],
]);
// Modo aviso sin `mostrar_casos`: el motor no manda los casos de cada opción.
const sinCasos = resultadoDePrueba("frecuencia", 560, [
  ["1", "Televisión", 0.6, null, "publicable"],
  ["2", "Internet", 0.4, null, "publicable"],
]);

describe("detalle del puntero en un bloque del lector", () => {
  it("al pasar el puntero aparece el detalle con la cifra y la base, sin casos si el documento no los muestra", () => {
    pintar(Barras, b, r, ctx());
    expect(host.querySelector(".tb-detalle")).toBeNull();
    entrar(host.querySelectorAll(".tb-barra")[1]);
    const d = host.querySelector(".tb-detalle");
    expect(d?.getAttribute("role")).toBe("tooltip");
    expect(d?.querySelector(".tb-detalle-tit")?.textContent).toBe("Internet");
    expect(d?.querySelector(".tb-detalle-cifra strong")?.textContent).toBe(`30.0${E}%`);
    expect(d?.querySelector(".tb-detalle-cifra span")).toBeNull();
    expect(d?.textContent).toContain("560 casos");
    // El detalle vive en el marco del bloque, fuera del cuerpo: la imagen exportada lo deja fuera por su clase.
    expect(d?.parentElement?.classList.contains("tb-bloque")).toBe(true);
    act(() => void host.querySelectorAll(".tb-barra")[1].dispatchEvent(new PointerEvent("pointerout", { bubbles: true })));
    expect(host.querySelector(".tb-detalle")).toBeNull();
  });

  it("con mostrar_casos y la celda con sus casos, el detalle los suma; sin n, no los inventa", () => {
    pintar(Barras, b, r, ctx({ mostrarCasos: true }));
    entrar(host.querySelectorAll(".tb-barra")[0]);
    expect(host.querySelector(".tb-detalle-cifra span")?.textContent).toBe("336 casos");
    pintar(Barras, b, sinCasos, ctx({ mostrarCasos: true }));
    entrar(host.querySelectorAll(".tb-barra")[0]);
    expect(host.querySelector(".tb-detalle-cifra span")).toBeNull();
  });

  it("en el editor no hay detalle", () => {
    pintar(Barras, b, r, ctx({ modo: "editor" }));
    entrar(host.querySelectorAll(".tb-barra")[0]);
    expect(host.querySelector(".tb-detalle")).toBeNull();
  });

  it("enfocar una barra la resalta y enlaza el detalle; Enter hace lo mismo que el clic", () => {
    const alResaltar = vi.fn();
    pintar(Barras, b, r, ctx(), null, alResaltar);
    const fila = host.querySelectorAll<HTMLElement>(".tb-barra")[2];
    expect(fila.tabIndex).toBe(0);
    act(() => fila.focus());
    // La marca dice su categoría y, de segundo, su celda (la opción pulsada en Presentar lee de ella su cifra).
    expect(alResaltar.mock.lastCall?.[0]).toEqual({ variable: "P1", codigo: "3" });
    expect(alResaltar.mock.lastCall?.[1]).toMatchObject({ codigo: "3" });
    const id = host.querySelector(".tb-detalle")?.id;
    expect(id).toBeTruthy();
    expect(fila.getAttribute("aria-describedby")).toBe(id);
    const clic = vi.fn();
    fila.addEventListener("click", clic);
    act(() => void fila.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(clic).toHaveBeenCalledTimes(1);
    act(() => void fila.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true })));
    expect(clic).toHaveBeenCalledTimes(2);
  });

  it("la posición se voltea si el detalle no cabe a la derecha o abajo", () => {
    const bloque = { left: 0, top: 0, width: 400, height: 300 };
    expect(posicionDelDetalle(bloque, { x: 20, y: 20 })).toEqual({ x: 34, y: 34 });
    const volteada = posicionDelDetalle(bloque, { x: 380, y: 280 });
    expect(volteada.x).toBeLessThan(380);
    expect(volteada.y).toBeLessThan(280);
  });
});

describe("resaltado de una categoría", () => {
  it("atenúa las otras barras de la misma pregunta, no solo con el puntero", () => {
    pintar(Barras, b, r, ctx(), { variable: "P1", codigo: "2" });
    const filas = [...host.querySelectorAll(".tb-barra")];
    expect(filas.map((f) => f.classList.contains("is-atenuado"))).toEqual([true, false, true]);
    expect(filas[1].classList.contains("is-resaltado")).toBe(true);
    // Una categoría de otra pregunta no atenúa nada.
    pintar(Barras, b, r, ctx(), { variable: "E2_sex", codigo: "2" });
    expect(host.querySelectorAll(".tb-barra.is-atenuado")).toHaveLength(0);
  });

  it("en la dona, la leyenda también se atenúa y cada opción se enfoca", () => {
    const dona = bloqueDePrueba("dona", { variables: ["P1"] }, { titulo: "Dónde lo vio" });
    pintar(Dona, dona, r, ctx(), { variable: "P1", codigo: "1" });
    const ley = [...host.querySelectorAll<HTMLElement>(".tb-dona-ley > li")];
    expect(ley.map((l) => l.classList.contains("is-atenuado"))).toEqual([false, true, true]);
    expect(ley[0].tabIndex).toBe(0);
  });
});

describe("acciones del bloque", () => {
  it("en el lector, con quien entregue la imagen, el bloque ofrece Imagen del bloque; en el editor, nada", () => {
    pintar(Barras, b, r, ctx({ entregarImagen: () => undefined }));
    const acciones = host.querySelector(".tb-bloque-acciones");
    expect(acciones?.getAttribute("data-exportar")).toBe("no");
    expect(acciones?.querySelector("button[aria-label='Imagen del bloque']")).not.toBeNull();
    pintar(Barras, b, r, ctx({ modo: "editor", entregarImagen: () => undefined }));
    expect(host.querySelector(".tb-bloque-acciones")).toBeNull();
  });
});

describe("ficha del resaltado en la barra de filtros", () => {
  it("va al final de la barra, después de los filtros: aparece sin moverlos", () => {
    act(() =>
      root.render(
        <BarraFiltros
          filtros={[{ variable: "E2_sex", rotulo: "Sexo", forma: "segmentado", categorias: [{ codigo: "1", etiqueta: "Hombre" }] }]}
          activo={[]}
          cruzarDos={false}
          alCambiar={() => undefined}
          resaltado={<span className="ficha-de-prueba">Resaltado: Distrito, Ate</span>}
        />,
      ),
    );
    const hijos = [...(host.querySelector(".tb-filtros")?.children ?? [])].map((h) => h.className);
    expect(hijos.indexOf("tb-filtros-ampliar")).toBe(0);
    expect(hijos[1]).toBe("tb-filtros-fila");
    expect(hijos[hijos.length - 1]).toBe("ficha-de-prueba");
    expect(host.querySelector(".tb-filtros")?.classList.contains("con-resaltado")).toBe(true);
  });
});
