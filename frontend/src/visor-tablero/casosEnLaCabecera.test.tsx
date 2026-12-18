// @vitest-environment happy-dom
/**
 * Casos con el filtro en la cabecera del visor (QA desde el disco, 2026-11-24, defecto 1, C5): la cifra no depende
 * de qué bloques tenga la página abierta. En una página sin bloque de conteo se lee el conteo del mismo estado de
 * otra página de la misma base que el paquete trae; si ninguna lo trae, la cabecera dice el filtro sin cifra y no
 * afirma "en el estudio". El paquete es de mentira y se sirve con un `fetch` falso.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { tableroVacio } from "../features/dashboard/tablero/modelo/normalizar";
import type { Bloque, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import { VisorApp } from "./VisorApp";

const consulta = (medida: "conteo" | "frecuencia", variables: string[]) => ({ medida, variables, cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null });
const bloque = (id: string, tipo: string, c: ReturnType<typeof consulta>, fila = 0): Bloque =>
  ({ id, tipo, posicion: { col: 0, fila, ancho: 6, alto: 6 }, consulta: c, aspecto: { titulo: id }, interaccion: {}, animacion: {} }) as Bloque;

const tablero: Tablero = {
  ...tableroVacio(),
  identidad: { titulo: "Encuesta de prueba", subtitulo: "", logos: [] },
  cortes: { variables: ["E2_sex"], cruzar_dos: false, formas: {} },
  paginas: [
    { id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [bloque("casos", "cifra", consulta("conteo", [])), bloque("sexo", "barras", consulta("frecuencia", ["E2_sex"]), 6)] },
    { id: "p2", nombre: "Territorio", icono: "", base_datos: null, filtro: null, bloques: [bloque("edad", "barras", consulta("frecuencia", ["M2_edad"]))] },
  ],
};

const celda = (codigo: string, etiqueta: string, valor: number) => ({ codigo, etiqueta, segmento_codigo: null, segmento_etiqueta: null, valor, n: null, denominador: null, estado: "publicable" });
const resultado = (medida: string, variables: string[], corte: { variable: string; codigo: string }[], base: number, celdas: ReturnType<typeof celda>[]) => ({
  medida, variables, cruce: null, corte, ponderado: false, escala: medida === "conteo" ? "conteo" : "proporcion", orden_filas: "cuestionario",
  proporciones_suman_uno: medida === "conteo" ? null : true, base, avisos: [], celdas,
});
const estado = (pagina: string, corte: { variable: string; codigo: string }[], casos: number) => ({
  pagina,
  corte,
  resultados:
    pagina === "p1"
      ? [
          { bloque: "casos", resultado: resultado("conteo", [], corte, casos, [celda("casos", "Casos", casos)]) },
          { bloque: "sexo", resultado: resultado("frecuencia", ["E2_sex"], corte, casos, [celda("1", "Hombre", 0.4), celda("2", "Mujer", 0.6)]) },
        ]
      : [{ bloque: "edad", resultado: resultado("frecuencia", ["M2_edad"], corte, casos, [celda("1", "Joven", 0.5), celda("2", "Adulto", 0.5)]) }],
});
const mujer = [{ variable: "E2_sex", codigo: "2" }];
const hombre = [{ variable: "E2_sex", codigo: "1" }];

function servir(sinConteoDeHombre = false, casosPorEstado: unknown = undefined, campo: unknown = undefined) {
  const archivos: Record<string, unknown> = {
    "tablero.json": tablero,
    "datos/p1/todos.json": estado("p1", [], 1283),
    "datos/p1/E2_sex=2.json": estado("p1", mujer, 641),
    "datos/p2/todos.json": estado("p2", [], 1283),
    "datos/p2/E2_sex=2.json": estado("p2", mujer, 641),
    "datos/p2/E2_sex=1.json": estado("p2", hombre, 640),
    ...(sinConteoDeHombre ? {} : { "datos/p1/E2_sex=1.json": estado("p1", hombre, 640) }),
  };
  archivos["indice.json"] = {
    schema: "paquete/v1",
    generado: "",
    visor: true,
    resumen: {
      paginas: 2, bloques: 3, filtros: { variables: ["E2_sex"], cruzar_dos: false }, estados: 3, completos: 3, base_insuficiente: 0, sin_publicar: 0, casos: 1283,
      ...(casosPorEstado === undefined ? {} : { casos_por_estado: casosPorEstado }),
      ...(campo === undefined ? {} : { campo }),
      categorias: [{ variable: "E2_sex", etiqueta: "Sexo", categorias: [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "2", etiqueta: "Mujer" }] }],
    },
    carpetas: [],
    recursos: [],
    listas: [],
    archivos: Object.keys(archivos).filter((r) => r.startsWith("datos/")).map((ruta) => ({ ruta, clase: "datos", bytes: 10 })),
    peso_total_bytes: 0,
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL | string) => {
      // El visor pide la ruta codificada (`E2_sex%3D2.json`).
      const ruta = decodeURIComponent(new URL(String(url)).pathname).replace(/^\/visor\//, "");
      const cuerpo = archivos[ruta];
      return cuerpo === undefined ? new Response("", { status: 404 }) : new Response(JSON.stringify(cuerpo), { status: 200 });
    }),
  );
}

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
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/visor/");
});

async function abrir(busqueda: string) {
  window.history.replaceState(null, "", `/visor/${busqueda}`);
  await act(async () => root.render(<VisorApp base="http://localhost/visor/" />));
  for (let i = 0; i < 12; i += 1) await act(async () => new Promise((r) => setTimeout(r, 0)));
}
const cabecera = () => document.querySelector(".tb-env-casos")?.textContent ?? "";

describe("casos con el filtro en la cabecera del visor", () => {
  it("en la página con bloque de conteo, los casos del filtro salen de ese bloque", async () => {
    servir();
    await abrir("?pagina=p1&filtro=E2_sex:2");
    expect(cabecera()).toBe("1,283 casos en el estudio, 641 casos con el filtro");
  });

  it("en una página sin bloque de conteo, salen del mismo estado de otra página de la misma base", async () => {
    servir();
    await abrir("?pagina=p2&filtro=E2_sex:2");
    expect(cabecera()).toBe("1,283 casos en el estudio, 641 casos con el filtro");
  });

  it("si ninguna página del paquete trae el conteo de ese filtro, dice el filtro sin cifra y no afirma el estudio", async () => {
    servir(true);
    await abrir("?pagina=p2&filtro=E2_sex:1");
    expect(cabecera()).toBe("Filtro: Sexo, Hombre");
    expect(cabecera()).not.toContain("en el estudio");
  });

  it("sin filtro, la cabecera no repite los casos del estudio (van en la ficha técnica y al pie de cada gráfico)", async () => {
    servir();
    await abrir("?pagina=p2");
    expect(document.querySelector(".tb-env-casos")).toBeNull();
  });
});

describe("casos con el filtro desde el índice (`casos_por_estado`, motor del 2026-11-24)", () => {
  it("una página sin bloque de conteo dice los casos del filtro aunque ninguna otra página los traiga", async () => {
    // Sin el índice, este mismo paquete decía "Filtro: Sexo, Hombre" (caso de arriba): ahora la cifra sale del motor.
    servir(true, [
      { estado: "todos.json", corte: [], casos: 1283 },
      { estado: "E2_sex=1.json", corte: [{ variable: "E2_sex", codigo: "1" }], casos: 640 },
    ]);
    await abrir("?pagina=p2&filtro=E2_sex:1");
    expect(cabecera()).toBe("1,283 casos en el estudio, 640 casos con el filtro");
  });

  it("un estado que el índice publica sin cifra dice el filtro, sin pedir prestado otro número", async () => {
    servir(false, [
      { estado: "todos.json", corte: [], casos: 1283 },
      { estado: "E2_sex=2.json", corte: [{ variable: "E2_sex", codigo: "2" }], casos: null },
    ]);
    await abrir("?pagina=p2&filtro=E2_sex:2");
    expect(cabecera()).toBe("Filtro: Sexo, Mujer");
  });
});

describe("periodo de campo junto a los casos (`resumen.campo`)", () => {
  const campoEnCabecera = () => document.querySelector(".tb-env-campo")?.textContent ?? null;

  it("con la ventana declarada, la cabecera dice el campo (sin filtro, sin los casos del estudio)", async () => {
    servir(false, undefined, { inicio: "2026-11-03", fin: "2026-11-21" });
    await abrir("?pagina=p2");
    expect(cabecera()).toBe("");
    expect(campoEnCabecera()).toBe("Campo: 3 al 21 de noviembre de 2026");
    expect(document.querySelector(".tb-env-meta")?.contains(document.querySelector(".tb-env-campo"))).toBe(true);
  });

  it("sin la clave en el índice, la cabecera no dice nada del campo", async () => {
    servir();
    await abrir("?pagina=p2");
    expect(campoEnCabecera()).toBeNull();
    expect(document.querySelector(".tb-env-meta")?.textContent ?? "").not.toContain("Campo");
  });
});
