// Lo que una copia hereda de la lámina que se repite, dicho con los nombres del panel: la lámina, los ajustes del
// gráfico que el analista cambió y los textos propios. Sirve al diálogo de Repetir para mostrar antes de crear.

import type { ArgMetadata, GraficadorMetadata, Slide, SlideMetadata } from "../../../../api/graficos";
import { graficosDeLamina } from "../selectores/cambioTipoLamina";
import { nombreCampo } from "../selectores/etiquetas";
import { formatoConteo } from "../../../../lib/formatoNumero";

/** Claves que no son ajustes: la pregunta y los públicos ya se dicen aparte, y el título cambia con cada copia. */
const NO_AJUSTE = new Set(["var", "vars", "variable", "variables", "overrides", "titulo", "title", "bases"]);

const vacio = (v: unknown) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

function igual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a === "number" || typeof b === "number") return Number(a) === Number(b);
  if (typeof a === "boolean" || typeof b === "boolean") return String(a).toLowerCase() === String(b).toLowerCase();
  return JSON.stringify(a) === JSON.stringify(b);
}

/** "Decimales: 1", "Top Two Box", "Orden: De mayor a menor". `null` si no se puede decir en una frase corta. */
function ajuste(meta: ArgMetadata, valor: unknown): string | null {
  const rotulo = meta.label?.trim();
  if (!rotulo) return null;
  if (typeof valor === "boolean") return valor ? rotulo : `${rotulo}: no`;
  const opcion = (v: unknown) => [...(meta.choices ?? []), ...(meta.opciones ?? [])].find((c) => c.value === String(v))?.label ?? null;
  if (typeof valor === "number") return `${rotulo}: ${valor}${meta.unidad ? ` ${meta.unidad}` : ""}`;
  if (typeof valor === "string") return `${rotulo}: ${opcion(valor) ?? valor}`;
  if (Array.isArray(valor) && valor.every((v) => typeof v === "string" || typeof v === "number")) {
    const nombres = valor.map((v) => opcion(v));
    return nombres.every(Boolean) && nombres.length <= 3 ? `${rotulo}: ${nombres.join(", ")}` : `${rotulo} (${formatoConteo(valor.length)})`;
  }
  return rotulo;
}

/** Los ajustes que el analista cambió en los gráficos de la lámina (lo que difiere del valor de fábrica). */
export function ajustesDeLamina(slide: Pick<Slide, "tipo" | "payload">, graficadores: Readonly<Record<string, GraficadorMetadata>>): string[] {
  const vistos = new Set<string>();
  for (const { grafico } of graficosDeLamina(slide)) {
    const metas = graficadores[grafico.graficador]?.args ?? [];
    const args = (grafico.args ?? {}) as Record<string, unknown>;
    const overrides = (args.overrides && typeof args.overrides === "object" ? args.overrides : {}) as Record<string, unknown>;
    for (const [clave, valor] of [...Object.entries(args), ...Object.entries(overrides)]) {
      if (NO_AJUSTE.has(clave) || vacio(valor)) continue;
      const meta = metas.find((m) => m.name === clave);
      if (!meta || (meta.default !== undefined && igual(valor, meta.default))) continue;
      const texto = ajuste(meta, valor);
      if (texto) vistos.add(texto);
    }
    if (Array.isArray(args.filtros) && args.filtros.length) vistos.add("Filtrar respuestas");
  }
  return [...vistos];
}

/** Los textos propios de la lámina que pasan a cada copia (antetítulo, narrativa, nota), por su nombre en el panel. */
export function textosDeLamina(slide: Pick<Slide, "payload">, meta?: SlideMetadata): string[] {
  return Object.entries(slide.payload ?? {})
    // Solo los campos que el registro declara para la lámina: el payload guarda también claves internas.
    .filter(([clave, v]) => !NO_AJUSTE.has(clave) && typeof v === "string" && v.trim() !== "" && !!meta?.args.some((a) => a.name === clave))
    .map(([clave]) => nombreCampo(clave, meta));
}
