import type { ConnectionTokenState } from "../../../api/multiIntegrado";

/** El servidor público de KoboToolbox, que no es el único que existe. */
export const KOBO_SERVIDOR_PUBLICO = "https://kf.kobotoolbox.org";

/**
 * En qué servidor de Kobo hay que buscar, según el perfil de conexión activo.
 *
 * El wizard tenía `https://kf.kobotoolbox.org` escrito a mano en los dos puntos
 * que hablan con Kobo —listar «mis formularios» y registrar la fuente elegida—
 * y nunca miraba el perfil. Con una cuenta en un servidor propio, el token se
 * mandaba al servidor público y volvía `E_KOBO_TOKEN_REJECTED`: un error de
 * credenciales para lo que en realidad era una dirección equivocada.
 *
 * Medido con la cuenta de ACNUR en `https://kobo.unhcr.org` (2026-08-01): el
 * catálogo no abría, y pegar la URL completa del proyecto sí funcionaba —ese
 * camino lee el servidor de lo pegado (`direccionDeFuente.ts`)—. La pista de
 * que el modelo ya contemplaba varios servidores estaba ahí; el catálogo era
 * el que asumía uno solo.
 *
 * El público sigue siendo el respaldo: sin perfil configurado, o con un perfil
 * sin servidor declarado, es el destino correcto.
 */
export function servidorKoboActivo(
  connections: ConnectionTokenState[] | null | undefined,
): string {
  const kobo = (connections ?? []).find((connection) => connection.provider === "kobo");
  const base = String(kobo?.active_profile_base_url ?? "").trim();
  if (!base) return KOBO_SERVIDOR_PUBLICO;
  return base.replace(/\/+$/, "");
}

/**
 * El perfil con el que hay que pedir, cuando hay más de uno guardado.
 *
 * Va junto al servidor y no por separado: pedir con el servidor de un perfil y
 * el token de otro es exactamente el error que este archivo repara.
 */
export function perfilKoboActivo(
  connections: ConnectionTokenState[] | null | undefined,
): string {
  const kobo = (connections ?? []).find((connection) => connection.provider === "kobo");
  return String(kobo?.active_profile_id ?? "").trim();
}

/** Si el equipo ya tiene una cuenta de Kobo con su clave guardada. Sin ella, el catálogo y la lectura fallan. */
export function cuentaKoboConectada(
  connections: ConnectionTokenState[] | null | undefined,
): boolean {
  const kobo = (connections ?? []).find((connection) => connection.provider === "kobo");
  return kobo?.has_token === true;
}

/** Valor del selector para un servidor propio, que se escribe a mano. */
export const OTRO_SERVIDOR = "otro";

/** Los servidores que se ofrecen al conectar la cuenta; el resto se escribe como "Otro servidor". */
export const SERVIDORES_KOBO = [
  { value: KOBO_SERVIDOR_PUBLICO, label: "Global (kf.kobotoolbox.org)", corto: "Global" },
  { value: "https://eu.kobotoolbox.org", label: "Europa (eu.kobotoolbox.org)", corto: "EU" },
  { value: "https://kobo.unhcr.org", label: "ACNUR (kobo.unhcr.org)", corto: "UNHCR" },
  { value: OTRO_SERVIDOR, label: "Otro servidor", corto: "" },
] as const;

export type ServidorElegido =
  | { ok: true; url: string; corto: string }
  | { ok: false; motivo: string };

/**
 * El servidor que se va a guardar con la clave. Uno propio se escribe a mano y se reduce a su origen: quien pega
 * `https://kobo.x.org/#/forms/aBc` está diciendo el servidor, no el formulario.
 */
export function servidorDeLaCuenta(valor: string, escrito: string): ServidorElegido {
  if (valor !== OTRO_SERVIDOR) {
    const conocido = SERVIDORES_KOBO.find((item) => item.value === valor);
    return conocido ? { ok: true, url: conocido.value, corto: conocido.corto } : { ok: false, motivo: "Elige un servidor." };
  }
  const texto = escrito.trim();
  if (!texto) return { ok: false, motivo: "Escribe la dirección del servidor." };
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(texto) ? texto : `https://${texto}`);
  } catch {
    return { ok: false, motivo: "No es una dirección web." };
  }
  if (!url.hostname.includes(".") && url.hostname !== "localhost" && !/^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)) {
    return { ok: false, motivo: "No es una dirección web." };
  }
  return { ok: true, url: url.origin, corto: url.hostname };
}
