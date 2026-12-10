/**
 * Los eslabones de la cadena, armados desde el contrato de fuentes telefónicas.
 *
 * Vive fuera del page-file —congelado a crecimiento— y separado del modelo puro
 * de la cadena: lo que se prueba en `modeloDeCadena` es dónde se corta; lo que
 * se hace aquí es rellenar cada eslabón con lo que la fuente sabe de sí misma.
 */

import type { AcreditacionPhoneSourceContract, AcreditacionPhoneSourceSlot } from "../TelefonicoSourcesModel";
import { acreditacionSourceResponseCount } from "../TelefonicoSourcesModel";
import { enlaceDeFuente, nombreDeFuente } from "../../../fuentes/enlacesDeFuente";
import { fmt, formatDate } from "../formato";
import { sourceRowCount, sourceSheetField, sourceSyncLabel } from "./camposDeFuente";
import type { EslabonDeFuente } from "./modeloDeCadena";
import type { MonitoreoAcreditacionReports } from "../../../../../api/client";
import { filasDeBloque } from "../navegacion/bloques";
import { LO_TOMA_DE_MATERIAL, materialDeFuente } from "../../../../../api/monitoreoFuenteDeMaterial";

type Copia = { titulo: string; aporta: string; accion: string };

const COPIA: Record<AcreditacionPhoneSourceSlot["key"], Copia> = {
  universo: { titulo: "Universo", aporta: "personas por llamar", accion: "Conectar la base" },
  barrido: { titulo: "Barrido", aporta: "casos con estado de llamada", accion: "Conectar el barrido" },
  plataforma: { titulo: "Encuesta", aporta: "envíos recibidos", accion: "Elegir la encuesta" },
};

function eslabonDelSlot(
  slot: AcreditacionPhoneSourceSlot,
  syncedAt?: string,
  filasDeRespaldo = 0,
): EslabonDeFuente {
  const copia = COPIA[slot.key];
  const activas = slot.sources.filter((source) => source.enabled);
  const primaria = activas[0] ?? slot.sources[0] ?? null;
  const propias = slot.sources.reduce((sum, source) => (
    sum + (slot.key === "plataforma" ? acreditacionSourceResponseCount(source) : sourceRowCount(source))
  ), 0);
  const filas = propias || filasDeRespaldo;
  // Sin conteo propio, la Encuesta muestra los envíos válidos del corte, y lo dice.
  const aporta = slot.key === "plataforma" && !propias && filasDeRespaldo ? "envíos válidos" : copia.aporta;
  const enlace = primaria ? enlaceDeFuente(primaria) : null;
  const sync = primaria ? sourceSyncLabel(primaria) : "Sin sync";
  // El barrido que toma de Material (etapa 7) no se conecta aquí: se dice de dónde viene y se abre en Drive.
  const material = primaria ? materialDeFuente(primaria) : null;
  const deMaterial = Boolean(material?.deMaterial && material.url);
  return {
    clave: slot.key,
    titulo: copia.titulo,
    aporta,
    cifra: filas ? fmt(filas) : "",
    origen: primaria && deMaterial && material
      ? { texto: "Abrir en Drive", href: material.url, titulo: nombreDeFuente(primaria) }
      : primaria
      ? {
        texto: nombreDeFuente(primaria),
        href: enlace?.estado === "enlace" ? enlace.href : undefined,
        // El rango de la hoja y el identificador viajan en el `title`: son
        // metadato, no algo que el usuario venga a leer (R1).
        titulo: [
          enlace?.estado === "enlace" ? enlace.titulo : null,
          slot.key !== "plataforma" ? sourceSheetField(primaria, "range") : null,
        ].filter(Boolean).join(", ") || undefined,
      }
      : null,
    // «Sin sync» no se pinta: una fuente conectada que nunca se leyó lo dice su
    // estado, y un rótulo de fecha vacío en su sitio se lee como un error.
    actualizada: sync === "Sin sync"
      ? (slot.ready && syncedAt ? formatDate(syncedAt) : "")
      : sync,
    ...(deMaterial ? { procedencia: LO_TOMA_DE_MATERIAL } : {}),
    lista: slot.ready,
    accion: copia.accion,
  };
}

