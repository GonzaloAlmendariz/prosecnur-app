/**
 * Responder en vivo durante la presentación (contrato de escenas, 4.1; diseño, "Responder en vivo"): lo que se
 * cambia sobre la escena que está en pantalla para contestar una pregunta del público, y las consultas que eso pide.
 *
 * - **Filtrar**: un par pregunta y opción que se suma al filtro de la escena y lo reemplaza en la misma pregunta.
 * - **Comparar por**: cada bloque comparable pasa a su consulta comparada (`consultaComparada.ts`, 1.10).
 * - **Traer un gráfico**: una pregunta del estudio entra a la escena como gráfico propio provisional, con la consulta
 *   de partida que le daría Diseño (la fábrica que la app inyecta en el contexto, `estado/graficoTraido.ts`). Un gráfico
 *   de una página del tablero entra tal cual, con su id. La composición se recompone (de uno a dos, de dos a tres, hasta
 *   cuatro).
 * - **Conectar gráficos**: un clic en la opción de un gráfico es un filtro más de la escena. El gráfico pulsado no se
 *   filtra a sí mismo: `corteDelBloque` quita del corte el filtro sobre su propia pregunta y marca la opción.
 *
 * Fuera del guion el titular deja de afirmar: nombra lo que se ve y el texto de apoyo se retira.
 *
 * Nada de esto toca el documento: la escena viva es una copia con otro id (así el escenario sabe que cambió y viaja).
 * Ninguna cifra se calcula aquí: solo se arman las consultas que se piden a `POST /resolver`, todas como consulta
 * suelta (un corte en vivo no tiene por qué estar declarado), con el fijo de la página en el corte.
 *
 * Tope de dos preguntas por cifra (ADR 0151 §7): se cuentan el filtro fijo, el de la escena, el de en vivo y el
 * segmento de la comparación, con la misma regla que manda el pedido (`corteDelBloque`). Lo que lo pasa no se pide.
 *
 * Archivo puro: lo prueba `consultasEnVivo.test.ts`.
 */

import { baseDeBloque, baseDePagina, rotuloPropioDelFiltro, territorioDePagina } from "./bases";
import { bloqueComparado, motivoSinComparar } from "./consultaComparada";
import { corteDelBloque, TOPE_DE_FILTROS, variablesPropias } from "./corteDeBloque";
import { filtrosDelLado } from "./maquetas";
import { bloquesDistintos, entradaDe, recomponer } from "./operacionesDeEscenas";
import { MAX_ENTRADAS } from "./composiciones";
import { MARCA_DE_ESCENA_VIVA } from "./idDeEscenaViva";
import { rotuloCorto } from "./rotulos";
import type { Agrupacion, Bloque, Consulta, Escena, Filtro, GraficoPropio, Pagina, Recorrido, Tablero, TipoPregunta, VariableDeFuente } from "./tipos";

// --- Estado -----------------------------------------------------------------------------------

/** Una pregunta traída a la escena en vivo: el id del gráfico propio provisional y su pregunta. */
export type TraidoEnVivo = { id: string; variable: string };

/**
 * La opción de un gráfico cuya tarjeta de diferencias está abierta (menú de una opción): el bloque donde se pulsó, la
 * pregunta y la opción y, en un gráfico partido por grupos, el grupo de la celda. El grupo con que se compara y la otra
 * respuesta no van aquí: cambiarlos no recompone la escena (`ComparacionDeTarjeta`, en el store).
 */
export type TarjetaEnVivo = { bloque: string; lado: "a" | "b" | null; variable: string; codigo: string; segmento: Filtro | null };

/** Una opción resaltada en un gráfico de la escena: las demás de ese gráfico se atenúan. */
export type ResaltadaEnVivo = { bloque: string; variable: string; codigo: string };

