// El contacto de confirmación de credenciales y cartas, sin React.

import type { ContactoDeConfirmacion } from "../../../api/contactoTerritorial";
import type { AmbitoDeSupervision } from "../../../api/materialTerritorial";

/** El supervisor de campo con más unidades a cargo, para proponerlo; "" si las fichas no llevan ninguno. */
export function supervisorPropuesto(ambitos: readonly AmbitoDeSupervision[]): string {
  const cuenta = new Map<string, number>();
  for (const a of ambitos) {
    const nombre = a.supervisor.trim();
    if (nombre) cuenta.set(nombre, (cuenta.get(nombre) ?? 0) + a.unidades);
  }
  return [...cuenta.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"))[0]?.[0] ?? "";
}

/** Los rótulos de los campos que saldrán en blanco. */
export function camposEnBlanco(c: ContactoDeConfirmacion): string[] {
  return ([["nombre", "nombre"], ["telefono", "teléfono"], ["correo", "correo"]] as const).filter(([k]) => !c[k].trim()).map(([, r]) => r);
}

export function mismoContacto(a: ContactoDeConfirmacion, b: ContactoDeConfirmacion): boolean {
  return a.nombre.trim() === b.nombre.trim() && a.telefono.trim() === b.telefono.trim() && a.correo.trim() === b.correo.trim();
}
