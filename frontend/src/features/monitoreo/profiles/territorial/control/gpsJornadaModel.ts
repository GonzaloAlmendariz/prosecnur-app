import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { encuadre, type Caja, type Tamano } from "../../../../hojasRuta/mapa/lienzo/camara";
import { ESCALA_JIRONES } from "../../../../hojasRuta/mapa/lienzo/calles";
import type { CasoDeUmpConGps } from "../../../../../api/monitoreoCasosUmp";
import { normalizeRouteBlockCode } from "../../../routeCoverageModel";
import { enumerar } from "../../../../../lib/enumerar";
import { rotuloDeManzana, textoDeMetros } from "../recorrido/modeloRecorrido";
import { cajaQueAbarca } from "../lienzo/geometria";
import { diaYMes, numeroDeUmp } from "../rotulos";
import { textoDeMinutos } from "../lienzo/carrilesDeHorario";
import { RESERVA_DE_BORDES } from "../lienzo/separar";
import { CAUSA_SIN_MEDIR, textoDeDistanciaDelCaso } from "./bandejaModel";
import { MOTIVO_NO_CALZA, tramoDeDistancia, type FormularioDelRecorrido, type JornadaDelAplicador, type MarcaDeGps, type TramoDeDistancia } from "./recorridoModel";

/**
 * Control › GPS de la jornada y el mapa de la Bandeja: lo que no depende del
 * lienzo. Una persona en un día; cada formulario se mide contra la manzana de
 * SU UMP (`own_block_distance_m`), y toda cifra de distancia, en el mapa y en
 * el texto, pasa por `textoDeDistancia`.
 */

/** Formularios a menos de esto de su manzana entran en el encuadre de la jornada. */
export const RADIO_DEL_ENCUADRE_M = 400;
/** Más lejos que esto, el mapa de la Bandeja se queda en la manzana y señala el punto desde el borde. */
export const LEJOS_DE_SU_MANZANA_M = 1200;
/** Lo que la cámara sigue al punto que llega: más lejos, se queda en su UMP. */
export const SEGUIR_HASTA_M = 1500;

/** El token de color de cada tramo de distancia: verde, ámbar, rojo y gris. */
export const TOKEN_DE_TRAMO: Record<TramoDeDistancia, string> = {
  cerca: "--pulso-success-fg",
  revision: "--pulso-warn-accent",
  lejos: "--pulso-danger-fg",
  "sin-gps": "--pulso-text-faint",
};

/** "136 m", "8.1 km" o "Sin GPS": la única cifra de distancia de las dos vistas (pastilla, lista y tarjeta). */
export function textoDeDistancia(metros: number | null): string {
  return textoDeMetros(metros);
}

export function esReemplazo(formulario: Pick<FormularioDelRecorrido, "tipoManzana">): boolean {
  return formulario.tipoManzana.trim().toLowerCase() === "reemplazo";
}

/** "UMP 75" la titular, "R75.1" su primer reemplazo. */
export function rotuloCortoDeManzana(formulario: Pick<FormularioDelRecorrido, "ump" | "manzana" | "tipoManzana">): string {
  if (formulario.ump) return rotuloDeManzana(formulario.ump, esReemplazo(formulario));
  return formulario.manzana ? `Manzana ${formulario.manzana}` : "Sin manzana";
}

// ---------- Resumen de la jornada ----------

export type ResumenDeLaJornada = {
  formularios: number;
  conGps: number;
  /** UMP distintas, en el orden en que llegó a cada una. */
  umps: string[];
  /** A más de 150 m de la manzana de su UMP. */
  lejos: number;
  medianaM: number | null;
  desde: string;
  hasta: string;
};

export function resumenDeLaJornada(jornada: Pick<JornadaDelAplicador, "formularios">): ResumenDeLaJornada {
  const distancias = jornada.formularios
    .filter((formulario) => formulario.lat != null && formulario.distanciaM != null)
    .map((formulario) => formulario.distanciaM as number)
    .sort((a, b) => a - b);
  const mitad = Math.floor(distancias.length / 2);
  const mediana = distancias.length ? (distancias.length % 2 ? distancias[mitad] : (distancias[mitad - 1] + distancias[mitad]) / 2) : null;
  const horas = jornada.formularios.map((formulario) => formulario.hora).filter(Boolean);
  return {
    formularios: jornada.formularios.length,
    conGps: jornada.formularios.filter((formulario) => formulario.lat != null).length,
    umps: [...new Set(jornada.formularios.map((formulario) => formulario.ump).filter(Boolean))],
    lejos: distancias.filter((metros) => metros > 150).length,
    medianaM: mediana,
    desde: horas[0] ?? "",
    hasta: horas.at(-1) ?? "",
  };
}