/** Lo hecho en vivo sobre una escena. Vacío: la escena del guion. */
export type EstadoEnVivo = {
  filtro: Filtro[];
  comparar: string | null;
  traidos: TraidoEnVivo[];
  /** Tarjeta de diferencias abierta (ausente o `null`: ninguna). */
  tarjeta?: TarjetaEnVivo | null;
  /** La tarjeta guardada de la escena se cerró en vivo: no se ve hasta volver al guion. */
  cerrada?: boolean;
  /** Opción resaltada en un gráfico (ausente o `null`: ninguna). */
  resaltada?: ResaltadaEnVivo | null;
  /**
   * Los gráficos que se pueden ordenar se ven de mayor a menor (ausente o `false`: en su orden). Es presentación de
   * cifras ya publicadas: no pide otra consulta (`escenas/ordenEnVivo.ts`).
   */
  orden?: boolean;
  /**
   * Cuánto sitio tienen el gráfico comparado y su tabla (ausente: el reparto con que empieza cada gráfico en su ancho).
   * Es presentación: no pide otra consulta ni cambia una cifra (`bloques/comparado/reparto/reparto.ts`).
   */
  reparto?: RepartoEnVivo | null;
};

/** El reparto entre gráfico y tabla (el mismo valor que `Reparto` de `bloques/comparado/reparto/reparto.ts`). */
export type RepartoEnVivo = "grafico" | "ambos" | "tabla";

export const SIN_VIVO: EstadoEnVivo = { filtro: [], comparar: null, traidos: [] };

export const hayVivo = (v: EstadoEnVivo & { conTotal?: boolean }): boolean =>
  v.filtro.length > 0 || v.comparar !== null || v.traidos.length > 0 || !!v.tarjeta || !!v.resaltada || !!v.cerrada || !!v.orden || !!v.reparto || v.conTotal === true;

/** El estado sin las partes vacías opcionales: dos estados iguales se escriben igual (el store los compara así). */
export function limpioDeVivo(v: EstadoEnVivo): EstadoEnVivo {
  const { tarjeta, resaltada, cerrada, orden, reparto, ...resto } = v;
  return { ...resto, ...(tarjeta ? { tarjeta } : {}), ...(resaltada ? { resaltada } : {}), ...(cerrada ? { cerrada } : {}), ...(orden ? { orden } : {}), ...(reparto ? { reparto } : {}) };
}

/** Ordena de mayor a menor los gráficos que lo admiten, o vuelve a su orden. */
export const conOrden = (vivo: EstadoEnVivo, orden: boolean): EstadoEnVivo => limpioDeVivo({ ...vivo, orden });

/** Otro reparto entre gráfico y tabla. */
export const conReparto = (vivo: EstadoEnVivo, reparto: RepartoEnVivo | null): EstadoEnVivo => limpioDeVivo({ ...vivo, reparto });

/** Prefijo de los gráficos traídos en vivo: no existe en el documento (los ids del documento llevan guion). */
export const PREFIJO_TRAIDO = "envivo_";

export { escenaDelGuion, MARCA_DE_ESCENA_VIVA } from "./idDeEscenaViva";

// --- Preguntas ---------------------------------------------------------------------------------

/** Una pregunta del estudio, tal como la ofrece el buscador. */
export type PreguntaEnVivo = {
  variable: string;
  /** Rótulo corto: el del tablero o el recorte del enunciado ("Sexo", "Nivel educativo"). */
  nombre: string;
  /** El rótulo es el que el tablero le puso (no un recorte del enunciado). */
  propio?: boolean;
  enunciado: string;
  tipo: TipoPregunta;
  opciones: { codigo: string; etiqueta: string }[];
  /** Pregunta de respuesta única: sirve para filtrar y comparar. */
  corte: boolean;
  /** Sus opciones son una escala (lista ordenada o escala confirmada): su orden es el de la escala. */
  ordinal?: boolean;
  /**
   * Cuántas de sus opciones tienen casos en la base, si la fuente las cuenta. Con una sola, comparar por ella daría un
   * solo grupo (la pregunta de consentimiento en una base limpia: todos aceptaron). Ausente: no se sabe.
   */
  conCasos?: number;
};

/** ¿Se puede comparar por la pregunta? No si todos sus casos están en una sola opción. */
export const daGrupos = (p: Pick<PreguntaEnVivo, "conCasos">): boolean => p.conCasos === undefined || p.conCasos >= 2;

