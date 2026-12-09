// Accesos › Canales: lo que dice la comprobación del canal, en palabras del analista.
//
// El preflight (`collection_capability_preflight/v1`) separa tres ejes: si la plataforma lo admite
// (`provider_support`), si la app lo sabe hacer (`implementation`) y si esta versión lo deja usar (`policy`). En
// pantalla son dos líneas: qué es la capacidad y si la app la hace hoy. La política manda cuando restringe.

import type { CollectionCapability } from "../../api/recopiladores";

export const NOMBRE_DE_CAPACIDAD: Readonly<Record<string, string>> = {
  local_generation: "Enlace y QR de cada aula",
  remote_read: "Leer respuestas de la plataforma",
  remote_write: "Crear el formulario en la plataforma",
  native_link_reuse: "Usar el enlace que ya tiene la plataforma",
};

export function nombreDeCapacidad(id: string): string {
  return NOMBRE_DE_CAPACIDAD[id] ?? id.replaceAll("_", " ");
}

export function plataformaAdmite(c: CollectionCapability): string {
  if (c.provider_support === "supported") return "La plataforma lo admite";
  if (c.provider_support === "unsupported") return "La plataforma no lo admite";
  return "Sin comprobar en la plataforma";
}

export function laAppLoHace(c: CollectionCapability): string {
  if (c.policy === "disabled_v1") return "Esta versión de la app no lo hace";
  if (c.policy === "future") return "Llega en una versión próxima";
  if (c.implementation === "unavailable") return "La app no lo hace";
  if (c.implementation === "planned") return "Previsto, todavía no";
  const parte = c.implementation === "partial" ? "La app lo hace en parte" : "La app lo hace";
  return c.policy === "allowed_explicit" ? `${parte}, con autorización expresa` : parte;
}
