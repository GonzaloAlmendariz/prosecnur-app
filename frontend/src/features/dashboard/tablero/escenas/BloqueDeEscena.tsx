/**
 * Un bloque en su lugar de la escena: el componente real del tablero, vuelto a dibujar a la caja de
 * su composición con la presentación de lámina (letra mayor, sin controles del tablero). Nunca se
 * amplía como imagen: crece hasta llenar su caja entre la escala mayor de su lugar y la menor legible, y queda
 * centrado (`ajuste.ts`); lo que con la menor no cabe se dice ("y 4 más"), sin cortar una fila.
 *
 * En una escena de varios bloques cada uno lleva su rótulo; en una comparación, el de su lado.
 * Un bloque que la escena no puede comparar lo dice. Uno comparado toma la forma de la regla
 * (`formaComparada.ts`) y se dibuja con su Total (`bloques/comparado/`: barras pegadas, apiladas y mapa de calor en
 * `CruceComparado.tsx`, puntos en `PuntosPorGrupo.tsx`, cifras y lista en `CifrasPorGrupo.tsx`, radar en paneles en
 * `RadarPaneles.tsx`). Lo que en vivo se pide por partes (grupo por grupo, por ítem o por mapa: líneas, dispersión,
 * cruce y mapa de calor en paneles, mapas, áreas, fila de cifras, media y conteo) lo dibuja `ComparadoPorPartes.tsx`;
 * la sustitución es el bloque de siempre partido por la pregunta de comparar, y lo dice. Sin forma, queda sin comparar
 * con el motivo a la vista. Lo que no está (bloque borrado, cifras que el
 * tablero publicado no trae) se dice dentro de su caja (C3).
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useContext, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Maximize2 as Maximize } from "../../../../vendor/lucide-react";
import { armarBateria, opcionesDeLaBateria, type BateriaComparada } from "../bloques/comparado/bateria";
import { BateriaApilada } from "../bloques/comparado/BateriaApilada";
import { armarComparado, casosSinRespuestaDeComparar, contextoDeComparado, notaDeSinRespuesta, tipoDeComparar, type DatosComparados } from "../bloques/comparado/comparado";
import { DonasPorGrupo } from "../bloques/comparado/DonasPorGrupo";
import { RadarSuperpuesto } from "../bloques/comparado/RadarSuperpuesto";
import { RadarPaneles } from "../bloques/comparado/RadarPaneles";
import { ComparadoPorPartes } from "../bloques/comparado/ComparadoPorPartes";
import { datosDePartes, formaPorPartes, listoPorPartes, type ListoPorPartes } from "../bloques/comparado/formaPorPartes";
import { textoDeLaCausa, textoDeLaSustitucion } from "../bloques/comparado/porPartes";
import { TablaComparada } from "../bloques/comparado/TablaComparada";
import { cifrasPorGrupo, indicadorDeLaCifra, type CifrasPorGrupo as Cifras } from "../bloques/comparado/cifras";
import { CifrasPorGrupo } from "../bloques/comparado/CifrasPorGrupo";
import { CruceComparado } from "../bloques/comparado/CruceComparado";
import { PuntosPorGrupo } from "../bloques/comparado/PuntosPorGrupo";
import type { Reparto } from "../bloques/comparado/reparto/reparto";
import { dibujoPorCapacidad, notaDeAlternativa, tipoDibujado } from "../bloques/capacidadDelBloque";
import { comparaBases } from "../bloques/CompararBases";
import { EstadoVacio } from "../bloques/estados";
import { componenteDe } from "../bloques/registro";
import { CATALOGO } from "../modelo/catalogo";
import { conRespaldo, FAMILIA, formaEnLaApp, type FormaComparada, type FormaDeComparar, type FormaDibujada, type FormasDeLaEscena, type TipoDeComparar } from "./formaComparada";
import { ContextoDelSenalar } from "./datoAlSenalar";
import { usePartida } from "./usePartida";
import type { BloqueProps, CargaDeBloque, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import type { Bloque, Celda, MinimoCasos, Resultado } from "../modelo/tipos";
import type { EntradaResuelta } from "./entradas";
import type { CargaDeEscena, OpcionDeEscena } from "./fuente";
import { avisoNoPublicado } from "./fuente";
import type { LugarDeBloque } from "./reparto";
import { ContextoDeFormas } from "../vista/fichas/formasEnVivo";
import { FichasDeComparado } from "../vista/fichas/FichasDeComparado";
import { firmaDeLaOferta, type GrupoOfrecido, type OfertaDeForma } from "../vista/fichas/modeloDeForma";

export type BloqueDeEscenaProps = {
  entrada: EntradaResuelta;
  lugar: LugarDeBloque;
  carga: CargaDeEscena;
  contexto: ContextoDeBloque | null;
  /** Rótulo sobre el bloque (varios bloques o comparación). */
  rotulo: string | null;
  /** Nota bajo el rótulo: por qué no se compara. */
  nota: string | null;
  /** Lugar de anotaciones (`a`, `b`): `Anotaciones` mide dentro de él. */
  claveDeAnotacion?: "a" | "b";
  avisoSinBloque: { titulo: string; detalle: string };
  /** Códigos de sus filas en el orden en que se quedan si no caben todas (`ajuste.ts`). */
  prioridad?: readonly string[];
  /** No se ve en esta capa (sigue en la escena siguiente y vuela en la otra). */
  oculto?: boolean;
  /**
   * Responder en vivo: clic, toque, Intro, Espacio, la tecla de menú o Mayús+F10 en una opción del gráfico. La opción
   * la dice el propio bloque al pasar el puntero o el foco por ella (`alResaltar`, el mismo camino que el clic del
   * lector publicado), con su celda.
   */
  alOpcion?: (opcion: OpcionDeEscena) => void;
  /** Responder en vivo: la opción marcada en este gráfico (la del menú abierto, la de la tarjeta o la resaltada). */
  marca?: Resaltado;
  /** Responder en vivo: la respuesta pedida espera las cifras de este gráfico (la señal se ve sobre él). */
  esperando?: boolean;
  /** Presentar en la app: pone este gráfico en foco (con su botón); sin esto, el gráfico no se puede enfocar. */
  alFoco?: () => void;
  /** El gráfico se puede poner en foco, o ya lo está (los gestos lo reconocen por él). */
  enfocable?: boolean;
  /** Nombre del gráfico, para el botón "Foco". */
  nombre?: string;
  /**
   * En foco o en dos gráficos a la vista: el gráfico recibe el foco del teclado (Intro abre sus herramientas y Esc
   * devuelve el foco a él). `pregunta` es su nombre accesible.
   */
  aLaVista?: { pregunta: string } | null;
  /**
   * El reparto entre gráfico y tabla de un gráfico comparado de puntos o de lista, y cómo pedir otro. Sin ellos, el de la
   * sala si lo lleva (`ContextoDeFormas`, `reparto`) y, si no, lo guarda el propio gráfico.
   */
  reparto?: Reparto | null;
  alReparto?: (r: Reparto) => void;
  /** Comparado: la carga del gráfico sin comparar con el mismo filtro (`EntradaResuelta.total`). */
  cargaTotal?: CargaDeEscena | null;
  /** Forma común de los gráficos comparados de la escena, por familia (`formaDeLaEscena`); sin ella, la de cada uno. */
  formaComun?: FormasDeLaEscena | null;
};

