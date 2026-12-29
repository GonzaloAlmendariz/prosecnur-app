// Catálogo de gráficos por forma (G15 del revamp de Gráficos, 19-12; antes F6.2 por familia). Las familias, las formas y
// la salida de cada graficador las declara el backend (graficos_formas.R y `.GRAFICOS_SALIDA_EDITOR` en
// graficos_metadata.R) y llegan versionadas en el catálogo (iconos/catalogoTipos.generated.ts). Una forma es una
// tarjeta y sus versiones son graficadores del registro con sus variantes: "Barras" ofrece Barras y Dicotómica.
// El registro en vivo dice qué está disponible en esta sesión.

import type { GraficadorCategoria, GraficadorMetadata } from "../../../../api/graficos";
import {
  CATALOGO_GRAFICOS, FAMILIAS_EDITOR, FORMAS_GRAFICO, type FormaGraficoCatalogo, type SalidaGrafico,
} from "../../iconos/catalogoTipos.generated";
import { esSlotCifra } from "../../iconos/composicion";
import { TIPOS_RETIRADOS_0137 } from "../../retirados";
import { versionesDeTipo, type VersionGrafico } from "./versionesGrafico";
import { nombreVersion, variantesDeGraficador } from "../../catalogoGraficos";

/** El id de una familia del catálogo (`familias_editor`): "barras", "barras_100", "comparadas"… */
export type FamiliaGrafico = string;

/** Lo que cada familia agrupa, en una línea que describe el dibujo (H10: la familia no aconseja para qué sirve). */
const DESCRIPCION_FAMILIA: Readonly<Record<string, string>> = {
  barras: "Barras por opción y pie.",
  barras_100: "Barras que suman 100 %, divididas en las opciones de la escala.",
  comparadas: "Grupos lado a lado.",
  lugar: "Preguntas de ordenamiento.",
  distribuciones: "Intervalos, cajas, promedios y cifras.",
  mapa: "Áreas sombreadas según su cifra.",
  abiertas: "Citas textuales y nube de palabras.",
  sintesis: "Gráficos que reúnen varias preguntas.",
  especiales: "Radar, cuadrantes y cobertura de la muestra.",
};

/** Las familias del selector, en el orden y con el nombre de `familias_editor` del catálogo. */
export const FAMILIAS_GRAFICO: ReadonlyArray<{ id: FamiliaGrafico; label: string; descripcion: string }> = FAMILIAS_EDITOR
  .map((f) => ({ id: f.id, label: f.label, descripcion: DESCRIPCION_FAMILIA[f.id] ?? "" }));

const POR_NOMBRE = new Map(CATALOGO_GRAFICOS.map((g) => [g.name, g]));

/** Graficadores que el registro tenga y el catálogo versionado todavía no: su familia sale de la categoría. */
const FAMILIA_POR_CATEGORIA: Record<GraficadorCategoria, FamiliaGrafico> = {
  distribution: "barras",
  numeric: "distribuciones",
  comparison: "comparadas",
  text: "abiertas",
  dimensions: "comparadas",
  territory: "mapa",
  other: "barras",
};

const esFamilia = (v: string): boolean => FAMILIAS_GRAFICO.some((f) => f.id === v);

