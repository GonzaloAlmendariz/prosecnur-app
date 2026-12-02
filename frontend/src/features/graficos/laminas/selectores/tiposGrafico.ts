// Tipos de gráfico por familia (F6.2; dirección F6 §4.4 «¿Qué gráfico?»). La familia y la salida de cada graficador
// las declara el backend (`.GRAFICOS_SALIDA_EDITOR` en graficos_metadata.R) y llegan versionadas en el catálogo
// (iconos/catalogoTipos.generated.ts). El registro en vivo dice qué está disponible en esta sesión.

import type { GraficadorCategoria, GraficadorMetadata } from "../../../../api/graficos";
import { CATALOGO_GRAFICOS, FAMILIAS_EDITOR, type SalidaGrafico } from "../../iconos/catalogoTipos.generated";
import { esSlotCifra } from "../../iconos/composicion";
import { TIPOS_RETIRADOS_0137 } from "../../retirados";
import { versionesDeTipo, type VersionGrafico } from "./versionesGrafico";

export type FamiliaGrafico = "categorias" | "escalas" | "numeros" | "comparar" | "territorio" | "texto";

/** Lo que cada familia agrupa, en una línea. El id y el nombre los declara el catálogo (`familias_editor`). */
const DESCRIPCION_FAMILIA: Readonly<Record<FamiliaGrafico, string>> = {
  categorias: "Cuántos eligieron cada opción de una pregunta.",
  escalas: "Preguntas de acuerdo, satisfacción o frecuencia.",
  numeros: "Promedios, distribuciones y cifras destacadas.",
  comparar: "Dos o más públicos o mediciones frente a frente.",
  territorio: "Resultados o cobertura sobre el mapa.",
  texto: "Respuestas abiertas.",
};

const esIdFamilia = (v: string): v is FamiliaGrafico => v in DESCRIPCION_FAMILIA;

/** Las familias del selector, en el orden y con el nombre de `familias_editor` del catálogo (ADR 0139). */
export const FAMILIAS_GRAFICO: ReadonlyArray<{ id: FamiliaGrafico; label: string; descripcion: string }> = FAMILIAS_EDITOR
  .flatMap((f) => (esIdFamilia(f.id) ? [{ id: f.id, label: f.label, descripcion: DESCRIPCION_FAMILIA[f.id] }] : []));

const POR_NOMBRE = new Map(CATALOGO_GRAFICOS.map((g) => [g.name, g]));

/** Graficadores que el registro tenga y el catálogo versionado todavía no: su familia sale de la categoría. */
const FAMILIA_POR_CATEGORIA: Record<GraficadorCategoria, FamiliaGrafico> = {
  distribution: "categorias",
  numeric: "numeros",
  comparison: "comparar",
  text: "texto",
  // ADR 0137: ningún graficador declara ya la categoría de dimensiones; un registro anterior que la traiga compara.
  dimensions: "comparar",
  territory: "territorio",
  other: "categorias",
};

const esFamilia = (v: string): v is FamiliaGrafico => FAMILIAS_GRAFICO.some((f) => f.id === v);

export function familiaDe(graf: Pick<GraficadorMetadata, "name" | "categoria">): FamiliaGrafico {
  const f = POR_NOMBRE.get(graf.name)?.familia_editor;
  if (f && esFamilia(f)) return f;
  return FAMILIA_POR_CATEGORIA[graf.categoria ?? "other"];
}

export function salidaDe(nombre: string): SalidaGrafico {
  return POR_NOMBRE.get(nombre)?.salida ?? "nativa";
}

export const ETIQUETA_SALIDA: Record<SalidaGrafico, { corto: string; largo: string }> = {
  nativa: { corto: "Editable", largo: "Sale como gráfico editable de PowerPoint." },
  marco: { corto: "Formas", largo: "El gráfico va dibujado con formas que se editan en PowerPoint." },
  ruta_anterior: { corto: "Imagen", largo: "Este gráfico sale como imagen y no se puede editar en PowerPoint." },
};

