/**
 * Lo que el escenario necesita de quien lo monta (contrato de escenas, 4): el documento, lo que
 * la portada y la ficha dicen del estudio, los rótulos y las cifras de cada grupo de carga.
 *
 * El escenario no sabe de dónde vienen las cifras. `useCargas` es un hook que recibe los grupos
 * de una escena (`resolverEscena`) y devuelve la carga de cada bloque de cada grupo:
 *
 * - en la app, `useCargasEnVivo` (`estado/useCargasEnVivo.ts`) los pide al motor con `useResultados`;
 * - en el visor publicado, `useCargasDelPaquete` (`visor-tablero/`) los lee del paquete. Lo que
 *   el paquete no trae vuelve como `no_publicado` y el bloque lo dice en su lugar.
 *
 * `useCargas` debe ser una función estable (definida a nivel de módulo): se llama como hook en
 * cada escena dibujada.
 *
 * Archivo puro: tipos, constantes y funciones sin estado.
 */

import type { ComponentType, ReactNode } from "react";
import type { CargaDeBloque, EtiquetasDeCategorias, ListasDePreguntas, Resaltado } from "../modelo/contratoVista";
import type { GeoDelTablero } from "../modelo/geo";
import type { Celda, Escena, Recorrido, Resultado, Tablero } from "../modelo/tipos";
import type { DatosDelEstudio } from "../vista/maquetas/comun";
import type { AccionDelBuscador, HechoEnVivo } from "../vista/accionesDelBuscador";
import type { FichaDeFoco } from "../vista/fichas/modeloDeFichas";
import type { EleccionDeForma, OfertaDeForma } from "../vista/fichas/modeloDeForma";
import type { HechoDelMenu, ModeloDelMenu } from "../vista/opcion/modeloDelMenu";
import type { TarjetaParaDibujar } from "../modelo/tarjetaDeDiferencias";
import type { NivelDePresentar } from "../modelo/exploracion";
import type { PreguntaEnVivo, RepartoEnVivo } from "../modelo/consultasEnVivo";
import type { GrupoDeCarga, OpcionesDeEscena } from "./entradas";
import type { GruposDe } from "./pedidoComparado";
import type { PiezaDeRepisa } from "./Repisa";
import type { VueloDesdeFuera } from "./vueloDeFoco";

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

export type UsarTarjetaDeEscena = (escena: Escena) => TarjetaParaDibujar | null;

/** Lo que se puede hacer con la tarjeta guardada de una escena, en Presentar: lleva al modo en vivo. */
export type AccionesDeTarjeta = { alFicha: (por: string, otra: string | null) => void; alCerrar: () => void };

/** Hasta cuántos grupos pide una escena: una comparación con cifras destacadas y gráficos propios llega a cuatro. */
export const MAX_GRUPOS_DE_CARGA = 4;

export type FuenteDeEscenas = {
  tablero: Tablero;
  recorrido: Recorrido;
  estudio: DatosDelEstudio;
  /** Ficha técnica del estudio (escenas de cierre y metodología). */
  ficha: CargaDeBloque;
  useCargas: UsarCargasDeEscena;
  /**
   * La tarjeta de diferencias guardada en una escena (contrato E3, 21.5), lista para dibujar, o `null` si la escena no
   * guarda una. Hook estable como `useCargas`: la app la pide al motor (`estado/useTarjetasDeEscena.ts`) y el visor la
   * lee del paquete (`escenas/useTarjetaDeOrigen.ts`). Sin él, las escenas se dibujan sin su tarjeta.
   */
  useTarjeta?: UsarTarjetaDeEscena;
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
   * Los grupos de una pregunta contados con un corte, en la base del bloque (`pedidoComparado.ts`): en la app, de
   * `GET /fuente?filtro=`; en el visor, de `categorias_de_comparar` del archivo de la escena. Con ellos se eligen los
   * 12 grupos de toda vía y se piden por partes los gráficos que no salen de un cruce.
   */
  gruposDe?: GruposDe;
  /**
   * La forma y los grupos de cada gráfico comparado ("Ver como"), por la clave de su entrada, y cómo cambiarlos: en vivo,
   * los que elige el lector (se superponen a los guardados y "Guardar como escena" los escribe); en Armar, los de la
   * entrada misma. El tablero publicado no la trae: dibuja lo guardado.
   */
  formas?: FormasDeLaFuente;
  /** El visor con un paquete anterior a la tanda 8: se resuelve con la regla de entonces (`OpcionesDeEscena.reglaAnterior`). */
  reglaAnterior?: boolean;
  /** El visor: si un cruce se publicó en paneles o por sustitución (`OpcionesDeEscena.panelesPublicados`). */
  panelesPublicados?: OpcionesDeEscena["panelesPublicados"];
  /**
   * La escena se dibuja para editarla (el escenario de la vista de armado): un elemento sin contenido todavía, como
   * una cita recién añadida, se muestra con su texto de sitio para poder elegirlo. Fuera de la edición no se dibuja.
   */
  edicion?: boolean;
};