const CLASE_DE_FORMA = { cifra: " is-cifra", cifras: " is-tres", burbujas: " is-mapa" } as const;

type EntradaComparada = Pick<EntradaResuelta, "comparado" | "vista" | "original"> & Partial<Pick<EntradaResuelta, "porPartes" | "sustituida" | "eleccion" | "elegidos">>;

/** El nombre accesible de un gráfico a la vista que recibe el foco: su pregunta y qué hace Intro. */
export function nombreDelGrafico(pregunta: string): string {
  const p = pregunta.trim() || "Gráfico";
  return `${p}${/[.?!:]$/.test(p) ? "" : "."} Intro abre sus herramientas.`;
}

/**
 * El nombre de un gráfico de la escena (su rótulo y el de su botón "Foco"). Un gráfico propio del recorrido no está en una
 * página y, si la base no trae el rótulo de su pregunta, su título cae en el nombre del tipo ("Barras"): entonces se nombra
 * por su pregunta, con el nombre corto de los filtros y de "Comparar por" (`pregunta`; QA desde el disco, defecto 9).
 * Cualquier otro título queda como viene.
 */
export function tituloConSuPregunta(titulo: string, original: Pick<Bloque, "tipo" | "consulta">, pregunta: (variable: string) => string | null): string {
  const variables = original.consulta?.variables ?? [];
  if (variables.length !== 1 || titulo !== CATALOGO[original.tipo].nombre) return titulo;
  return pregunta(variables[0]) ?? titulo;
}

/** Tipos de varias preguntas: una fila por pregunta con la cifra de lo que se compara (`bateria.ts`). */
const DE_VARIAS: ReadonlySet<TipoDeComparar> = new Set<TipoDeComparar>(["bateria", "radar", "tablaBateria"]);

/** Lo que dibuja un gráfico comparado: sus cifras (`r`), sus filas, sus grupos y su Total; en una batería, sus partes. */
export type ComparadoListo = { r: Resultado; datos: DatosComparados; bateria: BateriaComparada | null };

/** El gráfico comparado con todas sus cifras: sus filas, sus grupos y su Total. `null` mientras falte alguna. */
export function datosDelComparado(x: EntradaComparada, carga: CargaDeEscena, cargaTotal: CargaDeEscena | null | undefined, minimo: Pick<MinimoCasos, "insuficiente">, rotulos: Readonly<Record<string, string>> = {}, listas: ContextoDeBloque["listas"] = undefined): ComparadoListo | null {
  if (!x.comparado || !x.vista || !x.original || carga.estado !== "listo" || !carga.resultado) return null;
  // Lo pedido por partes y la sustitución no salen de un cruce: los dibuja `ComparadoPorPartes` o el bloque de siempre.
  if (x.porPartes || x.sustituida) return null;
  // Nada se parte hasta tener todas las cifras: el Total se espera; si no llega (error, no publicado), se dibuja sin él.
  if (cargaTotal?.estado === "cargando") return null;
  const total = cargaTotal?.estado === "listo" ? cargaTotal.resultado : null;
  const tipo = tipoDeComparar(x.original);
  // Los grupos que se comparan: los que eligió el pedido con los casos de la pregunta de comparar contados con el corte
  // del bloque (los mismos 12 que en las otras vías, M9) o, en estricta, los elegidos en "Ver como" o los de partida.
  const pedidos = x.elegidos ?? x.eleccion?.grupos ?? null;
  if (tipo && DE_VARIAS.has(tipo)) {
    const b = armarBateria(carga.resultado, total, x.original, minimo, rotulos, pedidos, listas);
    return b ? { r: b.r, datos: b.datos, bateria: b } : null;
  }
  return { r: carga.resultado, datos: armarComparado(carga.resultado, total, x.original, minimo, pedidos), bateria: null };
}

