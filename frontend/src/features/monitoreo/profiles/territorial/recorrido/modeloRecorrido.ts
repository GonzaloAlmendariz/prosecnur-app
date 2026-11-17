import { formatoDecimal } from "../../../../../lib/formatoNumero";
import type { CasoDeUmpConGps } from "../../../../../api/monitoreoCasosUmp";
import { diaYMes, fmt, nombreDeDistrito, numeroDeUmp, rotuloDeCelda } from "../rotulos";
import { normalizeRouteBlockCode } from "../../../routeCoverageModel";
import type { CeldaDeCuota, EstadoDeUmp } from "../avance/faltanteModel";
import type { FilaDeUmpAvance } from "../avance/umpsModel";
import { rotuloDeSexo } from "../avance/fichaUmpModel";
import type { FormaDeMarcador } from "../lienzo/marcador";

/**
 * Avance › Recorrido por GPS: lo calculable de la vista, sin React ni Canvas.
 * Los estados, la cuota y los casos salen de los modelos de Avance
 * (`construirUmps`, `construirFichaDeUmp`, `useCasosDeUmp`); aquí sólo se
 * decide en qué nivel se está, cómo se rotula y qué color o forma lleva cada
 * marcador.
 */

// ---------- Niveles: todo el campo, un distrito, una UMP ----------

export type NivelDelRecorrido =
  | { tipo: "campo" }
  | { tipo: "distrito"; ubigeo: string }
  | { tipo: "ump"; ump: string; formulario?: string };

/**
 * `foco=distrito:<ubigeo>` abre un distrito; `foco=<UMP>`, la UMP, y
 * `foco=<UMP>:<id del formulario>`, la UMP con ese formulario elegido (lo
 * escribe "Ver en Recorrido por GPS" desde Control › GPS de la jornada).
 */
export const PREFIJO_DE_DISTRITO = "distrito:";

export function focoDeNivel(nivel: NivelDelRecorrido): string | null {
  if (nivel.tipo === "distrito") return `${PREFIJO_DE_DISTRITO}${nivel.ubigeo}`;
  if (nivel.tipo === "ump") return nivel.formulario ? `${nivel.ump}:${nivel.formulario}` : nivel.ump;
  return null;
}

/**
 * El nivel que pide la dirección. Un distrito o una UMP que el corte no tiene
 * vuelven al campo entero: no se abre una vista vacía con un nombre inventado.
 */
export function nivelDesdeFoco(foco: string | null, umps: ReadonlySet<string>, ubigeos: readonly string[]): NivelDelRecorrido {
  const texto = String(foco ?? "").trim();
  if (!texto) return { tipo: "campo" };
  if (texto.startsWith(PREFIJO_DE_DISTRITO)) {
    const pedido = normalizeRouteBlockCode(texto.slice(PREFIJO_DE_DISTRITO.length));
    const ubigeo = ubigeos.find((item) => normalizeRouteBlockCode(item) === pedido);
    return ubigeo ? { tipo: "distrito", ubigeo } : { tipo: "campo" };
  }
  const separador = texto.indexOf(":");
  const ump = numeroDeUmp(separador >= 0 ? texto.slice(0, separador) : texto);
  const formulario = separador >= 0 ? texto.slice(separador + 1).trim() : "";
  if (!umps.has(ump)) return { tipo: "campo" };
  return formulario ? { tipo: "ump", ump, formulario } : { tipo: "ump", ump };
}

// ---------- UMP por distrito ----------

export type DistritoDelCampo = {
  ubigeo: string;
  nombre: string;
  completas: number;
  subsanadas: number;
  pendientes: number;
  /** De las pendientes, las que aún no tienen ninguna encuesta. */
  sinIniciar: number;
  /** UMP sin parte de ocurrencias (0 si el proyecto no lo declara). */
  sinParte: number;
  total: number;
};

