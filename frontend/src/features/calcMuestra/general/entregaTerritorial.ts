/**
 * Entrega territorial (modo `territorial-handoff`): qué dice la mesa según lo
 * que la Ficha del estudio declaró. Sin React, para probarlo sin montar nada.
 */
import type { PlannerModos } from "../../../api/planner";
import type { FlujoEtapa } from "../universidad/ui";
import { OPCIONES_TIPO, type OpcionTipo } from "../../estudio/copiaDelEstudio";

export type EstadoEntregaTerritorial =
  | { clave: "leyendo" }
  | { clave: "error"; mensaje: string }
  | { clave: "sin-tipo" }
  | { clave: "listo"; tipo: string };

/** La opción de la Ficha que corresponde a los modos leídos, o `null` sin tipo declarado. */
function opcionDeModos(modos: PlannerModos): OpcionTipo | null {
  const tipo = modos.perfiles[0];
  if (!tipo) return null;
  if (tipo === "territorial") {
    return modos.territorial.seleccion === "conveniencia" ? "territorial:conveniencia" : "territorial:ump_aleatoria";
  }
  return tipo;
}

/**
 * Leyendo mientras no llega la respuesta; error si falló; sin tipo si la Ficha
 * no lo declaró (un tipo deducido de los módulos no está "fijado en la Ficha").
 */
export function estadoEntregaTerritorial(modos: PlannerModos | null, error: string | null): EstadoEntregaTerritorial {
  if (error) return { clave: "error", mensaje: error };
  if (!modos) return { clave: "leyendo" };
  const opcion = modos.origen === "declarado" ? opcionDeModos(modos) : null;
  const rotulo = opcion ? OPCIONES_TIPO.find((o) => o.valor === opcion)?.rotulo : undefined;
  return rotulo ? { clave: "listo", tipo: rotulo } : { clave: "sin-tipo" };
}

/** El recorrido de un territorial aleatorio: tres tramos en Hojas de ruta y el campo. */
export const RECORRIDO_TERRITORIAL: readonly FlujoEtapa[] = [
  { id: "zonas", label: "Hojas de ruta", valor: "Zonas", detalle: "marco cartográfico" },
  { id: "manzanas", label: "Hojas de ruta", valor: "Manzanas", detalle: "selección aleatoria" },
  { id: "viviendas", label: "Hojas de ruta", valor: "Viviendas", detalle: "titulares y reemplazos" },
  { id: "campo", label: "Material y Monitoreo", valor: "Campo", detalle: "rutas y seguimiento" },
];