/** Lo elegido en "Ver como" en la escena que está en pantalla, y cómo cambiarlo. */
export type FormasDeLaFuente = {
  elecciones: Readonly<Record<string, EleccionDeForma>>;
  elegir: (clave: string, eleccion: EleccionDeForma | null) => void;
  /**
   * Por qué esa elección no se puede en esta fuente, o `null`. La da el tablero publicado, que no trae las cifras de una
   * forma o de unos grupos que nadie guardó: con ella la herramienta se ve apagada con su causa antes de pulsarla. Ausente
   * (la app, que pide las cifras al motor): todo lo que la regla ofrece se puede.
   */
  causaDe?: (clave: string, eleccion: EleccionDeForma | null) => string | null;
  /** Lo que cada gráfico comparado dice de sí (su forma y sus grupos): Armar lo lee para decir por qué no se ve lo guardado. */
  informar?: (clave: string, oferta: OfertaDeForma | null) => void;
  /**
   * El reparto entre gráfico y tabla del paso que se ve (la sala lo lleva en sus condiciones, entra al hilo y se
   * deshace). Ausente: cada gráfico guarda el suyo.
   */
  reparto?: RepartoDeLaFuente;
};

/** El reparto pedido (`null`: el inicial de cada gráfico en su ancho) y cómo pedir otro. */
export type RepartoDeLaFuente = { pedido: RepartoEnVivo | null; elegir: (r: RepartoEnVivo) => void };

// --- Responder en vivo ---------------------------------------------------------------------------

/**
 * Una opción pulsada en un gráfico de la escena (clic, toque o teclado): la categoría que dice la marca, su celda y su
 * resultado tal como los publicó el motor, y dónde está en pantalla (para colocar el menú y devolverle el foco).
 */
