/**
 * Lo que el escenario necesita de quien lo monta (contrato de escenas, 4): el documento, lo que
 * la portada y la ficha dicen del estudio, los rótulos y las cifras de cada grupo de carga.
 *
 * El escenario no sabe de dónde vienen las cifras. `useCargas` es un hook que recibe los grupos
 * de una escena (`resolverEscena`) y devuelve la carga de cada bloque de cada grupo:
 *
 * - en la app, `useCargasEnVivo` (`estado/useCargasEnVivo.ts`) los pide al motor con `useResultados`;
 * - en el visor publicado, `useCargasDelPaquete` (`visor-tablero/`) los lee del paquete. Lo que
 *   el paquete todavía no trae (gráficos propios, comparaciones) vuelve como `no_publicado` y el
 *   bloque lo dice en su lugar.
 *
 * `useCargas` debe ser una función estable (definida a nivel de módulo): se llama como hook en
 * cada escena dibujada.
 *
 * Archivo puro: solo tipos y constantes.
 */

import type { ComponentType } from "react";
import type { CargaDeBloque, EtiquetasDeCategorias, ListasDePreguntas, Resaltado } from "../modelo/contratoVista";
import type { GeoDelTablero } from "../modelo/geo";
import type { Celda, Escena, Recorrido, Resultado, Tablero } from "../modelo/tipos";
import type { DatosDelEstudio } from "../vista/maquetas/comun";
import type { AccionDelBuscador, HechoEnVivo } from "../vista/accionesDelBuscador";
import type { HechoDelMenu, ModeloDelMenu } from "../vista/opcion/modeloDelMenu";
import type { TarjetaParaDibujar } from "../modelo/tarjetaDeDiferencias";
import type { GrupoDeCarga } from "./entradas";

/**
 * La carga de un bloque en una escena: la de siempre o "este origen no trae sus cifras". `causa: "filtro"`: el origen
 * trae el gráfico, pero no con el filtro pedido (el tablero publicado solo calcula los estados declarados).
 */
export type CargaDeEscena = CargaDeBloque | { estado: "no_publicado"; causa?: "filtro" };

export type CargasDeGrupos = {
  /** Carga de cada bloque por grupo (`GrupoDeCarga.clave`) e id. */
  porGrupo: Readonly<Record<string, Readonly<Record<string, CargaDeEscena>>>>;
  /** Falta alguna cifra del pedido vigente (la readiness). */
  calculando: boolean;
};

export type UsarCargasDeEscena = (grupos: readonly GrupoDeCarga[]) => CargasDeGrupos;

/** Hasta cuántos grupos pide una escena: una comparación con cifras destacadas y gráficos propios llega a cuatro. */
export const MAX_GRUPOS_DE_CARGA = 4;

export type FuenteDeEscenas = {
  tablero: Tablero;
  recorrido: Recorrido;
  estudio: DatosDelEstudio;
  /** Ficha técnica del estudio (escenas de cierre y metodología). */
  ficha: CargaDeBloque;
  useCargas: UsarCargasDeEscena;
  categorias?: EtiquetasDeCategorias;
  imagenes?: Readonly<Record<string, string>>;
  geo?: GeoDelTablero | null;
  errorDeGeo?: string;
  listas?: ListasDePreguntas;
  enunciados?: Readonly<Record<string, string>>;
  /** Lo que dice el lugar de un bloque que no está en el documento (el visor: el paquete no lo trae). */
  avisoSinBloque?: { titulo: string; detalle: string };
  /**
   * ¿La escena citaba un bloque que este origen no trae? El visor suelta esas referencias al leer el paquete; la
   * escena lo dice en su zona de evidencia (`avisoSinBloque`) en vez de mostrar otra cosa.
   */
  conAusentes?: (escena: Escena) => boolean;
  /**
   * Responder en vivo durante la presentación (contrato de escenas, 4.1). Solo la app la trae: el tablero publicado
   * no la tiene y Presentar no ofrece "Preguntar". Todo lo suyo llega por aquí, así no entra al visor.
   */
  vivo?: CapacidadEnVivo;
  /**
   * La escena se dibuja para editarla (el escenario de la vista de armado): un elemento sin contenido todavía, como
   * una cita recién añadida, se muestra con su texto de sitio para poder elegirlo. Fuera de la edición no se dibuja.
   */
  edicion?: boolean;
};

