/**
 * Control › Calidad: la duración de las entrevistas (checklist-calidad-duracion-2026-11-19).
 *
 * Lee los cinco bloques `calidad_duracion_*` que publica el motor
 * (`api/R/monitoreo_calidad_duracion.R`) sobre todas las efectivas con los cortes del estudio:
 * corta bajo el umbral (5 min por defecto), muy corta bajo 2 min y apartada sobre el máximo.
 * Las cifras salen del motor; aquí solo se normalizan.
 *
 * Cuando la encuesta se levantó con la fila `audit` del XLSForm, el motor reemplaza fin menos inicio por la duración
 * activa del registro de auditoría (sin las pausas en que el formulario estuvo cerrado) y publica dos bloques más:
 * el tiempo por sección y las efectivas que salen de apartadas (`api/R/monitoreo_duracion_auditoria.R`).
 */
import type { MonitoreoReportBlock } from "../../../../api/monitoreo";

export type ClaseDeDuracion = "muy_corta" | "corta" | "normal" | "apartada";

/** De dónde sale la duración de un caso: la auditoría (duración activa) o fin menos inicio. */
export type OrigenDeDuracion = "auditoria" | "inicio_fin" | "";

export type TiempoDeSeccion = { seccion: string; segundos: number };

export type CasoDeDuracion = {
  caso: string;
  responsable: string;
  fecha: string;
  segundos: number;
  clase: ClaseDeDuracion;
  responseId: string;
  origen?: OrigenDeDuracion;
  /** Fin menos inicio, para comparar con la activa. */
  inicioFinSegundos?: number | null;
  pausasSegundos?: number | null;
  pausas?: number | null;
  /** Tiempo del caso en cada sección del formulario, en el orden en que las recorrió. */
  secciones?: TiempoDeSeccion[];
  /** Con ubicación en la auditoría: la mayor distancia, en metros, desde su primera posición. */
  desplazamientoM?: number | null;
};

/** El desplazamiento durante la entrevista (audit.csv con ubicación) de un responsable o del equipo. */
export type DesplazamientoDeDuracion = {
  /** Efectivas con ubicación en la auditoría. */
  conUbicacion: number;
  medianaM: number | null;
  /** Se alejaron más de 150 m de su primera posición. */
  masDe150: number;
};

export type SeccionDeDuracion = {
  seccion: string;
  encuestas: number;
  medianaMinutos: number | null;
  p25Minutos: number | null;
  p75Minutos: number | null;
  /** Parte del tiempo activo sumado de todas las encuestas con auditoría. */
  porcentaje: number | null;
};

export type ResponsableDeDuracion = {
  responsable: string;
  conDuracion: number;
  menosDelUmbral: number;
  muyCortas: number;
  porcentaje: number;
  medianaMinutos: number | null;
  apartadas: number;
  conAuditoria: number;
  recuperadas: number;
  /** Efectivas en el 10 % más corto del equipo. */
  enColaBaja: number;
  desplazamiento: DesplazamientoDeDuracion;
  /** Los minutos de cada efectiva en escala, de menor a mayor: los puntos de su fila. */
  minutos: number[];
  /** La clase de cada punto, decidida por el motor con el valor exacto: alerta, cola baja o resto. */
  clasesDePunto: Array<"alerta" | "cola" | "resto">;
};

export type SeccionDelResponsable = { seccion: string; encuestas: number; medianaMinutos: number | null };

export type BarraDeDuracion = { desde: number; hasta: number; casos: number; clase: ClaseDeDuracion };

export type ModeloCalidadDuracion = {
  /** El motor publicó los bloques en este corte. */
  publicado: boolean;
  efectivas: number;
  conDuracion: number;
  sinDuracion: number;
  normales: number;
  cortas: number;
  muyCortas: number;
  /** Cortas y muy cortas juntas: lo que está bajo el umbral. */
  menosDelUmbral: number;
  apartadas: number;
  umbralSegundos: number;
  muyCortaSegundos: number;
  apartarSegundos: number;
  medianaMinutos: number | null;
  p25Minutos: number | null;
  p75Minutos: number | null;
  /** Percentil 10 del equipo: debajo queda el 10 % más corto de las efectivas en escala. */
  p10Minutos: number | null;
  /** Efectivas del equipo en ese 10 % más corto. */
  enColaBaja: number;
  desplazamiento: DesplazamientoDeDuracion;
  /** Las del 10 % más corto o bajo el umbral, de la más corta a la más larga: los casos de cada responsable. */
  casosParteBaja: CasoDeDuracion[];
  notaParteBaja: string;
  distribucion: BarraDeDuracion[];
  responsables: ResponsableDeDuracion[];
  casosCortos: CasoDeDuracion[];
  casosApartados: CasoDeDuracion[];
  notaCortos: string;
  notaApartados: string;
  /** Efectivas cuya duración sale de la auditoría. Cero: el estudio no tiene la fila `audit`. */
  conAuditoria: number;
  /** Con auditoría y no apartadas: la base del tiempo por sección. */
  conAuditoriaEnEscala: number;
  /** Apartadas por fin menos inicio que la duración activa deja en escala. */
  recuperadas: number;
  /** Respuestas con un audit.csv que no se pudo leer: siguen con fin menos inicio. */
  auditoriaIlegible: number;
  secciones: SeccionDeDuracion[];
  /** Tiempo por sección de cada responsable, para compararlo con el del equipo. */
  seccionesPorResponsable: Record<string, SeccionDelResponsable[]>;
  casosRecuperados: CasoDeDuracion[];
  notaSecciones: string;
  notaRecuperados: string;
};

