/**
 * Maquetas de lámina de los recorridos (ADR 0151, etapa E7; prototipo aprobado,
 * `tmp/revamp-dashboard/js/laminas.js`, `L.MAQUETAS`, `L.piezas`).
 *
 * Una lámina muestra bloques reales del tablero con las cifras que el motor publica
 * con el filtro de su paso. Este archivo decide QUÉ bloque va en cada lugar de la
 * maqueta y con qué filtro (`piezasDeLamina`); no calcula cifras ni dibuja. La app
 * pide a R el resultado de cada pieza y la vista (`vista/Lamina.tsx`) la dibuja con
 * los componentes de `bloques/`.
 *
 * Una pieza puede mostrar el bloque con otra forma sin pedir otra cifra: una cifra
 * de una fila de cifras (se eligen sus ítems), la cifra principal de unas barras (la
 * Cifra elige la opción con más casos entre las publicadas) o el mapa en burbujas.
 * Elegir una celda ya publicada no es calcular (plan de construcción, fila 12).
 *
 * Archivo puro: sin React, sin `src/lib`, `src/api` ni `src/components`. Lo comparten
 * la app y el visor publicado.
 */

import type { CargaDeBloque } from "./contratoVista";
import { rotuloCorto } from "./rotulos";
import type { Bloque, EstiloRecorrido, Filtro, Maqueta, ObjetoLibre, Pagina, Paso, Tablero, TipoBloque, Transicion } from "./tipos";

// --- Catálogo -----------------------------------------------------------------------

/** Qué bloque pide una maqueta: una cifra, una fila de cifras, un gráfico, un mapa o un hallazgo. */
export type FuenteDeMaqueta = "cifra" | "cifras" | "grafico" | "mapa" | "hallazgo";

export type GrupoDeMaqueta = "apertura" | "cifras" | "graficos" | "territorio" | "texto";

export type EntradaDeMaqueta = {
  nombre: string;
  grupo: GrupoDeMaqueta;
  /** `null`: la maqueta no muestra un bloque (portada, separador, cierre, texto, imagen, metodología). */
  fuente: FuenteDeMaqueta | null;
  /** La lámina admite el filtro del paso (las de apertura y texto no muestran cifras filtrables). */
  conFiltro: boolean;
  /** Construcción por partes de partida (prototipo, `CONSTRUYE`). */
  construye: boolean;
};

export const MAQUETAS_DE_LAMINA: Readonly<Record<Maqueta, EntradaDeMaqueta>> = {
  portada: { nombre: "Portada", grupo: "apertura", fuente: null, conFiltro: false, construye: false },
  separador: { nombre: "Separador de sección", grupo: "apertura", fuente: null, conFiltro: false, construye: false },
  cierre: { nombre: "Cierre con ficha técnica", grupo: "apertura", fuente: null, conFiltro: false, construye: false },
  cifra: { nombre: "Cifra grande", grupo: "cifras", fuente: "cifra", conFiltro: true, construye: true },
  "tres-cifras": { nombre: "Tres cifras", grupo: "cifras", fuente: "cifras", conFiltro: true, construye: true },
  cita: { nombre: "Hallazgo", grupo: "cifras", fuente: "hallazgo", conFiltro: true, construye: false },
  grafico: { nombre: "Gráfico solo", grupo: "graficos", fuente: "grafico", conFiltro: true, construye: true },
  "grafico-texto": { nombre: "Gráfico y texto", grupo: "graficos", fuente: "grafico", conFiltro: true, construye: true },
  comparacion: { nombre: "Comparación", grupo: "graficos", fuente: "grafico", conFiltro: true, construye: true },
  mapa: { nombre: "Mapa con hallazgo", grupo: "territorio", fuente: "mapa", conFiltro: true, construye: true },
  texto: { nombre: "Texto", grupo: "texto", fuente: null, conFiltro: false, construye: true },
  imagen: { nombre: "Imagen con texto", grupo: "texto", fuente: null, conFiltro: false, construye: false },
  metodologia: { nombre: "Metodología", grupo: "texto", fuente: null, conFiltro: false, construye: true },
};