/** "23/06, de 10:14 a 17:50, en las UMP 66 y 75". */
export function fraseDeLaJornada(dia: string, resumen: Pick<ResumenDeLaJornada, "desde" | "hasta" | "umps">): string {
  const horario = !resumen.desde ? "" : resumen.desde === resumen.hasta ? `, a las ${resumen.desde}` : `, de ${resumen.desde} a ${resumen.hasta}`;
  const lugar = !resumen.umps.length ? "" : `, en ${resumen.umps.length === 1 ? "la UMP" : "las UMP"} ${enumerar(resumen.umps)}`;
  return `${dia}${horario}${lugar}`;
}

export type GrupoDeManzana = {
  clave: string;
  /** "UMP 75" o "R75.1". */
  rotulo: string;
  idManzana: string;
  ump: string;
  formularios: FormularioDelRecorrido[];
};

/** Los formularios de la jornada agrupados por la manzana que trabajó (titular o reemplazo), en orden de llegada. */
export function gruposPorManzana(formularios: readonly FormularioDelRecorrido[]): GrupoDeManzana[] {
  const grupos = new Map<string, GrupoDeManzana>();
  for (const formulario of formularios) {
    const clave = formulario.idManzana ? normalizeRouteBlockCode(formulario.idManzana) : `ump:${formulario.ump || "sin-ump"}`;
    const grupo = grupos.get(clave);
    if (grupo) grupo.formularios.push(formulario);
    else grupos.set(clave, { clave, rotulo: rotuloCortoDeManzana(formulario), idManzana: formulario.idManzana, ump: formulario.ump, formularios: [formulario] });
  }
  return [...grupos.values()];
}

/** El formulario que se abre al entrar: el primero a más de 150 m de su manzana, o el primero del día. */
export function formularioInicial(formularios: readonly FormularioDelRecorrido[]): string | null {
  return (formularios.find((formulario) => (formulario.distanciaM ?? 0) > 150) ?? formularios[0])?.id ?? null;
}

// ---------- Dirección: encuestador y día en `foco` ----------

const FOCO_DE_JORNADA = /^(.+):(\d{4}-\d{2}-\d{2})$/;

/**
 * `foco=P316:2026-06-23`: el CÓDIGO del encuestador y el día de la jornada, enlazables. El nombre de la persona se
 * muestra en la vista y nunca se escribe en la dirección.
 */
export function focoDeJornada(codigo: string, fechaIso: string): string {
  return `${codigo}:${fechaIso}`;
}

/**
 * Lee `foco` de GPS de la jornada; `null` si es otro foco (el motivo de la Bandeja, una UMP de Recorrido por GPS).
 * Acepta el código (`P316:2026-06-23`) y, por compatibilidad con enlaces guardados, la forma vieja con el nombre
 * (`P316, Puchuri Chamorro Sara Daniela:2026-06-23`), de la que solo se queda con el código.
 */
export function leerFocoDeJornada(foco: string | null | undefined): { aplicador: string; dia: string } | null {
  const partes = FOCO_DE_JORNADA.exec(String(foco ?? "").trim());
  if (!partes) return null;
  const aplicador = codigoDelPedido(partes[1]);
  return aplicador ? { aplicador, dia: partes[2] } : null;
}

/** "P316, Puchuri Chamorro Sara Daniela" o "P316 · Puchuri…" → "P316"; un código solo queda igual. */
export function codigoDelPedido(valor: string): string {
  return String(valor ?? "").trim().split(/\s*[,·]\s*/)[0]?.trim() ?? "";
}

/** El encuestador que pide la dirección o la sesión, por su código; `null` si no está en el corte. */
export function aplicadorPedido<T extends { codigo: string }>(aplicadores: readonly T[], pedido: string | null | undefined): T | null {
  const codigo = codigoDelPedido(pedido ?? "");
  if (!codigo) return null;
  return aplicadores.find((item) => item.codigo === codigo) ?? null;
}

/**
 * Lo que la vista dice cuando el `foco` pide algo que el corte no tiene; nada se cambia en silencio:
 * "El encuestador P316 no tiene formularios en este corte" o "P316 no tiene formularios el 23/06".
 */