export function familiaDe(graf: Pick<GraficadorMetadata, "name" | "categoria">): FamiliaGrafico {
  const f = POR_NOMBRE.get(graf.name)?.familia_editor;
  if (f && esFamilia(f)) return f;
  return FAMILIA_POR_CATEGORIA[graf.categoria ?? "other"] ?? FAMILIAS_GRAFICO[0]?.id ?? "barras";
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

/** Familia con la que abre el selector: la del gráfico actual, o Distribuciones y cifras en una ranura de cifra. */
export function familiaInicial(
  actual: Pick<GraficadorMetadata, "name" | "categoria"> | null,
  slot: string | null,
): FamiliaGrafico {
  if (actual) return familiaDe(actual);
  return slot && esSlotCifra(slot) ? "distribuciones" : FAMILIAS_GRAFICO[0]?.id ?? "barras";
}

// ---------------------------------------------------------------------------
// Tarjetas del catálogo: una por forma (G15), con sus versiones
// ---------------------------------------------------------------------------

/** Una tarjeta de "Tipo de gráfico": una forma con sus versiones (graficadores y sus variantes). */
export type EntradaGrafico = {
  /** La forma (`barras`), o el graficador cuando el registro trae uno que ninguna forma nombra. */
  id: string;
  /** El nombre de la tarjeta: el de la forma o el del graficador. */
  nombre: string;
  /** El graficador de la primera versión que se ofrece: el que la tarjeta muestra si no se eligió otra. */
  meta: GraficadorMetadata;
  /** Vacías si la tarjeta tiene una sola versión (no hay control). */
  versiones: VersionGrafico[];
  descripcion: string;
  /** Los graficadores que la tarjeta dibuja, en su orden. */
  graficadores: string[];
};

const FORMA_DE_GRAFICADOR = new Map<string, FormaGraficoCatalogo>(
  FORMAS_GRAFICO.flatMap((f) => f.versiones.map((v) => [v.graficador, f] as const)),
);

/** La forma del catálogo que dibuja el graficador; `null` si ninguna lo nombra. */
export function formaDe(graficador: string): FormaGraficoCatalogo | null {
  return FORMA_DE_GRAFICADOR.get(graficador) ?? null;
}

/**
 * El nombre de un graficador como lo muestra el catálogo: la forma y, si la forma tiene varias versiones, la versión
 * entre paréntesis ("Barras apiladas al 100 % (Divergente)"). Sin forma, null: quien llama usa el nombre del registro.
 */
export function nombreEnCatalogo(graficador: string): string | null {
  const forma = formaDe(graficador);
  if (!forma) return null;
  const version = forma.versiones.find((v) => v.graficador === graficador);
  // Una forma de dibujo se elige en los ajustes: el gráfico se nombra por su forma del catálogo.
  if (!version || version.en_ajustes || forma.versiones.length < 2 || version.nombre === forma.nombre) return forma.nombre;
  return `${forma.nombre} (${version.nombre})`;
}

/** Las versiones de una forma con lo que el registro ofrece: cada graficador con su nombre en la forma y, detrás, sus
 *  variantes. Una sola versión no lleva control. */
function versionesDeForma(forma: FormaGraficoCatalogo, ofrecidos: ReadonlySet<string>): VersionGrafico[] {
  const out: VersionGrafico[] = [];
  for (const v of forma.versiones) {
    if (!ofrecidos.has(v.graficador) || v.en_ajustes) continue;
    out.push({ id: v.graficador, nombre: v.nombre, variante: null, graficador: v.graficador });
    for (const variante of variantesDeGraficador(v.graficador)) {
      out.push({ id: variante.id, nombre: nombreVersion(variante), variante, graficador: v.graficador });
    }
  }
  return out.length > 1 ? out : [];
}

/** Las tarjetas de la familia: una por forma con algún graficador que se ofrece y, al final, los graficadores del
 *  registro que ninguna forma nombra (con sus versiones propias). */
export function entradasDeFamilia(graficadores: readonly GraficadorMetadata[], familia: FamiliaGrafico): EntradaGrafico[] {
  const ofrecidos = graficosDeFamilia(graficadores, familia);
  const porNombre = new Map(ofrecidos.map((g) => [g.name, g]));
  const nombres = new Set(porNombre.keys());
  const formas: EntradaGrafico[] = FORMAS_GRAFICO.filter((f) => f.familia === familia).flatMap((f) => {
    const presentes = f.versiones.map((v) => v.graficador).filter((g) => nombres.has(g));
    const meta = presentes.length ? porNombre.get(presentes[0]) : undefined;
    if (!meta) return [];
    return [{ id: f.id, nombre: f.nombre, meta, versiones: versionesDeForma(f, nombres), descripcion: f.descripcion, graficadores: presentes }];
  });
  const sueltos: EntradaGrafico[] = ofrecidos.filter((g) => !FORMA_DE_GRAFICADOR.has(g.name)).map((g) => ({
    id: g.name, nombre: g.titulo_humano || g.name, meta: g, versiones: versionesDeTipo(g.name), descripcion: g.descripcion, graficadores: [g.name],
  }));
  return [...formas, ...sueltos];
}

/** El graficador que dibuja una versión de la tarjeta (el de la variante, o el propio). */
export function graficadorDeVersion(entrada: EntradaGrafico, version: string | null | undefined): string {
  const v = version ? entrada.versiones.find((x) => x.id === version) : undefined;
  if (v) return v.graficador;
  if (version && entrada.graficadores.includes(version)) return version;
  return entrada.meta.name;
}

/** ¿La versión (graficador o variante) es de esta tarjeta? */
export function entradaTieneVersion(entrada: EntradaGrafico, version: string | null | undefined): boolean {
  if (!version) return false;
  return entrada.versiones.some((v) => v.id === version) || entrada.graficadores.includes(version);
}

/** La versión que se marca en el control: un dibujo que se elige en los ajustes del gráfico cuenta como la primera. */
export const versionEnControl = (entrada: EntradaGrafico, version: string): string =>
  !entrada.versiones.length || entrada.versiones.some((v) => v.id === version) ? version : entrada.versiones[0].id;

/** La versión que la tarjeta muestra elegida: la candidata si es suya; si no, la actual de la ranura; si no, la primera. */
export function versionDeEntrada(entrada: EntradaGrafico, candidata: string | null, actual: string | null): string {
  if (entradaTieneVersion(entrada, candidata) && candidata) return candidata;
  if (entradaTieneVersion(entrada, actual) && actual) return actual;
  return entrada.versiones[0]?.id ?? entrada.meta.name;
}