/**
 * La forma del gráfico comparado en su lugar (`formaComparada.ts`): la de la regla, con sus grupos, sus filas y el
 * largo de sus rótulos. `null` si no es un gráfico comparado con sus cifras.
 */
export function formaQueCabe(x: EntradaComparada, carga: CargaDeEscena, lugar: Pick<LugarDeBloque, "w" | "h">, cargaTotal?: CargaDeEscena | null, listas?: ContextoDeBloque["listas"]): FormaComparada | null {
  const listo = datosDelComparado(x, carga, cargaTotal, { insuficiente: 0 }, {}, listas);
  return listo ? formaDeLosDatos(x.original, listo, lugar, x.eleccion?.forma ?? null) : null;
}

/** Formas de una batería que necesitan saber qué se compara (la apilada no: dibuja todas las respuestas). */
const CON_INDICADOR: ReadonlySet<FormaDibujada> = new Set<FormaDibujada>(["puntos", "calor", "calorGirado", "tabla", "superpuestas", "paneles"]);

/** Motivo de una batería que no sabe qué respuesta comparar: no se adivina. */
export const SIN_INDICADOR = "Falta elegir la respuesta que se compara.";

/** `pedida`: la forma que eligió el lector en "Ver como"; la regla la acepta si se puede (si no, la automática). */
export function formaDeLosDatos(original: Bloque | null, listo: Pick<ComparadoListo, "datos" | "bateria">, lugar: Pick<LugarDeBloque, "w" | "h">, pedida: FormaDeComparar | null = null): FormaComparada | null {
  const tipo = original ? tipoDeComparar(original) : null;
  if (!tipo || !original) return null;
  const multiple = original.tipo === "multiple" || original.consulta?.medida === "multiple";
  const respuestas = listo.bateria ? opcionesDeLaBateria(listo.bateria.partes).length : undefined;
  const f = formaEnLaApp(contextoDeComparado(tipo, listo.datos, lugar, multiple, respuestas), pedida);
  if (listo.bateria && !listo.bateria.que && f.dibujo && CON_INDICADOR.has(f.dibujo)) return { ...f, dibujo: null, enLaApp: false, motivo: SIN_INDICADOR };
  return f;
}

/** Con la forma común de la escena (si este gráfico la admite), la que se dibuja. */
export function formaConLaEscena(propia: FormaComparada, comun: FormasDeLaEscena | null | undefined): FormaComparada {
  const deLaFamilia = comun?.get(FAMILIA[propia.contexto.tipo]) ?? null;
  // Sin forma propia (una batería sin lo que compara), la de la escena tampoco se puede dibujar.
  return deLaFamilia && propia.enLaApp ? formaEnLaApp(propia.contexto, deLaFamilia) : propia;
}

/**
 * Lo que un gráfico comparado dice de sí a sus fichas ("Ver como"): la forma que se ve, el contexto de la regla con los
 * grupos que se ven y todos los grupos de la pregunta. `null` si no se dibuja comparado (o es una sustitución).
 */
export function ofertaDelComparado(
  entrada: Pick<EntradaResuelta, "clave" | "vista" | "porPartes" | "sustituida">,
  decision: FormaComparada | null,
  dibujada: FormaDibujada | null,
  listo: Pick<ComparadoListo, "datos"> | null,
  porPartes: Pick<ListoPorPartes, "pedido" | "grupos"> | null,
): OfertaDeForma | null {
  if (!decision || !dibujada || dibujada === "sustitucion" || entrada.sustituida || !decision.enLaApp || decision.respaldo) return null;
  const variable = porPartes?.pedido.comparar ?? entrada.vista?.consulta?.cruce ?? null;
  if (!variable) return null;
  const grupos: GrupoOfrecido[] = porPartes ? (porPartes.pedido.todos ?? []).map((g) => ({ codigo: g.codigo, etiqueta: g.etiqueta, base: g.base })) : (listo?.datos.todos ?? []).map((g) => ({ codigo: g.codigo, etiqueta: g.etiqueta, base: g.base }));
  const vistos = porPartes ? porPartes.grupos.map((g) => g.codigo) : (listo?.datos.grupos ?? []).map((g) => g.codigo);
  return { clave: entrada.clave, variable, contexto: decision.contexto, dibujada, porPartes: porPartes !== null, grupos, vistos };
}

/** El último gráfico comparado que dibujó un lugar: se queda a la vista mientras llegan las cifras de otra comparación. */
type ComparadoRetenido = { bloque: string; estado: string; nodo: ReactNode; forma: string | undefined; tipo: string; variable: string; grupos: string[]; opciones: string[] };

