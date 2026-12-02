// Accesos: el enlace de un aula tal como va en su QR.
//
// Espejo de `.collection_access_url()` y `.collection_prefill_param()` (api/R/collection_engine.R), que es donde
// nace la URL impresa. El estado trae las piezas (`access_ref`, `prefill`, el proveedor, el `return_url` y la
// política de sensibilidad) pero no la URL armada; aquí se arma igual y, cuando el motor no daría enlace, se dice
// por qué. `modelosDeAulas.test.ts` lee el motor y falla si su regla cambia sin cambiar esta.

import { enlaceSeguro } from "../../../api/materialTelefonica";
import type { CollectionAccessBinding, CollectionDeployment } from "../../../api/recopiladores";

export type EnlaceDeAcceso =
  | { url: string; codigo: string; campo: string; causa: null }
  | { url: null; codigo: string; campo: string; causa: string };

/** `URLencode(reserved = TRUE)` de R: todo lo que no es alfanumérico ni `-._~` va escapado. */
export function codificarComoR(valor: string): string {
  return encodeURIComponent(valor).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function nombreDelParametro(clave: string, proveedor: string): string {
  if (proveedor.toLowerCase() === "surveymonkey") return clave;
  return `d[${clave}]`.replace(/\[/g, "%5B").replace(/\]/g, "%5D");
}

/** `[clave, valor tal cual]`; el motor exige el valor no vacío (recortado) pero codifica el original. */
function valores(prefill: CollectionAccessBinding["prefill"]): Array<[string, string]> {
  return Object.entries(prefill ?? {}).map(([k, v]) => [k, v === null || v === undefined ? "" : String(v)]);
}

/** Lee `url` y `url_causa` de forma defensiva; solo un https cuenta como enlace. */
function enlaceDelMotor(binding: CollectionAccessBinding): "sin-campos" | { url: string | null; causa: string } {
  const crudo: unknown = binding;
  const o = crudo !== null && typeof crudo === "object" ? (crudo as Record<string, unknown>) : {};
  if (typeof o.url === "string") {
    const url = enlaceSeguro(o.url);
    if (url) return { url, causa: "" };
    return { url: null, causa: typeof o.url_causa === "string" && o.url_causa.trim() ? o.url_causa : "El motor no devolvió un enlace seguro." };
  }
  if (o.url === null) {
    return { url: null, causa: typeof o.url_causa === "string" && o.url_causa.trim() ? o.url_causa : "El acceso no tiene enlace." };
  }
  return "sin-campos";
}

export function enlaceDeAcceso(
  binding: CollectionAccessBinding,
  deployment: Pick<CollectionDeployment, "target" | "sensitivity">,
): EnlaceDeAcceso {
  const pares = valores(binding.prefill);
  // El código que vuelve con cada respuesta: el valor del campo de personalización.
  const codigo = pares.map(([, v]) => v.trim()).filter(Boolean).join(", ");
  const campo = pares.map(([k]) => k).join(", ");
  const base = { codigo, campo };
  // El motor ya arma el enlace: si lo trae (o dice por qué no), se usa tal cual.
  const delMotor = enlaceDelMotor(binding);
  if (delMotor === "sin-campos") {
    // Backend anterior: se arma aquí con las piezas del estado.
  } else if (delMotor.url) {
    return { ...base, url: delMotor.url, causa: null };
  } else {
    return { ...base, url: null, causa: delMotor.causa };
  }
  const ref = String(binding.access_ref ?? "").trim();
  if (!ref || !/^https?:\/\//i.test(ref)) {
    return { ...base, url: null, causa: "El acceso no trae la dirección del formulario." };
  }
  const sensibilidad = String(deployment.sensitivity?.access_urls ?? "").toLowerCase();
  if (sensibilidad !== "public" && sensibilidad !== "operational") {
    return { ...base, url: null, causa: "Los accesos están marcados como reservados y su enlace no se muestra." };
  }
  const proveedor = String(deployment.target?.provider ?? "kobo");
  let url = ref;
  if (binding.access_kind === "parameterized_link" && pares.length) {
    if (pares.some(([, v]) => !v.trim())) {
      return { ...base, url: null, causa: "Falta el código del aula en el enlace." };
    }
    const query = pares.map(([k, v]) => `${nombreDelParametro(k, proveedor)}=${codificarComoR(v)}`).join("&");
    url = `${url}${url.includes("?") ? "&" : "?"}${query}`;
  }
  const retorno = String(deployment.target?.return_url ?? "").trim();
  if (retorno) url = `${url}${url.includes("?") ? "&" : "?"}returnUrl=${codificarComoR(retorno)}`;
  return { ...base, url, causa: null };
}
