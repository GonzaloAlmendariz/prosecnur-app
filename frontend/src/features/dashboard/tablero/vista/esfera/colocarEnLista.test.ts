/**
 * D3 de la QA de la sala (2026-11-25): en "Traer un gráfico" y en "Comparar" las herramientas caían sobre el anillo de la
 * dona y los nombres largos sobre la escena. La sala del caso: la dona a la izquierda, su leyenda a la derecha y la esfera
 * abierta entre las dos, como la abre el teclado (`despejado`).
 */
import { describe, expect, it } from "vitest";

import { colocarEnLista, partirNombre, TOPE_DEL_NOMBRE_EN_LISTA } from "./colocarEnLista";
import { colocarSinTapar, esLista, TOPE_DEL_NOMBRE } from "./colocarSinTapar";
import { colocarOAgrupar, type Caja, type EntradaDeLaEsfera, type MedirTexto, type Obstaculo } from "./posicionDeLaEsfera";

const ancho: MedirTexto = (s, t) => s.length * t * 0.56;
const M = { lado: 36, esfera: 32, hueco: 9, letra: 11, maxNombre: 72 };
// La caja de la lámina a 1366x768 y lo que hay en ella (medido en la app con el proyecto de la QA).
const caja: Caja = { x: 88, y: 20, w: 1190, h: 670 };
const dona: Obstaculo[] = [
  { x: 235, y: 222, w: 175, h: 350, tipo: "dato" },
  { x: 410, y: 222, w: 175, h: 350, tipo: "dato" },
];
const leyenda: Obstaculo[] = [
  { x: 745, y: 326, w: 88, h: 26, tipo: "control" },
  { x: 745, y: 385, w: 62, h: 26, tipo: "control" },
  { x: 745, y: 444, w: 60, h: 26, tipo: "control" },
  { x: 1111, y: 326, w: 86, h: 26, tipo: "control" },
  { x: 1111, y: 385, w: 86, h: 26, tipo: "control" },
  { x: 1127, y: 444, w: 70, h: 26, tipo: "control" },
];
const marco: Obstaculo[] = [
  { x: 165, y: 56, w: 112, h: 16, tipo: "control" },
  { x: 165, y: 92, w: 72, h: 32, tipo: "control" },
  { x: 165, y: 158, w: 152, h: 22, tipo: "control" },
  { x: 165, y: 648, w: 114, h: 16, tipo: "control" },
  { x: 1153, y: 648, w: 48, h: 16, tipo: "control" },
];
const obstaculos = [...dona, ...leyenda, ...marco];
const TRAER = [
  "Si está de acuerdo con continuar con la encuesta, por favor, confirmar",
  "Razón principal por la que decide no participar en la encuesta",
  "¿En qué distrito vive actualmente?",
  "¿Cuál es su edad?",
  "¿Cuál es el nivel educativo más alto que ha completado?",
  "¿Cuál describe mejor su situación laboral actual?",
  "Las personas refugiadas suelen huir de su país debido a violencia, conflictos o persecución.",
  "La mayoría de las personas que llegan como refugiadas vienen principalmente por razones económicas.",
].map((rotulo) => ({ rotulo }));
const entrada = (items: readonly { rotulo: string; detalle?: string }[]): EntradaDeLaEsfera => ({ centro: { x: 609, y: 350 }, items, caja, obstaculos, ancho, unAnillo: true, ...M });
const dentro = (a: Caja, b: Caja) => a.x >= b.x - 0.5 && a.y >= b.y - 0.5 && a.x + a.w <= b.x + b.w + 0.5 && a.y + a.h <= b.y + b.h + 0.5;
const seTocan = (a: Caja, b: Caja) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("la esfera no tapa el gráfico", () => {
  it("la del prototipo pone herramientas sobre el anillo de la dona: el defecto", () => {
    const q = colocarOAgrupar(entrada(TRAER));
    if (!q) throw new Error("sin colocación");
    expect(q.puestos.some((p) => dona.some((d) => seTocan(p.c, d)))).toBe(true);
  });

  it("Traer un gráfico: todas se ven, en una o dos líneas, dentro de un panel que no tapa la leyenda ni la esfera", () => {
    const q = colocarSinTapar(entrada(TRAER));
    if (!q || !esLista(q)) throw new Error("sin lista");
    expect(q.visibles).toBe(TRAER.length);
    expect(q.its.every((it) => it.lineas.length <= 2)).toBe(true);
    expect(q.its.some((it) => it.lineas.length === 2)).toBe(true);
    for (const p of q.puestos) expect(dentro(p.u, q.panel)).toBe(true);
    // Del lado que menos tapa: no se abre sobre la dona, y del título, la pregunta y la base no tapa nada.
    for (const o of marco) expect(seTocan(q.panel, o)).toBe(false);
    for (const d of dona) expect(seTocan(q.panel, d)).toBe(false);
    expect(seTocan(q.panel, { x: 609 - 16, y: 350 - 16, w: 32, h: 32 })).toBe(false);
  });

  it("Comparar con siete preguntas: ningún círculo ni nombre fuera del panel cae sobre el anillo", () => {
    const comparar = ["Distrito", "Nivel educativo más alto", "Mensajes negativos sobre personas", ...TRAER.slice(0, 3).map((x) => x.rotulo), "Otra pregunta"].map((rotulo) => ({ rotulo }));
    const q = colocarSinTapar(entrada(comparar));
    if (!q) throw new Error("sin colocación");
    if (esLista(q)) for (const p of q.puestos) expect(dentro(p.u, q.panel)).toBe(true);
    else for (const p of q.puestos) for (const o of obstaculos) expect(seTocan(p.c, o) || seTocan(p.n, o)).toBe(false);
  });

  it("con pocas herramientas y sitio alrededor, también la lista: la misma forma siempre", () => {
    const q = colocarSinTapar({ ...entrada([{ rotulo: "Comparar" }, { rotulo: "Filtro" }]), centro: { x: 900, y: 230 } });
    if (!q || !esLista(q)) throw new Error("sin lista");
    for (const o of marco) expect(seTocan(q.panel, o)).toBe(false);
  });

  it("los nombres alrededor de la esfera tienen tope en una línea; en lista, uno mayor", () => {
    const q = colocarSinTapar(entrada([{ rotulo: "Comparar" }, { rotulo: TRAER[6].rotulo }]));
    if (!q) throw new Error("sin colocación");
    const tope = esLista(q) ? TOPE_DEL_NOMBRE_EN_LISTA : TOPE_DEL_NOMBRE;
    expect(Math.max(...q.its.map((it) => it.w))).toBeLessThanOrEqual(tope + 12);
  });
});