/** El ubigeo de una fila de UMP: el de su manzana en uso. */
export function ubigeoDeFila(fila: Pick<FilaDeUmpAvance, "base" | "idManzana">): string {
  const declarado = String(fila.base.bloque.ubigeo ?? "").trim();
  return declarado || String(fila.idManzana ?? "").slice(0, 6);
}

/**
 * Conteo de UMP por estado en cada distrito, los atrasados primero: menor parte de UMP cerradas (completas o
 * subsanadas) sobre su total; a igual avance, más UMP sin iniciar, y luego más pendientes. Es el orden en que el
 * supervisor decide a dónde mandar gente.
 */
export function distritosDelCampo(filas: readonly FilaDeUmpAvance[]): DistritoDelCampo[] {
  const porUbigeo = new Map<string, DistritoDelCampo>();
  for (const fila of filas) {
    const ubigeo = ubigeoDeFila(fila);
    const actual = porUbigeo.get(ubigeo) ?? { ubigeo, nombre: nombreDeDistrito(fila.distrito), completas: 0, subsanadas: 0, pendientes: 0, sinIniciar: 0, sinParte: 0, total: 0 };
    if (fila.estado === "completa") actual.completas += 1;
    else if (fila.estado === "subsanada") actual.subsanadas += 1;
    else actual.pendientes += 1;
    if (fila.estado === "pendiente" && fila.sinIniciar) actual.sinIniciar += 1;
    if (fila.sinParte) actual.sinParte += 1;
    actual.total += 1;
    porUbigeo.set(ubigeo, actual);
  }
  return [...porUbigeo.values()].sort((a, b) => avanceDelDistrito(a) - avanceDelDistrito(b)
    || b.sinIniciar - a.sinIniciar
    || b.pendientes - a.pendientes
    || a.nombre.localeCompare(b.nombre, "es"));
}

/** UMP cerradas (completas o subsanadas) sobre el total del distrito. */
export function avanceDelDistrito(distrito: Pick<DistritoDelCampo, "completas" | "subsanadas" | "total">): number {
  return distrito.total > 0 ? (distrito.completas + distrito.subsanadas) / distrito.total : 1;
}

/**
 * El color de un distrito en el mapa del campo. Completo: todas sus UMP cerradas. Atrasado: el mismo criterio que
 * Avance › Distritos (`atrasoDeAvance.ts`), para que el mapa y la tabla marquen los mismos distritos. En curso: el
 * resto.
 */
export type TonoDelDistrito = "completo" | "en-curso" | "atrasado";

export function tonoDelDistrito(distrito: Pick<DistritoDelCampo, "pendientes">, atrasado: boolean): TonoDelDistrito {
  if (distrito.pendientes <= 0) return "completo";
  return atrasado ? "atrasado" : "en-curso";
}

export const ROTULO_DE_ESTADO_DE_UMP: Record<EstadoDeUmp, string> = {
  completa: "Completa",
  subsanada: "Subsanada",
  pendiente: "Celda pendiente",
};

/** Filtros de la lista del distrito, en el orden de la barra. */
export type FiltroDelDistrito = "todas" | "pendientes" | "subsanadas" | "completas" | "sin-parte" | "por-decidir";

// ---------- Manzanas ----------

/**
 * "UMP 75" la titular; "R 75" su reemplazo y "R 75.2" el segundo, el mismo código que la hoja de Material y
 * Hojas de ruta (`codigoDeUmp`). Nunca "UMP 75, reemplazo".
 */
export function rotuloDeManzana(ump: string, esReemplazo: boolean, orden = 1): string {
  if (!esReemplazo) return `UMP ${ump}`;
  return orden > 1 ? `R ${ump}.${orden}` : `R ${ump}`;
}

// ---------- Casos: hora, celda, forma y color ----------

/**
 * La hora del caso en 24 horas. El motor entrega a veces "04:58pm": cortar
 * los cinco primeros caracteres mostraba las 04:58 para un formulario de las
 * 16:58 (hallazgo del 2026-11-15, UMP 67 de ACNURCG).
 */
