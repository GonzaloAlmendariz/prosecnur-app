// @vitest-environment happy-dom
/**
 * Recorridos en el visor publicado (E7): la entrada, la lectura por láminas, la presentación con teclado, la
 * dirección y los dos estados que no pueden romperse (paquete sin recorridos y lámina con un bloque ausente).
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
  pasos: [
    pasoNuevo("s1", "portada", { titular: "Portada del estudio" }),
    pasoNuevo("s2", "grafico", { pagina: "p1", foco: "barras_1", titular: "Sexo de las personas", nota: NOTA }),
    pasoNuevo("s3", "grafico", { pagina: "p1", foco: "bloque_borrado", titular: "Lámina con bloque ausente" }),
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

function servir(tablero: Tablero) {
  const archivos: Record<string, unknown> = { "tablero.json": tablero, "datos/p1/todos.json": todos };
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

  it("la entrada dice el nombre y las láminas; abre la lectura y vuelve al tablero", async () => {
    servir(tableroCon([recorrido]));
    await abrir();
    const entrada = boton("Resumen ejecutivo");
    expect(entrada?.textContent).toContain("3 láminas");
    await act(async () => entrada?.click());
    expect(document.querySelectorAll(".tb-lectura-rec-item")).toHaveLength(3);
    expect(window.location.search).toContain("recorrido=r1");
    expect(window.location.search).toContain("lamina=s1");
    expect(document.querySelector(".visor-pagina")).toBeNull();
    await act(async () => boton("Volver al tablero")?.click());
    expect(document.querySelector(".visor-pagina")).not.toBeNull();
    expect(window.location.search).not.toContain("recorrido=");
  });

  it("una lámina que cita un bloque que el paquete no trae lo dice con su causa, y las demás se dibujan", async () => {
    servir(tableroCon([recorrido]));
    await abrir("?pagina=p1&recorrido=r1&lamina=s3");
    const items = document.querySelectorAll(".tb-lectura-rec-item");
    expect(items[2].textContent).toContain("Bloque no publicado");
    expect(items[2].textContent).toContain("el paquete del tablero no trae");
    expect(items[1].textContent).toContain("Mujer");
  });

  it("presenta con teclado desde la lámina del enlace, sin la nota del expositor, y Esc vuelve a la lectura", async () => {
    servir(tableroCon([recorrido]));
    await abrir("?pagina=p1&recorrido=r1&lamina=s2&presentar=1");
    expect(document.querySelector(".tb-pres")).not.toBeNull();
    expect(document.querySelector(".tb-pres-cuenta")?.textContent).toBe("2 de 3");
    expect(boton("Vista del expositor")).toBeUndefined();
    expect(document.body.textContent).not.toContain(NOTA);
    await tecla("ArrowRight");
    expect(document.querySelector(".tb-pres-cuenta")?.textContent).toBe("3 de 3");
    expect(window.location.search).toContain("lamina=s3");
    await tecla("ArrowLeft");
    expect(window.location.search).toContain("lamina=s2");
    await tecla("Escape");
    expect(document.querySelector(".tb-pres")).toBeNull();
    expect(window.location.search).toContain("lamina=s2");
    expect(window.location.search).not.toContain("presentar=");
    expect(document.querySelectorAll(".tb-lectura-rec-item")).toHaveLength(3);
  });
});