export const GRUPOS_DE_MAQUETA: readonly (readonly [GrupoDeMaqueta, string])[] = [
  ["apertura", "Apertura y cierre"],
  ["cifras", "Cifras"],
  ["graficos", "Gráficos"],
  ["territorio", "Territorio"],
  ["texto", "Texto e imagen"],
];

export const NOMBRES_DE_ESTILO: Readonly<Record<EstiloRecorrido, string>> = {
  editorial: "Claro editorial",
  sala: "Oscuro de sala",
  acento: "Acento del tablero",
  informe: "Informe institucional",
  banda: "Banda de color",
  titular: "Titulares grandes",
  minimo: "Blanco mínimo",
  contraste: "Alto contraste",
};

export { ESTILO_OSCURO, MUESTRA_DE_PALETA, NOMBRES_DE_PALETA, esEstiloOscuro } from "./paletasDeRecorrido";
export { PALETAS_RECORRIDO, type PaletaRecorrido } from "./tipos";

export const NOMBRES_DE_TRANSICION: Readonly<Record<Transicion, string>> = {
  transformar: "Transformar",
  fundido: "Fundido",
  desplazar: "Desplazar",
};

/** Maquetas que muestran un gráfico o un mapa grande: admiten énfasis y anotaciones (segunda oleada). */
export const MAQUETAS_CON_GRAFICO: ReadonlySet<Maqueta> = new Set(["grafico", "grafico-texto", "comparacion", "mapa"]);

// --- Qué bloque calza con cada fuente ------------------------------------------------------

const GRAFICOS: ReadonlySet<TipoBloque> = new Set([
  "barras", "multiple", "ranking", "dona", "escala", "cruce", "mapa_calor", "radar", "lineas", "dispersion", "tabla",
]);
const MAPAS: ReadonlySet<TipoBloque> = new Set(["mapa_cobertura", "mapa_resultado", "areas"]);
/** Gráficos de una pregunta con una sola distribución: su cifra principal es una celda del mismo resultado. */
const CON_CIFRA_PRINCIPAL: ReadonlySet<TipoBloque> = new Set(["barras", "ranking", "dona", "multiple"]);

/** ¿El bloque puede ir en el lugar de la fuente? */
export function encaja(fuente: FuenteDeMaqueta, bloque: Bloque): boolean {
  if (!bloque.consulta) return false;
  switch (fuente) {
    case "cifra":
      return bloque.tipo === "cifra" || bloque.tipo === "hallazgo" || (bloque.tipo === "fila_cifras" && bloque.consulta.items.length > 0) || tieneCifraPrincipal(bloque);
    case "cifras":
      return bloque.tipo === "fila_cifras" && bloque.consulta.items.length >= 2;
    case "grafico":
      return GRAFICOS.has(bloque.tipo);
    case "mapa":
      return MAPAS.has(bloque.tipo);
    case "hallazgo":
      return bloque.tipo === "hallazgo" || bloque.tipo === "cifra";
  }
}

/** Un gráfico de una sola pregunta cuya cifra destacada es la opción con más casos (la elige la Cifra). */
export function tieneCifraPrincipal(bloque: Bloque): boolean {
  return CON_CIFRA_PRINCIPAL.has(bloque.tipo) && (bloque.consulta?.variables.length ?? 0) === 1 && bloque.consulta?.cruce === null;
}

export type BloqueDelTablero = { pagina: Pagina; bloque: Bloque };

/** Bloques del tablero que calzan con la fuente, en el orden del documento. */
export function bloquesParaFuente(tablero: Pick<Tablero, "paginas">, fuente: FuenteDeMaqueta): BloqueDelTablero[] {
  return tablero.paginas.flatMap((pagina) => pagina.bloques.filter((b) => encaja(fuente, b)).map((bloque) => ({ pagina, bloque })));
}

/** Página y bloque por id del bloque, o `null` si ya no está. */
export function buscarBloque(tablero: Pick<Tablero, "paginas">, id: string | null): BloqueDelTablero | null {
  if (!id) return null;
  for (const pagina of tablero.paginas) {
    const bloque = pagina.bloques.find((b) => b.id === id);
    if (bloque) return { pagina, bloque };
  }
  return null;
}

