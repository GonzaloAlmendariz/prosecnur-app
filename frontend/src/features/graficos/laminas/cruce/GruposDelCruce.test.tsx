// @vitest-environment happy-dom
// Ítem 7 de la oleada I2: los grupos del cruce con su n exacto, «pocos casos» bajo 30 y, si el gráfico admite excluir
// grupos, una casilla para quitarlos y volver a ponerlos. Sin una barra por grupo, nada.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DetalleCifras, PedidoCifrasDetalleLote } from "../../../../api/graficosCifras";
import { detalle, fila } from "../cifrasInspector/fixturaDetalle.test-utils";

const lote = vi.hoisted(() => vi.fn());
vi.mock("../../../../api/graficosCifras", async (original) => ({ ...(await original<object>()), apiGraficosCifrasDetalleLote: lote }));
// R7-16: la lista ORIGINAL de la pregunta numera Selva como 2; el recodificado que agrupa el render la renumera. Si el
// componente leyera esta lista, mandaría «2» y excluiría otro grupo.
vi.mock("../useCategoriasGrafico", () => ({ useCategoriasGrafico: () => ({ fase: "lista", reintentar: () => undefined, datos: { categorias: [
  { codigo: "1", etiqueta: "Lima", n: 300, pct: 0, residual: false }, { codigo: "2", etiqueta: "Selva", n: 12, pct: 0, residual: false },
] } }) }));

import { olvidarDetalles } from "../cifrasInspector/cacheDetalle";
import { ESPERA_DETALLE_MS } from "../cifrasInspector/useDetalleCifras";
import { GruposDelCruce } from "./GruposDelCruce";
import { conExcluidos, gruposDe, gruposExcluidos } from "./modeloGrupos";

const CATS = [{ clave: "Sí", valor: 60 }, { clave: "No", valor: 40 }];
const POR_GRUPO = detalle(CATS, { forma: "escala", filas: [fila("Total", CATS, { esTotal: true }, 312), fila("Lima", CATS, {}, 300), fila("Selva", CATS, {}, 12)] });
let respuesta: DetalleCifras | null = POR_GRUPO;

let host: HTMLDivElement;
let root: Root;
const cambios: string[][] = [];
const pintar = (conExcluir: boolean, excluir_grupos?: string[]) => act(() => root.render(
  <GruposDelCruce graficador="p_barras_apiladas" scope="active" args={{ var: "p1", cruces: "region", excluir_grupos }}
    onExcluir={conExcluir ? (lista) => { cambios.push(lista); } : undefined} />,
));
const esperar = async () => {
  await act(async () => { vi.advanceTimersByTime(ESPERA_DETALLE_MS); });
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
};

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  olvidarDetalles();
  respuesta = POR_GRUPO;
  cambios.length = 0;
  lote.mockReset();
  lote.mockImplementation(async (p: PedidoCifrasDetalleLote) => Object.fromEntries(p.laminas.map((l) => [l.id, {
    cifras: { tipo: "", cifras: [], avisos: [] }, error: null, detalle: respuesta,
  }])));
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });

describe("grupos del cruce", () => {
  const interruptores = () => [...host.querySelectorAll<HTMLButtonElement>('[role="switch"]')];
  it("cada grupo con sus casos; el de pocos casos, marcado; apagar su interruptor lo excluye por su rótulo", async () => {
    pintar(true);
    await esperar();
    expect(interruptores().map((e) => e.textContent)).toEqual(["Lima300 casos", "SelvaPocos casos12 casos"]);
    expect(interruptores().map((e) => e.getAttribute("aria-checked"))).toEqual(["true", "true"]);
    act(() => { interruptores()[1].click(); });
    // R7-16: el rótulo del grupo que se ve, no el código de la lista original.
    expect(cambios).toEqual([["Selva"]]);
  });
  it("R7-16: con un recodificado que renumera, se manda el rótulo mostrado y se suma sin partir por comas", async () => {
    respuesta = detalle(CATS, { forma: "escala", filas: [fila("Total", CATS, { esTotal: true }, 312), fila("1", CATS, { rotulo: "Lima" }, 300), fila("7", CATS, { rotulo: "Selva, Amazonía" }, 12)] });
    pintar(true, ["Costa"]);
    await esperar();
    act(() => { interruptores().find((e) => e.textContent?.startsWith("Selva"))!.click(); });
    expect(cambios).toEqual([["Costa", "Selva, Amazonía"]]);
    expect(gruposExcluidos("Selva, Amazonía")).toEqual(["Selva, Amazonía"]);
  });
  it("un grupo excluido sigue en la lista con su interruptor apagado, y encenderlo lo devuelve", async () => {
    pintar(true, ["Costa"]);
    await esperar();
    const costa = interruptores().find((e) => e.textContent === "Costa")!;
    expect(costa.getAttribute("aria-checked")).toBe("false");
    expect(host.textContent).toContain("2 de 3");
    act(() => { costa.click(); });
    expect(cambios).toEqual([[]]);
  });
  it("al excluirlo conserva su lugar y sus casos; un plan antiguo guarda el código", () => {
    const g = (clave: string, n: number) => ({ clave, rotulo: `Grupo ${clave}`, n, pocos: false });
    const vistos = [g("1", 50), g("2", 40), g("3", 60)];
    const lista = conExcluidos([vistos[0], vistos[2]], ["2"], vistos);
    expect(lista.map((x) => [x.rotulo, x.n, x.excluido])).toEqual([["Grupo 1", 50, false], ["Grupo 2", 40, true], ["Grupo 3", 60, false]]);
  });
  it("sin Excluir grupos en el gráfico, la lista solo informa", async () => {
    pintar(false);
    await esperar();
    expect(interruptores()).toEqual([]);
    expect(host.textContent).toContain("Pocos casos");
  });
  it("sin detalle o con una sola barra, nada", async () => {
    respuesta = null;
    pintar(true);
    await esperar();
    expect(host.querySelector('[data-qa="grupos-cruce"]')).toBeNull();
    expect(gruposDe(detalle(CATS))).toEqual([]);
  });
});
