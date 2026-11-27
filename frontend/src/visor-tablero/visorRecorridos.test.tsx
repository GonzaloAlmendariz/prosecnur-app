// @vitest-environment happy-dom
/**
 * Recorridos en el visor publicado (E7): la entrada, la lectura por escenas, la presentación con teclado, la
 * dirección y los dos estados que no pueden romperse (paquete sin recorridos y escena con un bloque ausente).
 * El paquete es de mentira y se sirve con un `fetch` falso, como lo leería el visor servido.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { tableroVacio } from "../features/dashboard/tablero/modelo/normalizar";
import { pasoNuevo } from "../features/dashboard/tablero/modelo/operacionesDeRecorridos";
import type { Bloque, Recorrido, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import { VisorApp } from "./VisorApp";

const NOTA = "Nota privada del expositor";
const barras: Bloque = {
  id: "barras_1",
  tipo: "barras",
  posicion: { col: 0, fila: 0, ancho: 6, alto: 6 },
  consulta: { medida: "frecuencia", variables: ["E2_sex"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null },
  aspecto: { titulo: "Sexo" },
  interaccion: {},
  animacion: {},
};
const recorrido: Recorrido = {
  id: "r1",
  nombre: "Resumen ejecutivo",
  estilo: "editorial",
  patron: { logo: "ninguno", estudio: false, fecha: false, numero: true, margen: "normal" },
  publicar: true, graficos: [],
  pasos: [
    pasoNuevo("s1", "portada", { titular: "Portada del estudio" }),
    pasoNuevo("s2", "grafico", { pagina: "p1", foco: "barras_1", titular: "Sexo de las personas", nota: NOTA }),
    pasoNuevo("s3", "grafico", { pagina: "p1", foco: "bloque_borrado", titular: "Escena con bloque ausente" }),
  ],
};
const tableroCon = (recorridos: Recorrido[]): Tablero => ({
  ...tableroVacio(),
  identidad: { titulo: "Encuesta de prueba", subtitulo: "", logos: [] },
  cortes: { variables: [], cruzar_dos: false, formas: {} },
  paginas: [{ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [barras] }],
  recorridos,
});
const todos = {
  pagina: "p1",
  corte: [],
  resultados: [
    {
      bloque: "barras_1",
      resultado: {
        medida: "frecuencia",
        variables: ["E2_sex"],
        cruce: null,
        corte: [],
        ponderado: false,
        escala: "proporcion",
        orden_filas: "cuestionario",
        proporciones_suman_uno: true,
        base: 100,
        avisos: [],
        celdas: [
          { codigo: "1", etiqueta: "Hombre", segmento_codigo: null, segmento_etiqueta: null, valor: 0.4, n: 40, denominador: 100, estado: "publicable" },
          { codigo: "2", etiqueta: "Mujer", segmento_codigo: null, segmento_etiqueta: null, valor: 0.6, n: 60, denominador: 100, estado: "publicable" },
        ],
      },
    },
  ],
};

const fichaJson = {
  resultado: {
    medida: "ficha", variables: [], cruce: null, corte: [], ponderado: false, escala: "ficha", orden_filas: "consulta",
    proporciones_suman_uno: null, base: 1283, avisos: [], celdas: [],
    ficha: { casos: 1283, base: "b1", base_datos: "b1", ponderado: false, tipo: "Encuesta presencial", faltan: ["campo", "universo"] },
  },
};
const indiceCon = (extra: Record<string, unknown>, resumen: Record<string, unknown> = {}) => ({
  schema: "paquete/v1",
  generado: "",
  visor: true,
  resumen: { paginas: 1, bloques: 1, filtros: { variables: ["E2_sex"], cruzar_dos: false }, estados: 3, completos: 3, base_insuficiente: 0, sin_publicar: 0, categorias: [], ...resumen },
  carpetas: [],
  recursos: [],
  listas: [],
  archivos: [],
  peso_total_bytes: 0,
  ...extra,
});

function servir(tablero: Tablero, mas: Record<string, unknown> = {}) {
  const archivos: Record<string, unknown> = { "tablero.json": tablero, "datos/p1/todos.json": todos, ...mas };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL | string) => {
      const ruta = new URL(String(url)).pathname.replace(/^\/visor\//, "");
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

async function abrir(busqueda = "") {
  window.history.replaceState(null, "", `/visor/${busqueda}`);
  await act(async () => root.render(<VisorApp base="http://localhost/visor/" />));
  for (let i = 0; i < 10; i += 1) await act(async () => new Promise((r) => setTimeout(r, 0)));
}
const boton = (texto: string) => [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").includes(texto));
const tecla = (key: string) => act(() => void document.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));

describe("recorridos en el visor publicado", () => {
  it("un paquete sin recorridos no muestra la entrada ni un texto de vacío", async () => {
    servir(tableroCon([]));
    await abrir();
    expect(document.querySelector(".visor-pagina")).not.toBeNull();
    expect(document.querySelector('nav[aria-label="Recorridos"]')).toBeNull();
    expect(document.body.textContent).not.toMatch(/recorrido/i);
  });

  it("la entrada dice el nombre y las escenas; abre la lectura y vuelve al tablero", async () => {
    servir(tableroCon([recorrido]));
    await abrir();
    const entrada = boton("Resumen ejecutivo");
    expect(entrada?.textContent).toContain("3 escenas");
    await act(async () => entrada?.click());
    expect(document.querySelectorAll(".tb-lectura-rec-item")).toHaveLength(3);
    expect(window.location.search).toContain("recorrido=r1");
    expect(window.location.search).toContain("escena=s1");
    expect(document.querySelector(".visor-pagina")).toBeNull();
    await act(async () => boton("Volver al tablero")?.click());
    expect(document.querySelector(".visor-pagina")).not.toBeNull();
    expect(window.location.search).not.toContain("recorrido=");
  });

  it("una escena que cita un bloque que el paquete no trae lo dice con su causa, y las demás se dibujan", async () => {
    servir(tableroCon([recorrido]));
    await abrir("?pagina=p1&recorrido=r1&escena=s3");
    // La lectura abre en la escena del enlace: el escenario fijo la dibuja.
    const escenario = document.querySelector(".tb-leer-fijo .tb-esc-marco");
    expect(escenario?.getAttribute("data-escena")).toBe("s3");
    expect(escenario?.textContent).toContain("Bloque no publicado");
    expect(escenario?.textContent).toContain("el paquete del tablero no trae");
    // Las demás escenas siguen en la lectura con su texto (el escenario las dibuja al llegar a ellas).
    expect(document.querySelectorAll(".tb-lectura-rec-item")[1].textContent).toContain("Sexo de las personas");
  });

  it("un enlace guardado con lamina= abre esa escena y la dirección pasa a escena=", async () => {
    servir(tableroCon([recorrido]));
    await abrir("?pagina=p1&recorrido=r1&lamina=s3");
    expect(document.querySelector(".tb-leer-fijo .tb-esc-marco")?.getAttribute("data-escena")).toBe("s3");
    expect(window.location.search).toContain("escena=s3");
    expect(window.location.search).not.toContain("lamina=");
  });

  it("presenta con teclado desde la escena del enlace, sin la nota del expositor, y Esc vuelve a la lectura", async () => {
    servir(tableroCon([recorrido]));
    await abrir("?pagina=p1&recorrido=r1&escena=s2&presentar=1");
    expect(document.querySelector(".tb-pres")).not.toBeNull();
    expect(document.querySelector(".tb-pres-cuenta")?.textContent).toBe("2 de 3");
    expect(boton("Vista del expositor")).toBeUndefined();
    expect(document.body.textContent).not.toContain(NOTA);
    // La escena a la vista se dibuja con sus cifras del paquete.
    expect(document.querySelector(".tb-pres .tb-esc-marco")?.textContent).toContain("Mujer");
    await tecla("ArrowRight");
    expect(document.querySelector(".tb-pres-cuenta")?.textContent).toBe("3 de 3");
    expect(window.location.search).toContain("escena=s3");
    await tecla("ArrowLeft");
    expect(window.location.search).toContain("escena=s2");
    await tecla("Escape");
    expect(document.querySelector(".tb-pres")).toBeNull();
    expect(window.location.search).toContain("escena=s2");
    expect(window.location.search).not.toContain("presentar=");
    expect(document.querySelectorAll(".tb-lectura-rec-item")).toHaveLength(3);
  });
});

describe("ficha técnica y casos del estudio que publica el paquete (contrato E3, sección 16)", () => {
  const conCierre: Recorrido = { ...recorrido, pasos: [pasoNuevo("s1", "portada", { titular: "Portada" }), pasoNuevo("s9", "cierre", { titular: "Ficha del estudio" })] };
  const AVISO_VIEJO = "no trae la ficha técnica";

  it("el cierre lee ficha.json aunque ninguna página tenga un bloque Ficha técnica", async () => {
    servir(tableroCon([conCierre]), { "indice.json": indiceCon({ ficha: "ficha.json" }, { casos: 1283 }), "ficha.json": fichaJson });
    await abrir("?pagina=p1&recorrido=r1&escena=s9");
    const cierre = document.querySelector(".tb-leer-fijo .tb-esc-marco");
    expect(cierre?.getAttribute("data-escena")).toBe("s9");
    expect(cierre?.textContent).toContain("Encuesta presencial");
    expect(document.body.textContent).not.toContain(AVISO_VIEJO);
  });

  it("un paquete anterior, sin indice.ficha ni bloque Ficha técnica, conserva su aviso", async () => {
    servir(tableroCon([conCierre]), { "indice.json": indiceCon({}) });
    await abrir("?pagina=p1&recorrido=r1&escena=s9");
    expect(document.querySelector(".tb-leer-fijo .tb-esc-marco")?.textContent).toContain(AVISO_VIEJO);
  });

  it("al abrir directo un enlace con filtro, sin bloque de conteo en ninguna página, la cabecera dice el filtro y no el total del estudio", async () => {
    // Antes decía "1,283 casos en el estudio" con el filtro puesto (QA desde el disco, 2026-11-24, defecto 1). Que los
    // casos del estudio salgan del índice sin bloque de conteo lo prueba `casosEnLaCabecera.test.tsx`, sin filtro.
    const t: Tablero = { ...tableroCon([]), cortes: { variables: ["E2_sex"], cruzar_dos: false, formas: {} } };
    servir(t, { "indice.json": indiceCon({ ficha: null }, { casos: 1283, casos_por_base: null }), "datos/p1/E2_sex=1.json": { ...todos, corte: [{ variable: "E2_sex", codigo: "1" }] } });
    await abrir("?pagina=p1&filtro=E2_sex:1");
    expect(document.querySelector(".tb-env-casos")?.textContent).toBe("Filtro: Sexo");
  });
});