/** Cuántas opciones de la pregunta tienen casos en la base; `undefined` si la fuente no las cuenta (sin categorías). */
export const opcionesConCasos = (v: Pick<VariableDeFuente, "categorias">): number | undefined => (v.categorias.length ? v.categorias.filter((c) => c.n > 0).length : undefined);

/**
 * La misma regla que `daGrupos`, sobre una pregunta de la fuente: la usan las listas del editor (Comparar por, Niveles, la
 * pregunta de partida de un resumen) para no ofrecer la que tiene todos sus casos en una opción (el consentimiento de una
 * base limpia) ni la que no tiene casos (la que solo responde quien no aceptó).
 */
export const variableDaGrupos = (v: Pick<VariableDeFuente, "categorias">): boolean => daGrupos({ conCasos: opcionesConCasos(v) });

/** Las preguntas de la fuente con su rótulo corto y sus opciones (las categorías con casos o, sin ellas, las del instrumento). */
export function preguntasEnVivo(variables: readonly VariableDeFuente[], rotulo: (variable: string) => string): PreguntaEnVivo[] {
  return variables.map((v) => {
    const fuente = v.categorias.length ? v.categorias : v.opciones;
    const propio = rotulo(v.variable);
    return {
      variable: v.variable,
      nombre: propio || rotuloCorto(v.etiqueta) || v.variable,
      propio: !!propio,
      enunciado: v.etiqueta.trim(),
      tipo: v.tipo,
      opciones: fuente.map((o) => ({ codigo: o.codigo, etiqueta: (o.etiqueta ?? "").trim() || o.codigo })),
      corte: v.sirve_como_corte,
      ...(v.tipo === "escala" || v.ordinal === true || v.escala_confirmada === true ? { ordinal: true } : {}),
      ...(v.categorias.length ? { conCasos: opcionesConCasos(v) } : {}),
    };
  });
}

// --- Escena viva -------------------------------------------------------------------------------

export type ContextoEnVivo = {
  tablero: Tablero;
  /** El recorrido del guion. */
  recorrido: Recorrido;
  /** Base activa: la de un bloque sin base propia. */
  activa: string | null;
  /**
   * Bases donde los cruces no se calculan (`cruce_fuera_de_la_activa`): las hijas de repeats que no son la activa. Las
   * demás bases se cruzan con su propia configuración (enmienda del ADR 0151, 2026-12-19). Sin el dato, ninguna.
   */
  sinCruce?: ReadonlySet<string>;
  preguntas: ReadonlyMap<string, PreguntaEnVivo>;
  /** Nombre corto de un bloque, para el titular fuera del guion. */
  nombreDe: (bloque: Bloque, pagina: Pagina | null) => string;
  /**
   * Cómo se arma el gráfico de una pregunta traída. La app inyecta la fábrica de Diseño (`estado/graficoTraido.ts`), que
   * sabe el tipo y la medida de partida de cualquier pregunta. Sin ella vale `graficoTraidoDePartida`, que no carga las
   * reglas de Diseño: es la del tablero publicado (solo trae gráficos de su página, que no pasan por aquí).
   */
  traer?: FabricaDelTraido;
};

/** Arma el gráfico propio provisional de una pregunta traída, o `null` si no sabe traerla. */
export type FabricaDelTraido = (t: TraidoEnVivo, p: Pick<PreguntaEnVivo, "variable" | "tipo" | "enunciado">) => GraficoPropio | null;

/**
 * La fábrica de quien no tiene las reglas de Diseño: una pregunta de respuesta única se trae en barras con su frecuencia,
 * que es lo mismo que arma Diseño para ella (lo comprueba `consultasEnVivo.test.ts`). De otro tipo no se sabe cuál es su
 * gráfico de partida ni su medida, y no se adivina: no se trae.
 */
export const graficoTraidoDePartida: FabricaDelTraido = (t, p) =>
  p.tipo === "unica"
    ? {
        id: t.id,
        tipo: "barras",
        consulta: { medida: "frecuencia", variables: [p.variable], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null },
        aspecto: { titulo: p.enunciado.trim() || p.variable },
        interaccion: {},
      }
    : null;

