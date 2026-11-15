import type {
  MonitoreoState,
  MonitoreoTerritorialDashboard,
  MonitoreoTerritorialPhase,
  MonitoreoTerritorialReconciliationBatchChange,
} from "../../../../../api/client";
import { nombreDeDistrito, numeroDeUmp } from "../rotulos";

/**
 * Control › Conciliación (territorial.md §3.13): dos paneles iguales.
 * Códigos: los que la base trae frente al padrón, los que no se reconocen y
 * las conciliaciones hechas («escrito → asignado»). UMP declarada: los valores
 * que cruzan con la ruta, los conciliados y los que no cruzan. Conciliar manda
 * un cambio por respuesta al lote del motor, que queda auditado.
 */

export type CodigoSinReconocer = { codigo: string; normalizado: string; casos: number; responseIds: Array<{ id: string; campo: string }> };
export type OpcionDelPadron = { codigo: string; nombre: string };
export type Conciliacion = { escrito: string; asignado: string };
/**
 * Las conciliaciones de un código escrito: un código puede tener varias
 * entradas (una por respuesta, o una antigua por código), y cada una dice a qué
 * código del padrón lo asigna, cuántas respuestas del corte concilia y si toca
 * alguna. `casos` suma las de todas sus entradas.
 */
export type AsignacionDeCodigo = { asignado: string; casos: number | null; enCorte: boolean };
export type ConciliacionDeCodigo = {
  escrito: string;
  asignaciones: AsignacionDeCodigo[];
  casos: number | null;
};
export type UmpSinCruce = {
  valor: string;
  normalizado: string;
  casos: number;
  responseId: string;
  campo: string;
};
export type OpcionDeRuta = { idManzana: string; ump: string; distrito: string; ubigeo: string; rotulo: string };

export type ModeloConciliacion = {
  codigos: {
    disponible: boolean;
    enBase: number;
    reconocidos: number;
    /** Códigos distintos conciliados (`reconciled_code_count`). */
    conciliados: number;
    /** Respuestas conciliadas (`reconciled_response_count`). */
    casosConciliados: number;
    /** Códigos sin reconocer, sin el corte de la lista (`unrecognized_code_count`). */
    sinReconocerTotal: number;
    /** Los más frecuentes, hasta los que trae el corte. */
    sinReconocer: CodigoSinReconocer[];
    conciliaciones: ConciliacionDeCodigo[];
  };
  padron: OpcionDelPadron[];
  umps: {
    disponible: boolean;
    valores: number;
    cruzan: number;
    conciliados: number;
    sinCruce: UmpSinCruce[];
    conciliaciones: Conciliacion[];
  };
  ruta: OpcionDeRuta[];
};

function n(valor: unknown): number {
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : 0;
}

export function construirConciliacion(
  reports: MonitoreoTerritorialDashboard | null | undefined,
  state: MonitoreoState | null | undefined,
): ModeloConciliacion {
  const codigos = reports?.enumerator_code_summary;
  const respuestas = codigos?.unrecognized_responses ?? [];
  const sinReconocer: CodigoSinReconocer[] = (codigos?.unrecognized_codes ?? codigos?.top_unrecognized ?? []).map((item) => {
    const normalizado = String(item.normalized_code || item.code || "");
    return {
      codigo: String(item.raw_code || item.code || ""),
      normalizado,
      casos: Math.round(n(item.count)),
      responseIds: respuestas
        .filter((respuesta) => String(respuesta.normalized_code || respuesta.raw_code) === normalizado && respuesta.response_id)
        .map((respuesta) => ({ id: respuesta.response_id, campo: String(respuesta.response_id_field ?? "") })),
    };
  });
  const reconciliados = Math.round(n(codigos?.reconciled_code_count));
  const conciliaciones = agruparConciliaciones(codigos?.reconciliation_entries ?? []);
  const casosDeEntradas = conciliaciones.every((grupo) => grupo.casos != null)
    ? conciliaciones.reduce((suma, grupo) => suma + (grupo.casos ?? 0), 0)
    : null;
  const sinReconocerTotal = codigos?.unrecognized_code_count != null && Number.isFinite(Number(codigos.unrecognized_code_count))
    ? Math.round(n(codigos.unrecognized_code_count))
    : sinReconocer.length;

  const declaradas = reports?.ump_declared_summary;
  const filas = declaradas?.rows ?? [];
  const sinCruce: UmpSinCruce[] = filas
    .filter((fila) => fila.status === "review" || fila.status === "missing")
    .map((fila) => ({
      valor: String(fila.raw_ump ?? ""),
      normalizado: String(fila.normalized_ump ?? ""),
      casos: Math.round(n(fila.response_count)),
      responseId: String(fila.response_id ?? ""),
      campo: String(fila.response_id_field ?? ""),
    }));

  const padron = (state?.config?.territorial?.enumerator_roster?.assignments ?? [])
    .map((asignacion) => ({ codigo: String(asignacion.codigo_pulso ?? "").trim(), nombre: String(asignacion.nombre ?? "").trim() }))
    .filter((opcion) => opcion.codigo)
    .sort((a, b) => a.codigo.localeCompare(b.codigo, "es", { numeric: true }));

  return {
    codigos: {
      disponible: Boolean(codigos && Object.keys(codigos).length),
      enBase: Math.round(n(codigos?.response_code_count)),
      reconocidos: Math.max(0, Math.round(n(codigos?.recognized_code_count)) - reconciliados),
      conciliados: reconciliados,
      casosConciliados: codigos?.reconciled_response_count != null
        ? Math.round(n(codigos.reconciled_response_count))
        : casosDeEntradas ?? 0,
      sinReconocerTotal: Math.max(sinReconocerTotal, sinReconocer.length),
      sinReconocer,
      conciliaciones,
    },
    padron,
    umps: {
      disponible: filas.length > 0,
      valores: filas.length,
      cruzan: filas.filter((fila) => fila.status === "recognized" || fila.status === "reconciled").length,
      conciliados: filas.filter((fila) => fila.status === "reconciled").length,
      sinCruce,
      conciliaciones: filas
        .filter((fila) => fila.status === "reconciled")
        .map((fila) => ({ escrito: String(fila.raw_ump ?? ""), asignado: `UMP ${numeroDeUmp(fila.assigned_ump)}${fila.assigned_district ? `, ${nombreDeDistrito(fila.assigned_district)}` : ""}` })),
    },
    ruta: (declaradas?.route_options ?? []).map((opcion) => ({
      idManzana: String(opcion.id_manzana ?? ""),
      ump: numeroDeUmp(opcion.route_ump),
      distrito: nombreDeDistrito(opcion.distrito),
      ubigeo: String(opcion.ubigeo ?? ""),
      rotulo: `UMP ${numeroDeUmp(opcion.route_ump)}, ${nombreDeDistrito(opcion.distrito)}${opcion.manzana ? `, manzana ${opcion.manzana}` : ""}`,
    })).filter((opcion) => opcion.idManzana),
  };
}