/** Lo que se ofrece en la familia: lo que el registro no retira del selector, en su orden. Un registro anterior al
 *  ADR 0137 fase 2 todavía trae los tipos retirados con `en_selector` intacto: se quitan por nombre. */
export function graficosDeFamilia(graficadores: readonly GraficadorMetadata[], familia: FamiliaGrafico): GraficadorMetadata[] {
  return graficadores.filter((g) => g.en_selector !== false && POR_NOMBRE.get(g.name)?.en_selector !== false
    && !TIPOS_RETIRADOS_0137.has(g.name) && familiaDe(g) === familia);
}

/**
 * Las familias que el selector muestra: las que tienen algún gráfico (C3: una familia vacía no ocupa una fila). Sin catálogo todavía (`cargado = false`) van todas, para no vaciar la columna
 * mientras carga.
 */
export function familiasVisibles(
  porFamilia: ReadonlyMap<FamiliaGrafico, readonly unknown[]>,
  cargado: boolean,
): ReadonlyArray<(typeof FAMILIAS_GRAFICO)[number]> {
  if (!cargado) return FAMILIAS_GRAFICO;
  const visibles = FAMILIAS_GRAFICO.filter((f) => (porFamilia.get(f.id)?.length ?? 0) > 0);
  return visibles.length ? visibles : FAMILIAS_GRAFICO;
}

/** La familia pedida si se muestra; si no (la de un tipo retirado), la primera que se muestra. */
export function familiaVisible(
  pedida: FamiliaGrafico,
  visibles: ReadonlyArray<{ id: FamiliaGrafico }>,
): FamiliaGrafico {
  return visibles.some((f) => f.id === pedida) ? pedida : visibles[0]?.id ?? pedida;
}

/** `corto`: el motivo en una línea de tarjeta cuando no cabe (ADR 0139, ítem 6: la tarjeta dice por qué). */
export type Encaje = { cabe: boolean; nota: string | null; corto?: string };

/** ¿El graficador va en esa ranura? Las ranuras de cifra reciben cifras; una cifra en una de gráfico sale por la ruta anterior. */
export function encajeEnRanura(graficador: string, slot: string | null): Encaje {
  if (!slot) return { cabe: true, nota: null };
  const cifra = graficador === "p_cifra";
  if (esSlotCifra(slot) && !cifra) {
    return { cabe: false, nota: "Esta ranura es de cifra: recibe una cifra destacada, no un gráfico.", corto: "Esta ranura recibe solo cifras" };
  }
  if (!esSlotCifra(slot) && cifra) {
    return { cabe: true, nota: "Va en las ranuras de cifra; en una ranura de gráfico sale como imagen." };
  }
  return { cabe: true, nota: null };
}

/** Familia con la que abre el selector: la del gráfico actual, o Números en una ranura de cifra. */
export function familiaInicial(
  actual: Pick<GraficadorMetadata, "name" | "categoria"> | null,
  slot: string | null,
): FamiliaGrafico {
  if (actual) return familiaDe(actual);
  return slot && esSlotCifra(slot) ? "numeros" : "categorias";
}

// ---------------------------------------------------------------------------
// Tarjetas del catálogo de gráficos (ADR 0139, enmienda 2026-11-09: una tarjeta por tipo, las variantes son versiones)
// ---------------------------------------------------------------------------

/** Una tarjeta de «Tipo de gráfico»: un graficador con sus versiones (la base y cada variante; vacías si no tiene). */
export type EntradaGrafico = {
  /** El graficador (`p_dumbbell`). */
  id: string;
  meta: GraficadorMetadata;
  versiones: VersionGrafico[];
  descripcion: string;
};

/** Las tarjetas de la familia: una por graficador que se ofrece, con sus versiones. */
export function entradasDeFamilia(graficadores: readonly GraficadorMetadata[], familia: FamiliaGrafico): EntradaGrafico[] {
  return graficosDeFamilia(graficadores, familia)
    .map((g) => ({ id: g.name, meta: g, versiones: versionesDeTipo(g.name), descripcion: g.descripcion }));
}