/** Cómo se marca el lugar de un comparado para el ajuste y el vuelo de la escena. */
const MARCA_DE_FORMA: Readonly<Record<FormaDibujada, string>> = { pegadas: "agrupadas", apiladas: "apiladas", calor: "calor", calorGirado: "calor-girado", puntos: "puntos", lista: "lista", cifras: "cifras", donas: "donas", tabla: "tabla", superpuestas: "superpuestas", paneles: "paneles", emparejados: "emparejados", sustitucion: "sustitucion" };

/** Lo pedido por partes no tiene marcas que la partida sepa emparejar (`usePartida.ts`): entra con el fundido. */
export const marcaDe = (f: FormaDibujada, porPartes: boolean): string => (porPartes ? `por-partes-${MARCA_DE_FORMA[f]}` : MARCA_DE_FORMA[f]);

/**
 * Una cifra, un hallazgo o un promedio en cifras o en lista: la cifra que se compara y la de cada grupo. Si no se puede
 * saber qué cifra se compara (sin código y sin la opción de más casos), la forma pasa a su respaldo (`conRespaldo`).
 */
export function decisionConCifras(
  decision: FormaComparada,
  original: Bloque,
  datos: DatosComparados,
  r: Resultado,
  minimo: Pick<MinimoCasos, "suprimir">,
  contexto?: Pick<ContextoDeBloque, "listas" | "filtroDePagina" | "territorio">,
): { decision: FormaComparada; cifras: Cifras | null } {
  if (decision.dibujo !== "cifras" && decision.dibujo !== "lista") return { decision, cifras: null };
  // La opción es la del total sin el filtro del lector, la misma para el Total y todos los grupos (M8).
  const que = indicadorDeLaCifra(original, datos.resultadoTotal ?? null, { minimo, listas: contexto?.listas, filtroDePagina: contexto?.filtroDePagina ?? null, territorio: contexto?.territorio ?? null });
  if (!que) return { decision: conRespaldo(decision), cifras: null };
  return { decision, cifras: cifrasPorGrupo(r, datos.resultadoTotal ?? null, datos.grupos, que) };
}

/** Solo las partes de las preguntas del tramo de una escala (se eligen, no se calculan). */
/**
 * Lo que agrega al estado de la partida un gráfico sin comparar que no se dibuja con su tipo por un límite
 * (`bloques/capacidadDelBloque.tsx`): `:barras` si una dona pasa a barras, `:-` si dice la causa; vacío si se dibuja con
 * su tipo (un cambio de forma entre escenas no es un cambio por capacidad). Un bloque que compara bases lo dibuja
 * `CompararBases` con su propia regla.
 */
export function tipoPorCapacidad(x: Pick<EntradaResuelta, "vista" | "original">, carga: CargaDeEscena): string {
  const { vista, original } = x;
  if (!vista || !original || carga.estado === "no_publicado" || comparaBases(vista)) return "";
  const tipo = tipoDibujado({ bloque: vista, carga: cargaDelTramo(carga, vista, original) });
  return tipo === vista.tipo ? "" : `:${tipo ?? "-"}`;
}

/**
 * La frase de un gráfico sin comparar que se ve en su alternativa por un límite (una dona de 6 opciones, en barras). En
 * la escena el encabezado del bloque no se ve (lo nombra el rótulo de la escena), así que la dice la nota de la escena.
 */
export function notaPorCapacidad(x: Pick<EntradaResuelta, "vista" | "original" | "comparado">, carga: CargaDeEscena): string | null {
  const { vista, original } = x;
  if (x.comparado || !vista || !original || carga.estado === "no_publicado" || comparaBases(vista)) return null;
  const d = dibujoPorCapacidad({ bloque: vista, carga: cargaDelTramo(carga, vista, original) });
  return d?.tipo && d.causa ? notaDeAlternativa(d.tipo, d.causa) : null;
}

function cargaDelTramo(carga: CargaDeBloque, vista: Bloque, original: Bloque): CargaDeBloque {
  if (carga.estado !== "listo" || !carga.resultado || vista.tipo !== "escala" || vista === original) return carga;
  const propias = new Set(vista.consulta?.variables ?? []);
  if (propias.size === (original.consulta?.variables.length ?? 0) || !carga.resultado.partes.length) return carga;
  return { ...carga, resultado: { ...carga.resultado, partes: carga.resultado.partes.filter((p) => propias.has(p.clave)) } };
}

/**
 * Las notas que un gráfico comparado dice bajo su dibujo (revisión metodológica del 2026-11-24): en una batería, un
 * radar o una tabla de varias preguntas dibujados con una sola respuesta, qué respuesta se compara (M3); y los casos
 * que no respondieron la pregunta de comparar, si por eso los grupos no suman el Total (M13).
 */
export function notasDelComparado(
  datos: Pick<DatosComparados, "grupos" | "total" | "fuera" | "escala">,
  avisos: readonly Resultado["avisos"][number][],
  pregunta: string,
  indicador: readonly string[] = [],
): string[] {
  const n = casosSinRespuestaDeComparar(datos, avisos);
  return [...indicador, ...(n !== null ? [notaDeSinRespuesta(n, pregunta)] : [])];
}

