/**
 * Forma de la respuesta de `POST /api/dashboard/tablero/diferencias` (contrato E3, sección 20): las listas cerradas del
 * motor y los tipos ya normalizados. Viven en el modelo porque la tarjeta de diferencias también se dibuja en el visor
 * publicado (contrato E3, 21.5), que no puede importar `src/api`; el cliente (`src/api/dashboardTableroDiferencias.ts`)
 * los importa desde aquí y los reexporta.
 *
 * Archivo puro: solo listas y tipos.
 */

import type { Filtro } from "./tipos";

// --- Listas cerradas del motor ----------------------------------------------------------------------

export const MODOS_DE_DIFERENCIAS = ["por", "total", "otra"] as const;
export type ModoDeDiferencias = (typeof MODOS_DE_DIFERENCIAS)[number];

export const ESTADOS_DE_DIFERENCIAS = ["con_marcas", "ninguna", "abstencion", "sin_prueba"] as const;
export type EstadoDeDiferencias = (typeof ESTADOS_DE_DIFERENCIAS)[number];

/** Por qué la tarjeta no prueba (`abstencion` o `sin_prueba`). */
export const MOTIVOS_DE_LA_TARJETA = [
  "repeat",
  "diseno",
  "menos_de_dos_grupos",
  "sin_grupos_comparables",
  "misma_pregunta",
  "fuera_de_prueba",
  // Agrupaciones (contrato E3, 20.11).
  "agrupacion",
  "agrupacion_ambigua",
  "agrupacion_fuera_de_prueba",
  "no_cuadra",
  // Un filtro puesto al presentar que la escena no declara (decisión D8): cifras sin prueba.
  "corte_en_vivo",
] as const;
export type MotivoDeLaTarjeta = (typeof MOTIVOS_DE_LA_TARJETA)[number];

export const PROTECCIONES = ["aviso", "estricta"] as const;
export type ProteccionDeDiferencias = (typeof PROTECCIONES)[number];

export const ESTADOS_DE_CELDA = ["publicable", "base_insuficiente", "suprimida"] as const;
export type EstadoDeCelda = (typeof ESTADOS_DE_CELDA)[number];

export const VEREDICTOS = ["marcada", "fragil", "bajo_umbral", "no_significativa", "no_comparable", "fuera_de_familia"] as const;
export type Veredicto = (typeof VEREDICTOS)[number];

export const DIRECCIONES = ["mayor", "menor"] as const;
export type Direccion = (typeof DIRECCIONES)[number];

/** Flechas de la lámina: llena si está marcada, de contorno si es frágil. */
export const MARCAS = ["▲", "▼", "△", "▽"] as const;
export type Marca = (typeof MARCAS)[number];

export const MOTIVOS_DE_GRUPO = [
  "base",
  "conglomerados",
  "extremo",
  "sin_casos",
  "no_cuadra",
  "fuera_de_familia",
  "suprimida",
  "base_insuficiente",
] as const;
export type MotivoDeGrupo = (typeof MOTIVOS_DE_GRUPO)[number];

export const MOTIVOS_DE_OMISION = ["propia_pregunta", "tope", "no_sirve", "excluida"] as const;
export type MotivoDeOmision = (typeof MOTIVOS_DE_OMISION)[number];

export const PRUEBAS = ["z", "rao_scott", "umbral"] as const;
export const CORRECCIONES = ["bonferroni_fila", "bh_informe"] as const;
export const FRAGILES = ["contorno", "ocultar"] as const;
export const ORIGENES_DE_REGLA = ["estudio", "propuesta"] as const;

// --- Respuesta -------------------------------------------------------------------------------------

export type TotalDeDiferencias = {
  /** Proporción de 0 a 1; `null` si el motor no la dio. */
  valor: number | null;
  base: number | null;
  estado: EstadoDeCelda | null;
  /** Solo en modo `otra`. */
  valor_otra: number | null;
};

export type GrupoDeDiferencias = {
  codigo: string | null;
  etiqueta: string | null;
  base: number | null;
  valor: number | null;
  estado_celda: EstadoDeCelda | null;
  /** Solo en modo `otra`. */
  valor_otra: number | null;
  resto: number | null;
  /** `valor` menos `resto`, en proporción (por 100 son puntos). */
  diferencia: number | null;
  p: number | null;
  p_ajustado: number | null;
  veredicto: Veredicto | null;
  direccion: Direccion | null;
  /** La flecha que se dibuja; `null` sin marca. */
  marca: Marca | null;
  motivo: MotivoDeGrupo | null;
  motivo_texto: string | null;
};

export type AvisoDeDiferencias = {
  /** Texto libre del motor (`parte_abstenida`, `no_cuadra`, `agrupacion_homonima`...): la tarjeta escribe su mensaje, una vez. */
  codigo: string;
  mensaje: string;
  /** El resto de los campos del aviso (variables, grupos, códigos, casos), tal como llegan. */
  datos: Record<string, unknown>;
};

export type OmisionDeDiferencias = {
  por: string | null;
  motivo: MotivoDeOmision | null;
  mensaje: string;
};

export type ReglaDeDiferencias = {
  version: number | null;
  prueba: (typeof PRUEBAS)[number] | null;
  correccion: (typeof CORRECCIONES)[number] | null;
  alfa: number | null;
  umbral_puntos: number | null;
  base_minima: number | null;
  conglomerados_minimos: number | null;
  conglomerado: string | null;
  estrato: string | null;
  fragiles: (typeof FRAGILES)[number] | null;
  tendencia: boolean | null;
  incluir_ns: boolean | null;
  max_letras: number | null;
  origen: (typeof ORIGENES_DE_REGLA)[number] | null;
};

/** Lo que una parte de "Con el total" comparte con una respuesta de `por`. */
export type CuerpoDeTarjeta = {
  estado: EstadoDeDiferencias;
  variable: string | null;
  codigo: string | null;
  etiqueta: string | null;
  otra: string | null;
  etiqueta_otra: string | null;
  por: string | null;
  etiqueta_por: string | null;
  corte: Filtro[];
  total: TotalDeDiferencias;
  grupos: GrupoDeDiferencias[];
  partes: CuerpoDeTarjeta[];
  omitidos: OmisionDeDiferencias[];
  nota: string[];
  motivo: MotivoDeLaTarjeta | null;
  avisos: AvisoDeDiferencias[];
};

/** Una parte de "Con el total": una por filtro declarado, con la forma de una respuesta `por`. */
export type ParteDeDiferencias = CuerpoDeTarjeta;

export type RespuestaDeDiferencias = CuerpoDeTarjeta & {
  modo: ModoDeDiferencias;
  ponderado: boolean | null;
  proteccion: ProteccionDeDiferencias | null;
  regla: ReglaDeDiferencias;
  base_datos: string | null;
  /** Valores fuera de una lista cerrada que el normalizador no pudo tipar: uno por línea, en llano. */
  anomalias: string[];
};