type Fila = Record<string, unknown>;

function numero(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === "") return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

const entero = (valor: unknown) => numero(valor) ?? 0;
const texto = (valor: unknown) => (valor === null || valor === undefined ? "" : String(valor).trim());

function clase(valor: unknown): ClaseDeDuracion {
  const c = texto(valor);
  return c === "muy_corta" || c === "corta" || c === "apartada" ? c : "normal";
}

function origen(valor: unknown): OrigenDeDuracion {
  const o = texto(valor);
  if (o === "Auditoría") return "auditoria";
  if (o === "Inicio y fin") return "inicio_fin";
  return "";
}

/** `[{"s":"opinion","l":"Opinión","t":120}]`: el rótulo si lo hay; sin él, el nombre del grupo. */
export function seccionesDelCaso(valor: unknown): TiempoDeSeccion[] {
  const crudo = texto(valor);
  if (!crudo) return [];
  try {
    const lista: unknown = JSON.parse(crudo);
    if (!Array.isArray(lista)) return [];
    return lista.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const fila = item as Record<string, unknown>;
      const segundos = numero(fila.t);
      if (segundos == null) return [];
      return [{ seccion: texto(fila.l) || texto(fila.s) || "Fuera de toda sección", segundos }];
    });
  } catch {
    return [];
  }
}

function desplazamientoDe(fila: Fila): DesplazamientoDeDuracion {
  return {
    conUbicacion: entero(fila["Con ubicación"]),
    medianaM: numero(fila["Desplazamiento mediano m"]),
    masDe150: entero(fila["Se movieron más de 150 m"]),
  };
}

const CLASE_DE_PUNTO = { a: "alerta", c: "cola", r: "resto" } as const;

/** "3.0:a;7.0:r": minutos y clase de cada punto. Sin clase (un corte anterior), el punto va como resto. */
function puntosDe(valor: unknown): { minutos: number[]; clasesDePunto: Array<"alerta" | "cola" | "resto"> } {
  const minutos: number[] = [];
  const clasesDePunto: Array<"alerta" | "cola" | "resto"> = [];
  for (const parte of texto(valor).split(";")) {
    const [crudo, clave] = parte.split(":");
    const n = numero(crudo);
    if (n == null) continue;
    minutos.push(n);
    clasesDePunto.push(CLASE_DE_PUNTO[(clave ?? "r") as keyof typeof CLASE_DE_PUNTO] ?? "resto");
  }
  return { minutos, clasesDePunto };
}

/**
 * La fecha del envío como la escribe el resto de Monitoreo: "09/11" en la
 * tabla y "09/11/2026" en la ficha (la base la trae en ISO, "2026-11-09", que
 * se sigue usando para ordenar). Lo que no es una fecha ISO se deja tal cual.
 */
export function fechaDelEnvio(fecha: string, conAnio = false): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(fecha.trim());
  if (!m) return fecha;
  const dia = conAnio ? `${m[3]}/${m[2]}/${m[1]}` : `${m[3]}/${m[2]}`;
  return m[4] ? `${dia} ${m[4]}:${m[5]}` : dia;
}

function caso(fila: Fila): CasoDeDuracion {
  return {
    caso: texto(fila.Caso),
    responsable: texto(fila.Responsable),
    fecha: texto(fila.Fecha),
    segundos: entero(fila["Duración segundos"]),
    clase: clase(fila.Clase),
    responseId: texto(fila["Response ID"]),
    origen: origen(fila.Origen),
    inicioFinSegundos: numero(fila["Inicio y fin segundos"]),
    pausasSegundos: numero(fila["Pausas segundos"]),
    pausas: numero(fila.Pausas),
    secciones: seccionesDelCaso(fila.Secciones),
    desplazamientoM: numero(fila["Desplazamiento m"]),
  };
}

