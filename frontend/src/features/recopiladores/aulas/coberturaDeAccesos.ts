// Qué aula tiene acceso: una sola comprobación para la fila de Vinculación, las cifras de Canales, el visto de la
// etapa Accesos y la fila del Traspaso (auditoría M43, 09-12). Antes cada superficie contaba a su manera: la fila
// leía `status`, Canales y la etapa contaban cualquier binding y el Traspaso leía la cobertura guardada, así que un
// acceso sin dirección salía "Listo" al lado de "Sin enlace".
//
// Es la regla del motor: el adapter sólo deja `status = "ready"` cuando hay `access_ref`
// (api/R/collection_adapters.R) y `.collection_coverage()` cuenta lo mismo. Un `access_ref` reservado (hash de un
// recipient link) también cuenta: el enlace existe aunque no se muestre.

import type { CollectionAccessBinding, CollectionDeployment } from "../../../api/recopiladores";

export function tieneAcceso(binding: Pick<CollectionAccessBinding, "status" | "access_ref">): boolean {
  return binding.status === "ready" && typeof binding.access_ref === "string" && binding.access_ref.trim() !== "";
}

/** Estado que se muestra en la fila: un "ready" sin dirección se lee como "missing" ("Falta enlace"). */
export function estadoDelAcceso(binding: Pick<CollectionAccessBinding, "status" | "access_ref">): string {
  return binding.status === "ready" && !tieneAcceso(binding) ? "missing" : binding.status;
}

export function unidadesConAcceso(deployment: Pick<CollectionDeployment, "bindings"> | null | undefined): Set<string> {
  return new Set((deployment?.bindings ?? []).filter(tieneAcceso).map((b) => b.unit_id));
}

/**
 * Enlaces que comparten dos aulas o más: las respuestas de esas aulas llegan juntas y no se pueden separar por aula.
 * Compara la dirección sin espacios ni barra final, y solo entre accesos que cuentan (`tieneAcceso`). Ordenado por
 * cuántas aulas lo comparten, de más a menos.
 */
export function accesosCompartidos(
  deployment: Pick<CollectionDeployment, "bindings"> | null | undefined,
): { access_ref: string; unit_ids: string[] }[] {
  const porEnlace = new Map<string, { access_ref: string; unit_ids: Set<string> }>();
  for (const b of deployment?.bindings ?? []) {
    if (!tieneAcceso(b)) continue;
    const ref = (b.access_ref as string).trim();
    const clave = ref.replace(/\/+$/, "");
    const grupo = porEnlace.get(clave) ?? { access_ref: ref, unit_ids: new Set<string>() };
    grupo.unit_ids.add(b.unit_id);
    porEnlace.set(clave, grupo);
  }
  return [...porEnlace.values()]
    .filter((g) => g.unit_ids.size > 1)
    .map((g) => ({ access_ref: g.access_ref, unit_ids: [...g.unit_ids].sort() }))
    .sort((a, b) => b.unit_ids.length - a.unit_ids.length || a.access_ref.localeCompare(b.access_ref));
}
