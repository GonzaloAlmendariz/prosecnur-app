/**
 * Datos sintéticos del arnés de robustez: un bloque y su resultado, con la forma que escribe R (pasan por
 * `normalizarResultado`), para cada tipo, número de categorías, largo de rótulo y número de series.
 *
 * Solo lo importa el arnés de desarrollo (`arnes/index.html`) y sus pruebas. No entra en la app ni en el visor.
 */

import { CATALOGO } from "../modelo/catalogo";
import type { ContextoDeBloque, ModoDeVista } from "../modelo/contratoVista";
import type { GeoDelTablero } from "../modelo/geo";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Consulta, ObjetoLibre, Resultado, TipoBloque } from "../modelo/tipos";
import { mapaReal, type MapaReal } from "./mapasReales";

/** Tipos de la matriz: los del registro más las dos variantes que cambian el dibujo (cruce agrupado y comparación de bases). */
export const TIPOS_DEL_ARNES = [
  "cifra",
  "fila_cifras",
  "barras",
  "ranking",
  "multiple",
  "escala",
  "dona",
  "tabla",
  "cruce",
  "cruce_agrupado",
  "comparar_bases",
  "mapa_calor",
  "radar",
  "lineas",
  "dispersion",
  "mapa_resultado",
  "mapa_cobertura",
  "areas",
  "hallazgo",
  "texto",
  "ficha_tecnica",
  "imagen",
] as const;
export type TipoDelArnes = (typeof TIPOS_DEL_ARNES)[number];

export const CATEGORIAS_DEL_ARNES = [2, 5, 12, 25] as const;
export type LargoDeRotulo = "corto" | "largo";

export type CasoDelArnes = {
  tipo: TipoDelArnes;
  categorias: number;
  largo: LargoDeRotulo;
  /** Series de los tipos que comparan (segmentos, bases o preguntas). */
  series: number;
  /**
   * Reparto del mapa: `concentrado` pone en la primera área, que es chica como una capital dentro del país, más del
   * 60 % de la muestra, y en la última una base de 1 caso con 100 % (base pequeña).
   */
  reparto?: "parejo" | "concentrado";
  /** Contornos reales en lugar de la cuadrícula (`mapasReales.ts`): Lima por distrito, el Perú, el Perú con el Callao primero. */
  geo?: MapaReal;
  /** Con un filtro del lector: los contornos reales con algo menos de la mitad de los casos y el filtro en el contexto. */
  filtrado?: boolean;
};

export type PiezaDelArnes = {
  bloque: Bloque;
  resultado: Resultado | null;
  /** Lo que el caso añade al contexto (rótulos, contornos, imágenes). */
  contexto: Partial<ContextoDeBloque>;
};

const CORTOS = ["Sí", "No", "Tal vez", "A veces", "Nunca", "Siempre", "Poco", "Mucho", "Nada", "Algo", "Casi", "Otro"];
const FRASE_LARGA = "Considera que la atención recibida en el establecimiento durante la última visita respondió por completo a su hogar";

/** Rótulo de la categoría `i`: una o dos palabras, o una frase de unos 120 caracteres. */
export function rotuloDelArnes(i: number, largo: LargoDeRotulo): string {
  if (largo === "corto") return i < CORTOS.length ? CORTOS[i] : `Opción ${i + 1}`;
  // Termina en palabra entera: de 118 a 120 caracteres según los dígitos del número.
  return `${i + 1}. ${FRASE_LARGA}`;
}

/** Proporciones que suman uno, decrecientes y distintas, para `n` categorías. */
function proporciones(n: number): number[] {
  const pesos = Array.from({ length: n }, (_, i) => 1 / (i + 1.6));
  const suma = pesos.reduce((a, b) => a + b, 0);
  return pesos.map((p) => Math.round((p / suma) * 10000) / 10000);
}

const BASE = 1283;
const comun = { corte: [], ponderado: false, avisos: [] };

type CeldaCruda = {
  codigo: string;
  etiqueta: string;
  segmento_codigo: string | null;
  segmento_etiqueta: string | null;
  valor: number | null;
  n: number | null;
  denominador: number | null;
  estado: string;
};

function celda(i: number, etiqueta: string, valor: number, base = BASE, segmento: [string, string] | null = null): CeldaCruda {
  return {
    codigo: String(i + 1),
    etiqueta,
    segmento_codigo: segmento ? segmento[0] : null,
    segmento_etiqueta: segmento ? segmento[1] : null,
    valor,
    // Con segmento, la forma del motor en la regla por defecto: la base del grupo en `denominador` y `n` nulo.
    n: segmento ? null : Math.round(valor * base),
    denominador: base,
    estado: "publicable",
  };
}

