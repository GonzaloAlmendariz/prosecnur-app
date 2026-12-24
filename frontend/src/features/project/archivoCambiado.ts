import { ApiError } from "../../api/core";
import { areaDeMotivo } from "./modeloMotivosSinGuardar";

/** El `.pulso` cambió desde que se abrió: lo guardó otra persona u otro equipo. */
export type ArchivoCambiado = {
  /** Fecha del guardado ajeno (ISO), o `null` si no se pudo leer. */
  guardado: string | null;
  /** Áreas distintas entre la versión del archivo y la que se abrió. */
  areas: string[];
};

export function leerArchivoCambiado(error: unknown): ArchivoCambiado | null {
  if (!(error instanceof ApiError) || error.code !== "E_PULSO_CAMBIO_EXTERNO") return null;
  const detalles = (error.detalles ?? {}) as { guardado?: unknown; claves?: unknown };
  const claves = Array.isArray(detalles.claves) ? detalles.claves : typeof detalles.claves === "string" ? [detalles.claves] : [];
  const areas = [...new Set(claves.filter((c): c is string => typeof c === "string").map(areaDeMotivo))]
    .filter((area) => area !== "Otro cambio");
  return {
    guardado: typeof detalles.guardado === "string" && detalles.guardado ? detalles.guardado : null,
    areas,
  };
}

/** El mensaje de un error sin su código (" · E_X"), que no es texto para quien lee. */
export function causaSinCodigo(error: unknown): string {
  const mensaje = error instanceof Error ? error.message : String(error);
  return mensaje.replace(/ \u00b7 E_[A-Z0-9_]+$/, "").trim();
}
