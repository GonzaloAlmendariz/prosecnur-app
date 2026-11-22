/**
 * Plantillas de Empezar (etapa E4): qué tarjetas se ven, qué dice cada una y cómo se
 * dibuja su miniatura. Qué plantillas aplican al estudio lo dice el motor
 * (`GET .../plantillas`, `apiTableroPlantillas`); el catálogo de aquí solo pone nombre
 * e icono. Una plantilla que el motor no lista no se ve: no hay tarjetas deshabilitadas.
 *
 * Puro: lo prueba `plantillasDeEmpezar.test.ts`.
 */

import type { ClavePlantilla } from "../../../../api/dashboardTablero";
import type { Bloque, Pagina, Tablero, TipoBloque } from "../modelo/tipos";
import { TABLERO_COLUMNAS } from "../modelo/tipos";

export type IconoDePlantilla = "panorama" | "preguntas" | "comparaciones" | "perfil" | "blanco";

export type PlantillaDelCatalogo = {
  clave: string;
  nombre: string;
  icono: IconoDePlantilla;
  /** `false` en la plantilla en blanco: no aporta páginas al armado automático. */
  conContenido: boolean;
};

/** Las cinco plantillas del diseño (`22-v18-maq-hab-empezar-acreditacion`), en su orden. */
export const CATALOGO_DE_PLANTILLAS: readonly PlantillaDelCatalogo[] = [
  { clave: "panorama", nombre: "Panorama", icono: "panorama", conContenido: true },
  { clave: "preguntas", nombre: "Preguntas", icono: "preguntas", conContenido: true },
  { clave: "comparaciones", nombre: "Comparaciones", icono: "comparaciones", conContenido: true },
  { clave: "perfil", nombre: "Perfil de la muestra", icono: "perfil", conContenido: true },
  { clave: "blanco", nombre: "En blanco", icono: "blanco", conContenido: false },
];

export type PlantillaDisponible = Omit<PlantillaDelCatalogo, "clave"> & { clave: ClavePlantilla };

function esClaveDelMotor(clave: string, disponibles: readonly string[]): clave is ClavePlantilla {
  return disponibles.includes(clave);
}

/** Las plantillas del catálogo que el motor arma, en el orden del catálogo. */
export function plantillasDisponibles(disponibles: readonly string[]): PlantillaDisponible[] {
  return CATALOGO_DE_PLANTILLAS.flatMap((p) => (esClaveDelMotor(p.clave, disponibles) ? [{ ...p, clave: p.clave }] : []));
}

/**
 * Plantillas con contenido que entran en "Armar automáticamente". Con menos de dos, el
 * armado automático sería la misma plantilla repetida y no se ofrece: devuelve `[]`.
 */
export function plantillasParaArmar(disponibles: readonly string[]): ClavePlantilla[] {
  const claves = plantillasDisponibles(disponibles).filter((p) => p.conContenido).map((p) => p.clave);
  return claves.length >= 2 ? claves : [];
}

export type ResumenDelArmado = { paginas: number; bloques: number };

export function resumenDelArmado(documento: Tablero): ResumenDelArmado {
  return {
    paginas: documento.paginas.length,
    bloques: documento.paginas.reduce((total, p) => total + p.bloques.length, 0),
  };
}

export function textoDelResumen({ paginas, bloques }: ResumenDelArmado): string {
  const p = `${paginas} ${paginas === 1 ? "página" : "páginas"}`;
  if (bloques === 0) return `${p}, sin bloques`;
  return `${p}, ${bloques} ${bloques === 1 ? "bloque" : "bloques"}`;
}

/** Figura con que la miniatura dibuja un bloque: un esquema fiel al tipo, sin cifras. */
export type FiguraDeMiniatura = "cifra" | "barras" | "tabla" | "texto" | "circulo" | "lineas" | "imagen" | "filtro";

const FIGURA: Record<TipoBloque, FiguraDeMiniatura> = {
  cifra: "cifra",
  fila_cifras: "cifra",
  barras: "barras",
  multiple: "barras",
  escala: "barras",
  ranking: "barras",
  comparar: "barras",
  cruce: "tabla",
  mapa_calor: "tabla",
  tabla: "tabla",
  ficha_tecnica: "tabla",
  texto: "texto",
  hallazgo: "texto",
  radar: "circulo",
  dona: "circulo",
  lineas: "lineas",
  areas: "lineas",
  dispersion: "lineas",
  imagen: "imagen",
  mapa_cobertura: "imagen",
  mapa_resultado: "imagen",
  corte: "filtro",
};

export type BloqueDeMiniatura = {
  id: string;
  figura: FiguraDeMiniatura;
  /** Posición y tamaño en porcentaje del ancho y del alto de la página. */
  x: number;
  y: number;
  ancho: number;
  alto: number;
};

export type EsquemaDePagina = { filas: number; bloques: BloqueDeMiniatura[] };

const redondear = (n: number) => Math.round(n * 100) / 100;

/** La página en proporción a la rejilla de 12 columnas y al alto que ocupan sus bloques. */
export function esquemaDePagina(pagina: Pagina): EsquemaDePagina {
  const filas = pagina.bloques.reduce((max, b) => Math.max(max, b.posicion.fila + b.posicion.alto), 0);
  if (filas <= 0) return { filas: 0, bloques: [] };
  return {
    filas,
    bloques: pagina.bloques.map((b) => ({
      id: b.id,
      figura: FIGURA[b.tipo],
      x: redondear((b.posicion.col / TABLERO_COLUMNAS) * 100),
      y: redondear((b.posicion.fila / filas) * 100),
      ancho: redondear((b.posicion.ancho / TABLERO_COLUMNAS) * 100),
      alto: redondear((b.posicion.alto / filas) * 100),
    })),
  };
}

function idLibre(base: string, usados: Set<string>): string {
  let id = base;
  for (let n = 2; usados.has(id); n += 1) id = `${base}-${n}`;
  usados.add(id);
  return id;
}

/**
 * Junta las páginas de varias plantillas armadas, en el orden recibido. El primer
 * documento pone identidad, filtros y la revisión vigente de la sesión (la que se manda
 * como `expected_revision`); las páginas y bloques que repiten un id lo cambian por uno libre.
 */
export function armarAutomaticamente(armados: readonly Tablero[]): Tablero {
  const [base] = armados;
  if (!base) throw new Error("No hay plantillas que juntar.");
  const paginasUsadas = new Set<string>();
  const bloquesUsados = new Set<string>();
  const paginas: Pagina[] = armados.flatMap((doc) =>
    doc.paginas.map((p) => ({
      ...p,
      id: idLibre(p.id, paginasUsadas),
      bloques: p.bloques.map((b): Bloque => ({ ...b, id: idLibre(b.id, bloquesUsados) })),
    })),
  );
  return { ...base, paginas };
}