function frecuencia(variable: string, n: number, largo: LargoDeRotulo, medida = "frecuencia") {
  const ps = proporciones(n);
  return {
    ...comun,
    medida,
    variables: [variable],
    cruce: null,
    escala: "proporcion",
    orden_filas: "cuestionario",
    proporciones_suman_uno: medida === "frecuencia",
    base: BASE,
    celdas: ps.map((p, i) => celda(i, rotuloDelArnes(i, largo), p)),
  };
}

const ACUERDO = ["Muy en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Muy de acuerdo"];

/** Una pregunta de escala de cinco puntos, con cifras que cambian de una pregunta a otra. */
function parteDeEscala(variable: string, i: number) {
  const giro = [0.04 + (i % 4) * 0.02, 0.1 + (i % 3) * 0.03, 0.22, 0, 0.12 + (i % 5) * 0.02];
  giro[3] = Math.round((1 - giro[0] - giro[1] - giro[2] - giro[4]) * 10000) / 10000;
  return {
    clave: variable,
    resultado: {
      ...comun,
      medida: "frecuencia",
      variables: [variable],
      cruce: null,
      escala: "proporcion",
      orden_filas: "cuestionario",
      proporciones_suman_uno: true,
      base: BASE - i * 7,
      celdas: ACUERDO.map((e, k) => celda(k, e, giro[k], BASE - i * 7)),
    },
  };
}

function contenedor(variables: string[], partes: unknown[], extra: Record<string, unknown> = {}) {
  return { ...comun, medida: "frecuencia", variables, cruce: null, escala: "proporcion", orden_filas: "consulta", proporciones_suman_uno: null, base: null, celdas: [], partes, ...extra };
}

/** Cruce: `opciones` por `segmentos`, cada segmento con su base. */
function cruce(variable: string, opciones: number, segmentos: number, largo: LargoDeRotulo, soloLaPrimera = false) {
  const celdas: CeldaCruda[] = [];
  for (let s = 0; s < segmentos; s += 1) {
    const base = 180 + ((s * 37) % 260);
    const ps = proporciones(opciones).map((p, i, todas) => todas[(i + s) % todas.length]);
    ps.forEach((p, i) => {
      if (soloLaPrimera && i > 0) return;
      celdas.push(celda(i, i < CORTOS.length ? CORTOS[i] : `Opción ${i + 1}`, p, base, [String(s + 1), rotuloDelArnes(s, largo)]));
    });
  }
  return { ...comun, medida: "cruce", variables: [variable], cruce: "SEG", escala: "proporcion", orden_filas: "cruces_cuestionario", proporciones_suman_uno: null, base: BASE, celdas };
}