/**
 * El gráfico comparado en la forma que le toca. Cifras y lista sin su cifra no llegan aquí: pasan a su respaldo. Lo usa
 * también la página del lector al comparar (`vista/CeldaQueCompara.tsx`).
 */
export function ComparadoDibujado({
  forma,
  props,
  listo: crudo,
  cifras,
  original,
  ancho,
  pregunta,
  reparto,
  alReparto,
}: {
  forma: FormaDibujada;
  props: BloqueProps;
  listo: ComparadoListo;
  cifras: Cifras | null;
  original: Bloque;
  ancho: number;
  pregunta: string;
  reparto?: Reparto | null;
  alReparto?: (r: Reparto) => void;
}) {
  const indicador = crudo.bateria && CON_INDICADOR.has(forma) ? crudo.bateria.notas : [];
  const avisos = [...crudo.r.avisos, ...(crudo.datos.resultadoTotal?.avisos ?? [])];
  const notas = notasDelComparado(crudo.datos, avisos, pregunta, indicador);
  const listo = notas.length ? { ...crudo, datos: { ...crudo.datos, notas } } : crudo;
  const { datos, bateria } = listo;
  // En una batería, las cifras que se comparan son las de su indicador por pregunta.
  const r = bateria ? bateria.r : undefined;
  const delReparto = reparto !== undefined ? { reparto, ...(alReparto ? { alReparto } : {}) } : {};
  if (forma === "puntos") return <PuntosPorGrupo {...props} datos={datos} r={r} {...delReparto} />;
  if (forma === "cifras" || forma === "lista") return cifras ? <CifrasPorGrupo {...props} datos={datos} cifras={cifras} original={original} forma={forma} {...delReparto} /> : null;
  if (forma === "donas") return <DonasPorGrupo {...props} datos={datos} ancho={ancho} />;
  if (forma === "tabla") return <TablaComparada {...props} datos={datos} r={r} />;
  if (forma === "superpuestas") return bateria ? <RadarSuperpuesto {...props} bateria={bateria} /> : null;
  if (forma === "paneles") return bateria ? <RadarPaneles {...props} bateria={bateria} ancho={ancho} /> : null;
  if (forma === "apiladas" && bateria) return <BateriaApilada {...props} bateria={bateria} original={original} />;
  // Puntos unidos y sustitución no salen de un cruce de una sola pregunta: no llegan aquí.
  if (forma === "emparejados" || forma === "sustitucion") return null;
  return <CruceComparado {...props} datos={datos} forma={forma} r={r} />;
}