// --- Piezas de una lámina ----------------------------------------------------------------

/**
 * Un lugar de la maqueta: el bloque `original` del tablero (el que R resuelve, en su
 * página y con su filtro) y el bloque que se dibuja (`vista`), que puede tener otra
 * forma sin pedir otra cifra.
 */
export type PiezaDeLamina = {
  /** Clave estable de la pieza en la lámina: identifica su carga. */
  clave: string;
  original: Bloque;
  vista: Bloque;
  pagina: Pagina;
  /** Filtros con que R resuelve la pieza: los del paso y, en una comparación, los de su lado. */
  filtro: Filtro[];
  lado: "a" | "b" | null;
};

export type PiezasDeLamina = {
  a: PiezaDeLamina | null;
  b: PiezaDeLamina | null;
  /** Cifra principal de un gráfico de pocas filas, junto al gráfico (X2, V5). Comparte la carga de `a`. */
  corta: PiezaDeLamina | null;
  /** La lámina dibuja la ficha técnica del estudio (cierre, metodología). */
  ficha: boolean;
  /** La maqueta pide un bloque y el paso no tiene uno que calce: la lámina lo dice en su lugar. */
  sinBloque: boolean;
};

/**
 * Filtros de un lado: los del paso más los del lado; un filtro del lado sobre la misma
 * pregunta reemplaza al del paso (contrato E7, 13.1: `filtro` y `filtro_a` en el lado a).
 */
export function filtrosDelLado(comunes: readonly Filtro[], propios: readonly Filtro[]): Filtro[] {
  const delLado = new Set(propios.map((f) => f.variable));
  return [...comunes.filter((f) => !delLado.has(f.variable)), ...propios].map((f) => ({ variable: f.variable, codigo: f.codigo }));
}

/** Bloque Cifra que muestra la cifra principal de un gráfico: la misma consulta, sin título propio. */
export function cifraPrincipalDe(bloque: Bloque): Bloque {
  const { titulo: _titulo, codigo: _codigo, ...aspecto } = bloque.aspecto;
  return { ...bloque, tipo: "cifra", aspecto };
}

/** Bloque Fila de cifras con solo algunos de sus ítems (se eligen, no se calculan). */
export function conItems(bloque: Bloque, ids: readonly string[]): Bloque {
  if (!bloque.consulta) return bloque;
  const items = bloque.consulta.items.filter((it) => ids.includes(it.id));
  return { ...bloque, consulta: { ...bloque.consulta, items } };
}

/** Los tres primeros ítems de una fila de cifras (prototipo: desde el primero que no es la base). */
export function itemsDeTresCifras(bloque: Bloque): string[] {
  const items = bloque.consulta?.items ?? [];
  const sinConteo = items.filter((it) => it.medida !== "conteo");
  const usa = sinConteo.length >= 3 ? sinConteo : items;
  return usa.slice(0, 3).map((it) => it.id);
}

const pieza = (clave: string, x: BloqueDelTablero, filtro: readonly Filtro[], lado: "a" | "b" | null, vista: Bloque = x.bloque): PiezaDeLamina => ({
  clave,
  original: x.bloque,
  vista,
  pagina: x.pagina,
  filtro: filtro.map((f) => ({ variable: f.variable, codigo: f.codigo })),
  lado,
});

/** Filas que dibuja un gráfico de una pregunta: lo dice el resultado, que llega después; aquí solo el tipo. */
export const FILAS_DE_GRAFICO_CORTO = 4;

/**
 * Qué muestra cada lugar de la lámina. Una maqueta que pide un bloque y no lo encuentra
 * (borrado después de grabar el paso, o una lámina recién creada sin fuente) marca
 * `sinBloque`: la vista lo dice en el lugar del bloque, nunca un hueco.
 */
