// Ir y volver desde otro módulo (pedido de Gonzalo, 9 dic 2026): Monitoreo lleva a
// `/editor-xlsform?panel=nuevo-control&volver=<dirección>`; el editor crea el formulario de control desde su contrato,
// o abre el que ya existe, y muestra "Volver a Monitoreo" mientras la dirección traiga `volver`.
// Funciones puras sobre la dirección; el efecto que llama al servidor vive en useFormularioPorUso.ts.

import type { UsoConContrato } from "../../../api/formulariosIngesta";

const PANELES: Record<string, UsoConContrato> = { "nuevo-control": "control", "nuevo-registro": "registro" };

/** El uso que pide el panel de la dirección, o `null` si no pide ninguno. */
export function usoPedido(search: string): UsoConContrato | null {
  return PANELES[new URLSearchParams(search).get("panel") ?? ""] ?? null;
}

/** La dirección de vuelta, solo si es una ruta de la app (nunca otro sitio). */
export function direccionDeVuelta(search: string): string | null {
  const v = (new URLSearchParams(search).get("volver") ?? "").trim();
  if (!v.startsWith("/") || v.startsWith("//") || v.includes("\\") || /[\u0000-\u001F]/.test(v)) return null;
  return v;
}

/** Nombre del módulo de la dirección de vuelta, para el botón. */
export function moduloDeVuelta(volver: string): string {
  const ruta = volver.split(/[?#]/)[0]!.replace(/\/+$/, "");
  const nombres: Record<string, string> = {
    "/monitoreo": "Monitoreo",
    "/material-campo": "Material de campo",
    "/procesamiento": "Procesamiento",
    "/tablero": "Presentaciones",
  };
  return nombres[ruta] ?? "donde estabas";
}

/** La dirección del editor con el formulario abierto: quita `panel` y conserva `volver`. */
export function searchTrasCrear(search: string, formId: string): string {
  const p = new URLSearchParams(search);
  p.delete("panel");
  p.set("form_id", formId);
  return `?${p.toString()}`;
}
