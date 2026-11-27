// @vitest-environment happy-dom
/**
 * La sala del tablero publicado: el gráfico en foco con su hilo, sus fichas y el menú de esfera, con las cifras del
 * paquete. Lo que pediría una cifra nueva se ve apagado con su causa; lo que viaja se ofrece.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { escenaDelPaso } from "../features/dashboard/tablero/escenas/escenaDelPaso";
import { escenasDelRecorrido } from "../features/dashboard/tablero/escenas/entradas";
import { motivoSinOrdenarEnLaEscena } from "../features/dashboard/tablero/escenas/ordenEnVivo";
import { SIN_VIVO, type ContextoEnVivo } from "../features/dashboard/tablero/modelo/consultasEnVivo";
import { tableroVacio } from "../features/dashboard/tablero/modelo/normalizar";
import { pasoNuevo } from "../features/dashboard/tablero/modelo/operacionesDeRecorridos";
import type { Bloque, IndiceDelPaquete, Recorrido, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import { accionesDeLaEsfera, CAUSA_SIN_COMPARACION_FORMA, CAUSA_SIN_MAYOR } from "../features/dashboard/tablero/vista/esfera/accionesDeLaEsfera";
import { abrirHerramientas, cerrarHerramientas, deLaEsfera, herramienta, nombres } from "../features/dashboard/tablero/vista/esfera/pruebaDeLaEsfera";
import { CAUSA_SIN_GRUPOS, modeloDeFichas } from "../features/dashboard/tablero/vista/fichas/modeloDeFichas";
import type { ModeloDelMenu } from "../features/dashboard/tablero/vista/opcion/modeloDelMenu";
import { CAUSA_COMPARAR_PUBLICADO, CAUSA_FILTRO_PUBLICADO, CAUSA_TOTAL_PUBLICADO, crearCatalogo, gruposDelCatalogo, panelesDelCatalogo } from "./catalogoDelPaquete";
import { causaDelPaquete, fichasDelPaquete } from "./fichasDelPaquete";
import { nombreDeEnLaSala, preguntasDelPaquete } from "./preguntasDelPaquete";
import { VisorApp } from "./VisorApp";

const bloque = (id: string, variable: string, titulo: string, col: number): Bloque => ({
  id,
  tipo: "barras",
  posicion: { col, fila: 0, ancho: 6, alto: 6 },
  consulta: { medida: "frecuencia", variables: [variable], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null },
  aspecto: { titulo },
  interaccion: {},
  animacion: {},
});
const edu = bloque("edu", "M3_edu", "Nivel educativo", 0);
const zona = bloque("zona", "M5_district", "Distrito", 6);
const recorrido: Recorrido = {
  id: "r1",
  nombre: "Resumen",
  estilo: "editorial",
  patron: { logo: "ninguno", estudio: false, fecha: false, numero: true, margen: "normal" },
  publicar: true, graficos: [],
  pasos: [
    pasoNuevo("s1", "grafico", { pagina: "p1", foco: "edu", titular: "Nivel educativo de las personas" }),
    pasoNuevo("s2", "grafico", { pagina: "p1", foco: "zona", titular: "Distrito de residencia" }),
    pasoNuevo("s3", "grafico", { pagina: "p1", foco: "edu", titular: "Otra vez el nivel educativo" }),
  ],
};
const tablero: Tablero = {
  ...tableroVacio(),
  identidad: { titulo: "Encuesta de prueba", subtitulo: "", logos: [] },
  cortes: { variables: ["E2_sex"], cruzar_dos: false, formas: {} },
  paginas: [{ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [edu, zona] }],
  recorridos: [recorrido],
};
const RUTAS = ["indice.json", "tablero.json", "datos/p1/todos.json", "datos/p1/E2_sex=1.json", "datos/_recorridos/r1/escena~s3.json"];
const indice: IndiceDelPaquete = {
  schema: "paquete/v1",
  generado: "",
  visor: true,
  resumen: {
    paginas: 1,
    bloques: 2,
    filtros: { variables: ["E2_sex"], cruzar_dos: false },
    estados: 2,
    completos: 2,
    base_insuficiente: 0,
    sin_publicar: 0,
    categorias: [{ variable: "E2_sex", etiqueta: "Sexo de la persona", categorias: [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "2", etiqueta: "Mujer" }] }],
  },
  carpetas: [],
  recursos: [],
  listas: [],
  archivos: RUTAS.map((ruta) => ({ ruta, clase: "json", bytes: 1 })),
  peso_total_bytes: 0,
};
const celdas = (pares: [string, string, number][]) =>
  pares.map(([codigo, etiqueta, valor]) => ({ codigo, etiqueta, segmento_codigo: null, segmento_etiqueta: null, valor, n: Math.round(valor * 100), denominador: 100, estado: "publicable" }));
const resultado = (variable: string, pares: [string, string, number][], corte: { variable: string; codigo: string }[] = []) => ({
  medida: "frecuencia", variables: [variable], cruce: null, corte, ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 100, avisos: [], celdas: celdas(pares),
});
const archivos: Record<string, unknown> = {
  "tablero.json": tablero,
  "indice.json": indice,
  "datos/p1/todos.json": { pagina: "p1", corte: [], resultados: [{ bloque: "edu", resultado: resultado("M3_edu", [["1", "Primaria", 0.3], ["2", "Secundaria", 0.7]]) }, { bloque: "zona", resultado: resultado("M5_district", [["ate", "Ate", 0.55], ["sjl", "San Juan de Lurigancho", 0.45]]) }] },
  // La escena 3 guardó el nivel educativo comparado por sexo: sirve en cualquier escena con el mismo gráfico y el mismo corte.
  "datos/_recorridos/r1/escena~s3.json": {
    recorrido: "r1",
    escena: "s3",
    categorias_de_comparar: [{ comparar: "E2_sex", corte: [], categorias: [{ codigo: "1", etiqueta: "Hombre", n: 40 }, { codigo: "2", etiqueta: "Mujer", n: 60 }] }],
    resultados: [{ bloque: "edu", lado: null, comparar: "E2_sex", via: "cruce", parte: null, corte: [], resultado: { ...resultado("M3_edu", [["1", "Primaria", 0.3], ["2", "Secundaria", 0.7]]), cruce: "E2_sex" } }],
  },
  "datos/p1/E2_sex=1.json": { pagina: "p1", corte: [{ variable: "E2_sex", codigo: "1" }], resultados: [{ bloque: "edu", resultado: resultado("M3_edu", [["1", "Primaria", 0.25], ["2", "Secundaria", 0.75]], [{ variable: "E2_sex", codigo: "1" }]) }] },
};

// --- Lo que se ofrece ----------------------------------------------------------------------------------------------------

describe("fichas y esfera del publicado", () => {
  const catalogo = crearCatalogo(tablero, "r1", indice, {}, []);
  const preguntas = preguntasDelPaquete(tablero, indice, catalogo, { E2_sex: "Sexo de la persona" }, null);
  const ctx: ContextoEnVivo = { tablero, recorrido, activa: null, preguntas, nombreDe: nombreDeEnLaSala(tablero, preguntas, null) };
  const escena = escenasDelRecorrido(tablero, recorrido)[0];
  const opciones = { gruposDe: gruposDelCatalogo(catalogo), panelesPublicados: panelesDelCatalogo(catalogo) };
  const enFoco = (condiciones = SIN_VIVO) => {
    const disposicion = { tipo: "foco", clave: "u~edu" } as const;
    const vista = escenaDelPaso(ctx, escena, { disposicion, condiciones, comparacion: null }, 1);
    const causaDe = causaDelPaquete(ctx, escena, catalogo, opciones, disposicion);
    return fichasDelPaquete(modeloDeFichas({ ctx, escena, vista }), { ctx, escena, vista, causaDe });
  };
  const textos = (m: ModeloDelMenu) => m.grupos.flatMap((g) => g.acciones);

  it("el filtro declarado ofrece la opción cuyo estado viaja y apaga la que no, con su causa", () => {
    const filtro = enFoco().find((f) => f.clave === "filtro");
    expect(filtro?.causa).toBeNull();
    const sexo = textos(filtro?.lista?.() as ModeloDelMenu).find((a) => a.clave === "var:E2_sex");
    const opciones = sexo?.sub?.acciones ?? [];
    expect(opciones.map((o) => [o.texto, o.causa])).toEqual([
      ["Hombre", null],
      ["Mujer", CAUSA_FILTRO_PUBLICADO],
    ]);
  });

  it("comparar por una pregunta que ninguna escena guardó queda apagado con su causa", () => {
    const comparar = enFoco().find((f) => f.clave === "comparar");
    const por = textos(comparar?.lista?.() as ModeloDelMenu);
    expect(por.length).toBeGreaterThan(0);
    expect(por.every((a) => a.causa === CAUSA_COMPARAR_PUBLICADO)).toBe(true);
    expect(comparar?.causa).toBe(CAUSA_COMPARAR_PUBLICADO);
  });

  it("frente al total, con un filtro puesto, no viene en el publicado", () => {
    const total = enFoco({ ...SIN_VIVO, filtro: [{ variable: "E2_sex", codigo: "1" }] }).find((f) => f.clave === "total");
    expect(total?.causa).toBe(CAUSA_TOTAL_PUBLICADO);
  });

  it("al lado trae un gráfico de la página, que viaja con sus cifras", () => {
    const lado = enFoco().find((f) => f.clave === "lado");
    expect(lado?.causa).toBeNull();
    const otros = lado?.lista?.().grupos.find((g) => g.clave === "otros");
    expect(otros?.acciones.map((a) => [a.texto, a.causa])).toEqual([["Distrito", null]]);
  });

  it("un paquete sin índice no ofrece ningún filtro: no se sabe cuáles viajan (F9)", () => {
    const sinIndice = crearCatalogo(tablero, "r1", null, {}, []);
    const disposicion = { tipo: "foco", clave: "u~edu" } as const;
    const causaDe = causaDelPaquete(ctx, escena, sinIndice, opciones, disposicion);
    expect(causaDe({ tipo: "estado", estado: { ...SIN_VIVO, filtro: [{ variable: "E2_sex", codigo: "1" }] }, disposicion })).toBe(CAUSA_FILTRO_PUBLICADO);
    expect(causaDe({ tipo: "estado", estado: SIN_VIVO, disposicion })).toBeNull();
  });

  it("la esfera tiene las mismas cinco herramientas que la app y no ofrece guardar: el publicado no tiene documento", () => {
    const fichas = enFoco();
    const l = accionesDeLaEsfera({ nivel: "foco", fichas, hacer: () => undefined, forma: null, mayor: { causa: CAUSA_SIN_MAYOR }, unSolo: null, escenaCompleta: () => undefined, guardar: null });
    expect(l.map((a) => a.rotulo)).toEqual(["Comparar", "Filtro", "Forma", "Dos gráficos", "Más"]);
    const todas = l.flatMap((a) => [a, ...(a.causa ? [] : (a.sub?.() ?? []))]);
    expect(todas.map((a) => a.rotulo)).not.toContain("Ver como");
    // Guardar es de la app, con su nombre (`vista/piezasDeLaApp.tsx`): aquí no hay herramienta ni texto, tampoco dentro de Más.
    expect(todas.find((a) => a.id === "guardar")).toBeUndefined();
    expect(todas.some((a) => /guardar/i.test(a.rotulo))).toBe(false);
    // Ninguna comparación viaja en este paquete: Comparar queda apagado en su sitio con esa causa.
    expect(l.find((a) => a.id === "comparar")?.causa).toBe(CAUSA_COMPARAR_PUBLICADO);
    // Lo que pediría una cifra nueva va apagado con su causa, dentro de su grupo: frente al total, con un filtro puesto.
    const conFiltro = accionesDeLaEsfera({ nivel: "foco", fichas: enFoco({ ...SIN_VIVO, filtro: [{ variable: "E2_sex", codigo: "1" }] }), hacer: () => undefined, forma: null, mayor: { causa: CAUSA_SIN_MAYOR }, unSolo: null, escenaCompleta: () => undefined, guardar: null });
    // Con el filtro puesto, Filtro, Dos gráficos y Más están encendidos. Comparar queda apagado (solo cabe un filtro y
    // ninguna otra comparación viaja) y Forma, sin comparación ni orden posible, también, cada una con su causa.
    expect(conFiltro.filter((a) => a.causa).map((a) => `${a.id}: ${a.causa}`)).toEqual([`comparar: ${CAUSA_SIN_GRUPOS}`, `forma: ${CAUSA_SIN_COMPARACION_FORMA}`]);
    expect((conFiltro.find((a) => a.id === "otras")?.sub?.() ?? []).find((a) => a.id === "total")?.causa).toBe(CAUSA_TOTAL_PUBLICADO);
    // Ordenar no pide cifras: en el publicado está encendido, dentro de Forma.
    const conOrden = accionesDeLaEsfera({ nivel: "foco", fichas, hacer: () => undefined, forma: null, mayor: { causa: CAUSA_SIN_MAYOR }, unSolo: null, escenaCompleta: () => undefined, guardar: null, causaSinOrdenar: motivoSinOrdenarEnLaEscena({ tablero, preguntas }, { recorrido }, "edu") });
    const ordenar = (conOrden.find((a) => a.id === "forma")?.sub?.() ?? []).find((a) => a.id === "ordenar");
    expect(ordenar?.causa).toBeNull();
  });
});

// --- En la sala -----------------------------------------------------------------------------------------------------------

function servir() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL | string) => {
      const ruta = new URL(String(url)).pathname.replace(/^\/visor\//, "");
      const cuerpo = archivos[ruta];
      // El archivo de una escena llega después de que la sala ya se dibujó: lo que dependa de él tiene que enterarse.
      if (ruta.includes("escena~")) await new Promise((r) => setTimeout(r, 40));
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

const esperar = async (veces = 12) => {
  for (let i = 0; i < veces; i += 1) await act(async () => new Promise((r) => setTimeout(r, 0)));
};
async function presentar(escena: string) {
  servir();
  window.history.replaceState(null, "", `/visor/?pagina=p1&recorrido=r1&escena=${escena}&presentar=1`);
  await act(async () => root.render(<VisorApp base="http://localhost/visor/" />));
  await esperar();
}
const tecla = async (key: string) => {
  await act(async () => void document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));
  await esperar(6);
};
const hilo = () => document.querySelector(".tb-pres-lamina .tb-esc-capa:not(.is-saliendo) .tb-esc-hilo");
const boton = (texto: string) => [...document.querySelectorAll<HTMLButtonElement>(".tb-pres-ctl button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").includes(texto));

describe("la sala del publicado", () => {
  it("pone el gráfico en foco con su hilo, deshace y vuelve al guion; la barra no pregunta ni guarda", async () => {
    await presentar("s1");
    expect(document.querySelector(".tb-pres-cuenta")?.textContent).toBe("1 de 3");
    expect(boton("Atrás")).toBeDefined();
    expect(boton("Preguntar")).toBeUndefined();
    expect(boton("Guardar como escena")).toBeUndefined();
    await tecla("z");
    expect(hilo()).not.toBeNull();
    // Entre el título y el gráfico no hay mandos: están en la esfera, las mismas cinco de la app.
    expect(document.querySelector(".tb-esc-conds, .tb-esc-cond")).toBeNull();
    await abrirHerramientas();
    expect(nombres()).toEqual(["Comparar", "Filtro", "Forma", "Dos gráficos", "Más"]);
    // Más no ofrece guardar, y lo que el paquete no trae está apagado con su causa.
    await deLaEsfera("Más");
    expect(nombres()).toEqual(["Resaltar el mayor", "Frente al total", "Diferencias", "Volver al total", "Escena completa"]);
    expect(herramienta("Diferencias")?.getAttribute("aria-label")).toBe("Diferencias. Las diferencias de una opción no vienen en el tablero publicado.");
    await cerrarHerramientas();
    // Las cifras del foco son las del paquete.
    expect(document.querySelector(".tb-pres .tb-esc-capa:not(.is-saliendo)")?.textContent).toContain("Secundaria");
    await tecla("Backspace");
    expect(hilo()).toBeNull();
    expect(document.querySelector(".tb-pres-cuenta")?.textContent).toBe("1 de 3");
    await tecla("r");
    expect(hilo()).not.toBeNull();
    await tecla("v");
    expect(hilo()).toBeNull();
  });

  it("con los archivos de las escenas ya leídos, ofrece comparar por la pregunta que otra escena guardó", async () => {
    await presentar("s1");
    await tecla("z");
    await act(async () => new Promise((r) => setTimeout(r, 80)));
    await esperar(6);
    await abrirHerramientas();
    const comparar = herramienta("Comparar");
    expect(comparar).toBeDefined();
    expect(comparar?.getAttribute("aria-disabled")).toBeNull();
    await cerrarHerramientas();
  });

  it("va a una escena por su número", async () => {
    await presentar("s1");
    await tecla("3");
    await tecla("Enter");
    expect(document.querySelector(".tb-pres-cuenta")?.textContent).toBe("3 de 3");
    expect(window.location.search).toContain("escena=s3");
  });

  it("los atajos no ofrecen Preguntar", async () => {
    await presentar("s1");
    expect(document.querySelector("#tb-pres-atajos")?.textContent).toContain("Ir a esa escena");
    expect(document.querySelector("#tb-pres-atajos")?.textContent).not.toContain("Preguntar");
  });
});