export function horaDeCaso(hora: string): string {
  const texto = String(hora ?? "").trim().toLowerCase();
  const partes = texto.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm|a\.\s?m\.|p\.\s?m\.)?/);
  if (!partes) return "";
  let horas = Number(partes[1]);
  const sufijo = (partes[3] ?? "").replace(/[\s.]/g, "");
  if (sufijo === "pm" && horas < 12) horas += 12;
  if (sufijo === "am" && horas === 12) horas = 0;
  return `${String(horas).padStart(2, "0")}:${partes[2]}`;
}

/** "14/06, 16:58": el día y la hora completos, como los pide la tarjeta del caso. */
export function cuandoDeCaso(caso: Pick<CasoDeUmpConGps, "fechaIso" | "hora">): string {
  const dia = diaYMes(caso.fechaIso);
  const hora = horaDeCaso(caso.hora);
  if (!dia && !hora) return "Sin fecha";
  return [dia, hora].filter(Boolean).join(", ");
}

/** Cuadro redondeado, hombre; círculo, mujer o sin dato. */
export function formaDeCaso(caso: Pick<CasoDeUmpConGps, "sexo">): FormaDeMarcador {
  return rotuloDeSexo(caso.sexo) === "Hombre" ? "cuadro" : "circulo";
}

export type GrupoDeEdad = { rotulo: string; desde: number; hasta: number };

/**
 * Los grupos de edad de la cuota ("18 a 29", "60 o más") como rangos. Salen
 * de las celdas de edad de la UMP, así que valen para cualquier cuota y no
 * sólo para la de ACNUR. Un rótulo que no es un rango no entra.
 */
export function gruposDeEdad(celdas: readonly Pick<CeldaDeCuota, "rotulo" | "clave">[]): GrupoDeEdad[] {
  const grupos: GrupoDeEdad[] = [];
  for (const celda of celdas) {
    const rotulo = rotuloDeCelda(celda.rotulo || celda.clave);
    const rango = rotulo.match(/^(\d+)\s+a\s+(\d+)/);
    const abierto = rotulo.match(/^(\d+)\s+o más/);
    if (rango) grupos.push({ rotulo, desde: Number(rango[1]), hasta: Number(rango[2]) });
    else if (abierto) grupos.push({ rotulo, desde: Number(abierto[1]), hasta: Infinity });
  }
  return grupos.sort((a, b) => a.desde - b.desde);
}

/** El índice del grupo de edad del caso, o -1 sin edad o fuera de la cuota. */
export function grupoDeEdad(edad: number | null, grupos: readonly GrupoDeEdad[]): number {
  if (edad == null || !Number.isFinite(edad)) return -1;
  return grupos.findIndex((grupo) => edad >= grupo.desde && edad <= grupo.hasta);
}

/**
 * ¿Algún caso queda sin grupo de edad (sin edad o fuera de los grupos de la
 * cuota)? En la capa Cuota esos se pintan en gris y la leyenda lo dice.
 */
export function hayCasosSinGrupoDeEdad(casos: ReadonlyArray<{ edad: number | null }>, grupos: readonly GrupoDeEdad[]): boolean {
  return casos.some((caso) => grupoDeEdad(caso.edad, grupos) < 0);
}

export type EstadoEnCapa = "cuenta" | "observacion" | "no-cuenta" | "anulado";

export const ROTULO_DE_ESTADO_EN_CAPA: Record<EstadoEnCapa, string> = {
  cuenta: "Cuenta",
  observacion: "En observación",
  "no-cuenta": "No cuenta",
  anulado: "Anulado",
};

export function estadoEnCapa(caso: Pick<CasoDeUmpConGps, "estado">): EstadoEnCapa {
  if (caso.estado === "anulado_efectiva" || caso.estado === "anulado_sin_consentimiento") return "anulado";
  if (caso.estado === "no_cuenta") return "no-cuenta";
  return caso.estado;
}