export function avisoDelFocoDeJornada(
  aplicadores: ReadonlyArray<{ codigo: string; jornadas: ReadonlyArray<Pick<JornadaDelAplicador, "fechaIso">> }>,
  foco: { aplicador: string; dia: string } | null,
): string | null {
  if (!foco) return null;
  const aplicador = aplicadorPedido(aplicadores, foco.aplicador);
  if (!aplicador) return `El encuestador ${foco.aplicador} no tiene formularios en este corte`;
  if (!aplicador.jornadas.some((jornada) => jornada.fechaIso === foco.dia)) {
    return `${aplicador.codigo} no tiene formularios el ${diaYMes(foco.dia) || foco.dia}`;
  }
  return null;
}

// ---------- UMP reportada (ADR 0149 §8) ----------

const AVISO_DE_UMP_REPORTADA: Record<string, (n: string) => string> = {
  [MOTIVO_NO_CALZA.gps_en_otra_ump]: (n) => `${n} con GPS en otra UMP`,
  [MOTIVO_NO_CALZA.ump_reportada_fuera_de_muestra]: (n) => `${n} con la UMP reportada fuera de la muestra`,
};

/**
 * Los avisos del pie por cada motivo con que el motor marca la UMP reportada de un formulario: "3 formularios con
 * GPS en otra UMP", "1 formulario con la UMP reportada fuera de la muestra".
 */
export function avisosDeUmpReportada(formularios: ReadonlyArray<Pick<FormularioDelRecorrido, "id">>, marcas: ReadonlyMap<string, MarcaDeGps>): string[] {
  const porMotivo = new Map<string, number>();
  for (const formulario of formularios) {
    const marca = marcas.get(formulario.id);
    if (marca?.noCalza) porMotivo.set(marca.motivo, (porMotivo.get(marca.motivo) ?? 0) + 1);
  }
  return [...porMotivo.entries()].map(([motivo, cuantos]) => {
    const n = `${cuantos} ${cuantos === 1 ? "formulario" : "formularios"}`;
    return (AVISO_DE_UMP_REPORTADA[motivo] ?? ((m: string) => `${m} con la UMP reportada distinta de su manzana`))(n);
  });
}

// ---------- Camino ----------

/** El grupo del camino: la UMP que reportó la encuesta (marca del motor o `declared_ump_normalized`), o su manzana. */
export function grupoDelCamino(
  formulario: Pick<FormularioDelRecorrido, "id" | "idManzana" | "ump" | "umpReportada">,
  marcas: ReadonlyMap<string, MarcaDeGps>,
): string {
  const marca = marcas.get(formulario.id)?.grupo;
  if (marca) return marca;
  if (formulario.umpReportada) return `ump:${formulario.umpReportada}`;
  return formulario.idManzana || `ump:${formulario.ump || "sin_ump"}`;
}

/**
 * ADR 0149 §8: el camino une solo formularios SEGUIDOS de la misma UMP reportada. Un formulario de otra UMP, o uno
 * sin GPS, corta el tramo; volver después a la primera UMP empieza un tramo nuevo.
 */
export function tramosSeguidos<T extends Pick<FormularioDelRecorrido, "id" | "idManzana" | "ump" | "umpReportada" | "orden" | "lat">>(
  formularios: readonly T[],
  marcas: ReadonlyMap<string, MarcaDeGps>,
): T[][] {
  const tramos: T[][] = [];
  let actual: T[] = [];
  let grupoActual: string | null = null;
  for (const formulario of [...formularios].sort((a, b) => a.orden - b.orden)) {
    const grupo = formulario.lat == null ? null : grupoDelCamino(formulario, marcas);
    if (grupo != null && grupo === grupoActual) {
      actual.push(formulario);
      continue;
    }
    if (actual.length > 1) tramos.push(actual);
    actual = grupo == null ? [] : [formulario];
    grupoActual = grupo;
  }
  if (actual.length > 1) tramos.push(actual);
  return tramos;
}

// ---------- Avisos ----------

const CAUSA_SIN_PROPIA: Record<string, string> = {
  sin_ump: "El formulario no trae UMP",
  sin_geometria: "La manzana de su UMP no tiene polígono en la cartografía",
  "motor-anterior": "Este corte no mide la distancia a la manzana de su UMP",
};

/**
 * Cuando la cifra no es la de su manzana, o cuando la manzana más cercana de la muestra es otra, se dice aparte.
 * `null` si no hay nada que avisar.
 */