type EntradaDeCodigo = NonNullable<NonNullable<MonitoreoTerritorialDashboard["enumerator_code_summary"]>["reconciliation_entries"]>[number];

/** Las entradas de conciliación agrupadas por código escrito (normalizado). */
export function agruparConciliaciones(entradas: readonly EntradaDeCodigo[]): ConciliacionDeCodigo[] {
  const grupos = new Map<string, ConciliacionDeCodigo>();
  for (const entrada of entradas) {
    const escrito = String(entrada.raw_code || entrada.normalized_code || "").trim();
    const clave = String(entrada.normalized_code || entrada.raw_code || "").trim().toUpperCase();
    const asignado = [entrada.assigned_code, entrada.assigned_name].filter(Boolean).join(", ");
    const casos = entrada.casos != null && Number.isFinite(Number(entrada.casos)) ? Math.max(0, Math.round(Number(entrada.casos))) : null;
    const enCorte = typeof entrada.en_corte === "boolean" ? entrada.en_corte : casos != null ? casos > 0 : true;
    const grupo = grupos.get(clave) ?? { escrito, asignaciones: [], casos: 0 };
    // Varias entradas por respuesta al mismo código del padrón son una sola asignación.
    const previa = grupo.asignaciones.find((item) => item.asignado === asignado);
    if (previa) {
      previa.casos = previa.casos == null || casos == null ? null : previa.casos + casos;
      previa.enCorte = previa.enCorte || enCorte;
    } else {
      grupo.asignaciones.push({ asignado, casos, enCorte });
    }
    grupo.casos = grupo.casos == null || casos == null ? null : grupo.casos + casos;
    grupos.set(clave, grupo);
  }
  return [...grupos.values()];
}

/** Un cambio por respuesta: el código escrito pasa al del padrón. */
export function cambiosDeCodigo(
  codigo: CodigoSinReconocer,
  elegido: OpcionDelPadron,
  phase: MonitoreoTerritorialPhase,
): MonitoreoTerritorialReconciliationBatchChange[] {
  return codigo.responseIds.map((respuesta, indice) => ({
    client_id: `codigo-${codigo.normalizado}-${indice}`,
    kind: "code",
    reconciliation: {
      response_id: respuesta.id,
      response_id_field: respuesta.campo || undefined,
      raw_code: codigo.codigo,
      normalized_code: codigo.normalizado,
      assigned_code: elegido.codigo,
      assigned_name: elegido.nombre,
      phase,
      scope: "response",
      note: "Conciliado desde Control › Conciliación",
    },
  }));
}

/** El valor de UMP escrito pasa a una UMP de la ruta. */
export function cambioDeUmp(
  valor: UmpSinCruce,
  destino: OpcionDeRuta,
  phase: MonitoreoTerritorialPhase,
): MonitoreoTerritorialReconciliationBatchChange {
  return {
    client_id: `ump-${valor.normalizado || valor.valor}`,
    kind: "ump",
    reconciliation: {
      response_id: valor.responseId || undefined,
      response_id_field: valor.campo || undefined,
      raw_ump: valor.valor,
      assigned_block_id: destino.idManzana,
      assigned_ump: destino.ump,
      assigned_district: destino.distrito,
      assigned_ubigeo: destino.ubigeo,
      phase,
      scope: valor.responseId ? "response" : "ump_value",
      note: "Conciliado desde Control › Conciliación",
    },
  };
}
