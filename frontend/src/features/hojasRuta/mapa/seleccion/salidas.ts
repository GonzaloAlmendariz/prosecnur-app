import type { HojasRutaWorkspaceOutputs, SelectedBlock } from "../../../../api/hojasRuta";
import { formatoDecimal } from "../../../../lib/formatoNumero";
/**
 * Salidas de Selección en la página del lienzo (U10): qué falta para entregar,
 * qué trae el paquete y cómo se rotula un archivo.
 */

export type PasoListo = { id: "territorio" | "poblacion" | "cuotas" | "manzanas"; label: string; ok: boolean; detalle: string };

export function pasosDeEntrega(distritos: number, salidas: HojasRutaWorkspaceOutputs | null | undefined): PasoListo[] {
  return [
    { id: "territorio", label: "Territorio", ok: distritos > 0, detalle: distritos ? `${distritos} distrito${distritos === 1 ? "" : "s"}` : "Sin distritos" },
    { id: "poblacion", label: "Población", ok: Boolean(salidas?.population?.ok), detalle: salidas?.population?.ok ? "Calculada" : "Pendiente" },
    { id: "cuotas", label: "Cuotas", ok: Boolean((salidas?.quota ?? salidas?.sample?.quota)?.ok), detalle: (salidas?.quota ?? salidas?.sample?.quota)?.ok ? "Listas" : "Pendientes" },
    { id: "manzanas", label: "Manzanas", ok: Boolean(salidas?.sample?.ok), detalle: salidas?.sample?.ok ? `${salidas.sample.n_blocks} titulares` : "Sin selección" },
  ];
}

export const listoParaEntregar = (pasos: readonly PasoListo[]) => pasos.every((p) => p.ok);

export function pesoLegible(bytes: number): string {
  if (!(bytes > 0)) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${formatoDecimal(bytes / (1024 * 1024), 1)} MB`;
}

/** Lo que trae el paquete antes de generarlo (brecha B22), contado sobre la muestra. */
export function conteosDelPaquete(titulares: readonly SelectedBlock[], reemplazos: readonly SelectedBlock[]): { titulares: number; distritos: number; reemplazos: number; zonas: number } {
  return {
    titulares: titulares.length,
    distritos: new Set(titulares.map((b) => b.ubigeo)).size,
    reemplazos: reemplazos.length,
    // El ZIP trae una hoja por zona con alguna ruta: titular o reemplazo.
    zonas: new Set([...titulares, ...reemplazos].map((b) => `${b.ubigeo}|${b.zona}`)).size,
  };
}

/** Material › Paquetes (M14): lo que trae el paquete, distrito por distrito, con el mismo criterio que el total. */
export function conteosPorDistrito(titulares: readonly SelectedBlock[], reemplazos: readonly SelectedBlock[]): { ubigeo: string; distrito: string; titulares: number; reemplazos: number; zonas: number }[] {
  const out = new Map<string, { ubigeo: string; distrito: string; titulares: number; reemplazos: number; zonas: Set<string> }>();
  const fila = (b: SelectedBlock) => {
    const f = out.get(b.ubigeo) ?? { ubigeo: b.ubigeo, distrito: b.distrito, titulares: 0, reemplazos: 0, zonas: new Set<string>() };
    out.set(b.ubigeo, f);
    f.zonas.add(b.zona);
    return f;
  };
  for (const b of titulares) fila(b).titulares += 1;
  for (const b of reemplazos) fila(b).reemplazos += 1;
  return [...out.values()].map((f) => ({ ubigeo: f.ubigeo, distrito: f.distrito, titulares: f.titulares, reemplazos: f.reemplazos, zonas: f.zonas.size }));
}