export function avisoDeDistancia(
  formulario: Pick<FormularioDelRecorrido, "lat" | "idManzana" | "origenDeDistancia" | "motivoSinPropia" | "manzanaCercanaId" | "distanciaCercanaM">,
  /** Las manzanas de la muestra con su UMP (`indiceDeManzanas`): la más cercana se nombra por su UMP. */
  indice: IndiceDeManzanas = SIN_INDICE,
): string | null {
  if (formulario.lat == null) return null;
  if (formulario.origenDeDistancia === "cercana") {
    const causa = CAUSA_SIN_PROPIA[formulario.motivoSinPropia] ?? CAUSA_SIN_PROPIA.sin_geometria;
    return `${causa}: la distancia es a la manzana más cercana de la muestra.`;
  }
  const cercana = normalizeRouteBlockCode(formulario.manzanaCercanaId);
  if (!cercana || cercana === normalizeRouteBlockCode(formulario.idManzana)) return null;
  return fraseDeLaManzanaCercana(formulario.manzanaCercanaId, formulario.distanciaCercanaM, indice);
}

// ---------- Manzanas de la muestra por su UMP ----------

/** Una manzana de la muestra con la UMP a la que pertenece; `orden` es el del reemplazo (1, 2, …). */
export type ManzanaDeLaMuestra = { ump: string; reemplazo: boolean; orden: number | null; manzana: string };
/** Por código de manzana normalizado (`normalizeRouteBlockCode`). */
export type IndiceDeManzanas = ReadonlyMap<string, ManzanaDeLaMuestra>;

const SIN_INDICE: IndiceDeManzanas = new Map();