// --- Responder en vivo ---------------------------------------------------------------------------

/**
 * Una opción pulsada en un gráfico de la escena (clic, toque o teclado): la categoría que dice la marca, su celda y su
 * resultado tal como los publicó el motor, y dónde está en pantalla (para colocar el menú y devolverle el foco).
 */
export type OpcionDeEscena = {
  /** Id del bloque (o del gráfico propio o traído) de la entrada. */
  bloque: string;
  categoria: { variable: string; codigo: string };
  celda: Celda | null;
  resultado: Resultado | null;
  /** La marca pulsada. */
  elemento: Element;
  /** Dónde se pulsó, en píxeles de pantalla; con el teclado, `null`. */
  punto: { x: number; y: number } | null;
};

/** Lo que el control en vivo necesita de Presentar. */
export type EntradaDelVivo = { fuente: FuenteDeEscenas; escenas: readonly Escena[]; indice: number; activa: string | null };

/** Aviso del modo en vivo: la escena se guardó o el motor no pudo responder (con su causa). */
export type MensajeDelVivo = { id: number; tipo: "guardada" | "error"; texto: string };

/** Lo que pasó al pedir "Guardar como escena". */
export type ResultadoDeGuardar =
  | { tipo: "guardada"; indice: number }
  /** Usa un filtro que el tablero no declara: se ofrece declararlo (y, con dos, permitir combinarlos). */
  | { tipo: "declarar"; texto: string }
  | { tipo: "no_se_puede"; causa: string };

/** El estado en vivo de la escena que está en pantalla y lo que se puede hacer con él. */
export type ControlDelVivo = {
  /** Las escenas con la escena viva en su lugar (las demás, las del guion). */
  escenas: readonly Escena[];
  /** La fuente con el recorrido que lleva los gráficos traídos. */
  fuente: FuenteDeEscenas;
  /** Hay algo hecho en vivo sobre la escena. */
  enVivo: boolean;
  /** Una respuesta espera sus cifras: la escena sigue como estaba hasta que lleguen todas. */
  calculando: boolean;
  /** La escena admite responder en vivo (una escena con clase, no). */
  disponible: boolean;
  buscador: boolean;
  abrirBuscador: () => void;
  cerrarBuscador: () => void;
  acciones: readonly AccionDelBuscador[];
  hacer: (h: HechoEnVivo) => void;
  /** Clic, toque o teclado en una opción de un gráfico de la escena: abre su menú. */
  alOpcion: (opcion: OpcionDeEscena) => void;
  /** El menú de la opción pulsada, o `null`. */
  menu: ModeloDelMenu | null;
  /** Elige una acción del menú (guardar la decide quien monta, con su pregunta de declarar). */
  elegirDelMenu: (h: HechoDelMenu) => void;
  cerrarMenu: () => void;
  /** La tarjeta de diferencias abierta, lista para dibujar, o `null`. */
  tarjeta: TarjetaParaDibujar | null;
  /** Cambia el grupo de la tarjeta o pone otra respuesta al lado, sin cerrarla. */
  alFicha: (por: string, otra: string | null) => void;
  cerrarTarjeta: () => void;
  /** Opción marcada en cada gráfico (por id): la del menú abierto, la de la tarjeta y la resaltada en vivo. */
  resaltados: Readonly<Record<string, Resaltado>>;
  /** Por qué no se puede guardar lo que se ve como escena, o `null`. */
  causaSinGuardar: string | null;
  volver: () => void;
  guardar: (declarar?: boolean) => ResultadoDeGuardar;
  mensaje: MensajeDelVivo | null;
  callar: () => void;
  /** Bloques (por id) de la respuesta que espera sus cifras: la señal de espera se ve sobre ellos. */
  esperan: ReadonlySet<string>;
  /**
   * Lo vigente en el instante en que se pregunta, sin esperar al próximo dibujo (Esc decide con esto: entre elegir una
   * respuesta y volver a dibujar no hay un momento en que la escena parezca del guion).
   */
  ahora: () => { buscador: boolean; fuera: boolean; menu: boolean; tarjeta: boolean };
};

