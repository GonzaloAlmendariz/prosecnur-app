// @vitest-environment happy-dom
/**
 * Archivo HTML único del tablero (enmienda del ADR 0151, 2026-11-24; contrato, 2.5 y 4.3): el visor lee los datos
 * de los bloques `<script type="application/json" data-ruta>` del documento y las imágenes de los bloques
 * `data-recurso`, sin `fetch` ni `<script src>`, y sigue dibujando aunque el navegador no deje reescribir la
 * dirección de un documento abierto desde el disco.
 */
import { createElement } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { tableroVacio } from "../features/dashboard/tablero/modelo/normalizar";
import type { IndiceDelPaquete, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import { ArchivoAusente, imagenesDelPaquete, lectorDelPaquete, lectorIncrustado, recursosIncrustados } from "./origenPaquete";
import { direccionSinConsulta, VisorApp } from "./VisorApp";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

/** Escribe el bloque como el motor: el JSON con cada `<` cambiado por su secuencia de escape unicode. */
function bloque(atributo: "data-ruta" | "data-recurso", ruta: string, valor: unknown): HTMLScriptElement {
  const s = document.createElement("script");
  s.type = "application/json";
  s.setAttribute(atributo, ruta);
  s.textContent = JSON.stringify(valor).replace(/</g, "\\u003c");
  document.body.appendChild(s);
  return s;
}

const indice = (recursos: IndiceDelPaquete["recursos"]): IndiceDelPaquete => ({
  schema: "paquete/v1",
  generado: "",
  visor: true,
  resumen: { paginas: 1, bloques: 1, filtros: { variables: [], cruzar_dos: false }, estados: 1, completos: 1, base_insuficiente: 0, sin_publicar: 0, categorias: [] },
  carpetas: ["recursos"],
  recursos,
  listas: [],
  archivos: [],
  peso_total_bytes: 0,
});

afterEach(() => {
  for (const s of document.querySelectorAll('script[type="application/json"]')) s.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("lector del archivo HTML único", () => {
  it("lee el JSON del bloque de su ruta", async () => {
    bloque("data-ruta", "datos/p1/E2_sex=1.json", { pagina: "p1", corte: [{ variable: "E2_sex", codigo: "1" }] });
    bloque("data-ruta", "datos/p1/todos.json", { pagina: "p1", corte: [] });
    const leer = lectorIncrustado(document);
    expect(await leer("datos/p1/E2_sex=1.json")).toEqual({ pagina: "p1", corte: [{ variable: "E2_sex", codigo: "1" }] });
    expect(await leer("datos/p1/todos.json")).toEqual({ pagina: "p1", corte: [] });
  });

  it("devuelve < donde el bloque traía la secuencia de escape, y un título que intenta cerrar el bloque llega entero", async () => {
    const titulo = "</script><script>window.__x=1</script><!-- 3 < 5";
    const s = bloque("data-ruta", "tablero.json", { titulo });
    expect(s.textContent).not.toContain("<");
    expect(s.textContent).toContain("\\u003c/script>");
    expect(await lectorIncrustado(document)("tablero.json")).toEqual({ titulo });
  });

  it("una ruta sin bloque es un archivo ausente, como un 404", async () => {
    bloque("data-ruta", "tablero.json", {});
    await expect(lectorIncrustado(document)("recursos/geo.json")).rejects.toBeInstanceOf(ArchivoAusente);
  });

  it("con bloques y el documento servido por http no llama a fetch ni agrega un <script src>", async () => {
    const fetchFalso = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchFalso);
    bloque("data-ruta", "tablero.json", { titulo: "Encuesta" });
    const leer = lectorDelPaquete("http://localhost/tablero/");
    expect(await leer("tablero.json")).toEqual({ titulo: "Encuesta" });
    await expect(leer("datos/p1/todos.json")).rejects.toBeInstanceOf(ArchivoAusente);
    expect(fetchFalso).not.toHaveBeenCalled();
    expect(document.querySelector("script[src]")).toBeNull();
  });

  it("sin bloques sigue leyendo por fetch, como la carpeta servida", async () => {
    const fetchFalso = vi.fn(async () => new Response(JSON.stringify({ titulo: "Servido" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchFalso);
    expect(await lectorDelPaquete("http://localhost/tablero/")("tablero.json")).toEqual({ titulo: "Servido" });
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });
});

describe("imágenes del archivo HTML único", () => {
  const conLogo = indice([
    { id: "8f0c", archivo: "recursos/8f0c.png", tipo: "png", ext: "png", ancho: 120, alto: 40 },
    { id: "a1b2", archivo: "recursos/a1b2.jpg", tipo: "jpg", ext: "jpg", ancho: 120, alto: 40 },
    { id: "geo", archivo: "recursos/geo.json", tipo: "geo", ext: "json", ancho: null, alto: null },
  ]);

  it("cada imagen es el data URI de su bloque; la que no trae bloque no se dibuja", () => {
    bloque("data-ruta", "tablero.json", {});
    bloque("data-recurso", "recursos/8f0c.png", PNG);
    expect(imagenesDelPaquete(conLogo, recursosIncrustados(document))).toEqual({ "8f0c": PNG });
  });

  it("sin bloques las imágenes van por su ruta, como en la carpeta o el zip", () => {
    expect(recursosIncrustados(document)).toBeNull();
    expect(imagenesDelPaquete(conLogo, recursosIncrustados(document))).toEqual({ "8f0c": "recursos/8f0c.png", a1b2: "recursos/a1b2.jpg" });
  });
});

describe("visor del archivo HTML único con la dirección bloqueada", () => {
  const tablero: Tablero = {
    ...tableroVacio(),
    identidad: { titulo: "Encuesta de prueba", subtitulo: "", logos: [{ id: "8f0c", alt: "Logo del estudio" }] },
    cortes: { variables: [], cruzar_dos: false, formas: {} },
    paginas: [{ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [] }],
  };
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

  it("si replaceState lanza, el visor dibuja igual el tablero y su logo incrustado, sin pedir nada", async () => {
    const fetchFalso = vi.fn(async () => new Response("", { status: 404 }));
    vi.stubGlobal("fetch", fetchFalso);
    bloque("data-ruta", "tablero.json", tablero);
    bloque("data-ruta", "indice.json", indice([{ id: "8f0c", archivo: "recursos/8f0c.png", tipo: "png", ext: "png", ancho: 120, alto: 40 }]));
    bloque("data-ruta", "datos/p1/todos.json", { pagina: "p1", corte: [], resultados: [] });
    bloque("data-recurso", "recursos/8f0c.png", PNG);
    const replaceState = vi.spyOn(window.history, "replaceState").mockImplementation(() => {
      throw new DOMException("No se puede cambiar la dirección de un documento abierto desde el disco.", "SecurityError");
    });
    await act(async () => root.render(createElement(VisorApp, { base: "file:///Users/equipo/tablero.html" })));
    for (let i = 0; i < 10; i += 1) await act(async () => new Promise((r) => setTimeout(r, 0)));
    expect(replaceState).toHaveBeenCalled();
    expect(host.querySelector("h1")?.textContent).toBe("Encuesta de prueba");
    expect(host.querySelector(".visor-pagina")).not.toBeNull();
    expect(host.querySelector(".tb-env-logos img")?.getAttribute("src")).toBe(PNG);
    expect(host.querySelector('[role="alert"]')).toBeNull();
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});

describe("enlace de una vista guardada desde el disco", () => {
  it("se arma desde la dirección del archivo, no desde el origen, que abierto desde el disco vale null", () => {
    expect(direccionSinConsulta("file:///Users/equipo/tablero.html?pagina=p1&filtro=E2_sex:1#x")).toBe("file:///Users/equipo/tablero.html");
    expect(direccionSinConsulta("https://resultados.ejemplo.dev/t/?pagina=p1")).toBe("https://resultados.ejemplo.dev/t/");
  });
});