function ordenDeReemplazo(valor: unknown): number | null {
  const n = Number(valor);
  return valor != null && valor !== "" && Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

/** Agrega una manzana al índice sin pisar lo que ya trae (el avance por manzana manda sobre las filas de formularios). */
export function anotarManzana(
  indice: Map<string, ManzanaDeLaMuestra>,
  id: unknown,
  datos: { ump: unknown; tipo: unknown; orden?: unknown; manzana?: unknown },
) {
  const clave = normalizeRouteBlockCode(id);
  const ump = numeroDeUmp(datos.ump);
  if (!clave || !ump || indice.has(clave)) return;
  indice.set(clave, {
    ump,
    reemplazo: String(datos.tipo ?? "").trim().toLowerCase() === "reemplazo",
    orden: ordenDeReemplazo(datos.orden),
    manzana: String(datos.manzana ?? "").trim(),
  });
}

/**
 * Las manzanas de la muestra del corte con su UMP: las del avance por manzana (titulares y reemplazos, con el orden
 * del reemplazo) y, si el corte no lo trae, las que figuran como manzana de algún formulario.
 */
export function indiceDeManzanas(corte: MonitoreoTerritorialDashboard | null | undefined): Map<string, ManzanaDeLaMuestra> {
  const indice = new Map<string, ManzanaDeLaMuestra>();
  for (const bloque of corte?.advance?.block_progress ?? []) {
    anotarManzana(indice, bloque.id_manzana, { ump: bloque.ump, tipo: bloque.tipo_manzana, orden: bloque.replacement_order, manzana: bloque.manzana });
  }
  for (const fila of corte?.response_audit ?? []) {
    anotarManzana(indice, fila.advance_block_id, { ump: fila.advance_block_ump, tipo: fila.advance_block_type, manzana: fila.advance_block_manzana });
  }
  return indice;
}

/**
 * Cómo se nombra una manzana de la muestra en un aviso: por su UMP ("la de la UMP 68"), el reemplazo por su rótulo
 * ("R68.1") y, si no pertenece a ninguna UMP conocida, por su número de manzana ("la manzana 0260"). Nunca el código
 * INEI entero.
 */
export function nombreDeManzanaDeLaMuestra(id: string, indice: IndiceDeManzanas = SIN_INDICE): string {
  const datos = indice.get(normalizeRouteBlockCode(id));
  if (datos) return datos.reemplazo ? `R${datos.ump}.${datos.orden ?? 1}` : `la de la UMP ${datos.ump}`;
  const codigo = String(id ?? "").trim();
  // Código INEI de 15 dígitos: ubigeo (6), zona (5) y manzana (4).
  const manzana = /^\d{15}$/.test(codigo) ? codigo.slice(-4) : codigo;
  return `la manzana ${manzana}`;
}

/** "Manzana más cercana de la muestra: la de la UMP 68, a 202 m". */
export function fraseDeLaManzanaCercana(id: string, metros: number | null, indice: IndiceDeManzanas = SIN_INDICE): string {
  return `Manzana más cercana de la muestra: ${nombreDeManzanaDeLaMuestra(id, indice)}, a ${textoDeDistancia(metros)}`;
}

/** "25 min" o "1 h 2 min": la duración de un formulario, la misma en el panel y en las marcas del horario. */
export function textoDeDuracion(segundos: number | null): string {
  return segundos == null ? "Sin dato" : textoDeMinutos(Math.max(1, Math.round(segundos / 60)));
}

/** "UMP 58, manzana 0570" o "R66.1, manzana 0520": la UMP con la manzana que trabajó, para el campo "UMP y manzana". */
export function rotuloDeUmpYManzana(formulario: Pick<FormularioDelRecorrido, "ump" | "manzana" | "tipoManzana">): string {
  const corto = rotuloCortoDeManzana(formulario);
  return formulario.ump && formulario.manzana ? `${corto}, manzana ${formulario.manzana}` : corto;
}

/** Lo que el mapa de la Bandeja dice de un caso: la misma cifra en la lista, la pastilla, la cápsula y el texto. */
export type LecturaDelCaso = {
  /** Metros a la manzana de su UMP; `null` sin GPS o sin medir (nunca la de la más cercana). */
  metros: number | null;
  /** "136 m", "8.1 km", "Sin medir" o "Sin GPS" (`textoDeDistanciaDelCaso`, la de la columna de la Bandeja). */
  texto: string;
  tramo: TramoDeDistancia;
  /** "UMP 67" o "R67.1", el rótulo sobre la manzana. */
  manzana: string;
  /** "UMP 67, manzana 0570". */
  umpYManzana: string;
  /** La propia no se pudo medir, o la manzana de la muestra más cercana es otra; `null` si no hay nada que avisar. */
  aviso: string | null;
};

/**
 * Del caso de la UMP (`casos-ump`) a la lectura del inspector de la Bandeja. La cifra es la de la fila de la Bandeja
 * (`own_block_distance_m` del corte de Consultas) y, si esa fila no la trae, la `distancia_propia_m` de los casos de
 * la UMP, que es la misma medición del motor. La de la manzana más cercana nunca ocupa su lugar: va aparte, en el
 * aviso, cuando es otra manzana.
 */
export function lecturaDelCaso(
  caso: CasoDeUmpConGps,
  ump: string,
  metrosDeLaBandeja: number | null = null,
  indice: IndiceDeManzanas = SIN_INDICE,
): LecturaDelCaso {
  const conGps = caso.lat != null && caso.lon != null;
  const metros = !conGps ? null : metrosDeLaBandeja ?? caso.distanciaPropiaM ?? null;
  const formulario = { ump, manzana: caso.manzana, tipoManzana: caso.tipoManzana };
  const manzana = rotuloCortoDeManzana(formulario);
  let aviso: string | null = null;
  if (conGps && metros == null) {
    aviso = `${CAUSA_SIN_MEDIR}.`;
  } else if (conGps && caso.manzanaCercanaId && normalizeRouteBlockCode(caso.manzanaCercanaId) !== normalizeRouteBlockCode(caso.idManzana)) {
    aviso = fraseDeLaManzanaCercana(caso.manzanaCercanaId, caso.distanciaCercanaM ?? null, indice);
  }
  return { metros, texto: textoDeDistanciaDelCaso(metros, conGps), tramo: tramoDeDistancia(metros, conGps), manzana, umpYManzana: rotuloDeUmpYManzana(formulario), aviso };
}

// ---------- Geometría en el mundo del lienzo (metros) ----------

/** ¿El punto cae dentro de los anillos (regla par-impar, huecos incluidos)? Anillos planos `[x0, y0, x1, y1, …]`. */
export function dentroDeAnillos(anillos: readonly (readonly number[])[], x: number, y: number): boolean {
  let dentro = false;
  for (const a of anillos) {
    for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
      if ((a[i + 1] > y) !== (a[j + 1] > y) && x < ((a[j] - a[i]) * (y - a[i + 1])) / (a[j + 1] - a[i + 1]) + a[i]) dentro = !dentro;
    }
  }
  return dentro;
}

/** El punto del borde más cercano a (x, y) y su distancia; dentro del polígono la distancia es 0. */
export function bordeMasCercano(anillos: readonly (readonly number[])[], x: number, y: number): { x: number; y: number; d: number } | null {
  let mejor: { x: number; y: number; d: number } | null = null;
  for (const a of anillos) {
    for (let i = 0; i + 1 < a.length; i += 2) {
      const j = (i + 2) % a.length;
      const ax = a[i], ay = a[i + 1], bx = a[j], by = a[j + 1];
      const dx = bx - ax, dy = by - ay;
      const largo = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / largo));
      const px = ax + t * dx, py = ay + t * dy;
      const d = Math.hypot(x - px, y - py);
      if (!mejor || d < mejor.d) mejor = { x: px, y: py, d };
    }
  }
  if (mejor && dentroDeAnillos(anillos, x, y)) mejor.d = 0;
  return mejor;
}