/** ¿El id es el de un bloque de una página del tablero? */
const esDeUnaPagina = (tablero: Tablero, id: string): boolean => tablero.paginas.some((p) => p.bloques.some((b) => b.id === id));

/** El filtro de la escena con el de en vivo: el de en vivo reemplaza al de la escena en la misma pregunta. */
export const filtroEnVivo = (escena: Pick<Escena, "estado">, vivo: Pick<EstadoEnVivo, "filtro">): Filtro[] => filtrosDelLado(escena.estado.filtro, vivo.filtro);

/** Titular que nombra lo que se ve: el nombre del bloque, "A y b" o "A y 2 gráficos más"; en la vista general, la página. */
export function titularEnVivo(nombres: readonly string[], pagina: string | null): string {
  if (pagina) return pagina;
  const n = nombres.filter((x) => x.trim());
  if (!n.length) return "";
  if (n.length === 1) return n[0];
  const segundo = n[1].charAt(0).toLocaleLowerCase("es") + n[1].slice(1);
  if (n.length === 2) return `${n[0]} y ${segundo}`;
  return `${n[0]} y ${n.length - 1} gráficos más`;
}

export type Ubicado = { bloque: Bloque; pagina: Pagina | null };

/** El bloque `id` con su página (o un gráfico propio del recorrido, sin página). */
export function ubicar(tablero: Tablero, graficos: readonly GraficoPropio[], id: string): Ubicado | null {
  for (const p of tablero.paginas) {
    const b = p.bloques.find((x) => x.id === id);
    if (b) return { bloque: b, pagina: p };
  }
  const g = graficos.find((x) => x.id === id);
  return g ? { bloque: { id: g.id, tipo: g.tipo, posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta: g.consulta, aspecto: g.aspecto, interaccion: g.interaccion, animacion: {} }, pagina: null } : null;
}

export type EscenaEnVivo = { escena: Escena; recorrido: Recorrido };

/**
 * La escena con lo hecho en vivo, lista para el escenario, y el recorrido con los gráficos traídos. Sin nada en vivo,
 * la del guion tal cual. `version` distingue cada respuesta: el escenario viaja cuando cambia el id.
 */
export function escenaEnVivo(ctx: ContextoEnVivo, escena: Escena, vivo: EstadoEnVivo, version = 1): EscenaEnVivo {
  if (escena.clase !== null || !hayVivo(vivo)) return { escena, recorrido: ctx.recorrido };
  // Lo traído: un gráfico de una página del tablero entra con su id (ya existe, con sus cifras); una pregunta, como
  // gráfico propio provisional armado por la fábrica del contexto.
  const traer = ctx.traer ?? graficoTraidoDePartida;
  const traidos = vivo.traidos.flatMap((t): { id: string; propio: GraficoPropio | null }[] => {
    if (esDeUnaPagina(ctx.tablero, t.id)) return [{ id: t.id, propio: null }];
    const p = ctx.preguntas.get(t.variable);
    const g = p ? traer(t, p) : null;
    return g ? [{ id: t.id, propio: g }] : [];
  });
  const propios = traidos.flatMap((x) => (x.propio ? [x.propio] : []));
  const recorrido: Recorrido = propios.length ? { ...ctx.recorrido, graficos: [...ctx.recorrido.graficos, ...propios] } : ctx.recorrido;
  // El orden no cambia la escena: lo aplica quien la dibuja (`escenas/ordenEnVivo.ts`). Solo con él, el id cambia igual:
  // el escenario se queda en su sitio y las filas se reacomodan.
  // La tarjeta guardada sigue en la escena (con el filtro de en vivo) salvo que en vivo se abra otra, se cierre o se
  // compare por una pregunta (las dos no conviven, contrato E3, D1). La abierta en vivo la dibuja quien monta.
  const diferencias = vivo.tarjeta || vivo.cerrada || vivo.comparar !== null ? null : escena.estado.diferencias;
  let e: Escena = {
    ...escena,
    id: `${escena.id}${MARCA_DE_ESCENA_VIVA}${version}`,
    apoyo: "",
    puntos: [],
    estado: { ...escena.estado, filtro: filtroEnVivo(escena, vivo), comparar: vivo.comparar ?? escena.estado.comparar, diferencias },
  };
  if (traidos.length) {
    const nuevos = traidos.filter((g) => !e.encuadre.bloques.some((x) => x.bloque === g.id)).map((g) => entradaDe(g.id));
    e = recomponer({ ...e, composicion: null, encuadre: { ...e.encuadre, bloques: [...e.encuadre.bloques, ...nuevos] } });
  }
  e = escenaQueDaEspacio(e, vivo.comparar !== null && hayComparables(ctx, e, recorrido), traidos.length > 0, !!vivo.tarjeta || e.estado.diferencias !== null);
  // Fuera del guion el titular nombra lo que se ve.
  const pagina = e.composicion === "pagina" ? ctx.tablero.paginas.find((p) => p.id === e.encuadre.pagina)?.nombre.trim() || null : null;
  const nombres = bloquesDistintos(e).flatMap((id) => {
    const u = ubicar(ctx.tablero, recorrido.graficos, id);
    return u ? [ctx.nombreDe(u.bloque, u.pagina)] : [];
  });
  return { escena: { ...e, titular: titularEnVivo(nombres, pagina) }, recorrido };
}

