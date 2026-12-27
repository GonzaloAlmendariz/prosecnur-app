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
  it("en papel cada fila crece con su contenido; en pantalla mide lo declarado", () => {
    const plantilla = (altoDelContenido: boolean) => {
      act(() =>
        root.render(
          <PaginaRender tablero={tablero} pagina={pagina} cargas={{}} filtro={[]} columnas={12} modo="lector" movimientoReducido resaltado={null} altoDelContenido={altoDelContenido} />,
        ),
      );
      return host.querySelector<HTMLElement>(".tb-rejilla")!.style.gridTemplateRows;
    };
    expect(plantilla(false)).toBe("");
    expect(plantilla(true)).toBe(Array(6).fill("minmax(var(--tb-fila), auto)").join(" "));
    // Solo la nota ocupa las 12 columnas: la hoja de impresión le conserva todo el ancho.
    expect(celdas().filter((c) => c.dataset.entera !== undefined).map((c) => c.dataset.bloque)).toEqual(["nota"]);
  });

  it("pinta cada bloque en su lugar de la rejilla, en orden de lectura, con el grupo declarado (C1)", () => {
    pintar({ casos: { estado: "listo", resultado: rCasos }, sexo: { estado: "listo", resultado: rSexo }, nota: { estado: "listo", resultado: null } });
    expect(celdas().map((c) => c.dataset.bloque)).toEqual(["casos", "sexo", "nota"]);
    // En 12 columnas cada bloque mide lo que declara en Diseño: "casos" (3 filas) no se estira a las 4 de "sexo", su
    // vecino de fila (enmienda del 2026-11-26 al ADR 0151: ningún bloque estira la fila de su vecino).
    expect(celdas().map((c) => [c.style.gridColumn, c.style.gridRow])).toEqual([
      ["1 / span 3", "1 / span 3"],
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

describe("el bloque reparte el alto real de su celda (B4)", () => {
  it("si la fila creció sobre lo declarado, la celda pasa su alto medido y el bloque lo prefiere al declarado", () => {
    // happy-dom no calcula geometría: la celda de "sexo" mide 320 px, más que sus 4 filas (180 px); "casos", lo declarado
    // (3 filas, 132 px). Con las filas fijas no debería pasar; si pasa, el bloque reparte el alto que tiene.
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      get(this: HTMLElement) {
        return this.dataset.bloque === "sexo" ? 320 : this.dataset.bloque === "casos" ? 132 : 0;
      },
    });
    try {
      pintar({ casos: { estado: "listo", resultado: rCasos }, sexo: { estado: "listo", resultado: rSexo }, nota: { estado: "listo", resultado: null } });
      const porId = Object.fromEntries(celdas().map((c) => [c.dataset.bloque, c.style.getPropertyValue("--tb-alto-celda")]));
      expect(porId).toEqual({ casos: "", sexo: "320px", nota: "" });
      const marco = celdas()[1].querySelector<HTMLElement>(".tb-bloque");
      expect(marco?.style.getPropertyValue("--tb-alto-px")).toBe("var(--tb-alto-celda, 180px)");
    } finally {
      if (original) Object.defineProperty(HTMLElement.prototype, "offsetHeight", original);
    }
  });

  it("en 12 columnas cada bloque guarda el ancho y el alto de Diseño", () => {
    const sola = conPosicion(bloqueDePrueba("cifra", { medida: "conteo", variables: [] }, { titulo: "Casos" }, "casos"), 0, 0, 4, 2);
    const abajo = conPosicion(bloqueDePrueba("barras", { variables: ["E2_sex"] }, { titulo: "Sexo" }, "sexo"), 0, 2, 6, 4);
    pintar({}, 12, { ...pagina, bloques: [sola, abajo] });
    expect(celdas().map((c) => [c.style.gridColumn, c.style.gridRow])).toEqual([["1 / span 4", "1 / span 2"], ["1 / span 6", "3 / span 4"]]);
  });

  it("un Distrito de 6 por 7 junto a una Vivienda de 6 por 6 que empieza una fila antes: ninguno estira al otro", () => {
    const vivienda = conPosicion(bloqueDePrueba("barras", { variables: ["E2_sex"] }, { titulo: "Vivienda" }, "vivienda"), 6, 9, 6, 6);
    const distrito = conPosicion(bloqueDePrueba("barras", { variables: ["E2_sex"] }, { titulo: "Distrito" }, "distrito"), 0, 10, 6, 7);
    pintar({}, 12, { ...pagina, bloques: [vivienda, distrito] });
    expect(Object.fromEntries(celdas().map((c) => [c.dataset.bloque, c.style.gridRow]))).toEqual({ vivienda: "10 / span 6", distrito: "11 / span 7" });
    // Al refluir a 6 columnas (ventana angosta) tampoco: cada uno conserva su alto.
    pintar({}, 6, { ...pagina, bloques: [vivienda, distrito] });
    expect(celdas().map((c) => c.style.gridRow.split(" / ")[1])).toEqual(["span 6", "span 7"]);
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

describe("PaginaRender al comparar", () => {
  it("un bloque que no se compara se queda simple, sin nota de sin comparar", async () => {
    const { CeldaQueCompara } = await import("./CeldaQueCompara");
    const { planDeComparar } = await import("./compararEnLaPagina");
    const plan = planDeComparar(tablero, pagina, "E2_sex", []);
    act(() =>
      root.render(
        <PaginaRender
          tablero={tablero}
          pagina={pagina}
          cargas={{ casos: { estado: "listo", resultado: rCasos }, sexo: { estado: "listo", resultado: rSexo }, nota: { estado: "listo", resultado: null } }}
          filtro={[]}
          columnas={12}
          modo="lector"
          movimientoReducido
          resaltado={null}
          comparacion={{ plan, cargas: {}, rotulo: (v) => v, Celda: CeldaQueCompara }}
        />,
      ),
    );
    expect(plan.bloques.casos?.estado).toBe("queda");
    const celdaCasos = host.querySelector<HTMLElement>('[data-bloque="casos"]');
    expect(celdaCasos).not.toBeNull();
    expect(celdaCasos?.textContent ?? "").not.toContain("Sin comparar");
    expect(host.querySelector(".tb-cmp-senal, [data-sin-comparar]")).toBeNull();
  });
});