type ConAnillos = { anillos: number[][]; caja: Caja };

/** El contorno (distrito) donde cae el punto, o `null`. */
export function contornoDelPunto<T extends ConAnillos>(contornos: readonly T[], x: number, y: number): T | null {
  return contornos.find((c) => x >= c.caja[0] && x <= c.caja[2] && y >= c.caja[1] && y <= c.caja[3] && dentroDeAnillos(c.anillos, x, y)) ?? null;
}

/** "Cae en Comas" o, sin distrito, "Cae fuera de los distritos de Lima". */
export function fraseDelDistrito(nombre: string | null): string {
  return nombre ? `Cae en ${nombre}` : "Cae fuera de los distritos de Lima";
}

/** Lo que encuadra la jornada: sus manzanas y los formularios a menos de 400 m de la suya. */
export function cajaDeLaJornada(
  manzanas: readonly Caja[],
  formularios: ReadonlyArray<{ punto: readonly [number, number] | null; distanciaM: number | null }>,
): Caja | null {
  const cerca = formularios
    .filter((item) => item.punto != null && (item.distanciaM ?? 0) < RADIO_DEL_ENCUADRE_M)
    .map((item) => item.punto as readonly [number, number]);
  return cajaQueAbarca(manzanas, cerca);
}

// ---------- Zona libre del mapa (sin leyenda, escala ni zoom encima) ----------

export type ZonaLibre = { x0: number; y0: number; x1: number; y1: number };

/** La zona del lienzo que no tapa ningún flotante: abajo llega hasta `libreAbajo` (borde de la leyenda o del pie). */
export function zonaLibre(ancho: number, alto: number, libreAbajo: number | undefined, margen = { arriba: 16, lados: 16 }): ZonaLibre {
  return { x0: margen.lados, y0: margen.arriba, x1: ancho - margen.lados, y1: Math.min(alto - 16, libreAbajo ?? alto - 52) };
}

/**
 * Un marcador que cae fuera de la zona libre (bajo la leyenda, al borde o fuera del mapa) se dibuja como flecha en
 * el borde de esa zona, sobre la recta del centro al punto. `null` si el punto se ve sin nada encima.
 */
export function flechaEnZonaLibre(px: number, py: number, zona: ZonaLibre): { x: number; y: number; angulo: number } | null {
  if (zona.x1 <= zona.x0 || zona.y1 <= zona.y0) return null;
  if (px >= zona.x0 && px <= zona.x1 && py >= zona.y0 && py <= zona.y1) return null;
  const cx = (zona.x0 + zona.x1) / 2;
  const cy = (zona.y0 + zona.y1) / 2;
  const dx = px - cx;
  const dy = py - cy;
  if (dx === 0 && dy === 0) return null;
  const kx = dx === 0 ? Infinity : ((dx > 0 ? zona.x1 : zona.x0) - cx) / dx;
  const ky = dy === 0 ? Infinity : ((dy > 0 ? zona.y1 : zona.y0) - cy) / dy;
  const k = Math.min(kx, ky);
  return { x: cx + dx * k, y: cy + dy * k, angulo: Math.atan2(dy, dx) };
}

/** Lo que mide la flecha de un punto fuera de la vista, desde el centro del marcador hasta su punta (`dibujarFlecha`). */
export const ALCANCE_DE_LA_FLECHA = 22;

/**
 * El rectángulo donde se apoyan los marcadores convertidos en flecha: la zona libre achicada el alcance de la flecha,
 * para que ni la punta ni el marcador queden cortados contra el borde del mapa o bajo la leyenda.
 */
export function zonaDeFlechas(zona: ZonaLibre, margen = ALCANCE_DE_LA_FLECHA): ZonaLibre {
  const x0 = zona.x0 + margen;
  const x1 = zona.x1 - margen;
  const y0 = zona.y0 + margen;
  const y1 = zona.y1 - margen;
  // En un mapa muy chico el margen no cabe: se queda la zona libre tal cual.
  return x1 > x0 && y1 > y0 ? { x0, y0, x1, y1 } : zona;
}

/**
 * El tramo del segmento A→B que cae dentro de la zona, como fracciones `[t0, t1]` de 0 (A) a 1 (B); `null` si el
 * segmento no toca la zona (recorte de Liang-Barsky).
 */