/**
 * Composición que deja todo el alto a cada gráfico: comparar multiplica las filas de cada gráfico por sus grupos, así
 * que lo que reparte el alto entre gráficos apilados pasa a ponerlos lado a lado (requisito del dueño, 2026-11-23).
 */
const A_TODO_EL_ALTO: Partial<Record<NonNullable<Escena["composicion"]>, NonNullable<Escena["composicion"]>>> = {
  "uno-texto": "uno-ancho",
  "dos-sobre": "dos-lado",
  "dos-principal": "dos-lado",
  "cuatro-principal": "cuatro-rejilla",
};

/**
 * La escena viva deja a sus gráficos el espacio que necesitan:
 *
 * - Comparada: la cifra destacada (del total, sin comparar) se retira porque contradiría las barras por grupo, y con
 *   ella la columna de texto; las anotaciones del guion apuntan a filas que ahora se parten por grupo y se retiran. La
 *   composición pasa a dar todo el alto a cada gráfico (`A_TODO_EL_ALTO`).
 * - Con un gráfico traído la composición cambia: las anotaciones del guion, escritas para otro reparto, se retiran
 *   (taparían cifras o rótulos de una fila que ya no está donde la pensó el guion).
 */
export function escenaQueDaEspacio(e: Escena, comparada: boolean, conTraidos: boolean, conLaTarjeta = false): Escena {
  if (!comparada && !conTraidos && !conLaTarjeta) return e;
  // Con la tarjeta de diferencias abierta se retira toda la capa de presentación (cifra destacada, apoyo, cita,
  // imagen, formas y anotaciones): vuelve al cerrarla.
  const elementos = conLaTarjeta ? [] : e.elementos.filter((el) => el.tipo !== "anotacion" && !(comparada && el.tipo === "cifra"));
  // La recomposición con la tarjeta (un gráfico a todo el ancho, dos lado a lado...) la hace el reparto de la escena
  // (`escenas/reparto.ts`, `composicionConLateral`): es la misma para la tarjeta en vivo y la guardada.
  const composicion = comparada && e.composicion ? (A_TODO_EL_ALTO[e.composicion] ?? e.composicion) : e.composicion;
  return { ...e, elementos, composicion, division: composicion === e.composicion ? e.division : null };
}


// --- Consultas y tope --------------------------------------------------------------------------

/** Lo que se pide al motor por un bloque de la escena viva: consulta suelta con su corte. */
export type ConsultaEnVivo = {
  bloque: string;
  consulta: Consulta;
  /** Corte del pedido: el fijo de la página y los filtros que el bloque aplica, sin los de su propia pregunta. */
  corte: Filtro[];
  /** Filtros sobre la pregunta del propio bloque: no lo parten, marcan la opción. */
  propios: Filtro[];
  /** El bloque se pide partido por la pregunta de "comparar por". */
  comparado: boolean;
  /** El pedido pasa el tope de dos preguntas por cifra. */
  excede: boolean;
};

