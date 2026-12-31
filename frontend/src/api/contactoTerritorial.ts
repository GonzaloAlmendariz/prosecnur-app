// El contacto de confirmación de las credenciales y las cartas territoriales
// (`/api/recopiladores/campaigns/territorial/contacto`, collection_territorial_contacto.R).

import { apiFetch, handle, headers } from "./core";
import { registro, texto } from "./normalizarR";

const RUTA = "/api/recopiladores/campaigns/territorial/contacto";

export type ContactoDeConfirmacion = { nombre: string; telefono: string; correo: string };

export const SIN_CONTACTO: ContactoDeConfirmacion = { nombre: "", telefono: "", correo: "" };

export function normalizarContacto(r: unknown): ContactoDeConfirmacion {
  const c = registro(registro(r).contacto);
  return { nombre: texto(c.nombre), telefono: texto(c.telefono), correo: texto(c.correo) };
}

export async function apiContactoTerritorial(campaignId: string): Promise<ContactoDeConfirmacion> {
  const qs = new URLSearchParams({ id: campaignId });
  return normalizarContacto(await handle<unknown>(await apiFetch(`${RUTA}?${qs.toString()}`, { headers: headers() })));
}

/** Guarda los tres campos; vacíos, los documentos vuelven a salir en blanco. */
export async function apiContactoTerritorialGuardar(campaignId: string, contacto: ContactoDeConfirmacion): Promise<ContactoDeConfirmacion> {
  return normalizarContacto(await handle<unknown>(await apiFetch(RUTA, {
    method: "PUT",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ id: campaignId, ...contacto }),
  })));
}
