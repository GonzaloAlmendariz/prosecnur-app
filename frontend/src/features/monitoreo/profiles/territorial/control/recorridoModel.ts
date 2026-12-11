import { formatoDecimal } from "../../../../../lib/formatoNumero";
import type { MonitoreoTerritorialDashboard, TerritorialResponseAuditRow } from "../../../../../api/client";
import { envioEnLima } from "./horaDeEnvio";
import { leerDistanciaPropia, type MotivoSinManzanaPropia, type OrigenDeLaDistancia } from "../../../../../api/monitoreoDistanciaPropia";
import { ROTULO_POR_EDAD, estadoPorEdad } from "../avance/estadoPorEdad";
import { diaYMes, fmt, nombreDeDistrito, numeroDeUmp, rotuloDeAplicador } from "../rotulos";
import { umpCorregidaDeLaFila } from "./umpCorregida";

/**
 * Control › Recorrido: el camino que registró Kobo. Un aplicador y un día a
 * la vez: sus formularios en orden de hora, cada uno con su GPS y la distancia
 * a SU manzana. Un mismo aplicador puede trabajar varias manzanas (y UMP) en
 * la jornada: la distancia y la línea de cada punto van a la manzana de ese
 * formulario, nunca a una manzana «del aplicador».
 *
 * Sale de `response_audit` del corte de Validación, que trae el GPS efectivo
 * (el que usa el motor tras reclasificar) y su distancia. Kobo sólo registra
 * formularios levantados: los intentos fallidos no tienen GPS aquí.
 */

/** `sin-medir`: el formulario trae GPS pero no hay distancia a su manzana (envío por cuotas o corte que no la mide). */
/** `impreciso`: fuera de la zona por distancia, pero con una precisión declarada mayor que esa distancia (no se juzga). */
export type TramoDeDistancia = "cerca" | "revision" | "lejos" | "impreciso" | "sin-medir" | "sin-gps";
export type EstadoDelFormulario = "cuenta" | "observacion" | "no-cuenta";

export const ROTULO_DE_TRAMO: Record<TramoDeDistancia, string> = {
  cerca: "Hasta 150 m",
  revision: "De 150 a 300 m",
  lejos: "Más de 300 m",
  impreciso: "GPS impreciso",
  "sin-medir": "Sin medir",
  "sin-gps": "Sin GPS",
};

export const ROTULO_DEL_ESTADO: Record<EstadoDelFormulario, string> = {
  cuenta: "Cuenta",
  observacion: "En observación",
  "no-cuenta": "No cuenta",
};

export type FormularioDelRecorrido = {
  id: string;
  /** Orden dentro de la jornada del aplicador (1, 2, …). */
  orden: number;
  aplicador: string;
  fechaIso: string;
  hora: string;
  /** Clave de orden: fecha, hora completa e id. */
  momento: string;
  lat: number | null;
  lon: number | null;
  /** Metros a la manzana de SU UMP (`own_block_distance_m`); toda cifra y color de distancia sale de aquí. */
  distanciaM: number | null;
  /** "cercana" si el motor no pudo medir a la manzana propia y la cifra es la de la más cercana de la muestra. */
  origenDeDistancia: OrigenDeLaDistancia;
  motivoSinPropia: MotivoSinManzanaPropia;
  /** Manzana de la muestra más cercana al GPS y su distancia: dato aparte, puede ser de otra UMP. */
  manzanaCercanaId: string;
  distanciaCercanaM: number | null;
  tramo: TramoDeDistancia;
  estado: EstadoDelFormulario;
  /** El rótulo del estado: "Fuera del filtro de edad (no elegible)" o "Sin edad legible (…)" en vez de "No cuenta". */
  rotuloDeEstado: string;
  idManzana: string;
  manzana: string;
  zona: string;
  tipoManzana: string;
  ump: string;
  distrito: string;
  ubigeo: string;
  duracionMin: number | null;
  duracionSegundos: number | null;
  /** La UMP que reportó la encuesta (`declared_ump_normalized`); el camino no cruza de una a otra. */
  umpReportada: string;
  sexo: string;
  edad: number | null;
  /** Lo que escribió el encuestador (`declared_ump_raw`) y si coordinación lo corrigió en Conciliación. */
  umpEscrita?: string;
  umpCorregida?: boolean;
};

