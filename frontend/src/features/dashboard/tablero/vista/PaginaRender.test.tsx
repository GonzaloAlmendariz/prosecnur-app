// @vitest-environment happy-dom
/**
 * PaginaRender pinta una página con su rejilla y sus bloques desde las cargas;
 * `useCargasDeOrigen` las pide a un `OrigenDeResultados`.
 */
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bloqueDePrueba, resultadoDePrueba } from "../bloques/pruebaDeBloques";
import type { CargaDeBloque, ColumnasDeRejilla, FiltroActivo, OrigenDeResultados } from "../modelo/contratoVista";
import { tableroVacio } from "../modelo/normalizar";
import type { Bloque, Pagina, ResultadosPorBloque, Tablero } from "../modelo/tipos";
import { PaginaRender, paginaLista, useCargasDeOrigen } from "./PaginaRender";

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

function conPosicion(b: Bloque, col: number, fila: number, ancho: number, alto: number): Bloque {
  return { ...b, posicion: { col, fila, ancho, alto } };
}

const casos = conPosicion(bloqueDePrueba("cifra", { medida: "conteo", variables: [] }, { titulo: "Casos" }, "casos"), 0, 0, 3, 3);
const sexo = conPosicion(bloqueDePrueba("barras", { variables: ["E2_sex"] }, { titulo: "Sexo" }, "sexo"), 3, 0, 9, 4);
const nota = conPosicion({ ...bloqueDePrueba("texto", {}, {}, "nota"), consulta: null }, 0, 4, 12, 2);
const pagina: Pagina = { id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [sexo, casos, nota] };
const tablero: Tablero = { ...tableroVacio(), rotulos: { default: { E2_sex: "Sexo" } }, cortes: { variables: ["E2_sex"], cruzar_dos: false, formas: {} }, paginas: [pagina] };

const rCasos = resultadoDePrueba("conteo", 1283, [["casos", "Casos", 1283, 1283, "publicable", null]]);
const rSexo = resultadoDePrueba("frecuencia", 1283, [
  ["1", "Hombre", 0.4988, 640, "publicable"],
  ["2", "Mujer", 0.4996, 641, "publicable"],
]);

function pintar(cargas: Record<string, CargaDeBloque>, columnas: ColumnasDeRejilla = 12, p: Pagina = pagina) {
  act(() =>
    root.render(
      <PaginaRender tablero={tablero} pagina={p} cargas={cargas} filtro={[]} columnas={columnas} modo="lector" movimientoReducido resaltado={null} />,
    ),
  );
}
const celdas = () => [...host.querySelectorAll<HTMLElement>(".tb-celda")];