/** Las entradas de la escena viva con su bloque, en el orden del encuadre (un mismo bloque una vez por lado). */
function entradasDe(ctx: ContextoEnVivo, viva: EscenaEnVivo): { bloque: Bloque; pagina: Pagina | null; filtro: Filtro[]; comparado: boolean }[] {
  const e = viva.escena;
  if (e.clase !== null) return [];
  return e.encuadre.bloques.flatMap((x) => {
    const u = ubicar(ctx.tablero, viva.recorrido.graficos, x.bloque);
    if (!u || !u.bloque.consulta) return [];
    const comparar = e.estado.comparar;
    // Solo lo que sale del cruce suma el segmento de comparar al pedido (`bloqueComparado` deja los demás como están). Lo
    // que se pide grupo por grupo, por ítem o por mapa mide su propio tope al resolverse (`escenas/entradas.ts`): si no
    // cabe, ese gráfico queda sin comparar y lo dice, sin frenar la comparación de los demás.
    const comparado = comparar !== null && motivoSinComparar(u.bloque) === null;
    return [{ bloque: comparado && comparar ? bloqueComparado(u.bloque, comparar) : u.bloque, pagina: u.pagina, filtro: filtrosDelLado(e.estado.filtro, x.filtro), comparado }];
  });
}

/**
 * Las consultas que pide la escena viva, como las arma el pedido de la app para una consulta suelta (`cortesDePagina`
 * con el bloque entre los sueltos): el fijo de la página viaja en el corte; el del bloque, dentro de su consulta.
 */
export function consultasEnVivo(ctx: ContextoEnVivo, viva: EscenaEnVivo): ConsultaEnVivo[] {
  return entradasDe(ctx, viva).map(({ bloque, pagina, filtro, comparado }) => {
    const territorio = territorioDePagina(ctx.tablero, pagina, ctx.activa);
    const c = corteDelBloque(bloque, pagina, filtro, territorio);
    const deBloque = new Set(c.fijos.filter((f) => f.nivel === "bloque").map((f) => f.variable));
    const suyas = variablesPropias(bloque, territorio);
    const distintas = new Set(filtro.filter((f) => !suyas.has(f.variable)).map((f) => f.variable)).size;
    return {
      bloque: bloque.id,
      consulta: bloque.consulta as Consulta,
      corte: c.aplica.filter((f) => !deBloque.has(f.variable)),
      propios: c.propios,
      comparado,
      // El tope lo cuenta el mismo corte que se pide; más de dos filtros de la escena tampoco caben (el corte solo lee dos).
      excede: c.ignorados.some((f) => f.causa === "tope") || distintas > TOPE_DE_FILTROS,
    };
  });
}

/** ¿Algún bloque de la escena viva pasa el tope de dos preguntas por cifra? */
export const excedeElTope = (ctx: ContextoEnVivo, viva: EscenaEnVivo): boolean => consultasEnVivo(ctx, viva).some((c) => c.excede);

/** ¿Algún bloque comparable de la escena es de una base donde los cruces no se calculan (`ctx.sinCruce`)? */
export function compararSinCruce(ctx: ContextoEnVivo, escena: Escena, recorrido: Recorrido): boolean {
  if (!ctx.activa || !ctx.sinCruce?.size) return false;
  return escena.encuadre.bloques.some((x) => {
    const u = ubicar(ctx.tablero, recorrido.graficos, x.bloque);
    if (!u || motivoSinComparar(u.bloque) !== null) return false;
    const base = baseDeBloque(ctx.tablero, u.pagina, u.bloque, ctx.activa) ?? baseDePagina(ctx.tablero, u.pagina, ctx.activa);
    return base !== ctx.activa && base !== null && ctx.sinCruce?.has(base) === true;
  });
}

/** ¿Algún bloque de la escena se puede comparar? */
export function hayComparables(ctx: ContextoEnVivo, escena: Escena, recorrido: Recorrido): boolean {
  return escena.encuadre.bloques.some((x) => {
    const u = ubicar(ctx.tablero, recorrido.graficos, x.bloque);
    return !!u && motivoSinComparar(u.bloque) === null;
  });
}

