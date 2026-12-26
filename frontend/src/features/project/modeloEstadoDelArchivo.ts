import { leerFecha } from "../../lib/formatoFecha";
import type { GuardadoDeModulos } from "../../lib/guardadoDeModulos";
import { normalizarMotivosSinGuardar, textoChipSinGuardar } from "./modeloMotivosSinGuardar";
import { projectRelTime } from "./tiempoRelativo";

export type EstadoDelArchivo = { clave: "guardando" | "error" | "sin-guardar" | "guardado"; texto: string; detalle: string };

type Entrada = {
  status: { dirty: boolean; dirty_reasons?: unknown; last_saved_at: string | null };
  guardando: boolean;
  error: string | null;
  modulos: GuardadoDeModulos;
};

/** Hoy, la hora. Otro día, la fecha. */
function momento(iso: string, ahora: Date): string {
  const f = leerFecha(iso);
  if (!f || f.toDateString() !== ahora.toDateString()) return projectRelTime(iso);
  return `${String(f.getHours()).padStart(2, "0")}:${String(f.getMinutes()).padStart(2, "0")}`;
}

/** El único estado de guardado de la app: lo que va camino del motor, lo que falta en el archivo y lo que falló. */
export function estadoDelArchivo({ status, guardando, error, modulos }: Entrada, ahora = new Date()): EstadoDelArchivo | null {
  if (guardando) return { clave: "guardando", texto: "Guardando", detalle: "Guardando el proyecto. Si el motor está terminando otro cálculo, espera a que acabe." };
  const { fallidos } = modulos;
  if (fallidos.length) {
    return {
      clave: "error",
      texto: fallidos.length === 1 ? "Un cambio no se guardó" : `${fallidos.length} cambios no se guardaron`,
      detalle: fallidos.map((f) => (f.causa ? `${f.area}: ${f.causa}` : f.area)).join("\n"),
    };
  }
  if (error && status.dirty) return { clave: "error", texto: "No se guardó", detalle: error };
  if (modulos.guardando.length) return { clave: "guardando", texto: "Guardando", detalle: `${modulos.guardando.join(", ")}: el último cambio está en camino.` };
  if (status.dirty) return { clave: "sin-guardar", texto: "Sin guardar en el archivo", detalle: textoChipSinGuardar(normalizarMotivosSinGuardar(status.dirty_reasons)) };
  if (!status.last_saved_at) return null;
  return { clave: "guardado", texto: `Guardado, ${momento(status.last_saved_at, ahora)}`, detalle: "Sin cambios desde el último guardado" };
}