describe("PaginaRender", () => {
  it("pinta cada bloque en su lugar de la rejilla, en orden de lectura, con el grupo declarado (C1)", () => {
    pintar({ casos: { estado: "listo", resultado: rCasos }, sexo: { estado: "listo", resultado: rSexo }, nota: { estado: "listo", resultado: null } });
    expect(celdas().map((c) => c.dataset.bloque)).toEqual(["casos", "sexo", "nota"]);
    // La fila cierra: "casos" (3 filas) se estira a las 4 de "sexo", su vecino de fila (`igualarFilas`).
    expect(celdas().map((c) => [c.style.gridColumn, c.style.gridRow])).toEqual([
      ["1 / span 3", "1 / span 4"],
      ["4 / span 9", "1 / span 4"],
      ["1 / span 12", "5 / span 2"],
    ]);
    const rejilla = host.querySelector(".tb-rejilla");
    expect(rejilla?.getAttribute("data-qa-geometry-group")).toBe("pagina-p1");
    expect(rejilla?.getAttribute("data-qa-geometry-contract")).toBe("intrinsic");
    expect(rejilla?.getAttribute("data-qa-geometry-capacity")).toBe("owned");
    expect(host.querySelector(".tb-cifra-num")?.textContent).toBe("1,283");
    // E4: el texto tiene vista; sin texto escrito conserva su marco y dice qué falta.
    expect(celdas()[2].textContent).toContain("Sin texto");
  });

  it("refluye a 6 y a 1 columna", () => {
    pintar({}, 6);
    expect(host.querySelector<HTMLElement>(".tb-rejilla")?.style.getPropertyValue("--tb-columnas")).toBe("6");
    // "casos" queda solo en su fila (el bloque ancho baja a la siguiente): ocupa la fila entera, sin media fila vacía.
    expect(celdas().map((c) => c.style.gridColumn)).toEqual(["1 / span 6", "1 / span 6", "1 / span 6"]);
    pintar({}, 1);
    expect(celdas().map((c) => c.style.gridColumn)).toEqual(["1 / span 1", "1 / span 1", "1 / span 1"]);
  });

  it("un bloque sin carga se dibuja esperando, y la página dice cuándo está lista", () => {
    pintar({ casos: { estado: "listo", resultado: rCasos } });
    expect(host.querySelectorAll("[aria-busy='true']").length).toBe(1);
    expect(paginaLista(pagina, { casos: { estado: "listo", resultado: rCasos } })).toBe(false);
    expect(
      paginaLista(pagina, { casos: { estado: "listo", resultado: rCasos }, sexo: { estado: "error", mensaje: "x" }, nota: { estado: "listo", resultado: null } }),
    ).toBe(true);
  });

  it("una página sin bloques lo dice dentro de su caja (C3)", () => {
    pintar({}, 12, { ...pagina, bloques: [] });
    expect(host.querySelector(".tb-rejilla.is-vacia")?.textContent).toBe("Página sin bloques");
  });
});

describe("useCargasDeOrigen", () => {
  type Pedido = { filtro: FiltroActivo; resolver: (r: ResultadosPorBloque) => void; rechazar: (e: Error) => void; senal?: AbortSignal };
  const pedidos: Pedido[] = [];
  const origen: OrigenDeResultados = {
    resultadosDePagina: (_p, filtro, senal) => new Promise((resolver, rechazar) => pedidos.push({ filtro, resolver, rechazar, senal })),
  };
  let cambiar: (f: FiltroActivo) => void = () => undefined;
  function Prueba() {
    const [filtro, setFiltro] = useState<FiltroActivo>([]);
    cambiar = setFiltro;
    const cargas = useCargasDeOrigen(origen, pagina, filtro);
    return <PaginaRender tablero={tablero} pagina={pagina} cargas={cargas} filtro={filtro} columnas={12} modo="lector" movimientoReducido resaltado={null} />;
  }

  it("espera, pinta, conserva lo anterior mientras llega el filtro nuevo y cancela el pedido viejo", async () => {
    pedidos.length = 0;
    act(() => root.render(<Prueba />));
    expect(host.querySelectorAll("[aria-busy='true']").length).toBe(2);
    await act(async () => pedidos[0].resolver({ casos: rCasos, sexo: rSexo, nota: null }));
    expect(host.querySelector(".tb-cifra-num")?.textContent).toBe("1,283");

    act(() => cambiar([{ variable: "E2_sex", codigo: "1" }]));
    expect(pedidos).toHaveLength(2);
    expect(pedidos[1].filtro).toEqual([{ variable: "E2_sex", codigo: "1" }]);
    // Mientras llega, el bloque no vuelve a la espera.
    expect(host.querySelectorAll("[aria-busy='true']").length).toBe(0);
    expect(host.querySelector(".tb-cifra-num")?.textContent).toBe("1,283");

    act(() => cambiar([{ variable: "E2_sex", codigo: "2" }]));
    expect(pedidos[1].senal?.aborted).toBe(true);
    await act(async () => pedidos[2].rechazar(new Error("El paquete no trae el archivo datos/p1/E2_sex=2.json.")));
    // El error llega a los dos bloques con cifras; el texto no pide nada y no lo muestra.
    expect(host.querySelectorAll("[role='alert']").length).toBe(2);
    expect(host.querySelector("[role='alert']")?.textContent).toContain("datos/p1/E2_sex=2.json");
  });
});