/** ¿La escena admite un gráfico más? Hasta cuatro, y no en la vista general ni en una comparación. */
export function puedeTraer(escena: Escena): "si" | "pagina" | "comparacion" | "lleno" {
  if (escena.composicion === "pagina") return "pagina";
  if (escena.composicion === "comparacion") return "comparacion";
  return bloquesDistintos(escena).length >= MAX_ENTRADAS ? "lleno" : "si";
}

// --- Acciones ----------------------------------------------------------------------------------

/** Filtra por un par: reemplaza el de en vivo en la misma pregunta; el mismo par otra vez lo quita. */
export function conFiltro(vivo: EstadoEnVivo, f: Filtro): EstadoEnVivo {
  const igual = vivo.filtro.some((x) => x.variable === f.variable && x.codigo === f.codigo);
  const resto = vivo.filtro.filter((x) => x.variable !== f.variable);
  // Filtrar por una opción de la pregunta que compara deja un solo grupo: la comparación se quita.
  return { ...vivo, comparar: !igual && vivo.comparar === f.variable ? null : vivo.comparar, filtro: igual ? resto : [...resto, { variable: f.variable, codigo: f.codigo }] };
}

export const sinFiltro = (vivo: EstadoEnVivo, variable: string): EstadoEnVivo => ({ ...vivo, filtro: vivo.filtro.filter((x) => x.variable !== variable) });

/** Comparar por una pregunta quita su filtro en vivo: con él quedaría un solo grupo y la escena diría que compara sin hacerlo. */
export const conComparar = (vivo: EstadoEnVivo, variable: string | null): EstadoEnVivo => ({ ...sinFiltro(vivo, variable ?? ""), comparar: variable });

/** Trae una pregunta como gráfico provisional, con un id que no existe en el documento. */
export function conTraido(vivo: EstadoEnVivo, variable: string): EstadoEnVivo {
  let n = vivo.traidos.length + 1;
  while (vivo.traidos.some((t) => t.id === `${PREFIJO_TRAIDO}${n}`)) n += 1;
  return { ...vivo, traidos: [...vivo.traidos, { id: `${PREFIJO_TRAIDO}${n}`, variable }] };
}

export const sinTraido = (vivo: EstadoEnVivo, id: string): EstadoEnVivo => ({ ...vivo, traidos: vivo.traidos.filter((t) => t.id !== id) });

/**
 * Conectar gráficos: el clic en una opción de un gráfico filtra la escena por esa respuesta (los demás gráficos
 * muestran solo a quienes la dieron; el pulsado no se filtra a sí mismo y la marca). Un segundo clic en la misma la
 * quita. Una opción que ya es el filtro del guion no cambia nada.
 */
export function conectar(escena: Pick<Escena, "estado">, vivo: EstadoEnVivo, f: Filtro): EstadoEnVivo {
  if (escena.estado.filtro.some((x) => x.variable === f.variable && x.codigo === f.codigo) && !vivo.filtro.some((x) => x.variable === f.variable)) return vivo;
  return conFiltro(vivo, f);
}

/** Abre la tarjeta de diferencias de una opción (reemplaza la que hubiera). */
export const conTarjeta = (vivo: EstadoEnVivo, t: TarjetaEnVivo): EstadoEnVivo => limpioDeVivo({ ...vivo, tarjeta: t, cerrada: false });
/** Cierra la tarjeta que se ve. Si la escena guarda una, tampoco queda esa: "Volver al guion" la trae de vuelta. */
export const sinTarjeta = (vivo: EstadoEnVivo, escena: Pick<Escena, "estado">): EstadoEnVivo => limpioDeVivo({ ...vivo, tarjeta: null, cerrada: escena.estado.diferencias !== null });

/** Por qué lo que se ve no se puede guardar como escena, por su tarjeta de diferencias. */
export const CAUSA_COMPARAR_Y_TARJETA = "Una escena guardada compara por una pregunta o muestra la tarjeta de diferencias, no las dos.";
export const CAUSA_TARJETA_FUERA_DEL_ENCUADRE = "El gráfico de la tarjeta no está entre los elegidos de la escena.";