export function BloqueDeEscena({ entrada, lugar, carga, contexto, rotulo, nota, claveDeAnotacion, avisoSinBloque, oculto, prioridad, alOpcion, marca = null, esperando = false, cargaTotal = null, formaComun = null, alFoco, enfocable = alFoco !== undefined, nombre = "", aLaVista = null, reparto: repartoPedido, alReparto: alRepartoPedido }: BloqueDeEscenaProps) {
  // La opción bajo el puntero o con el foco, con su celda. El clic llega de la marca del gráfico (que tiene su propio foco
  // y responde a Intro y Espacio), así que se escucha en el lugar del bloque y no lo vuelve un control.
  const encima = useRef<{ r: NonNullable<Resaltado>; celda: Celda | null } | null>(null);
  const lugarDelBloque = useRef<HTMLDivElement | null>(null);
  /** El último gráfico comparado que se dibujó, con lo que dice de sí al lugar (ver `reteniendo`). */
  const retenido = useRef<ComparadoRetenido | null>(null);
  const alOpcionRef = useRef(alOpcion);
  alOpcionRef.current = alOpcion;
  const cargaRef = useRef(carga);
  cargaRef.current = carga;
  const conOpcion = alOpcion !== undefined;
  const idDelBloque = entrada.entrada.bloque;
  const ladoDelBloque = entrada.entrada.lado;
  useEffect(() => {
    const el = lugarDelBloque.current;
    if (!el || !conOpcion) return undefined;
    // Cada opción que se enfoca abre un menú: lo dice a quien navega con el teclado.
    el.querySelectorAll('[data-marca="si"][tabindex]').forEach((m) => m.setAttribute("aria-haspopup", "menu"));
    const alClic = (e: MouseEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      const m = t?.closest('[data-marca="si"]');
      if (!m) return;
      // La marca tocada dice su opción (`detalleDelBloque.tsx`, al bajar el puntero): con un toque el puntero ya salió de ella.
      const antes = encima.current;
      encima.current = null;
      m.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: -1 }));
      const r = encima.current ?? antes;
      encima.current = antes;
      if (!r) return;
      const c = cargaRef.current;
      // Un clic que dispara el teclado (Intro, Espacio) no tiene punto: la flecha del menú apunta al centro.
      const punto = e.detail === 0 ? null : { x: e.clientX, y: e.clientY };
      alOpcionRef.current?.({ bloque: idDelBloque, lado: ladoDelBloque, categoria: r.r, celda: r.celda, resultado: c.estado === "listo" ? c.resultado : null, elemento: m, punto });
    };
    // La tecla de menú y Mayús+F10 abren el menú de la opción enfocada, como Intro.
    const alTeclear = (e: KeyboardEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t?.closest('[data-marca="si"]') || !(e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey))) return;
      e.preventDefault();
      t.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    };
    el.addEventListener("click", alClic);
    el.addEventListener("keydown", alTeclear);
    return () => {
      el.removeEventListener("click", alClic);
      el.removeEventListener("keydown", alTeclear);
    };
  });
  const estilo: CSSProperties = { left: `${lugar.x}px`, top: `${lugar.y}px`, width: `${lugar.w}px`, height: `${lugar.h}px` };
  const forma = entrada.comparado ? "" : entrada.entrada.forma ? CLASE_DE_FORMA[entrada.entrada.forma] : "";
  const comun = {
    "data-esc-clave": entrada.clave,
    "data-oculto": oculto ? "" : undefined,
    "data-tenue": lugar.tenue ? "" : undefined,
    "data-principal": lugar.principal ? "" : undefined,
    "data-clave": claveDeAnotacion,
    style: estilo,
  };
  // Comparado: la forma que le toca con todas sus cifras. Una forma que la app todavía no dibuja se compara con su
  // respaldo; sin él, deja el gráfico sin comparar y la nota dice por qué.
  const sustituida = entrada.comparado ? (entrada.sustituida ?? null) : null;
  const pedido = entrada.comparado && !sustituida ? (entrada.porPartes ?? null) : null;
  const listo = entrada.comparado && contexto && !lugar.tenue ? datosDelComparado(entrada, carga, cargaTotal, contexto.minimo, contexto.rotulos, contexto.listas) : null;
  // Lo pedido por partes (grupo por grupo, por ítem o por mapa), con todas sus cifras y su forma (`formaPorPartes.ts`).
  const porPartes = pedido && contexto && !lugar.tenue ? listoPorPartes(pedido, carga, cargaTotal, contexto.minimo) : null;
  const pedida = entrada.comparado ? (entrada.eleccion?.forma ?? null) : null;
  const decisionPorPartes = porPartes && entrada.original ? formaPorPartes(entrada.original, porPartes, lugar, pedida) : null;
  const propia = listo ? formaDeLosDatos(entrada.original, listo, lugar, pedida) : null;
  // La forma que eligió el lector manda sobre la común de la escena.
  const conLaEscena = propia ? (pedida && propia.forma === pedida ? propia : formaConLaEscena(propia, formaComun)) : null;
  const { decision: deCruce, cifras } = conLaEscena && listo && entrada.original && contexto ? decisionConCifras(conLaEscena, entrada.original, listo.datos, listo.r, contexto.minimo, contexto) : { decision: conLaEscena, cifras: null };
  const decision = decisionPorPartes ?? deCruce;
  const conDatos = sustituida ? carga.estado === "listo" : listo !== null || porPartes !== null;
  const formaDibujada: FormaDibujada | null = sustituida ? "sustitucion" : (decision?.dibujo ?? null);
  const sinDibujo = decision !== null && !decision.enLaApp;
  // Mientras llegan las cifras de los grupos, el gráfico sigue sin comparar con las del Total (nada se parte hasta
  // tenerlas todas): así la partida sale del gráfico que se veía.
  const esperandoGrupos = entrada.comparado && !sustituida && !conDatos && !lugar.tenue && carga.estado === "cargando" && cargaTotal?.estado === "listo";
  // Comparado por otra pregunta u otros grupos: mientras llegan sus cifras se queda el comparado que se veía, así el
  // cambio se anima de una comparación a la otra (y no vuelve al total para partir de nuevo).
  const reteniendo = esperandoGrupos && retenido.current?.bloque === entrada.entrada.bloque ? retenido.current : null;
  // La pregunta de comparar y los códigos de los grupos que se dibujan: con ellos la partida empareja cada grupo por
  // su código y sabe si cambió la pregunta, la forma o los grupos.
  const variableComparada = pedido?.comparar ?? entrada.vista?.consulta?.cruce ?? "";
  const gruposDibujados = porPartes ? porPartes.grupos.map((g) => g.codigo) : (listo?.datos.grupos ?? []).map((g) => g.codigo);
  // Los códigos de las respuestas de una pregunta comparada, en su orden: los tramos de unas apiladas no los marcan.
  const opcionesDibujadas = listo && !listo.bateria ? listo.datos.filas.map((f) => f.codigo ?? "") : [];
  const estadoComparado = `comparado:${formaDibujada}:${entrada.entrada.bloque}:${variableComparada}:${gruposDibujados.join("\u001f")}`;
  // Sin comparar, el tipo que se ve si un límite lo cambia (una dona con más respuestas de las que dibuja pasa a barras):
  // el estado lo nombra y la partida transforma el gráfico (metamorfosis) en lugar de cambiarlo de golpe.
  const porCapacidad = entrada.comparado ? "" : tipoPorCapacidad(entrada, carga);
  // La partida: al comparar, el gráfico pasa a sus grupos con la animación del tablero, y vuelve (`partir.ts`).
  usePartida(lugarDelBloque, {
    estado: reteniendo ? reteniendo.estado : formaDibujada && conDatos ? estadoComparado : `sin:${entrada.entrada.bloque}${porCapacidad}`,
    comparado: reteniendo !== null || (formaDibujada !== null && conDatos),
    tema: contexto?.tema ?? null,
    movimientoReducido: contexto?.movimientoReducido ?? true,
    activa: !lugar.tenue && !oculto,
    // Mientras el gráfico sin comparar espera sus cifras, la instantánea sigue siendo la del gráfico que se veía.
    conCifras: entrada.comparado || carga.estado === "listo",
  });
  // "Ver como": lo que este gráfico comparado dice de sí a sus fichas (su forma, su contexto y sus grupos).
  const formas = useContext(ContextoDeFormas);
  const senalar = useContext(ContextoDelSenalar);
  // El dato que señaló este gráfico se cierra con él: al cambiar de controles o de escena, la marca se va sin que el
  // puntero salga de ella y el dato quedaba fijo en la sala (D10).
  const senaloEste = useRef(false);
  useEffect(
    () => () => {
      if (senaloEste.current) senalar?.(null);
    },
    [senalar],
  );
  // El reparto: el que se pasa o el de la sala; sin ninguno, lo guarda el gráfico.
  const deLaSala = formas?.reparto ?? null;
  const reparto = repartoPedido !== undefined ? repartoPedido : deLaSala ? deLaSala.pedido : undefined;
  const alReparto = alRepartoPedido ?? deLaSala?.elegir;
  const oferta = formas && !lugar.tenue && !oculto && !sinDibujo && conDatos ? ofertaDelComparado(entrada, decision, formaDibujada, listo, porPartes) : null;
  const ofertaRef = useRef(oferta);
  ofertaRef.current = oferta;
  const firma = oferta ? firmaDeLaOferta(oferta) : "";
  const informar = formas?.informar;
  const claveDeEntrada = entrada.clave;
  useEffect(() => {
    informar?.(claveDeEntrada, ofertaRef.current);
  }, [informar, firma, claveDeEntrada]);
  useEffect(() => () => informar?.(claveDeEntrada, null), [informar, claveDeEntrada]);
  const fichas = oferta && formas?.foco === null ? (
    <span className="tb-esc-bloque-fichas" role="group" aria-label="Forma y grupos">
      <FichasDeComparado clave={entrada.clave} />
    </span>
  ) : null;
  // La pregunta por su rótulo corto; sin él, sin nombrarla (el nombre interno no se muestra).
  const rotuloDe = (v: string): string => contexto?.rotulos[v] ?? contexto?.rotulosDeFiltros?.[v] ?? "esa pregunta";
  const notaDeComparar = !entrada.comparado && entrada.causaSinComparar
    ? textoDeLaCausa(entrada.causaSinComparar, rotuloDe)
    : sustituida
      ? textoDeLaSustitucion(sustituida, rotuloDe, entrada.vista?.consulta?.medida !== "promedio")
      : null;
  // La pregunta de comparar, por su rótulo corto: la nombra la nota de los casos sin respuesta (M13).
  const variableDeComparar = variableComparada;
  const preguntaDeComparar = contexto?.rotulos[variableDeComparar] ?? contexto?.rotulosDeFiltros?.[variableDeComparar] ?? "la pregunta de los grupos";
  const porPartesConNotas = porPartes
    ? (() => {
        const notas = notasDelComparado(datosDePartes(porPartes), [...porPartes.junta.avisos, ...(porPartes.total?.avisos ?? [])], preguntaDeComparar);
        return notas.length ? { ...porPartes, notas } : porPartes;
      })()
    : null;
  const notaVisible = nota ?? notaDeComparar ?? (sinDibujo ? decision.motivo : null) ?? notaPorCapacidad(entrada, carga);
  const cabeza = rotulo || notaVisible || fichas ? (
    <span className="tb-esc-bloque-cab">
      {rotulo ? <span className="tb-esc-rot">{rotulo}</span> : null}
      {notaVisible ? <span className="tb-esc-nota">{notaVisible}</span> : null}
      {fichas}
    </span>
  ) : null;
  const { vista, original } = entrada;
  // En la vista general, un bloque que la escena no lista marca su lugar con su nombre, atenuado.
  if (lugar.tenue) {
    return (
      <div className="tb-esc-bloque tb-lam-slot is-lugar" {...comun}>
        {cabeza}
      </div>
    );
  }
  // Sin dibujo comparado, el gráfico sin comparar con su propia carga (la del Total).
  const conElTotal = sinDibujo || (esperandoGrupos && !reteniendo);
  const cargaDibujo: CargaDeEscena = conElTotal ? (cargaTotal ?? { estado: "cargando" }) : entrada.comparado && !sustituida && !conDatos && carga.estado === "listo" ? { estado: "cargando" } : carga;
  // El menú de una opción lee las cifras del gráfico que se ve.
  if (conElTotal) cargaRef.current = cargaDibujo;
  if (!vista || !original || !contexto || cargaDibujo.estado === "no_publicado") {
    const aviso = cargaDibujo.estado === "no_publicado" ? avisoNoPublicado(cargaDibujo) : avisoSinBloque;
    return (
      <div className="tb-esc-bloque tb-lam-slot is-vacio" {...comun}>
        {cabeza}
        <EstadoVacio titulo={aviso.titulo} detalle={aviso.detalle} />
      </div>
    );
  }
  const dibujo = conElTotal ? (entrada.vistaSinComparar ?? original) : vista;
  const Componente = componenteDe(dibujo.tipo);
  // Un filtro sobre la pregunta del propio bloque no lo parte: el bloque muestra el total y marca esa opción (una
  // dona la destaca y atenúa las demás, como las barras con la opción elegida).
  const preguntas = vista.consulta?.variables ?? [];
  const propio = entrada.filtro.find((f) => preguntas.length === 1 && preguntas[0] === f.variable) ?? null;
  // La marca señalada también la lee el dato al señalar de la sala (`escenas/datoAlSenalar.ts`), con su celda tal como llegó.
  const alResaltar = alOpcion || senalar
    ? (r: Resaltado, celda?: Celda) => {
        encima.current = r ? { r, celda: celda ?? null } : null;
        if (!senalar) return;
        senaloEste.current = !!(r && celda);
        const c = cargaRef.current;
        senalar(r && celda ? { celda, resultado: c.estado === "listo" ? c.resultado : null, comparado: !!entrada.comparado && !conElTotal, bloque: idDelBloque } : null);
      }
    : undefined;
  const resaltadoDelBloque: Resaltado = marca ?? (propio ? { variable: propio.variable, codigo: propio.codigo } : null);
  const formaDelLugar = formaDibujada ? marcaDe(formaDibujada, pedido !== null) : entrada.comparado && !sinDibujo && dibujo.tipo === "cruce" ? "agrupadas" : undefined;
  const dibujado = reteniendo ? (
    reteniendo.nodo
  ) : formaDibujada && porPartes && !sinDibujo ? (
    <ComparadoPorPartes bloque={dibujo} carga={cargaDibujo} contexto={contexto} resaltado={resaltadoDelBloque} alResaltar={alResaltar} listo={porPartesConNotas ?? porPartes} forma={formaDibujada} original={original} ancho={lugar.w} alto={lugar.h} />
  ) : formaDibujada && listo ? (
    <ComparadoDibujado
      forma={formaDibujada}
      props={{ bloque: dibujo, carga: cargaDibujo, contexto, resaltado: resaltadoDelBloque, alResaltar }}
      listo={listo}
      cifras={cifras}
      original={original}
      ancho={lugar.w}
      pregunta={preguntaDeComparar}
      reparto={reparto}
      {...(alReparto ? { alReparto } : {})}
    />
  ) : (
    <Componente bloque={dibujo} carga={cargaDelTramo(cargaDibujo, dibujo, original)} contexto={contexto} resaltado={resaltadoDelBloque} alResaltar={alResaltar} />
  );
  // Lo que se retiene mientras llega otra comparación; sin comparar, nada (comparar de nuevo parte del total).
  if (!reteniendo) retenido.current = formaDibujada && conDatos && !sinDibujo ? { bloque: entrada.entrada.bloque, estado: estadoComparado, nodo: dibujado, forma: formaDelLugar, tipo: dibujo.tipo, variable: variableComparada, grupos: gruposDibujados, opciones: opcionesDibujadas } : entrada.comparado ? retenido.current : null;
  const delLugar = reteniendo ?? { forma: formaDelLugar, tipo: dibujo.tipo, variable: variableComparada, grupos: gruposDibujados, opciones: opcionesDibujadas };
  return (
    <div
      className={`tb-esc-bloque tb-lam-slot is-grafico${forma}${alOpcion ? " is-vivo" : ""}${enfocable ? " is-enfocable" : ""}`}
      {...comun}
      data-alto={lugar.h}
      data-zoom-max={lugar.zoom}
      data-zoom-min={lugar.zoomMin}
      data-zoom-preferido={lugar.zoomPreferido}
      data-prioridad={prioridad?.length ? JSON.stringify(prioridad) : undefined}
      data-forma-comparada={delLugar.forma}
      data-cmp-variable={entrada.comparado && delLugar.variable ? delLugar.variable : undefined}
      data-cmp-grupos={entrada.comparado && delLugar.grupos.length ? JSON.stringify(delLugar.grupos) : undefined}
      data-cmp-opciones={entrada.comparado && delLugar.opciones.length ? JSON.stringify(delLugar.opciones) : undefined}
      data-esperando={esperando || esperandoGrupos ? "" : undefined}
      aria-busy={esperando || esperandoGrupos || undefined}
      {...(aLaVista && enfocable && !oculto ? { tabIndex: 0, role: "group", "aria-label": nombreDelGrafico(aLaVista.pregunta), "aria-keyshortcuts": "Enter" } : {})}
      ref={lugarDelBloque}
    >
      {alFoco ? (
        <span className="tb-esc-foco-caja">
          <button type="button" className="tb-esc-foco" aria-label={`Ampliar: ${nombre}`} title="Ampliar (Z)" onClick={alFoco}>
            <Maximize aria-hidden="true" />
            <span>Ampliar</span>
          </button>
        </span>
      ) : null}
      {cabeza}
      <div className="tb-lam-bloque" data-tipo={delLugar.tipo} style={{ "--lam-zoom": lugar.zoom } as CSSProperties}>
        {dibujado}
      </div>
      {esperando || esperandoGrupos ? <span className="tb-esc-espera" aria-hidden="true" /> : null}
    </div>
  );
}