function consulta(parcial: Partial<Consulta>): Consulta {
  return { medida: "frecuencia", variables: ["P1"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null, ...parcial };
}

function bloque(tipo: TipoBloque, c: Partial<Consulta> | null, aspecto: ObjetoLibre): Bloque {
  // El tamaño de partida del tipo en el catálogo: un bloque del arnés nunca nace por debajo de su mínimo.
  return { id: "b", tipo, posicion: { col: 0, fila: 0, ancho: CATALOGO[tipo].ancho, alto: CATALOGO[tipo].alto }, consulta: c ? consulta(c) : null, aspecto, interaccion: {}, animacion: {} };
}

function normal(crudo: unknown): Resultado {
  const r = normalizarResultado(crudo);
  if (!r) throw new Error("resultado del arnés vacío");
  return r;
}

const variablesDe = (n: number) => Array.from({ length: n }, (_, i) => `Q${i + 1}`);
const enunciadosDe = (vars: string[], largo: LargoDeRotulo) => Object.fromEntries(vars.map((v, i) => [v, rotuloDelArnes(i, largo)]));

/** Contornos sintéticos: una cuadrícula de `n` áreas del estudio dentro de la vista. */
function geoDe(n: number, largo: LargoDeRotulo, concentrado = false): GeoDelTablero {
  const lado = Math.ceil(Math.sqrt(n));
  const paso = 0.4 / lado;
  const areas = Array.from({ length: n }, (_, i) => {
    // Concentrado: la primera área es chica (una capital dentro del país), en el centro de su casilla.
    const chica = concentrado && i === 0 ? 0.16 : 1;
    const w = paso * 0.92 * chica;
    const h = (0.3 / lado) * 0.92 * chica;
    const x = -77.2 + (i % lado) * paso + (paso * 0.92 - w) / 2;
    const y = -12.2 + Math.floor(i / lado) * (0.3 / lado) + ((0.3 / lado) * 0.92 - h) / 2;
    return {
      ubigeo: String(150101 + i),
      nombre: rotuloDelArnes(i, largo).toUpperCase(),
      estudio: true,
      codigo: `a${i + 1}`,
      contorno: "limite" as const,
      centro: [x + w / 2, y + h / 2] as [number, number],
      anillos: [[x, y, x + w, y, x + w, y + h, x, y + h]],
    };
  });
  return { nivel: "distrito", procedencia: null, vista: [-77.2, -12.2, -76.8, -11.9], areas, territorio: null, avisos: [] };
}

function territorio(n: number, largo: LargoDeRotulo, cobertura: boolean, concentrado = false) {
  // Concentrado: la primera área lleva el 63.5 % de la muestra y las demás se reparten el resto.
  const ps = concentrado ? proporciones(n).map((p, i, todas) => (i === 0 ? 0.635 : Math.round((p / (1 - todas[0])) * 0.365 * 10000) / 10000)) : proporciones(n);
  return {
    ...comun,
    medida: cobertura ? "conteo" : "cruce",
    variables: cobertura ? [] : ["P1"],
    cruce: "DIST",
    escala: cobertura ? "conteo" : "proporcion",
    orden_filas: "cruces_cuestionario",
    proporciones_suman_uno: null,
    base: BASE,
    celdas: [],
    territorio: {
      variable: "DIST",
      nivel: "distrito",
      // Cobertura como la manda el motor: `valor` es la proporción de la muestra y `n`, los casos (o `null` cuando el
      // tablero no publica casos; aquí, con rótulos largos, para ver las dos formas).
      cifra: cobertura ? { tipo: "cobertura" } : { tipo: "codigo", codigo: "1" },
      areas: ps.map((p, i) => {
        // Concentrado: la última área tiene 1 caso y 100 % (base pequeña, modo aviso).
        const unCaso = concentrado && !cobertura && i === n - 1;
        const base = unCaso ? 1 : Math.max(31, Math.round(p * BASE));
        return {
          codigo: `a${i + 1}`,
          etiqueta: rotuloDelArnes(i, largo),
          ubigeo: String(150101 + i),
          valor: unCaso ? 1 : cobertura ? Math.round((base / BASE) * 1000) / 1000 : Math.round((0.25 + ((i * 13) % 60) / 100) * 1000) / 1000,
          n: cobertura && largo === "corto" ? base : null,
          base,
          estado: "publicable",
          base_pequena: unCaso || (!cobertura && base < 30),
          centro: null,
        };
      }),
      sin_area: [],
    },
  };
}

const IMAGEN_ANCHA =
  "data:image/svg+xml;utf8," +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 120"><rect width="480" height="120" fill="gainsboro"/><rect x="24" y="36" width="200" height="48" rx="8" fill="slategray"/></svg>');
const IMAGEN_ALTA =
  "data:image/svg+xml;utf8," +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 420"><rect width="160" height="420" fill="gainsboro"/><circle cx="80" cy="120" r="48" fill="slategray"/></svg>');

const TITULO_LARGO = "¿Qué tan de acuerdo está con la calidad de la atención que recibió su familia en el establecimiento durante la última visita?";

/** El bloque, su resultado y lo que añade al contexto para un caso de la matriz. */
export function piezaDelArnes(caso: CasoDelArnes): PiezaDelArnes {
  const { tipo, categorias: n, largo, series } = caso;
  const titulo = largo === "largo" ? TITULO_LARGO : "Satisfacción";
  switch (tipo) {
    case "barras":
    case "ranking":
    case "dona":
    case "tabla":
      return { bloque: bloque(tipo, {}, { titulo }), resultado: normal(frecuencia("P1", n, largo)), contexto: {} };
    case "multiple":
      return { bloque: bloque(tipo, { medida: "multiple" }, { titulo }), resultado: normal(frecuencia("P1", n, largo, "multiple")), contexto: {} };
    case "cifra":
      return { bloque: bloque("cifra", {}, { titulo, codigo: "1" }), resultado: normal(frecuencia("P1", Math.max(2, n), largo)), contexto: {} };
    case "hallazgo":
      return {
        bloque: bloque("hallazgo", {}, { titulo, codigo: "1", texto: largo === "largo" ? `${FRASE_LARGA.toLowerCase()}, según lo declarado por las personas entrevistadas en los ${n} distritos.` : "se declara satisfecho." }),
        resultado: normal(frecuencia("P1", 2, "corto")),
        contexto: {},
      };
    case "fila_cifras": {
      const k = Math.min(6, Math.max(2, n));
      const items = Array.from({ length: k }, (_, i) => ({ id: `i${i}`, medida: "frecuencia" as const, variables: [`Q${i + 1}`], codigo: "1" }));
      const partes = items.map((it, i) => ({ clave: it.id, resultado: { ...frecuencia(it.variables[0], 2, largo), celdas: [celda(0, rotuloDelArnes(i, largo), 0.31 + i * 0.09)] } }));
      return {
        bloque: bloque("fila_cifras", { medida: "conteo", variables: [], items }, { titulo }),
        resultado: normal(contenedor([], partes, { medida: "conteo", escala: "conteo" })),
        contexto: {},
      };
    }
    case "escala": {
      const vars = variablesDe(n);
      return {
        bloque: bloque("escala", { variables: vars }, { titulo, enunciados: enunciadosDe(vars, largo) }),
        resultado: normal(contenedor(vars, vars.map(parteDeEscala))),
        contexto: { rotulos: largo === "corto" ? Object.fromEntries(vars.map((v, i) => [v, rotuloDelArnes(i, "corto")])) : {} },
      };
    }
    case "radar": {
      const vars = variablesDe(Math.max(3, n));
      const partes = vars.map((v, i) => ({ clave: v, resultado: { ...frecuencia(v, 2, "corto"), celdas: [celda(0, "De acuerdo", 0.2 + ((i * 17) % 70) / 100)] } }));
      return {
        bloque: bloque("radar", { variables: vars }, { titulo, codigo: "1", enunciados: enunciadosDe(vars, largo) }),
        resultado: normal(contenedor(vars, partes)),
        contexto: { rotulos: largo === "corto" ? Object.fromEntries(vars.map((v, i) => [v, rotuloDelArnes(i, "corto")])) : {} },
      };
    }
    case "cruce":
    case "cruce_agrupado":
      return {
        bloque: bloque("cruce", { medida: "cruce", cruce: "SEG" }, { titulo, ...(tipo === "cruce_agrupado" ? { modo_cruce: "agrupadas" } : {}) }),
        resultado: normal(tipo === "cruce_agrupado" ? cruce("P1", n, series, largo) : cruce("P1", series, n, largo)),
        contexto: { rotulos: { SEG: "Segmento" } },
      };
    case "comparar_bases": {
      const bases = Array.from({ length: series }, (_, i) => ({ base_datos: `base_${i + 1}`, variable: "P1" }));
      const partes = bases.map((b, i) => ({
        clave: b.base_datos,
        base_datos: b.base_datos,
        rotulo_base: largo === "largo" ? `Medición del año ${2021 + i} en todas las sedes` : String(2021 + i),
        resultado: { ...frecuencia("P1", n, largo), base: BASE - i * 90 },
      }));
      return {
        bloque: bloque("barras", { comparar_bases: bases }, { titulo }),
        resultado: normal(contenedor(["P1"], partes)),
        contexto: { rotulosDeBases: Object.fromEntries(bases.map((b, i) => [b.base_datos, String(2021 + i)])) },
      };
    }
    case "mapa_calor":
    case "lineas":
    case "dispersion": {
      // Mapa de calor: `n` preguntas por `series` segmentos. Líneas: `series` preguntas por `n` segmentos. Dispersión: dos preguntas y `n` puntos.
      const preguntas = tipo === "mapa_calor" ? n : tipo === "lineas" ? series : 2;
      const segmentos = tipo === "mapa_calor" ? series : n;
      const vars = variablesDe(preguntas);
      const partes = vars.map((v, i) => ({ clave: v, resultado: cruce(v, 2, segmentos, tipo === "mapa_calor" ? "corto" : largo, true) }));
      partes.forEach((p, i) => p.resultado.celdas.forEach((c, k) => {
        c.valor = Math.round((0.15 + (((k + 1) * (i + 2) * 23) % 70) / 100) * 1000) / 1000;
      }));
      return {
        bloque: bloque(tipo, { medida: "cruce", variables: vars, cruce: "SEG" }, { titulo, codigo: "1", enunciados: enunciadosDe(vars, largo) }),
        resultado: normal({ ...contenedor(vars, partes), medida: "cruce", cruce: "SEG" }),
        contexto: { rotulos: { SEG: "Segmento", ...(largo === "corto" ? Object.fromEntries(vars.map((v, i) => [v, rotuloDelArnes(i, "corto")])) : {}) } },
      };
    }
    case "mapa_resultado":
    case "mapa_cobertura":
    case "areas": {
      const cobertura = tipo === "mapa_cobertura";
      if (caso.geo) {
        // Las áreas ordenadas son la misma cifra que el mapa de cobertura.
        const deCobertura = cobertura || tipo === "areas";
        const real = mapaReal(caso.geo, deCobertura, largo === "corto", caso.filtrado === true);
        const crudo = { ...comun, medida: cobertura ? "conteo" : "cruce", variables: cobertura ? [] : ["P1"], cruce: real.variable, escala: cobertura ? "conteo" : "proporcion", orden_filas: "cruces_cuestionario", proporciones_suman_uno: null, base: real.base, celdas: [], territorio: real.territorio };
        return {
          bloque: bloque(tipo, deCobertura ? { medida: "conteo", variables: [] } : {}, deCobertura ? {} : { titulo, codigo: "1" }),
          resultado: normal(crudo),
          contexto: {
            geo: real.geo,
            territorio: { variable: real.variable, nivel: real.geo.nivel, ambitos: [] },
            rotulos: { P1: "Satisfacción", SEXO: "Sexo", [real.variable]: real.geo.nivel === "distrito" ? "Distrito" : "Departamento" },
            ...(caso.filtrado ? { filtro: [{ variable: "SEXO", codigo: "2" }] } : {}),
          },
        };
      }
      return {
        // El mapa de cobertura va sin título propio: así se ve el de partida ("Casos" o "Distribución de la muestra").
        bloque: bloque(tipo, cobertura ? { medida: "conteo", variables: [] } : {}, cobertura ? {} : { titulo, codigo: "1" }),
        resultado: normal(territorio(n, largo, cobertura, caso.reparto === "concentrado")),
        contexto: { geo: geoDe(n, largo, caso.reparto === "concentrado"), territorio: { variable: "DIST", nivel: "distrito", ambitos: [] }, rotulos: { P1: "Satisfacción", DIST: "Distrito" } },
      };
    }
    case "texto":
      return {
        bloque: bloque("texto", null, { ...(largo === "largo" ? { titulo } : {}), texto: largo === "largo" ? Array.from({ length: Math.max(1, Math.round(n / 4)) }, () => `${FRASE_LARGA}. ${FRASE_LARGA}.`).join("\n\n") : "Cifras de la medición de marzo." }),
        resultado: null,
        contexto: {},
      };
    case "ficha_tecnica":
      return {
        bloque: bloque("ficha_tecnica", null, { titulo: "Ficha técnica" }),
        resultado: normal({
          ...comun,
          medida: "ficha",
          variables: [],
          cruce: null,
          escala: "ficha",
          orden_filas: "consulta",
          proporciones_suman_uno: null,
          base: BASE,
          celdas: [],
          ficha: {
            casos: BASE,
            base: largo === "largo" ? "Encuesta de percepción de la atención en establecimientos de salud, segunda medición" : "Encuesta general",
            ponderado: false,
            ponderacion: { estado: "sin_config", modo: null, columna: null, n_efectivo: null, deff: null },
            tipo: "territorial",
            campo: { inicio: "2026-03-02", fin: "2026-03-21" },
            universo: null,
            minimo_casos: { suprimir: 5, insuficiente: 30 },
            faltan: [],
          },
        }),
        contexto: {},
      };
    case "imagen":
      return {
        bloque: bloque("imagen", null, { imagen: "logo", alt: "Logo del estudio" }),
        resultado: null,
        contexto: { imagenes: { logo: largo === "largo" ? IMAGEN_ALTA : IMAGEN_ANCHA } },
      };
  }
}

/** Contexto de partida del arnés, en el modo pedido. */
export function contextoDelArnes(modo: ModoDeVista, extra: Partial<ContextoDeBloque>): ContextoDeBloque {
  return {
    rotulos: {},
    paletas: {},
    tema: {},
    minimo: { suprimir: 5, insuficiente: 30 },
    filtro: [],
    modo,
    movimientoReducido: true,
    filtroDePagina: null,
    territorio: null,
    ...extra,
  };
}

/** ¿El tipo cambia con el número de categorías? Los demás se dibujan una vez por largo de rótulo. */
export function varia(tipo: TipoDelArnes): boolean {
  return !["cifra", "hallazgo", "ficha_tecnica", "imagen"].includes(tipo);
}

/** ¿El tipo compara series (segmentos, bases o preguntas)? */
export function comparaSeries(tipo: TipoDelArnes): boolean {
  return ["cruce", "cruce_agrupado", "comparar_bases", "mapa_calor", "lineas"].includes(tipo);
}