export function piezasDeLamina(tablero: Pick<Tablero, "paginas">, paso: Paso): PiezasDeLamina {
  const vacio: PiezasDeLamina = { a: null, b: null, corta: null, ficha: false, sinBloque: false };
  const m = paso.maqueta;
  if (m === "cierre" || m === "metodologia") return { ...vacio, ficha: true };
  const entrada = MAQUETAS_DE_LAMINA[m];
  if (!entrada.fuente) return vacio;
  const x = buscarBloque(tablero, paso.foco);
  if (!x || !encaja(entrada.fuente, x.bloque)) return { ...vacio, sinBloque: true };
  const b = x.bloque;
  switch (m) {
    case "cifra": {
      if (b.tipo === "fila_cifras") {
        const item = b.consulta?.items.find((it) => it.id === paso.item) ?? b.consulta?.items[0];
        return { ...vacio, a: pieza("a", x, paso.filtro, null, conItems(b, item ? [item.id] : [])) };
      }
      if (b.tipo === "hallazgo" || tieneCifraPrincipal(b)) return { ...vacio, a: pieza("a", x, paso.filtro, null, cifraPrincipalDe(b)) };
      return { ...vacio, a: pieza("a", x, paso.filtro, null) };
    }
    case "tres-cifras":
      return { ...vacio, a: pieza("a", x, paso.filtro, null, conItems(b, itemsDeTresCifras(b))) };
    case "cita":
      return { ...vacio, a: pieza("a", x, paso.filtro, null, b.tipo === "cifra" ? { ...b, tipo: "hallazgo" } : b) };
    case "mapa": {
      const vista = paso.mapa_modo ? { ...b, aspecto: { ...b.aspecto, modo_mapa: paso.mapa_modo } } : b;
      return { ...vacio, a: pieza("a", x, paso.filtro, null, vista) };
    }
    case "comparacion": {
      if (paso.comparar === "graficos") {
        const y = buscarBloque(tablero, paso.foco_b);
        const otro = y && encaja("grafico", y.bloque) ? y : null;
        return { ...vacio, a: pieza("a", x, paso.filtro, "a"), b: otro ? pieza("b", otro, paso.filtro, "b") : null, sinBloque: otro === null };
      }
      return {
        ...vacio,
        a: pieza("a", x, filtrosDelLado(paso.filtro, paso.filtro_a), "a"),
        b: pieza("b", x, filtrosDelLado(paso.filtro, paso.filtro_b), "b"),
      };
    }
    case "grafico":
    case "grafico-texto": {
      // W21: una escala larga va en tramos de preguntas; cada lámina dibuja el suyo con las cifras del bloque entero.
      if (paso.tramo && b.tipo === "escala" && b.consulta) {
        const [desde, hasta] = paso.tramo;
        const vista: Bloque = { ...b, consulta: { ...b.consulta, variables: b.consulta.variables.slice(desde, hasta) } };
        return { ...vacio, a: pieza("a", x, paso.filtro, null, vista) };
      }
      const a = pieza("a", x, paso.filtro, null);
      const corta = tieneCifraPrincipal(b) ? pieza("corta", x, paso.filtro, null, cifraPrincipalDe(b)) : null;
      return { ...vacio, a, corta };
    }
    default:
      return vacio;
  }
}

/**
 * La carga que dibuja una pieza: la del bloque entero, salvo en un tramo de una escala,
 * que solo lleva las partes de sus preguntas (se eligen, no se calculan).
 */
export function cargaDeLaPieza(carga: CargaDeBloque, pieza: PiezaDeLamina): CargaDeBloque {
  if (carga.estado !== "listo" || !carga.resultado || pieza.vista === pieza.original) return carga;
  const propias = pieza.vista.consulta?.variables ?? [];
  const todas = pieza.original.consulta?.variables ?? [];
  if (pieza.vista.tipo !== "escala" || propias.length === todas.length || !carga.resultado.partes.length) return carga;
  const set = new Set(propias);
  return { estado: "listo", resultado: { ...carga.resultado, partes: carga.resultado.partes.filter((p) => set.has(p.clave)) } };
}

/** Preguntas de una escala que no caben legibles en una lámina: más de diez se parten en dos (W21). */
export const PREGUNTAS_POR_LAMINA = 10;

