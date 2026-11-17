import type { MonitoreoTerritorialDashboard, TerritorialResponseAuditRow } from "../../../../../api/client";
import { diaYMes, nombreDeDistrito, numeroDeUmp, rotuloDeAplicador } from "../rotulos";
import { envioEnLima } from "./horaDeEnvio";

/**
 * Control › Bandeja, vista "No cuentan": los formularios recibidos que el motor deja fuera del avance
 * (`advance_valid` o `source_effective` en falso, la misma base que Avance), cada uno con su motivo. Salen de
 * `response_audit` del corte de Validación, el único que lo publica. Las anuladas a mano van en "Anulados".
 *
 * La decisión que apoya: qué formularios hay que reponer en campo (sin consentimiento, menor de edad) y cuáles
 * se corrigen en la base (duplicado, UMP mal escrita).
 */

export type MotivoNoCuenta = "sin-consentimiento" | "duplicado" | "menor-de-edad" | "ump-fuera" | "otro";

export const ROTULO_NO_CUENTA: Record<MotivoNoCuenta, string> = {
  "sin-consentimiento": "Sin consentimiento",
  duplicado: "Formulario duplicado",
  "menor-de-edad": "Menor de 18 años",
  "ump-fuera": "UMP fuera de la muestra",
  otro: "Otro motivo",
};

/** En la frase del conteo: "9 sin consentimiento, 2 menores de 18 años". */
const EN_FRASE: Record<MotivoNoCuenta, [string, string]> = {
  "sin-consentimiento": ["sin consentimiento", "sin consentimiento"],
  duplicado: ["caso duplicado", "casos duplicados"],
  "menor-de-edad": ["menor de 18 años", "menores de 18 años"],
  "ump-fuera": ["con UMP fuera de la muestra", "con UMP fuera de la muestra"],
  otro: ["por otro motivo", "por otro motivo"],
};

const ORDEN: MotivoNoCuenta[] = ["sin-consentimiento", "duplicado", "menor-de-edad", "ump-fuera", "otro"];

/** `issues` del motor (`;` entre claves) al motivo; el primero de ORDEN gana. */
const CLAVE_DEL_MOTOR: Record<string, MotivoNoCuenta> = {
  consentimiento_no: "sin-consentimiento",
  id_duplicado: "duplicado",
  menor_edad: "menor-de-edad",
  ump_sin_cruce: "ump-fuera",
};

export type CasoQueNoCuenta = {
  id: string;
  etiqueta: string;
  responseId: string;
  motivo: MotivoNoCuenta;
  rotuloDeMotivo: string;
  dia: string;
  fechaIso: string;
  hora: string;
  distrito: string;
  ump: string;
  aplicador: string;
};

export type ModeloNoCuentan = {
  /** El corte trae `response_audit`: sin él no se sabe y la vista no se ofrece. */
  disponible: boolean;
  casos: CasoQueNoCuenta[];
  /**
   * `casos` cuenta formularios. En duplicado, `grupos` cuenta los casos repetidos (el mismo formulario dos veces es
   * un caso con dos copias, y el motor saca las dos del avance); en los demás motivos es igual a `casos`.
   */
  porMotivo: Array<{ clave: MotivoNoCuenta; rotulo: string; casos: number; grupos: number }>;
};

function motivoDe(fila: TerritorialResponseAuditRow): MotivoNoCuenta {
  const claves = String(fila.issues ?? "").split(/[;,|]/).map((clave) => clave.trim()).filter(Boolean);
  const motivos = claves.map((clave) => CLAVE_DEL_MOTOR[clave]).filter((motivo): motivo is MotivoNoCuenta => Boolean(motivo));
  if (!motivos.length && String(fila.consent ?? "").trim() === "0") return "sin-consentimiento";
  return motivos.sort((a, b) => ORDEN.indexOf(a) - ORDEN.indexOf(b))[0] ?? "otro";
}

export function construirNoCuentan(validacion: MonitoreoTerritorialDashboard | null | undefined): ModeloNoCuentan {
  const filas = validacion?.response_audit;
  if (!Array.isArray(filas)) return { disponible: false, casos: [], porMotivo: [] };
  const casos = filas
    .filter((fila) => (fila.advance_valid === false || fila.source_effective === false)
      && (fila as { production_annulled?: unknown }).production_annulled !== true)
    .map((fila, indice): CasoQueNoCuenta => {
      const motivo = motivoDe(fila);
      const envio = envioEnLima(fila);
      const responseId = String(fila.response_id ?? "").trim();
      return {
        // Un duplicado repite el formulario: la clave es la fila de la base.
        id: `${fila.row_index ?? indice}:${responseId}`,
        etiqueta: responseId ? responseId.slice(0, 8) : "Sin formulario",
        responseId,
        motivo,
        rotuloDeMotivo: ROTULO_NO_CUENTA[motivo],
        dia: diaYMes(envio.fechaIso || fila.submission_date),
        fechaIso: envio.fechaIso,
        hora: envio.hora,
        distrito: nombreDeDistrito(fila.distrito),
        ump: numeroDeUmp(fila.declared_ump_raw || fila.declared_ump_normalized || fila.advance_block_ump),
        aplicador: rotuloDeAplicador(fila.responsible_display || fila.pulso_code || fila.submitted_by),
      };
    })
    .sort((a, b) => ORDEN.indexOf(a.motivo) - ORDEN.indexOf(b.motivo) || a.etiqueta.localeCompare(b.etiqueta) || a.fechaIso.localeCompare(b.fechaIso));
  const porMotivo = ORDEN
    .map((clave) => {
      const propios = casos.filter((caso) => caso.motivo === clave);
      const grupos = clave === "duplicado"
        ? new Set(propios.map((caso) => caso.responseId || caso.id)).size
        : propios.length;
      return { clave, rotulo: ROTULO_NO_CUENTA[clave], casos: propios.length, grupos };
    })
    .filter((item) => item.casos > 0);
  return { disponible: true, casos, porMotivo };
}

/** "9 sin consentimiento, 3 casos duplicados (6 formularios), 2 menores de 18 años". */
export function fraseDeNoCuentan(porMotivo: ModeloNoCuentan["porMotivo"]): string {
  return porMotivo.map((item) => {
    if (item.clave === "duplicado") {
      const casos = `${item.grupos} ${item.grupos === 1 ? "caso duplicado" : "casos duplicados"}`;
      return item.casos > item.grupos ? `${casos} (${item.casos} ${item.casos === 1 ? "formulario" : "formularios"})` : casos;
    }
    return `${item.casos} ${EN_FRASE[item.clave][item.casos === 1 ? 0 : 1]}`;
  }).join(", ");
}