export function construirCalidadDuracion(bloques: readonly MonitoreoReportBlock[] | null | undefined): ModeloCalidadDuracion {
  const porId = new Map((bloques ?? []).map((bloque) => [bloque.id, bloque]));
  const filas = (id: string) => (porId.get(id)?.rows ?? []) as Fila[];
  const resumen = filas("calidad_duracion_resumen")[0] ?? {};
  const cortas = entero(resumen.Cortas);
  const muyCortas = entero(resumen["Muy cortas"]);
  return {
    publicado: porId.has("calidad_duracion_resumen"),
    efectivas: entero(resumen.Efectivas),
    conDuracion: entero(resumen["Con duración"]),
    sinDuracion: entero(resumen["Sin duración"]),
    normales: entero(resumen.Normales),
    cortas,
    muyCortas,
    menosDelUmbral: cortas + muyCortas,
    apartadas: entero(resumen.Apartadas),
    umbralSegundos: numero(resumen["Umbral segundos"]) ?? 300,
    muyCortaSegundos: numero(resumen["Muy corta segundos"]) ?? 120,
    apartarSegundos: numero(resumen["Apartar desde segundos"]) ?? 7200,
    medianaMinutos: numero(resumen["Mediana minutos"]),
    p25Minutos: numero(resumen["P25 minutos"]),
    p75Minutos: numero(resumen["P75 minutos"]),
    p10Minutos: numero(resumen["P10 minutos"]),
    enColaBaja: entero(resumen["En el 10 % más corto"]),
    desplazamiento: desplazamientoDe(resumen),
    casosParteBaja: filas("calidad_duracion_parte_baja").map(caso),
    notaParteBaja: texto(porId.get("calidad_duracion_parte_baja")?.note),
    distribucion: filas("calidad_duracion_distribucion").map((fila) => ({
      desde: entero(fila["Desde minutos"]),
      hasta: entero(fila["Hasta minutos"]),
      casos: entero(fila.Casos),
      clase: clase(fila.Clase),
    })),
    responsables: filas("calidad_duracion_responsable").map((fila) => ({
      responsable: texto(fila.Responsable),
      conDuracion: entero(fila["Con duración"]),
      menosDelUmbral: entero(fila["Menos del umbral"]),
      muyCortas: entero(fila["Muy cortas"]),
      porcentaje: entero(fila["% menos del umbral"]),
      medianaMinutos: numero(fila["Mediana minutos"]),
      apartadas: entero(fila.Apartadas),
      conAuditoria: entero(fila["Con auditoría"]),
      recuperadas: entero(fila.Recuperadas),
      enColaBaja: entero(fila["En el 10 % más corto"]),
      desplazamiento: desplazamientoDe(fila),
      ...puntosDe(fila.Minutos),
    })),
    casosCortos: filas("calidad_duracion_cortas").map(caso),
    casosApartados: filas("calidad_duracion_apartadas").map(caso),
    notaCortos: texto(porId.get("calidad_duracion_cortas")?.note),
    notaApartados: texto(porId.get("calidad_duracion_apartadas")?.note),
    conAuditoria: entero(resumen["Con auditoría"]),
    conAuditoriaEnEscala: entero(resumen["Con auditoría en escala"]),
    recuperadas: entero(resumen["Recuperadas por auditoría"]),
    auditoriaIlegible: entero(resumen["Auditoría ilegible"]),
    secciones: filas("calidad_duracion_secciones").map((fila) => ({
      seccion: texto(fila["Sección"]) || "Fuera de toda sección",
      encuestas: entero(fila.Encuestas),
      medianaMinutos: numero(fila["Mediana minutos"]),
      p25Minutos: numero(fila["P25 minutos"]),
      p75Minutos: numero(fila["P75 minutos"]),
      porcentaje: numero(fila["% del tiempo"]),
    })),
    seccionesPorResponsable: filas("calidad_duracion_secciones_responsable").reduce<Record<string, SeccionDelResponsable[]>>((acc, fila) => {
      const responsable = texto(fila.Responsable);
      (acc[responsable] ??= []).push({
        seccion: texto(fila["Sección"]) || "Fuera de toda sección",
        encuestas: entero(fila.Encuestas),
        medianaMinutos: numero(fila["Mediana minutos"]),
      });
      return acc;
    }, {}),
    casosRecuperados: filas("calidad_duracion_recuperadas").map(caso),
    notaSecciones: texto(porId.get("calidad_duracion_secciones")?.note),
    notaRecuperados: texto(porId.get("calidad_duracion_recuperadas")?.note),
  };
}

/** "4 min 05 s", "1 h 12 min": la duración de un caso, para leerla. */
export function duracionDeCaso(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return m ? `${h} h ${m} min` : `${h} h`;
  }
  const m = Math.floor(s / 60);
  const resto = s % 60;
  if (!m) return `${resto} s`;
  return resto ? `${m} min ${String(resto).padStart(2, "0")} s` : `${m} min`;
}

/** Un corte en segundos dicho como se declara: "5 min", "2 h", "90 s". */
export function corteEnTexto(segundos: number): string {
  if (segundos >= 3600 && segundos % 3600 === 0) return `${segundos / 3600} h`;
  if (segundos >= 60 && segundos % 60 === 0) return `${segundos / 60} min`;
  return duracionDeCaso(segundos);
}

export const ROTULO_DE_CLASE: Record<ClaseDeDuracion, string> = {
  muy_corta: "Muy corta",
  corta: "Corta",
  normal: "Normal",
  apartada: "Apartada",
};