/**
 * Parte en dos láminas las de gráfico cuya escala tiene más de diez preguntas, con
 * "(1 de 2)" y "(2 de 2)" en el titular (prototipo, `partirLargas`). La segunda recibe el id
 * que da `idNuevo`.
 */
export function partirEscalasLargas(t: Pick<Tablero, "paginas">, pasos: readonly Paso[], idNuevo: (p: Paso) => string): Paso[] {
  return pasos.flatMap((p) => {
    if ((p.maqueta !== "grafico" && p.maqueta !== "grafico-texto") || p.tramo) return [p];
    const x = buscarBloque(t, p.foco);
    const n = x?.bloque.tipo === "escala" ? x.bloque.consulta?.variables.length ?? 0 : 0;
    if (n <= PREGUNTAS_POR_LAMINA) return [p];
    const mitad = Math.ceil(n / 2);
    const titular = p.titular.trim();
    const primera: Paso = { ...p, tramo: [0, mitad], titular: titular ? `${titular} (1 de 2)` : titular };
    const segunda: Paso = { ...p, anotaciones: [], enfasis: null, tramo: [mitad, n], titular: titular ? `${titular} (2 de 2)` : titular };
    return [primera, { ...segunda, id: idNuevo(segunda) }];
  });
}

/**
 * El bloque con el rótulo corto de las preguntas que no tienen uno en el documento ni un
 * enunciado guardado (`aspecto.enunciados`): una cifra de una lámina nunca muestra el nombre
 * interno de la pregunta ("D1_messages: Sí"). `enunciados` es el de la fuente, por nombre.
 */
export function conEnunciados(bloque: Bloque, rotulos: Readonly<Record<string, string>>, enunciados: Readonly<Record<string, string>> | undefined): Bloque {
  if (!enunciados || !bloque.consulta) return bloque;
  const variables = [...bloque.consulta.variables, ...bloque.consulta.items.flatMap((it) => it.variables)];
  const guardados = bloque.aspecto.enunciados;
  const previos: ObjetoLibre = guardados && typeof guardados === "object" && !Array.isArray(guardados) ? guardados : {};
  const faltan = variables.filter((v) => !rotulos[v] && typeof previos[v] !== "string" && enunciados[v]);
  if (!faltan.length) return bloque;
  const nuevos: ObjetoLibre = { ...previos };
  for (const v of faltan) nuevos[v] = rotuloCorto(enunciados[v]);
  return { ...bloque, aspecto: { ...bloque.aspecto, enunciados: nuevos } };
}

/** Lugares de la lámina que piden un resultado a R: la cifra principal comparte el de `a`. */
export function piezasConCarga(piezas: PiezasDeLamina): PiezaDeLamina[] {
  return [piezas.a, piezas.b].filter((p): p is PiezaDeLamina => p !== null);
}

// --- Pasos vecinos -------------------------------------------------------------------------

/** Número del separador entre los separadores del recorrido (1, 2, ...) y cuántos hay. */
export function numeroDeSeparador(pasos: readonly Paso[], id: string): { n: number; de: number } {
  const seps = pasos.filter((p) => p.maqueta === "separador");
  return { n: seps.findIndex((p) => p.id === id) + 1, de: seps.length };
}

/** Titulares de las láminas que siguen a un separador, hasta el próximo (a lo más cuatro). */
export function titularesDeLaSeccion(pasos: readonly Paso[], id: string, tope = 4): string[] {
  const i = pasos.findIndex((p) => p.id === id);
  if (i < 0) return [];
  const salida: string[] = [];
  for (let j = i + 1; j < pasos.length && pasos[j].maqueta !== "separador" && salida.length < tope; j += 1) {
    const p = pasos[j];
    if (p.maqueta !== "cierre" && p.maqueta !== "portada" && p.titular.trim()) salida.push(p.titular.trim());
  }
  return salida;
}

/** "03" para la lámina 3: el pie numera con dos cifras. */
export const dosCifras = (n: number): string => String(n).padStart(2, "0");
