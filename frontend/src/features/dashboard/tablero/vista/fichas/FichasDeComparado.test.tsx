// @vitest-environment happy-dom
/**
 * Las fichas de "Ver como" sobre un gráfico comparado (tanda 7): la de la forma abre la lista con las apagadas y su causa
 * a la vista, elegir pide la forma y cierra devolviendo el foco a la ficha; la de los grupos marca y desmarca sin
 * cerrarse. Las dos son botones enteros con su nombre accesible.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ofertaDelComparado } from "../../escenas/BloqueDeEscena";
import { formaEnLaApp, LUGARES } from "../../escenas/formaComparada";
import { FichasDeComparado, RepartoDeComparado } from "./FichasDeComparado";
import { ContextoDeFormas, type FormasEnVivo } from "./formasEnVivo";
import type { EleccionDeForma, OfertaDeForma } from "./modeloDeForma";

const BARRIOS = Array.from({ length: 16 }, (_x, i) => ({ codigo: String(i + 1), etiqueta: `Barrio ${i + 1}`, base: 160 - i * 7 }));
const oferta = (o: Partial<OfertaDeForma> = {}): OfertaDeForma => ({
  clave: "u~b1",
  variable: "BARRIO",
  contexto: { tipo: "barras", g: 12, k: 5, w: LUGARES.foco.w, h: LUGARES.foco.h, letras: BARRIOS.slice(0, 12).map((b) => b.etiqueta.length), palabra: 6 },
  dibujada: "calor",
  porPartes: false,
  grupos: BARRIOS,
  vistos: BARRIOS.slice(0, 12).map((b) => b.codigo),
  ...o,
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  host.className = "tb-esc-marco";
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function pintar(o: OfertaDeForma, elegir: (clave: string, e: EleccionDeForma | null) => void, elecciones: Record<string, EleccionDeForma> = {}) {
  const valor: FormasEnVivo = { elecciones, elegir, ofertas: { [o.clave]: o }, informar: () => undefined, foco: [o.clave] };
  act(() =>
    root.render(
      <ContextoDeFormas.Provider value={valor}>
        <div className="tb-esc-conds">
          <FichasDeComparado clave={o.clave} />
        </div>
      </ContextoDeFormas.Provider>,
    ),
  );
}
const ficha = (k: string) => host.querySelector<HTMLButtonElement>(`[data-ficha="${k}"]`);
const items = () => [...host.querySelectorAll<HTMLButtonElement>(".tb-ficha-menu .tb-ficha-item")];

describe("fichas de Ver como", () => {
  it("las dos fichas son botones con su nombre: la forma que se ve y '12 de 16 grupos'", () => {
    pintar(oferta(), vi.fn());
    expect(ficha("forma")?.tagName).toBe("BUTTON");
    expect(ficha("forma")?.getAttribute("aria-label")).toBe("Mapa de calor");
    expect(ficha("forma")?.getAttribute("aria-haspopup")).toBe("menu");
    expect(ficha("grupos")?.getAttribute("aria-label")).toBe("12 de 16 grupos");
    expect(ficha("grupos")?.hasAttribute("data-llena")).toBe(true);
  });

  it("la lista de formas: apagadas con su causa a la vista; elegir pide la forma, cierra y devuelve el foco", () => {
    const elegir = vi.fn();
    pintar(oferta(), elegir);
    act(() => ficha("forma")?.click());
    expect(ficha("forma")?.getAttribute("aria-expanded")).toBe("true");
    const l = items();
    expect(l.map((b) => b.querySelector(".tb-menu-txt")?.textContent)).toEqual(["Barras pegadas", "Puntos", "Barras apiladas", "Mapa de calor", "Tabla"]);
    expect(l[0].getAttribute("aria-disabled")).toBe("true");
    expect(l[0].textContent).toContain("Hasta 4 grupos.");
    expect(l[3].getAttribute("aria-checked")).toBe("true");
    expect(l[3].textContent).toContain("Automática");
    // Una apagada no hace nada.
    act(() => l[0].click());
    expect(elegir).not.toHaveBeenCalled();
    act(() => l[4].click());
    expect(elegir).toHaveBeenCalledWith("u~b1", { variable: "BARRIO", forma: "tabla", grupos: null });
    expect(host.querySelector(".tb-ficha-menu")).toBeNull();
    expect(document.activeElement).toBe(ficha("forma"));
  });

  it("teclado: flechas recorren, Esc cierra y vuelve a la ficha; la flecha abajo en la ficha la abre", () => {
    pintar(oferta(), vi.fn());
    act(() => ficha("forma")?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })));
    const menu = host.querySelector<HTMLElement>(".tb-ficha-menu");
    expect(menu?.getAttribute("role")).toBe("menu");
    const tecla = (key: string) => act(() => (document.activeElement ?? menu)?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
    const antes = document.activeElement;
    tecla("ArrowDown");
    expect(document.activeElement).not.toBe(antes);
    tecla("Escape");
    expect(host.querySelector(".tb-ficha-menu")).toBeNull();
    expect(document.activeElement).toBe(ficha("forma"));
  });

  it("grupos: casillas en el orden del cuestionario; marcar no cierra el menú; el tope y el mínimo se dicen", () => {
    const elegir = vi.fn();
    pintar(oferta(), elegir);
    act(() => ficha("grupos")?.click());
    const l = items();
    expect(l).toHaveLength(16);
    expect(l[0].getAttribute("role")).toBe("menuitemcheckbox");
    expect(l[12].getAttribute("aria-disabled")).toBe("true");
    expect(l[12].textContent).toContain("Hasta 12 grupos.");
    act(() => l[0].click());
    expect(elegir).toHaveBeenCalledWith("u~b1", { variable: "BARRIO", forma: null, grupos: ["2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"] });
    expect(host.querySelector(".tb-ficha-menu")).not.toBeNull();
  });

  it("el gráfico comparado ofrece su forma, sus grupos y los que se ven; con respaldo o partido por otra pregunta, nada", () => {
    const decision = formaEnLaApp({ tipo: "barras", g: 2, k: 5, w: 1136, h: 464 });
    const datos = { todos: [{ codigo: "1", etiqueta: "Mujer", base: 655 }, { codigo: "2", etiqueta: "Hombre", base: 628 }, { codigo: "3", etiqueta: "Otro", base: 0 }], grupos: [{ codigo: "1", etiqueta: "Mujer", base: 655, chica: false }, { codigo: "2", etiqueta: "Hombre", base: 628, chica: false }] };
    const entrada = { clave: "u~b1", vista: { consulta: { cruce: "SEXO" } } } as unknown as Parameters<typeof ofertaDelComparado>[0];
    const o = ofertaDelComparado(entrada, decision, "pegadas", { datos: { filas: [], sinCasos: [], fuera: 0, conCasos: 2, total: null, ...datos } }, null);
    expect(o).toMatchObject({ clave: "u~b1", variable: "SEXO", dibujada: "pegadas", porPartes: false, vistos: ["1", "2"] });
    expect(o?.grupos.map((g) => g.base)).toEqual([655, 628, 0]);
    expect(ofertaDelComparado(entrada, { ...decision, respaldo: true }, "pegadas", null, null)).toBeNull();
    expect(ofertaDelComparado({ ...entrada, sustituida: { antes: "A", ahora: "B" } }, decision, "sustitucion", null, null)).toBeNull();
  });

  it("con una sola forma posible no hay ficha de la forma; fuera del escenario en vivo, ninguna", () => {
    pintar(oferta({ contexto: { tipo: "fila", g: 2, k: 3, w: 1136, h: 464, items: 3 }, dibujada: "tabla", porPartes: true }), vi.fn());
    expect(ficha("forma")).toBeNull();
    act(() => root.render(<FichasDeComparado clave="u~b1" />));
    expect(ficha("grupos")).toBeNull();
  });

  it("el reparto va en tres pasos con el pedido marcado; donde no hay tabla al lado, apagado con su causa", () => {
    const elegir = vi.fn();
    const pintarReparto = (o: OfertaDeForma) => {
      const valor: FormasEnVivo = { elecciones: {}, elegir: vi.fn(), ofertas: { [o.clave]: o }, informar: () => undefined, foco: [o.clave], reparto: { pedido: "tabla", elegir } };
      act(() => root.render(<ContextoDeFormas.Provider value={valor}><RepartoDeComparado clave={o.clave} /></ContextoDeFormas.Provider>));
    };
    pintarReparto(oferta({ dibujada: "puntos", grupos: BARRIOS.slice(0, 2), vistos: ["1", "2"] }));
    const pasos = [...host.querySelectorAll<HTMLButtonElement>(".tb-reparto-paso")];
    expect(pasos.map((b) => [b.textContent, b.getAttribute("aria-pressed")])).toEqual([
      ["Gráfico", "false"],
      ["Ambos", "false"],
      ["Tabla", "true"],
    ]);
    act(() => pasos[1].click());
    expect(elegir).toHaveBeenCalledWith("ambos");
    pintarReparto(oferta());
    expect(host.querySelector(".tb-reparto-seg")?.getAttribute("title")).toBe("Las cifras ya están en sus celdas.");
    expect(host.querySelector(".tb-reparto-paso")?.getAttribute("aria-disabled")).toBe("true");
  });
});