export function tramoDentroDeLaZona(ax: number, ay: number, bx: number, by: number, zona: ZonaLibre): { t0: number; t1: number } | null {
  const dx = bx - ax;
  const dy = by - ay;
  let t0 = 0;
  let t1 = 1;
  const lados: Array<[number, number]> = [[-dx, ax - zona.x0], [dx, zona.x1 - ax], [-dy, ay - zona.y0], [dy, zona.y1 - ay]];
  for (const [p, q] of lados) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return null;
  }
  return { t0, t1 };
}

/**
 * La flecha de un punto fuera de la vista que tiene dibujada su línea al borde de su manzana (el elegido de GPS de
 * la jornada): va donde esa línea sale de la zona, con su misma dirección, y no sobre la recta desde el centro del
 * mapa. `null` si el punto se ve o si la línea no pasa por la zona (entonces vale `flechaEnZonaLibre`).
 */
export function flechaSobreLaLinea(
  ancla: readonly [number, number],
  px: number,
  py: number,
  zona: ZonaLibre,
): { x: number; y: number; angulo: number } | null {
  if (px >= zona.x0 && px <= zona.x1 && py >= zona.y0 && py <= zona.y1) return null;
  const [ax, ay] = ancla;
  if (ax === px && ay === py) return null;
  const tramo = tramoDentroDeLaZona(ax, ay, px, py, zona);
  if (!tramo || tramo.t1 >= 1) return null;
  return { x: ax + (px - ax) * tramo.t1, y: ay + (py - ay) * tramo.t1, angulo: Math.atan2(py - ay, px - ax) };
}

/**
 * El día con que abre un encuestador: el que tiene más formularios a más de 150 m de la manzana de su UMP (lo que
 * Control viene a revisar); a igualdad, el más reciente. Sin ninguno lejos, el último día.
 */
export function diaPorDefecto(jornadas: readonly Pick<JornadaDelAplicador, "fechaIso" | "formularios">[]): string | null {
  let mejor: { fechaIso: string; lejos: number } | null = null;
  for (const jornada of jornadas) {
    const lejos = jornada.formularios.filter((formulario) => formulario.lat != null && (formulario.distanciaM ?? 0) > 150).length;
    if (!mejor || lejos > mejor.lejos || (lejos === mejor.lejos && jornada.fechaIso > mejor.fechaIso)) mejor = { fechaIso: jornada.fechaIso, lejos };
  }
  return mejor?.fechaIso ?? null;
}

// ---------- Cápsula al borde (mapa de la Bandeja, punto lejano) ----------

export type Rect = { x: number; y: number; w: number; h: number };

/** El plano de ubicación: un recuadro chico en una esquina de arriba, para que el mapa siga siendo de la manzana. */
export const PLANO_DE_UBICACION = { w: 96, h: 72 };
export const ALTO_DE_LA_CAPSULA = 46;
const MARGEN_DEL_MAPA = 10;

/**
 * Las franjas del mapa del caso en la Bandeja: abajo, la misma reserva que el lienzo grande (`RESERVA_DE_BORDES`: la
 * escala y el zoom) más la fuente de las vías, que se escribe a 66 px del borde; arriba, el alto del rótulo de la
 * manzana. El punto y la manzana se encuadran entre ellas: ni la cápsula de escala ni "Vías: INEI 2017" les caen
 * encima.
 */
export const FRANJAS_DEL_CASO = { arriba: 28, abajo: RESERVA_DE_BORDES.abajo + 8 } as const;

/**
 * La fuente de las vías ("Vías: INEI 2017") que el lienzo de Hojas de ruta escribe abajo a la derecha, centrada a
 * 66 px del borde: su línea de texto empieza a unos 71 px. La cápsula de un punto al sur no baja de aquí; si no, el
 * distrito de la segunda línea quedaba bajo la fuente (Bandeja a 1710, caso 0303623c).
 */
export const ARRIBA_DE_LA_ATRIBUCION = 74;

/** Hasta qué `y` puede bajar la cápsula: sobre la escala y el zoom (`libreAbajo`) y sobre la fuente de las vías. */
export function libreSobreLaAtribucion(alto: number, libreAbajo: number | undefined): number {
  return Math.min(libreAbajo ?? alto - 52, alto - ARRIBA_DE_LA_ATRIBUCION);
}

/** Lado mínimo, en metros, de lo que encuadra el mapa del caso: una manzana sola no se ve a escala de calles sin él. */
export const LADO_MINIMO_DEL_CASO_M = 260;
/** Aire por lado del encuadre del caso, como fracción de la caja. */
export const AIRE_DEL_CASO = 0.2;

