// Lo que el buscador ofrece además de las vistas: las acciones de la pantalla abierta y las vistas recientes.

import { describirDireccion, parsearDireccionDesdeHref } from "../../lib/navegacion/direccion";
import { nodoPorClave, type NodoNavegacion } from "../../lib/navegacion/manifiesto";
import { almacenDelEquipo } from "./desdeUltimaApertura";

export type AccionDeVista = { id: string; label: string; principal: boolean; ejecutar: () => void };

/** Lo que borra o envía se pulsa en su pantalla, a la vista de lo que afecta. */
const FUERA = /^(eliminar|borrar|quitar|descartar|enviar|anular|vaciar|restablecer|cancelar|cerrar|volver|aplicar|deshacer|rehacer|más|mostrar|ocultar)\b/i;
/** Una acción se rotula con su verbo. Una ficha con el nombre de una variable usa el mismo botón y no es una acción. */
const VERBO = /^\p{L}+(ar|er|ir)(?!\p{L})/u;
const CONTENEDORES = "[role=dialog],[role=menu],[role=listbox],[role=tablist],[role=row],table,nav,li,.home-mission";

/** Botones del kit de la pantalla que se pueden pulsar ahora. Ejecutar la acción es pulsar ese mismo botón. */
export function accionesDeLaVista(raiz: ParentNode = document): AccionDeVista[] {
  const vistas = new Set<string>();
  const salida: AccionDeVista[] = [];
  raiz.querySelectorAll<HTMLButtonElement>("main button.pulso-button, main button[data-accion-de-vista]").forEach((boton) => {
    const label = (boton.textContent?.trim() || boton.getAttribute("aria-label") || "").replace(/\s+/g, " ");
    if (boton.disabled || label.length < 5 || label.length > 48 || FUERA.test(label) || !VERBO.test(label) || vistas.has(label)) return;
    if (boton.closest(CONTENEDORES) || !boton.getClientRects().length) return;
    vistas.add(label);
    salida.push({
      id: `vista:${label}`,
      label,
      principal: /primary|secondary/.test(boton.className),
      // Al cerrarse el buscador la pantalla sigue montada. Si el botón ya no está, no se pulsa otro.
      ejecutar: () => { setTimeout(() => { if (boton.isConnected && !boton.disabled) boton.click(); }, 60); },
    });
  });
  return salida.sort((a, b) => Number(b.principal) - Number(a.principal));
}

const CLAVE = "prosecnur:vistas-recientes";
const MAXIMO = 8;

function sinPanel(href: string): string {
  const [ruta = "", consulta = ""] = href.split("?");
  const parametros = new URLSearchParams(consulta);
  parametros.delete("panel");
  return parametros.size ? `${ruta}?${parametros}` : ruta;
}

/** La vista del manifiesto que muestra una dirección: la pestaña o, si no la tiene, su sección o módulo. */
export function vistaDe(href: string): NodoNavegacion | null {
  // Un panel abierto encima no cambia la vista de debajo.
  const direccion = parsearDireccionDesdeHref(sinPanel(href));
  if (!direccion) return null;
  const partes = describirDireccion(direccion).split("/");
  while (partes.length) {
    const nodo = nodoPorClave(partes.join("/"));
    if (nodo?.direccionPublicada) return nodo;
    partes.pop();
  }
  return null;
}

export function vistasRecientes(almacen: Pick<Storage, "getItem"> | null = almacenDelEquipo()): NodoNavegacion[] {
  try {
    const claves: unknown = JSON.parse(almacen?.getItem(CLAVE) ?? "[]");
    return (Array.isArray(claves) ? claves : []).flatMap((c) => (typeof c === "string" ? nodoPorClave(c) ?? [] : []));
  } catch {
    return [];
  }
}

export function recordarVista(href: string, almacen: Pick<Storage, "getItem" | "setItem"> | null = almacenDelEquipo()): void {
  const vista = vistaDe(href);
  if (!vista) return;
  try {
    const previas = vistasRecientes(almacen).map((n) => n.clave).filter((c) => c !== vista.clave);
    almacen?.setItem(CLAVE, JSON.stringify([vista.clave, ...previas].slice(0, MAXIMO)));
  } catch {
    // Sin almacenamiento no hay recientes.
  }
}