describe("la lista junto a la esfera", () => {
  it("con título, cada fila tan alta como su nombre y su detalle, y el título arriba de la primera", () => {
    const l = colocarEnLista({ ...entrada([{ rotulo: "Comparar" }, { rotulo: "Filtro", detalle: "Sexo: Mujer" }, { rotulo: TRAER[6].rotulo }]), titulo: "Herramientas del gráfico" });
    if (!l) throw new Error("sin lista");
    expect(l.titulo).toBeGreaterThan(0);
    expect(l.altos[1]).toBeGreaterThan(l.altos[0]);
    expect(l.its[2].lineas).toHaveLength(2);
    expect(l.puestos[0].u.y).toBeGreaterThanOrEqual(l.panel.y + l.titulo);
    for (const p of l.puestos) expect(dentro(p.u, l.panel)).toBe(true);
  });

  it("partir un nombre: en líneas que entran, hasta dos", () => {
    const medir = (s: string) => s.length * 7;
    expect(partirNombre("Sexo", medir, 240)).toEqual(["Sexo"]);
    expect(partirNombre("La formación desarrolla la competencia: Tributación.", medir, 240)).toEqual(["La formación desarrolla la", "competencia: Tributación."]);
    expect(partirNombre("una dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce", medir, 70)).toHaveLength(2);
  });

  it("de arriba abajo en el orden de las herramientas, pegada a la esfera y sin taparla", () => {
    const l = colocarEnLista(entrada(TRAER));
    if (!l) throw new Error("sin lista");
    expect(l.puestos.map((p) => p.i)).toEqual(TRAER.map((_x, i) => i));
    const ys = l.puestos.map((p) => p.y);
    expect(ys).toEqual([...ys].sort((a, b) => a - b));
    expect(seTocan(l.panel, { x: 609 - 16, y: 350 - 16, w: 32, h: 32 })).toBe(false);
    // Pegada: el borde del panel, a no más de 40 px del centro de la esfera (su radio y el aire).
    const dx = Math.max(l.panel.x - 609, 0, 609 - (l.panel.x + l.panel.w));
    const dy = Math.max(l.panel.y - 350, 0, 350 - (l.panel.y + l.panel.h));
    expect(Math.hypot(dx, dy)).toBeLessThanOrEqual(40);
  });

  it("en una sala baja, las primeras y Más; si el panel no cabe, nada", () => {
    const baja = { ...entrada(TRAER), caja: { x: 0, y: 0, w: 900, h: 200 }, centro: { x: 450, y: 100 }, obstaculos: [] };
    const l = colocarEnLista(baja);
    if (!l) throw new Error("sin lista");
    expect(l.visibles).toBeLessThan(TRAER.length);
    expect(l.its[l.its.length - 1].lineas).toEqual(["Más"]);
    expect(colocarEnLista({ ...baja, caja: { x: 0, y: 0, w: 120, h: 200 }, centro: { x: 60, y: 100 } })).toBeNull();
  });
});