/** Lo que Presentar le pide al escenario en vivo para el teclado (Esc por capas). */
export type EnlaceDelVivo = {
  /** Esc: cierra lo abierto del modo en vivo o vuelve al guion. `false` si no había nada que atender. */
  escape: () => boolean;
  /** ¿El buscador o la pregunta de guardar están abiertos? Mientras tanto las teclas de la presentación no actúan. */
  capaAbierta: () => boolean;
};

/** Lo que Presentar dibuja con la capacidad en vivo: el escenario con su buscador, sus controles y sus avisos. */
export type PropsDelVivo = {
  vivo: CapacidadEnVivo;
  fuente: FuenteDeEscenas;
  escenas: readonly Escena[];
  indice: number;
  movimientoReducido: boolean;
  /** El mapa del tablero en el pie de la escena. */
  mapa: boolean;
  /** Lugares de la barra de Presentar: el de "Preguntar" y el de los controles fuera del guion. */
  ranura: { preguntar: HTMLElement | null; fuera: HTMLElement | null };
  /** Otra cosa ocupa la presentación (la rejilla de escenas, el mapa, los atajos, el fin): el teclado no es suyo. */
  inactivo: boolean;
  /** Presentar decide Esc por capas: el escenario en vivo le deja aquí cómo cerrar lo suyo (`null` al desmontarse). */
  enlazar: (enlace: EnlaceDelVivo | null) => void;
  /** Se espera una respuesta del motor: la barra de Presentar no se aparta mientras tanto. */
  alEsperar: (esperando: boolean) => void;
  /** La escena guardada quedó en `indice`: Presentar pasa a ella. */
  alGuardada: (indice: number) => void;
  /** Se entró o se salió del modo en vivo (la reproducción automática se detiene fuera del guion). */
  alCambiar: (enVivo: boolean) => void;
};

export type CapacidadEnVivo = {
  /** Hook estable (de módulo) con el estado en vivo de la escena. */
  usar: (e: EntradaDelVivo) => ControlDelVivo;
  Componente: ComponentType<PropsDelVivo>;
  /** Base activa: los cruces solo se calculan en ella. */
  activa: string | null;
};

export const CARGANDO: CargaDeBloque = { estado: "cargando" };

/** Lo que dice un bloque de un grupo que pasa el tope: nunca se queda esperando una cifra que no se pidió. */
export const FUERA_DEL_TOPE: CargaDeBloque = { estado: "error", mensaje: "La escena pide más cifras de las que se calculan a la vez: quita un bloque o una cifra destacada." };

/** Los grupos que pasan el tope, con sus bloques en `FUERA_DEL_TOPE`. */
export function gruposFueraDelTope(grupos: readonly GrupoDeCarga[]): Record<string, Record<string, CargaDeEscena>> {
  return Object.fromEntries(grupos.slice(MAX_GRUPOS_DE_CARGA).map((g) => [g.clave, Object.fromEntries(g.pagina.bloques.map((b) => [b.id, FUERA_DEL_TOPE]))]));
}

/** Lo que dice un bloque cuyo origen no trae las cifras (el tablero publicado, con un gráfico propio o una comparación). */
export const AVISO_NO_PUBLICADO = { titulo: "Sin datos", detalle: "El tablero publicado no trae las cifras de este gráfico." } as const;

/** Lo que dice un bloque cuyo gráfico el origen trae, pero no con el filtro pedido. */
export const AVISO_SIN_ESTE_FILTRO = { titulo: "Sin datos", detalle: "No disponible con este filtro" } as const;

/** El aviso de una carga que el origen no trae. */
export const avisoNoPublicado = (c: { estado: "no_publicado"; causa?: "filtro" }) => (c.causa === "filtro" ? AVISO_SIN_ESTE_FILTRO : AVISO_NO_PUBLICADO);