export type OpcionDeEscena = {
  /** Id del bloque (o del gráfico propio o traído) de la entrada. */
  bloque: string;
  /** En una comparación, el lado de la entrada. */
  lado: "a" | "b" | null;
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
export type MensajeDelVivo = { id: number; tipo: "guardada" | "error" | "aviso"; texto: string };

/** Lo que pasó al pedir "Guardar como escena". */
export type ResultadoDeGuardar =
  | { tipo: "guardada"; indice: number }
  /** Usa un filtro que el tablero no declara: se ofrece declararlo (y, con dos, permitir combinarlos). */
  | { tipo: "declarar"; texto: string }
  | { tipo: "no_se_puede"; causa: string };

/** Los gráficos a la vista en foco y los que esperan en la repisa. */
export type FocoDeEscena = {
  claves: readonly string[];
  /** Dos gráficos en relación (con su canal), no uno al lado del otro. */
  relacion: boolean;
  titulo: string;
  repisa: readonly PiezaDeRepisa[];
};

/** El foco listo para dibujar: con su marco (hilo, título y línea de estado) y lo que hace una pieza de la repisa. */
export type FocoDibujado = FocoDeEscena & { marco: ReactNode; alFoco?: (clave: string) => void; alLado?: (clave: string) => void };

/** El hilo de pasos de la escena: dónde se está y lo que se puede hacer desde ahí. */
export type ControlDeExploracion = {
  nivel: NivelDePresentar;
  /** Los pasos dados, hasta el que se ve. */
  pasos: readonly { indice: number; texto: string; actual: boolean }[];
  foco: FocoDeEscena | null;
  /** Claves de los gráficos que se pueden poner en foco, en el orden de la escena. */
  enfocables: readonly string[];
  puede: { atras: boolean; rehacer: boolean; retomar: boolean };
  /**
   * Lo que el paso tiene puesto y lo que se puede cambiar (comparar, filtros, al lado, frente al total), con sus listas y
   * sus causas; vacías en la escena completa. De ahí salen las herramientas de la esfera del gráfico y la línea de estado
   * del marco: ya no se dibujan como una fila de botones.
   */
  fichas: readonly FichaDeFoco[];
  /** Lo que hace una ficha o una acción de su lista. */
  hacer: (h: HechoDelMenu) => void;
  /** Pone o quita la raya del total. Devuelve la causa por la que no se puede, o `null`. */
  alternarTotal: () => string | null;
  /** Pone un gráfico de la escena junto al que está a la vista. */
  alLado: (clave: string) => void;
  enfocar: (clave: string) => void;
  escenaCompleta: () => void;
  /** ¿Hay un gráfico después (1) o antes (-1) del que está en foco? */
  hayVecino: (sentido: 1 | -1) => boolean;
  otroGrafico: (sentido: 1 | -1) => boolean;
  /** Un paso atrás (o dejar de esperar una respuesta). `false` en el guion. */
  atras: () => boolean;
  rehacer: () => void;
  retomar: () => void;
  irAlPaso: (indice: number) => void;
  volverAlGuion: () => void;
};

/** Una respuesta de "Respuestas": un paso de una escena, en palabras. */
export type RespuestaVista = {
  clave: string;
  /** Número de la escena, desde 1. */
  escena: number;
  titulo: string;
  condiciones: string[];
  anclada: boolean;
  /** Es lo que se ve. */
  actual: boolean;
  causaSinGuardar: string | null;
};

export type ResultadoDeGuardarVarias = { tipo: "guardadas"; cuantas: number } | { tipo: "declarar"; texto: string } | { tipo: "no_se_puede"; causa: string };

/** Lo respondido en todas las escenas. */
export type ControlDeRespuestas = {
  total: number;
  listar: () => RespuestaVista[];
  /** Pide reabrir una respuesta; devuelve el lugar de su escena en el guion. */
  abrir: (clave: string) => number | null;
  anclar: (clave: string) => void;
  guardar: (claves: readonly string[], declarar?: boolean) => ResultadoDeGuardarVarias;
};

/** Lo que Presentar deja manejar a la sala en vivo: sus mandos y cómo están. */
export type MandosDePresentar = {
  indice: number;
  total: number;
  fin: boolean;
  rejilla: boolean;
  mapa: boolean;
  expositor: boolean;
  atajos: boolean;
  automatica: boolean;
  enPausa: boolean;
  /** La reproducción automática está detenida mientras tanto. */
  retenida: boolean;
  siguiente: () => void;
  anterior: () => void;
  ir: (indice: number) => void;
  alternarRejilla: (abierta?: boolean) => void;
  alternarMapa: (abierto?: boolean) => void;
  alternarAtajos: (abiertos?: boolean) => void;
  /** `null` si no se ofrece. */
  alternarExpositor: (() => void) | null;
  alternarAutomatica: () => void;
  alternarPantallaCompleta: () => void;
  explorar: (() => void) | null;
  terminar: () => void;
  /** Milisegundos de la escena en la reproducción automática. */
  espera: () => number;
  /** La narración bajo la escena (el párrafo de la lectura), prendida. Ausente donde no se ofrece. */
  narracion?: boolean;
  alternarNarracion?: () => void;
  /** Ninguna escena del recorrido tiene párrafo de lectura: la narración se ofrece apagada, con su causa. */
  sinNarracion?: boolean;
  /** El puntero de la sala: apagado, láser o reflector. */
  puntero?: "apagado" | "laser" | "reflector";
  ponerPuntero?: (p: "apagado" | "laser" | "reflector") => void;
};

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
  /** El hilo de pasos: gráfico en foco, paso atrás, retomar. */
  exploracion: ControlDeExploracion;
  respuestas: ControlDeRespuestas;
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
  /** La tarjeta guardada de la escena está a la vista: elegir una ficha o cerrarla pasa al modo en vivo. `null` si no. */
  guardada: AccionesDeTarjeta | null;
  /** De qué opción es la tarjeta que se ve (para devolverle el foco al cerrarla), o `null`. */
  opcionDeLaTarjeta: { bloque: string; lado: "a" | "b" | null; codigo: string } | null;
  /** Opción marcada en cada gráfico (por la clave de su entrada o por id): la del menú, la de la tarjeta y la resaltada. */
  resaltados: Readonly<Record<string, Resaltado>>;
  /** Por qué no se puede guardar lo que se ve como escena, o `null`. */
  causaSinGuardar: string | null;
  /** Las preguntas de la sala (con ellas "Ordenar" sabe si una lista es ordinal); ausente, se decide por el tipo. */
  preguntas?: ReadonlyMap<string, PreguntaEnVivo>;
  volver: () => void;
  guardar: (declarar?: boolean) => ResultadoDeGuardar;
  mensaje: MensajeDelVivo | null;
  /** Dice algo al pie de la escena (por qué no se puede). */
  avisar: (texto: string) => void;
  callar: () => void;
  /** Bloques (por id) de la respuesta que espera sus cifras: la señal de espera se ve sobre ellos. */
  esperan: ReadonlySet<string>;
  /**
   * Lo vigente en el instante en que se pregunta, sin esperar al próximo dibujo (el teclado y los gestos deciden con esto:
   * entre elegir una respuesta y volver a dibujar no hay un momento en que la escena parezca del guion).
   */
  ahora: () => { buscador: boolean; menu: boolean; nivel: NivelDePresentar };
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
  /** La sala (raíz de Presentar) y el lugar de su barra. */
  sala: HTMLElement | null;
  barra: HTMLElement | null;
  /** Lugar de la lista de respuestas en la pantalla final; `null` si no se ve. */
  ranuraFinal: HTMLElement | null;
  mandos: MandosDePresentar;
  /** Se espera una respuesta del motor: la barra de Presentar no se aparta mientras tanto. */
  alEsperar: (esperando: boolean) => void;
  /** La escena guardada quedó en `indice`: Presentar pasa a ella. */
  alGuardada: (indice: number) => void;
  /** Se entró o se salió del modo en vivo (la reproducción automática se detiene fuera del guion). */
  alCambiar: (enVivo: boolean) => void;
  /** La escena a la vista tiene todas sus cifras y su tarjeta (o su causa): la reproducción automática cuenta desde ahí. */
  alListo: (listo: boolean) => void;
  /** La sala se abrió desde un bloque de la página: vuela de ella (y entra en foco, si se pidió). */
  desdeFuera?: VueloDesdeFuera | null;
};