/**
 * Envíos de la encuesta que pasan el filtro de efectiva en el corte: las filas
 * de `control_tiempo_kobo`, la misma cifra que Control › Respuestas y que «De
 * dónde sale la cifra» en Avance › Cuotas. Es lo que el eslabón Encuesta dice
 * aportar ("envíos válidos") cuando la metadata de la plataforma
 * no trae el conteo de la fuente (QA final, C5: Universo y Barrido traían cifra
 * y Encuesta no).
 */
export function efectivasDeLaEncuesta(reports: MonitoreoAcreditacionReports | null | undefined): number {
  return filasDeBloque(reports, ["control_tiempo_kobo", "tiempos_kobo", "validacion_tiempos"]).length;
}

/**
 * Filas que la última lectura trajo de cada fuente, por id. Sale de la metadata por fuente (`variables_by_source`,
 * donde cada variable dice sobre cuántas filas se midió); una fuente sin metadata no aparece.
 */
export function filasLeidasPorFuente(state: { source_metadata?: { variables_by_source?: Record<string, ReadonlyArray<{ total?: number | null }> | undefined> } | null } | null | undefined): Record<string, number> {
  const porFuente = state?.source_metadata?.variables_by_source ?? {};
  const out: Record<string, number> = {};
  Object.entries(porFuente).forEach(([id, variables]) => {
    const total = Math.max(0, ...(variables ?? []).map((variable) => Number(variable.total) || 0));
    if (total > 0) out[id] = total;
  });
  return out;
}

function sumaLeida(slot: AcreditacionPhoneSourceSlot, filasLeidas: Readonly<Record<string, number>>) {
  return slot.sources.filter((source) => source.enabled).reduce((suma, source) => suma + (filasLeidas[source.id] ?? 0), 0);
}

export function eslabonesDelContrato(
  contract: AcreditacionPhoneSourceContract,
  nRows: number,
  syncedAt?: string,
  /** Casos de la hoja de barrido en el corte, cuando la metadata de la fuente no trae conteo (RMS: universo y barrido son la misma hoja). */
  casosDelBarrido = 0,
  /** Envíos que pasan el filtro de efectiva (`efectivasDeLaEncuesta`), cuando la fuente no trae conteo. */
  efectivasDeEncuesta = 0,
  /** Filas que la última lectura trajo de cada fuente (`filasLeidasPorFuente`). */
  filasLeidas: Readonly<Record<string, number>> = {},
): EslabonDeFuente[] {
  // Con universo y barrido en la misma hoja, el universo son los casos de esa
  // hoja; `n_rows` suma también las respuestas de Kobo (RMS ficticio: 1,163
  // «personas por llamar» con 800 en la hoja).
  const ids = (slot: AcreditacionPhoneSourceSlot) => slot.sources.map((source) => source.id).sort().join("|");
  const mismaHoja = casosDelBarrido > 0 && ids(contract.universe) !== "" && ids(contract.universe) === ids(contract.sweep);
  return [
    // Con universo y barrido en hojas distintas, `n_rows` suma las tres fuentes (padrón de 600, barrido de 400 y 180
    // envíos daban 1,180 "personas por llamar"): vale lo leído del propio universo, y `n_rows` solo sin ese dato.
    eslabonDelSlot(contract.universe, syncedAt, mismaHoja ? casosDelBarrido : (sumaLeida(contract.universe, filasLeidas) || nRows)),
    eslabonDelSlot(contract.sweep, syncedAt, casosDelBarrido),
    eslabonDelSlot(contract.platform, syncedAt, efectivasDeEncuesta),
  ];
}