export type ManzanaDeLaJornada = {
  idManzana: string;
  manzana: string;
  zona: string;
  tipo: string;
  ump: string;
  distrito: string;
  ubigeo: string;
  formularios: number;
};

export type JornadaDelAplicador = {
  fechaIso: string;
  rotulo: string;
  formularios: FormularioDelRecorrido[];
  /** Manzanas distintas que tocó en el día, en el orden en que llegó a cada una. */
  manzanas: ManzanaDeLaJornada[];
};

export type AplicadorDelRecorrido = {
  /** Rótulo visible: "P316, Puchuri Chamorro Sara Daniela". */
  aplicador: string;
  /** Código del encuestador en la dirección (`foco`), "P316". El nombre nunca se escribe en la URL. */
  codigo: string;
  formularios: number;
  /** Formularios a más de 150 m de su manzana. */
  lejos: number;
  jornadas: JornadaDelAplicador[];
};

export type ModeloRecorrido = {
  disponible: boolean;
  aplicadores: AplicadorDelRecorrido[];
};

function numero(valor: unknown): number | null {
  if (valor == null || valor === "") return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

function texto(valor: unknown): string {
  return String(valor ?? "").trim();
}

export function tramoDeDistancia(metros: number | null, conGps: boolean, impreciso = false): TramoDeDistancia {
  if (!conGps) return "sin-gps";
  if (impreciso) return "impreciso";
  // N49: con GPS y sin distancia no es "Sin GPS": la lista, el mapa y la tarjeta decían lo contrario de los KPI.
  if (metros == null) return "sin-medir";
  if (metros <= 150) return "cerca";
  if (metros <= 300) return "revision";
  return "lejos";
}

function estadoDe(fila: TerritorialResponseAuditRow): EstadoDelFormulario {
  if (fila.advance_valid === false || fila.validation_status === "no_defendible") return "no-cuenta";
  if (fila.observation_status === "en_observacion") return "observacion";
  return "cuenta";
}

function rotuloDeEstadoDe(fila: TerritorialResponseAuditRow): string {
  const porEdad = estadoPorEdad(fila);
  return porEdad ? ROTULO_POR_EDAD[porEdad] : ROTULO_DEL_ESTADO[estadoDe(fila)];
}

/**
 * El código del encuestador: `pulso_code` o, sin él, la primera parte de `responsible_display` (código, punto medio y nombre) o
 * el usuario que envió. Es lo único que se escribe en la dirección.
 */
export function codigoDeAplicador(fila: Pick<TerritorialResponseAuditRow, "pulso_code" | "responsible_display" | "submitted_by">): string {
  const codigo = texto(fila.pulso_code);
  if (codigo) return codigo;
  const primera = texto(fila.responsible_display).split(/\s*[\u00b7,]\s*/)[0]?.trim() ?? "";
  return primera || texto(fila.submitted_by);
}

function formularioDe(fila: TerritorialResponseAuditRow): Omit<FormularioDelRecorrido, "orden"> {
  const lat = numero(fila.gps_effective_lat ?? fila.lat);
  const lon = numero(fila.gps_effective_lon ?? fila.lon);
  const conGps = lat != null && lon != null;
  const distancia = leerDistanciaPropia(fila);
  const distanciaM = conGps ? distancia.metros : null;
  const distrito = texto(fila.advance_block_distrito) || texto(fila.distrito);
  const duracion = numero(fila.duration_seconds);
  // Hora de Lima desde el instante con zona: "04:21pm" es 16:21 y va después de las 10:14.
  const envio = envioEnLima(fila);
  return {
    id: texto(fila.response_id) || String(fila.row_index),
    aplicador: rotuloDeAplicador(fila.responsible_display || fila.pulso_code || fila.submitted_by),
    fechaIso: envio.fechaIso,
    hora: envio.hora,
    // El orden sale de la hora de Lima ya normalizada, nunca del texto crudo, cuyo formato varía entre fuentes.
    momento: `${envio.fechaIso} ${envio.clave || "99:99:99"} ${texto(fila.response_id)}`,
    lat: conGps ? lat : null,
    lon: conGps ? lon : null,
    distanciaM,
    origenDeDistancia: distancia.origen,
    motivoSinPropia: distancia.motivo,
    manzanaCercanaId: distancia.manzanaCercanaId,
    distanciaCercanaM: conGps ? distancia.distanciaCercanaM : null,
    tramo: tramoDeDistancia(distanciaM, conGps, fila.geo_estado === "geo_impreciso"),
    estado: estadoDe(fila),
    rotuloDeEstado: rotuloDeEstadoDe(fila),
    idManzana: distancia.idManzanaPropia,
    manzana: texto(fila.advance_block_manzana),
    zona: texto(fila.advance_block_zona),
    tipoManzana: texto(fila.advance_block_type),
    ump: numeroDeUmp(fila.advance_block_ump || fila.declared_ump_normalized),
    distrito: distrito ? nombreDeDistrito(distrito) : "Sin distrito",
    ubigeo: texto(fila.advance_block_ubigeo) || texto(fila.ubigeo),
    duracionMin: duracion != null && duracion > 0 ? duracion / 60 : null,
    duracionSegundos: duracion != null && duracion > 0 ? duracion : null,
    umpReportada: numeroDeUmp(fila.declared_ump_normalized),
    sexo: texto(fila.sex),
    edad: numero(fila.age),
    umpEscrita: texto(fila.declared_ump_raw),
    umpCorregida: umpCorregidaDeLaFila(fila),
  };
}

export function construirRecorrido(validacion: MonitoreoTerritorialDashboard | null | undefined): ModeloRecorrido {
  const filas = validacion?.response_audit ?? [];
  const porAplicador = new Map<string, Map<string, Array<Omit<FormularioDelRecorrido, "orden">>>>();
  const codigos = new Map<string, string>();
  // Un formulario duplicado (mismo `_uuid` dos veces) daba dos filas con el mismo id y React avisaba de claves
  // repetidas; la segunda copia lleva su fila de la base.
  const idsVistos = new Set<string>();
  for (const fila of filas) {
    const formulario = formularioDe(fila);
    if (!formulario.fechaIso) continue;
    if (idsVistos.has(formulario.id)) formulario.id = `${formulario.id}#${String(fila.row_index)}`;
    idsVistos.add(formulario.id);
    if (!codigos.has(formulario.aplicador)) codigos.set(formulario.aplicador, codigoDeAplicador(fila));
    const dias = porAplicador.get(formulario.aplicador) ?? new Map<string, Array<Omit<FormularioDelRecorrido, "orden">>>();
    dias.set(formulario.fechaIso, [...(dias.get(formulario.fechaIso) ?? []), formulario]);
    porAplicador.set(formulario.aplicador, dias);
  }

  const aplicadores: AplicadorDelRecorrido[] = [...porAplicador.entries()].map(([aplicador, dias]) => {
    const jornadas: JornadaDelAplicador[] = [...dias.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([fechaIso, delDia]) => {
        const formularios = [...delDia]
          .sort((a, b) => a.momento.localeCompare(b.momento))
          .map((formulario, indice) => ({ ...formulario, orden: indice + 1 }));
        const manzanas = new Map<string, ManzanaDeLaJornada>();
        for (const formulario of formularios) {
          const clave = formulario.idManzana || `sin-manzana:${formulario.ump}`;
          const previa = manzanas.get(clave);
          if (previa) previa.formularios += 1;
          else manzanas.set(clave, {
            idManzana: formulario.idManzana,
            manzana: formulario.manzana,
            zona: formulario.zona,
            tipo: formulario.tipoManzana,
            ump: formulario.ump,
            distrito: formulario.distrito,
            ubigeo: formulario.ubigeo,
            formularios: 1,
          });
        }
        return { fechaIso, rotulo: diaYMes(fechaIso) || fechaIso, formularios, manzanas: [...manzanas.values()] };
      });
    const todos = jornadas.flatMap((jornada) => jornada.formularios);
    return {
      aplicador,
      codigo: codigos.get(aplicador) || aplicador,
      formularios: todos.length,
      lejos: todos.filter((formulario) => formulario.tramo === "revision" || formulario.tramo === "lejos").length,
      jornadas,
    };
  }).sort((a, b) => b.formularios - a.formularios || b.lejos - a.lejos || a.aplicador.localeCompare(b.aplicador, "es"));

  // Dos rótulos con el mismo código (un código repetido en campo): el segundo viaja como "P316-2", nunca con el nombre.
  const vistos = new Map<string, number>();
  for (const item of aplicadores) {
    const veces = (vistos.get(item.codigo) ?? 0) + 1;
    vistos.set(item.codigo, veces);
    if (veces > 1) item.codigo = `${item.codigo}-${veces}`;
  }

  return { disponible: aplicadores.length > 0, aplicadores };
}

export type ResumenDeJornada = {
  formularios: number;
  manzanas: number;
  conGps: number;
  fuera: number;
  medianaM: number | null;
  desde: string;
  hasta: string;
};

export function resumirJornada(jornada: JornadaDelAplicador): ResumenDeJornada {
  const distancias = jornada.formularios
    .filter((formulario) => formulario.tramo !== "sin-gps" && formulario.distanciaM != null)
    .map((formulario) => formulario.distanciaM as number)
    .sort((a, b) => a - b);
  const mitad = Math.floor(distancias.length / 2);
  const mediana = distancias.length ? (distancias.length % 2 ? distancias[mitad] : (distancias[mitad - 1] + distancias[mitad]) / 2) : null;
  const horas = jornada.formularios.map((formulario) => formulario.hora).filter(Boolean);
  return {
    formularios: jornada.formularios.length,
    manzanas: jornada.manzanas.length,
    conGps: jornada.formularios.filter((formulario) => formulario.tramo !== "sin-gps").length,
    fuera: jornada.formularios.filter((formulario) => formulario.tramo === "revision" || formulario.tramo === "lejos").length,
    medianaM: mediana,
    desde: horas[0] ?? "",
    hasta: horas.at(-1) ?? "",
  };
}

export function textoDeDistanciaDeFormulario(formulario: Pick<FormularioDelRecorrido, "distanciaM" | "tramo">): string {
  if (formulario.tramo === "sin-gps") return "Sin GPS";
  if (formulario.distanciaM == null) return "Sin medir";
  const metros = formulario.distanciaM;
  const texto = metros >= 1000
    ? `${formatoDecimal(metros / 1000, 1)} km de su manzana`
    : `${fmt(Math.round(metros))} m de su manzana`;
  return formulario.tramo === "impreciso" ? `${texto}, GPS impreciso` : texto;
}

export function rotuloDeManzana(formulario: Pick<FormularioDelRecorrido, "ump" | "manzana" | "tipoManzana">): string {
  const tipo = formulario.tipoManzana ? formulario.tipoManzana.toLowerCase() : "";
  return [formulario.ump ? `UMP ${formulario.ump}` : "", formulario.manzana ? `manzana ${tipo ? `${tipo} ` : ""}${formulario.manzana}` : ""]
    .filter(Boolean)
    .join(", ") || "Sin manzana";
}

// ---------------------------------------------------------------------------
// GPS de la jornada (ADR 0149 §8): cada encuesta registra la UMP que se está llenando; el motor agrupa el GPS por esa
// UMP (`recorrido_grupo`) y señala la que no calza con su manzana o su posición. El trazo se dibuja dentro de cada
// grupo y nunca une dos grupos.
// ---------------------------------------------------------------------------

export type MarcaDeGps = { grupo: string; noCalza: boolean; motivo: string };

export const MOTIVO_NO_CALZA: Record<string, string> = {
  gps_en_otra_ump: "El GPS cae en otra UMP",
  ump_reportada_fuera_de_muestra: "La UMP reportada no está en la muestra",
};

/** Las marcas de la capa de puntos GPS del motor, por `response_id`. Un punto sin `recorrido_grupo` no deja marca. */
export function marcasDeGps(puntos: readonly unknown[]): Map<string, MarcaDeGps> {
  const marcas = new Map<string, MarcaDeGps>();
  for (const crudo of puntos) {
    if (!crudo || typeof crudo !== "object") continue;
    const punto = crudo as Record<string, unknown>;
    const id = texto(punto.response_id);
    const grupo = texto(punto.recorrido_grupo);
    if (!id || !grupo) continue;
    const noCalza = punto.ump_no_calza === true;
    const clave = texto(punto.ump_no_calza_motivo);
    marcas.set(id, {
      grupo,
      noCalza,
      motivo: noCalza ? MOTIVO_NO_CALZA[clave] ?? "La UMP reportada no calza con su manzana" : "",
    });
  }
  return marcas;
}