export type CapacidadEnVivo = {
  /** Hook estable (de módulo) con el estado en vivo de la escena. */
  usar: (e: EntradaDelVivo) => ControlDelVivo;
  Componente: ComponentType<PropsDelVivo>;
  /** Los atajos de teclado de la sala. */
  Atajos: ComponentType<{ conExpositor: boolean }>;
  /** Base activa: los cruces solo se calculan en ella. */
  activa: string | null;
};

/** Cómo resuelve el escenario (y quien pide sus mismas cifras, como Armar) las escenas de esta fuente. */
export const opcionesDeLaFuente = (fuente: Pick<FuenteDeEscenas, "gruposDe" | "formas" | "reglaAnterior" | "panelesPublicados">): OpcionesDeEscena => ({
  ...(fuente.gruposDe ? { gruposDe: fuente.gruposDe } : {}),
  ...(fuente.formas ? { elecciones: fuente.formas.elecciones } : {}),
  ...(fuente.reglaAnterior ? { reglaAnterior: true } : {}),
  ...(fuente.panelesPublicados ? { panelesPublicados: fuente.panelesPublicados } : {}),
});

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

/** La carga de un gráfico comparado que el origen no trae con este corte: el gráfico entero, Total incluido, lo dice. */
export const SIN_ESTE_CORTE: CargaDeEscena = { estado: "no_publicado", causa: "filtro" };

/** El aviso de una carga que el origen no trae. */
export const avisoNoPublicado = (c: { estado: "no_publicado"; causa?: "filtro" }) => (c.causa === "filtro" ? AVISO_SIN_ESTE_FILTRO : AVISO_NO_PUBLICADO);