/** Cuenta para la cuota: efectiva y no anulada, en observación incluida (misma regla que la Historia). */
export function cuentaParaLaCuota(caso: Pick<CasoDeUmpConGps, "estado">): boolean {
  return caso.estado === "cuenta" || caso.estado === "observacion";
}

// ---------- Reproducción (gancho para la oleada siguiente) ----------

/**
 * Los casos que ya "llegaron" en el momento `t` de la reproducción: avanza de
 * a un formulario en orden de hora, no por reloj (los días sin campo no se
 * esperan). `t >= 1` es el corte entero.
 */
export function casosHasta<T>(casos: readonly T[], t: number): T[] {
  if (t >= 1) return [...casos];
  return casos.slice(0, Math.max(0, Math.floor(t * casos.length + 1e-6)));
}

// ---------- Distancias ----------

/** "136 m" o "2.4 km". */
export function textoDeMetros(metros: number | null): string {
  if (metros == null || !Number.isFinite(metros)) return "Sin GPS";
  return metros >= 1000 ? `${formatoDecimal(metros / 1000, 1)} km` : `${fmt(Math.round(metros))} m`;
}

// ---------- Motivos de observación ----------

const MOTIVO_DEL_CASO: Record<string, string> = {
  gps_lejos: "GPS a más de 300 m de su manzana",
  gps_revision: "GPS de 150 a 300 m de su manzana",
  gps_sin_cruce: "GPS sin cruce con la ruta",
  gps_sin_gps: "Sin GPS",
};

/**
 * "En observación: GPS a más de 300 m de su manzana". Los motivos de GPS van
 * con su base (la manzana de la UMP); los demás, con el rótulo de Resumen.
 */
export function fraseDeObservacion(motivos: readonly string[], rotuloComun: (clave: string) => string): string {
  if (!motivos.length) return "";
  const nombres = [...new Set(motivos.map((motivo) => MOTIVO_DEL_CASO[motivo] ?? rotuloComun(motivo)))];
  return `En observación: ${nombres.join(" y ")}`;
}

// ---------- Celdas pendientes de una UMP, en corto ----------

type CeldaParaResumen = Pick<CeldaDeCuota, "clave" | "logrado" | "meta" | "falta"> & { rotulo?: string };

/**
 * Lo que falta en una UMP, como lo dice la maqueta: "Hombre 0 de 4, Mujer 1 de 4"
 * (logrado de la meta de cada celda pendiente, por variable). `corto` va en la
 * lista del distrito (dos líneas como máximo); `completo`, con el nombre de
 * cada variable, en el `title`. Sin variables (cortes viejos) usa los
 * faltantes del motor, con su falta.
 */
export function resumenDeCeldasPendientes(
  variables: ReadonlyArray<{ nombre: string; celdas: readonly CeldaParaResumen[] }>,
  faltantes: ReadonlyArray<{ texto: string; falta: number }> = [],
): { corto: string; completo: string } {
  const porVariable = variables.flatMap((variable) => {
    const celdas = variable.celdas.filter((celda) => celda.falta > 0).map((celda) => {
      const rotulo = rotuloDeCelda(celda.rotulo || celda.clave);
      return `${/^\d/.test(rotulo) ? `${rotulo} años` : rotulo} ${fmt(celda.logrado)} de ${fmt(celda.meta)}`;
    });
    return celdas.length ? [{ nombre: variable.nombre, texto: celdas.join(", ") }] : [];
  });
  if (porVariable.length) {
    return {
      corto: porVariable.map((variable) => variable.texto).join(". "),
      completo: `${porVariable.map((variable) => `${variable.nombre}: ${variable.texto}`).join(". ")}.`,
    };
  }
  const texto = faltantes.map((item) => `${rotuloDeCelda(item.texto)}, falta ${fmt(item.falta)}`).join(". ");
  return { corto: texto, completo: texto ? `${texto}.` : "" };
}
