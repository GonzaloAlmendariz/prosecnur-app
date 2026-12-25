// Accesos › Vinculación: qué aula usa qué código y qué enlace, y el Excel de accesos que se descarga en cliente.

import type { CollectionDeployment, CollectionPlan } from "../../../api/recopiladores";
import { codigoOperativoDe } from "../codigoOperativo";
import { enlaceDeAcceso } from "./enlaceDeAcceso";
import type { HojaXlsx } from "./libroXlsx";
import { estadoDelAcceso } from "./coberturaDeAccesos";
import { plano, rolDeLaUnidad, TODAS } from "./modeloImpresion";

export type FilaDeVinculacion = {
  accessId: string;
  unitId: string;
  /** "CH 1"; el `unit_id` si el plan no trae código operativo. */
  cursoHorario: string;
  curso: string;
  facultad: string;
  /** "Titular", "Reemplazo 1", "Adicional" o "Fuera de la muestra"; vacío si el aula ya no está en el plan. */
  muestra: string;
  /** El valor que viaja en el enlace y vuelve con cada respuesta. */
  codigo: string;
  /** Los mismos valores, uno por campo del enlace, para mostrarlos como etiquetas sueltas. */
  codigos?: Array<{ campo: string; valor: string }>;
  url: string | null;
  causa: string | null;
  estado: string;
};

export function filasDeVinculacion(
  plan: Pick<CollectionPlan, "units"> | null,
  deployment: CollectionDeployment | null,
): FilaDeVinculacion[] {
  if (!deployment) return [];
  const unidades = new Map((plan?.units ?? []).map((u) => [u.unit_id, u] as const));
  return deployment.bindings.map((b) => {
    const u = unidades.get(b.unit_id);
    const e = enlaceDeAcceso(b, deployment);
    const curso = typeof u?.dimensions?.course_name === "string" ? u.dimensions.course_name.trim() : "";
    return {
      accessId: b.access_id,
      unitId: b.unit_id,
      cursoHorario: (u ? codigoOperativoDe(u) : "") || b.unit_id,
      curso: curso || u?.label || "",
      facultad: typeof u?.dimensions?.faculty === "string" ? u.dimensions.faculty.trim() : "",
      muestra: u ? rolDeLaUnidad(u) : "",
      codigo: e.codigo || (typeof b.provider_collector_id === "string" ? b.provider_collector_id : ""),
      codigos: Object.entries(b.prefill ?? {})
        .map(([campo, v]) => ({ campo, valor: v === null || v === undefined ? "" : String(v).trim() }))
        .filter((c) => c.valor),
      url: e.url,
      causa: e.causa,
      estado: estadoDelAcceso(b),
    };
  });
}

export function filtrarVinculacion(filas: readonly FilaDeVinculacion[], muestra: string, busqueda: string): FilaDeVinculacion[] {
  const partes = plano(busqueda).split(/\s+/).filter(Boolean);
  return filas.filter((f) => {
    if (muestra !== TODAS && f.muestra !== muestra) return false;
    if (!partes.length) return true;
    const t = plano(`${f.cursoHorario} ${f.curso} ${f.facultad} ${f.codigo}`);
    return partes.every((p) => t.includes(p));
  });
}

/** Una fila por acceso; sin enlace, la celda lleva la causa en vez de quedar en blanco. */
export function hojaDeAccesos(filas: readonly FilaDeVinculacion[]): HojaXlsx {
  return {
    nombre: "Accesos",
    columnas: ["Curso-horario", "Curso", "Facultad", "Muestra", "Código", "Enlace"],
    filas: filas.map((f) => [f.cursoHorario, f.curso, f.facultad, f.muestra, f.codigo, f.url ?? `Sin enlace: ${f.causa ?? ""}`.trim()]),
    anchos: [14, 36, 30, 16, 18, 90],
  };
}

/** "accesos-193-aulas.xlsx": el conteo en el nombre, como los CSV de correo. */
export function nombreDelExcelDeAccesos(n: number): string {
  return `accesos-${n}-${n === 1 ? "aula" : "aulas"}.xlsx`;
}