/** La entrada del encuadre de donde sale una tarjeta (en una comparación, la de su lado). */
export const entradaDeLaTarjeta = (e: Pick<Escena, "encuadre">, t: { bloque: string; lado: "a" | "b" | null }) => e.encuadre.bloques.find((x) => x.bloque === t.bloque && x.lado === t.lado) ?? null;

/**
 * Lo que impide guardar la escena viva con la tarjeta abierta en vivo, o `null`: no convive con "comparar por" (contrato
 * E3, D1) y su gráfico tiene que ser una entrada del encuadre (D2: en la vista general puede no serlo).
 */
export function causaDeNoGuardar(viva: Escena, vivo: Pick<EstadoEnVivo, "tarjeta">): string | null {
  if (!vivo.tarjeta) return null;
  if (viva.estado.comparar !== null) return CAUSA_COMPARAR_Y_TARJETA;
  return entradaDeLaTarjeta(viva, vivo.tarjeta) ? null : CAUSA_TARJETA_FUERA_DEL_ENCUADRE;
}
/** Resalta una opción en un gráfico; la misma otra vez la quita. Solo hay una resaltada a la vez. */
export function conResaltada(vivo: EstadoEnVivo, r: ResaltadaEnVivo): EstadoEnVivo {
  const igual = vivo.resaltada && vivo.resaltada.bloque === r.bloque && vivo.resaltada.variable === r.variable && vivo.resaltada.codigo === r.codigo;
  return limpioDeVivo({ ...vivo, resaltada: igual ? null : r });
}
export const sinResaltada = (vivo: EstadoEnVivo): EstadoEnVivo => limpioDeVivo({ ...vivo, resaltada: null });

/** Las agrupaciones que el tablero declara para una pregunta (en la base activa o, sin ella ahí, en la que las tenga). */
export function agrupacionesDe(ctx: Pick<ContextoEnVivo, "tablero" | "activa">, variable: string): Agrupacion[] {
  const { agrupaciones } = ctx.tablero;
  const enLaActiva = ctx.activa ? agrupaciones[ctx.activa]?.[variable] : undefined;
  return enLaActiva ?? Object.values(agrupaciones).find((porVariable) => porVariable[variable])?.[variable] ?? [];
}

/** El rótulo de una opción o de una agrupación de la pregunta. */
export const etiquetaDeRespuesta = (ctx: Pick<ContextoEnVivo, "tablero" | "activa" | "preguntas">, variable: string, codigo: string): string =>
  ctx.preguntas.get(variable)?.opciones.find((o) => o.codigo === codigo)?.etiqueta ?? agrupacionesDe(ctx, variable).find((g) => g.id === codigo)?.etiqueta ?? codigo;

/** Las otras respuestas que se ponen al lado de una: opciones y agrupaciones que no suman lo mismo. */
export function otrasRespuestas(ctx: Pick<ContextoEnVivo, "tablero" | "activa" | "preguntas">, variable: string, codigo: string): { codigo: string; etiqueta: string }[] {
  const grupos = agrupacionesDe(ctx, variable);
  const partes = new Set(grupos.find((g) => g.id === codigo)?.codigos ?? []);
  const opciones = (ctx.preguntas.get(variable)?.opciones ?? []).filter((o) => o.codigo !== codigo && !partes.has(o.codigo));
  const deGrupos = grupos.filter((g) => g.id !== codigo && !g.codigos.includes(codigo) && !g.codigos.some((x) => partes.has(x)));
  return [...opciones, ...deGrupos.map((g) => ({ codigo: g.id, etiqueta: g.etiqueta || g.id }))];
}

/** Rótulo de un filtro para el lector: "Sexo: Mujer". */
export function rotuloDeFiltroEnVivo(tablero: Tablero, preguntas: ReadonlyMap<string, PreguntaEnVivo>, f: Filtro): string {
  const p = preguntas.get(f.variable);
  const nombre = rotuloPropioDelFiltro(tablero, f.variable) ?? p?.nombre ?? null;
  const cat = p?.opciones.find((o) => o.codigo === f.codigo)?.etiqueta ?? f.codigo;
  return nombre ? `${nombre}: ${cat}` : cat;
}
