// V-17: los archivos que publica el cierre (base limpia, registro, revisión)
// y que todavía no existen dicen lo mismo: "Se generan al cerrar la base".
// Con dos o más en ese estado, la lista lo dice una vez arriba y sus filas no
// lo repiten. El paquete metodológico se genera aparte y conserva su línea.

import type { ArchivoDelCierre } from "../../../api/validacionCierre";

export const LINEA_AL_CERRAR = "Se generan al cerrar la base";

/** Las claves de los archivos cuya línea se dice una vez arriba; vacío si no hace falta. */
export function archivosQueSeGeneranAlCerrar(archivos: readonly Pick<ArchivoDelCierre, "clave" | "estado">[]): ReadonlySet<string> {
  const pendientes = archivos.filter((a) => a.clave !== "paquete_metodologico" && a.estado === "no_generado");
  return new Set(pendientes.length >= 2 ? pendientes.map((a) => a.clave) : []);
}