export function conLadoMinimo(caja: Caja, lado = LADO_MINIMO_DEL_CASO_M): Caja {
  const cx = (caja[0] + caja[2]) / 2;
  const cy = (caja[1] + caja[3]) / 2;
  const mx = Math.max((caja[2] - caja[0]) / 2, lado / 2);
  const my = Math.max((caja[3] - caja[1]) / 2, lado / 2);
  return [cx - mx, cy - my, cx + mx, cy + my];
}

/**
 * ¿El mapa del caso va en modo lejano (la manzana a escala de calles y la cápsula al borde)? Sí cuando el GPS está a
 * más de 1.2 km, y también cuando encuadrar el punto y la manzana juntos dejaría el mapa por debajo de la escala a la
 * que el lienzo dibuja las calles: un caso a 858 m en el inspector de la Bandeja salía sin calles ni manzanas
 * vecinas. Sin el tamaño del mapa todavía, decide la distancia sola.
 */
export function mapaDelCasoLejano(metros: number, cajaCerca: Caja | null, tamano: Tamano | null): boolean {
  if (metros > LEJOS_DE_SU_MANZANA_M) return true;
  if (!cajaCerca || !tamano || tamano.w <= 0 || tamano.h <= 0) return false;
  return encuadre(conLadoMinimo(cajaCerca), tamano, AIRE_DEL_CASO, 0, FRANJAS_DEL_CASO).s < ESCALA_JIRONES;
}

/**
 * Las franjas de arriba y abajo que el encuadre deja libres en el mapa de un punto lejano: arriba el plano (y la
 * cápsula si el punto queda al norte), abajo la escala y el zoom (y la cápsula si queda al sur). La manzana y su
 * rótulo se encuadran entre ellas, así que nunca quedan debajo de la cápsula ni del plano.
 */
export function franjasDelMapaLejano(norte: boolean): { arriba: number; abajo: number } {
  const abajo = FRANJAS_DEL_CASO.abajo;
  return { arriba: MARGEN_DEL_MAPA + PLANO_DE_UBICACION.h + 14, abajo: norte ? abajo : abajo + ALTO_DE_LA_CAPSULA + 12 };
}

/**
 * Dónde van la cápsula y el plano de un punto lejano, en píxeles de pantalla. La cápsula va pegada al borde de
 * arriba o de abajo según el punto quede al norte o al sur, corrida hacia el lado del punto; el plano, en la esquina
 * de arriba opuesta a la cápsula. Si no caben los dos, el plano se omite y el distrito queda en el texto.
 */
export function disposicionLejana({
  ancho,
  alto,
  libreAbajo,
  anchoCapsula,
  angulo,
}: {
  ancho: number;
  alto: number;
  /** Hasta qué y no tapa nada el pie del mapa (escala y zoom). */
  libreAbajo?: number;
  anchoCapsula: number;
  angulo: number;
}): { capsula: { x: number; y: number }; plano: Rect | null; norte: boolean } {
  const norte = Math.sin(angulo) < 0;
  const cos = Math.cos(angulo);
  const m = MARGEN_DEL_MAPA;
  const xMin = m + anchoCapsula / 2;
  const xMax = Math.max(xMin, ancho - m - anchoCapsula / 2);
  const y = norte ? m + ALTO_DE_LA_CAPSULA / 2 : (libreAbajo ?? alto - 52) - 6 - ALTO_DE_LA_CAPSULA / 2;
  let x = cos > 0.25 ? xMax : cos < -0.25 ? xMin : Math.min(xMax, Math.max(xMin, ancho / 2));
  const plano = (izquierda: boolean): Rect => ({ x: izquierda ? m : ancho - m - PLANO_DE_UBICACION.w, y: m, ...PLANO_DE_UBICACION });
  const cabe = (r: Rect, cx: number) => !norte || r.x + r.w + 8 <= cx - anchoCapsula / 2 || cx + anchoCapsula / 2 + 8 <= r.x;
  if (ancho < PLANO_DE_UBICACION.w + 2 * m + 60) return { capsula: { x, y }, plano: null, norte };
  let candidato = plano(x > ancho / 2);
  if (!cabe(candidato, x) && norte) {
    // Al norte y al centro: la cápsula se corre a la derecha y el plano va a la izquierda, si caben.
    x = xMax;
    candidato = plano(true);
  }
  return { capsula: { x, y }, plano: cabe(candidato, x) ? candidato : null, norte };
}
