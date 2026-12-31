// El formato del informe como datos (revamp "formato del informe", fase 1; prototipo aprobado en
// tmp/revamp-formato-acnur). Pulso, ACNUR y cualquier formato guardado se dibujan con la MISMA lámina
// (LaminaDeFormato.tsx); sólo cambian estos parámetros. Puro, sin React.
//
// De dónde sale cada valor:
// - Lo que el motor ya guarda como preset (colores de títulos, mayúsculas, negrita, letra, decimales, guías, torta o
//   dona, colores de los gráficos y paletas) se lee de `presets` y `paletas` del perfil o del plan, con la tabla
//   MAESTROS como respaldo mientras no llegan.
// - Lo que hoy vive en el .pptx maestro y no es preset (fondo de la lámina, barra del título, lugar de los logos, logo
//   del cliente, línea del pie, número de lámina, texto y lugar de la base, portada y sección) sale SOLO de MAESTROS,
//   una fila por `template_id`. Son propiedades del maestro; la fase 2 las pasa a presets.
//
// Los valores de MAESTROS se tomaron de los PPT reales renderizados el 2026-12-02 (plantilla_16_9.pptx y
// plantilla_acnur_16_9.pptx) y de los perfiles del motor (graficos_metadata.R, `.ACNUR_PPT_COLORS`).

import type { PptStyleProfileMeta } from "../../../api/graficos";

export type LugarLogo = "arriba-der" | "pie-izq" | "pie-der" | "ninguno";
export type ModeloBase = "corto" | "encuestas" | "muestra";
export type LugarBase = "abajo-izq" | "pie-der";
/** Los logos que la maqueta sabe dibujar (frontend/public/logos-estandar). */
export type LogoFormato = "pulso" | "pucp" | "unhcr";
export type GraficoMaqueta = "barras" | "categoricas" | "torta" | "escala" | "sino" | "ranking";

export type AparienciaFormato = {
  /** `profile_id` del formato, o "pulso" para el de la app sin perfil. */
  id: string;
  /** Nombre corto: "Pulso", "ACNUR" o el del formato guardado. */
  nombre: string;
  origen: "app" | "propio";
  /** `template_id` del maestro de PowerPoint. */
  plantilla: string;
  letra: string;
  lamina: {
    fondo: string;
    titulo: { color: string; negrita: boolean; mayus: boolean; barra: string | null };
    logoCasa: LugarLogo;
    logoCliente: { logo: LogoFormato | null; lugar: LugarLogo };
    pieLinea: boolean;
    pagina: boolean;
    base: { modelo: ModeloBase; lugar: LugarBase };
  };
  graf: {
    principal: string;
    secundario: string;
    /** Color de las cifras junto a las barras. */
    cifras: string;
    control: string;
    pista: boolean;
    guias: boolean;
    decimales: 0 | 1;
    categoricas: "barras" | "columnas";
    torta: "torta" | "dona";
    categorias: string[];
    escala: string[];
    sino: [string, string];
  };
  portada: { fondo: string; titulo: string; mayus: boolean; acento: string; logos: "arriba" | "pie" };
  seccion: { estilo: "ilustracion" | "barra"; color: string; acento: string; bandaPie: boolean };
};

type Maestro = Omit<AparienciaFormato, "id" | "nombre" | "origen" | "plantilla">;

/** Casos, base y subtítulo: `texto_suave` del estándar (`.lam_secundario()`, lamina_inicio.R). */
export const TINTA_SECUNDARIA = "#5a6480";

export const PLANTILLA_PULSO = "generic_16_9";
export const PLANTILLA_ACNUR = "acnur_16_9";

/**
 * Propiedades del maestro de cada plantilla de PowerPoint. La fase 2 las pasa a presets; mientras tanto, lo que es
 * preset aquí es sólo el respaldo de lo que todavía no llegó del motor.
 */
export const MAESTROS: Readonly<Record<string, Maestro & { nombre: string }>> = {
  [PLANTILLA_PULSO]: {
    nombre: "Pulso",
    // El maestro y los presets base usan Arial (theme1.xml de plantilla_16_9.pptx).
    letra: "Arial",
    lamina: {
      fondo: "#f2f2f2",
      titulo: { color: "#ca5651", negrita: true, mayus: false, barra: "#081f5c" },
      logoCasa: "arriba-der",
      logoCliente: { logo: null, lugar: "ninguno" },
      pieLinea: false,
      pagina: true,
      base: { modelo: "corto", lugar: "abajo-izq" },
    },
    graf: {
      principal: "#081f5c",
      secundario: "#8a9bb8",
      cifras: "#081f5c",
      control: "#c9d1de",
      pista: true,
      guias: false,
      decimales: 0,
      categoricas: "barras",
      torta: "torta",
      categorias: ["#081f5c", "#ca5651", "#5b7aa6", "#e3a35f"],
      escala: ["#ca5651", "#e8a39f", "#d9dee7", "#8a9bb8", "#081f5c"],
      sino: ["#081f5c", "#ca5651"],
    },
    portada: { fondo: "#f2f2f2", titulo: "#081f5c", mayus: false, acento: "#ca5651", logos: "arriba" },
    seccion: { estilo: "ilustracion", color: "#081f5c", acento: "#ca5651", bandaPie: false },
  },
  [PLANTILLA_ACNUR]: {
    nombre: "ACNUR",
    letra: "Arial",
    lamina: {
      fondo: "#ffffff",
      titulo: { color: "#1a1a1a", negrita: false, mayus: false, barra: null },
      logoCasa: "pie-izq",
      logoCliente: { logo: "unhcr", lugar: "pie-der" },
      pieLinea: true,
      pagina: false,
      base: { modelo: "muestra", lugar: "pie-der" },
    },
    graf: {
      principal: "#0072bc",
      secundario: "#18375f",
      cifras: "#18375f",
      control: "#cbcbcb",
      pista: false,
      guias: true,
      decimales: 1,
      categoricas: "columnas",
      torta: "dona",
      categorias: ["#0072bc", "#8ebae5", "#cbcbcb", "#cccccc"],
      escala: ["#d7dde5", "#cbcbcb", "#8fa0b1", "#00b398", "#0072bc"],
      sino: ["#0072bc", "#cbcbcb"],
    },
    portada: { fondo: "#0072bc", titulo: "#ffffff", mayus: true, acento: "#faeb00", logos: "pie" },
    seccion: { estilo: "barra", color: "#0072bc", acento: "#0072bc", bandaPie: true },
  },
};

/** Nombre corto de los perfiles de la app; uno guardado se nombra con su título. */
const NOMBRE_CORTO: Readonly<Record<string, string>> = {
  acnur_kobo_cruncher_plus: "ACNUR",
  acreditacion_informe: "Acreditación",
};

export const MODELOS_BASE: Readonly<Record<ModeloBase, (n: string) => string>> = {
  corto: (n) => `Base: ${n}`,
  encuestas: (n) => `Base: ${n} encuestas`,
  muestra: (n) => `${n} respuestas de la muestra total (100%)`,
};

type Dict = Record<string, unknown>;
const esRegistro = (v: unknown): v is Dict => !!v && typeof v === "object" && !Array.isArray(v);
const HEX = /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i;
const color = (v: unknown): string | null => (typeof v === "string" && HEX.test(v.trim()) ? v.trim().toLowerCase() : null);
const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);
const texto = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const colores = (v: unknown): string[] => (Array.isArray(v) ? v.map(color).filter((c): c is string => !!c) : []);
const valoresColor = (v: unknown): string[] => (esRegistro(v) ? Object.values(v).map(color).filter((c): c is string => !!c) : []);

/** El `template_id` que declaran las reglas, o "" si no declaran uno. */
export function plantillaDeReglas(scopeRules: unknown): string {
  const global = esRegistro(scopeRules) && esRegistro(scopeRules.global) ? scopeRules.global : {};
  return typeof global.template_id === "string" ? global.template_id : "";
}

/** El `profile_id` que declaran las reglas, o "" si no declaran uno. */
export function perfilDeReglas(scopeRules: unknown): string {
  const global = esRegistro(scopeRules) && esRegistro(scopeRules.global) ? scopeRules.global : {};
  return typeof global.profile_id === "string" ? global.profile_id.trim() : "";
}

export type FuenteFormato = {
  id: string;
  nombre?: string;
  origen: "app" | "propio";
  /** `template_id` del perfil (el backend lo manda aparte); si falta, el de sus reglas. */
  plantilla?: string;
  scopeRules?: Dict;
  presets?: Record<string, Dict>;
  paletas?: Record<string, Record<string, string>>;
  previewColors?: readonly string[];
};

/** La plantilla de PowerPoint de un formato: la declarada o, sin ninguna conocida, la de Pulso. */
function plantillaDe(f: FuenteFormato): string {
  const declarada = f.plantilla || plantillaDeReglas(f.scopeRules);
  if (declarada && MAESTROS[declarada]) return declarada;
  // Un plan viejo con el perfil de ACNUR y sin `template_id` en sus reglas sale igual con el maestro de ACNUR.
  if (!declarada && f.id === "acnur_kobo_cruncher_plus") return PLANTILLA_ACNUR;
  return PLANTILLA_PULSO;
}

/** Arma el formato: el maestro de su plantilla con lo que sus presets y paletas pisan. */
export function aparienciaDeFormato(f: FuenteFormato): AparienciaFormato {
  const plantilla = plantillaDe(f);
  const m = MAESTROS[plantilla];
  const presets = f.presets ?? {};
  const base = esRegistro(presets.base) ? presets.base : {};
  const barras = esRegistro(presets.barras_agrupadas) ? presets.barras_agrupadas : {};
  const torta = esRegistro(presets.pie) ? presets.pie : {};
  const series = esRegistro(barras.colores_series) ? barras.colores_series : {};
  const paletas = f.paletas ?? {};
  const sino = esRegistro(paletas.yesno) ? paletas.yesno : {};
  const si = color(sino["Sí"]) ?? color(sino.Si);
  const no = color(sino.No);
  const escala = valoresColor(paletas.likert);
  const categorias = colores(torta.colores_categorias);
  const principal = color(series.Porcentaje) ?? color(Object.values(series)[0]) ?? colores(f.previewColors)[0] ?? m.graf.principal;
  const decimales = typeof barras.decimales === "number" ? (barras.decimales > 0 ? 1 : 0) : m.graf.decimales;
  const referencia = texto(barras.referencia_barra);
  const pista = referencia === "pista" ? true : referencia === "eje" || barras.pista_barras === "nunca" ? false : m.graf.pista;
  const tipoTorta = texto(torta.tipo_pie);
  const titulo = m.lamina.titulo;
  return {
    id: f.id,
    nombre: f.nombre?.trim() || NOMBRE_CORTO[f.id] || m.nombre,
    origen: f.origen,
    plantilla,
    letra: texto(base.font_family_ppt) ?? texto(base.font_family) ?? m.letra,
    lamina: {
      ...m.lamina,
      titulo: {
        color: color(base.color_titulo_slide) ?? titulo.color,
        negrita: bool(base.bold_titulo_slide) ?? titulo.negrita,
        mayus: bool(base.mayusculas_titulo_slide) ?? titulo.mayus,
        barra: titulo.barra,
      },
    },
    graf: {
      ...m.graf,
      principal,
      cifras: color(barras.color_texto_barras_fuera) ?? m.graf.cifras,
      control: no ?? m.graf.control,
      pista,
      guias: bool(barras.marcas_eje) ?? m.graf.guias,
      decimales,
      torta: tipoTorta === "donut" ? "dona" : tipoTorta === "pie" ? "torta" : m.graf.torta,
      categorias: categorias.length >= 2 ? categorias.slice(0, 4) : m.graf.categorias,
      escala: escala.length >= 3 ? escala.slice(0, 5) : m.graf.escala,
      sino: [si ?? principal, no ?? m.graf.sino[1]],
    },
    portada: {
      ...m.portada,
      titulo: color(base.color_titulo_portada) ?? m.portada.titulo,
      mayus: bool(base.mayusculas_titulo_portada) ?? m.portada.mayus,
      acento: color(base.color_subtitulo_portada) ?? m.portada.acento,
    },
    seccion: { ...m.seccion, color: color(base.color_titulo_seccion) ?? m.seccion.color },
  };
}

/** El formato de un perfil de la app o de uno guardado, con sus propios presets y paletas. */
export function aparienciaDePerfil(perfil: PptStyleProfileMeta, origen: "app" | "propio"): AparienciaFormato {
  const declarada = (perfil as PptStyleProfileMeta & { template_id?: unknown }).template_id;
  const reglas = perfil.scope_rules ?? {};
  return aparienciaDeFormato({
    id: perfilDeReglas(reglas) || perfil.name,
    // Los de la app se nombran corto ("ACNUR"); uno guardado, con el nombre que le dio el analista.
    nombre: origen === "propio" ? perfil.titulo_humano : NOMBRE_CORTO[perfil.name] ?? perfil.titulo_humano,
    origen,
    // Un perfil guardado a partir de ACNUR conserva su plantilla en las reglas; el `template_id` del recetario manda.
    plantilla: plantillaDeReglas(reglas) || (typeof declarada === "string" ? declarada : ""),
    scopeRules: reglas,
    presets: perfil.presets,
    paletas: perfil.paletas,
    previewColors: perfil.preview_colors,
  });
}

/** El formato de Pulso, la app sin perfil. */
export function formatoPulso(): AparienciaFormato {
  return aparienciaDeFormato({ id: "pulso", origen: "app", plantilla: PLANTILLA_PULSO });
}

export type PlanDelFormato = {
  scopeRules: Dict;
  presets: Record<string, Dict>;
  paletas: Record<string, Record<string, string>>;
};

/**
 * El formato vigente del informe: el del perfil aplicado (de la app o guardado), dibujado con los presets y las
 * paletas del PLAN, que son los que el PPT usa. Sin perfil, Pulso con lo que el plan tenga.
 */
export function formatoVigente(
  plan: PlanDelFormato,
  perfilesApp: readonly PptStyleProfileMeta[],
  guardados: readonly PptStyleProfileMeta[],
): AparienciaFormato {
  const id = perfilDeReglas(plan.scopeRules);
  const idDe = (p: PptStyleProfileMeta) => perfilDeReglas(p.scope_rules) || p.name;
  const propio = id ? guardados.find((p) => idDe(p) === id) ?? null : null;
  const deApp = id && !propio ? perfilesApp.find((p) => idDe(p) === id) ?? null : null;
  const perfil = propio ?? deApp;
  const declarada = perfil ? (perfil as PptStyleProfileMeta & { template_id?: unknown }).template_id : undefined;
  return aparienciaDeFormato({
    id: id || "pulso",
    // Un formato guardado que ya no está en la biblioteca sigue aplicado con sus valores copiados (D7): no se nombra
    // como el de su plantilla.
    nombre: propio ? propio.titulo_humano : deApp ? NOMBRE_CORTO[deApp.name] ?? deApp.titulo_humano
      : id.startsWith("lv-") ? "guardado" : undefined,
    origen: propio ? "propio" : "app",
    plantilla: plantillaDeReglas(plan.scopeRules) || (perfil ? plantillaDeReglas(perfil.scope_rules) : "")
      || (typeof declarada === "string" ? declarada : ""),
    scopeRules: plan.scopeRules,
    presets: plan.presets,
    paletas: plan.paletas,
    previewColors: perfil?.preview_colors,
  });
}

/** Cifra de ejemplo con los decimales del formato: "49%" en Pulso, "48.8%" en ACNUR. */
export function porcentaje(v: number, f: Pick<AparienciaFormato, "graf">): string {
  return `${f.graf.decimales ? v.toFixed(1) : Math.round(v)}%`;
}

/** El texto de la base con el modelo del formato. */
export function textoBase(f: Pick<AparienciaFormato, "lamina">, n: string): string {
  return MODELOS_BASE[f.lamina.base.modelo](n);
}

/** Los colores de la tarjeta del formato, sin repetir: gráficos, cifras, títulos, portada y control. */
export function coloresDeTarjeta(f: AparienciaFormato): string[] {
  return [f.graf.principal, f.graf.secundario, f.lamina.titulo.color, f.portada.fondo, f.graf.control]
    .filter((c, i, a) => a.indexOf(c) === i);
}

/** Lo que cada tipo de gráfico lee del formato: si alguna de esas partes difiere de Pulso, el tipo se dibuja distinto. */
const LEE: Readonly<Record<GraficoMaqueta, ReadonlyArray<keyof AparienciaFormato["graf"]>>> = {
  barras: ["guias", "pista", "decimales"],
  sino: ["sino", "guias", "pista", "decimales"],
  categoricas: ["categoricas", "decimales"],
  torta: ["torta", "categorias"],
  escala: ["escala"],
  ranking: ["principal", "cifras", "guias", "decimales"],
};

/** El formato dibuja ese gráfico distinto de como lo dibuja Pulso. */
export function difiereDePulso(f: AparienciaFormato, g: GraficoMaqueta, pulso: AparienciaFormato = formatoPulso()): boolean {
  if (f.graf.principal !== pulso.graf.principal) return true;
  return LEE[g].some((k) => JSON.stringify(f.graf[k]) !== JSON.stringify(pulso.graf[k]));
}

/** El dibujo de la maqueta para un tipo de gráfico del registro, o null si la maqueta no lo sabe dibujar. */
export function graficoDeTipo(tipo: string): { grafico: GraficoMaqueta; dona?: boolean } | null {
  switch (tipo) {
    case "p_barras_agrupadas": return { grafico: "barras" };
    case "p_dicotomica": return { grafico: "sino" };
    case "p_barras_categoricas": return { grafico: "categoricas" };
    case "p_pie": return { grafico: "torta" };
    case "p_donut": return { grafico: "torta", dona: true };
    case "p_barras_apiladas": return { grafico: "escala" };
    // H7 de la re-QA del formato (2026-12-03): el ranking salía como glifo genérico, sin el formato.
    case "p_lollipop": return { grafico: "ranking" };
    default: return null;
  }
}

export type FormaRasgo = "barras" | "columnas" | "torta" | "dona";
export type RasgoFormato =
  | { clave: "forma"; texto: string; forma: FormaRasgo }
  | { clave: "decimales" | "base" | "referencia"; texto: string };

/**
 * Los rasgos que el inspector dibuja para el gráfico de ESA lámina (hallazgo 9): su forma con este formato (barras
 * horizontales, columnas, torta o dona), los decimales, la base y, si el gráfico es de barras horizontales, su referencia
 * (guías o barra de fondo). Un tipo que la maqueta no dibuja, o las escalas, llevan sólo los comunes: decimales y base.
 * `decimalesPropios`: el gráfico fija los suyos, así que los del formato no rigen y no se nombran.
 * La base lleva la n real de la lámina; sin ella, dice dónde va (no se inventa un número).
 */
export function rasgosDeFormato(f: AparienciaFormato, n?: string | null, graficador?: string | null, decimalesPropios = false): RasgoFormato[] {
  const g = f.graf;
  const lugar = f.lamina.base.lugar === "pie-der" ? "Base sobre el pie, a la derecha" : "Base abajo a la izquierda";
  const dibujo = graficador ? graficoDeTipo(graficador) : null;
  const forma: FormaRasgo | null = !dibujo ? null
    : dibujo.grafico === "torta" ? (dibujo.dona || g.torta === "dona" ? "dona" : "torta")
    : dibujo.grafico === "categoricas" ? (g.categoricas === "columnas" ? "columnas" : "barras")
    : dibujo.grafico === "barras" || dibujo.grafico === "sino" ? "barras"
    : null;
  const NOMBRE: Record<FormaRasgo, string> = { barras: "Barras horizontales", columnas: "Columnas", torta: "Pie", dona: "Dona" };
  return [
    ...(forma ? [{ clave: "forma" as const, texto: NOMBRE[forma], forma }] : []),
    ...(decimalesPropios ? [] : [{ clave: "decimales" as const, texto: g.decimales ? "Un decimal" : "Sin decimales" }]),
    { clave: "base", texto: n ? textoBase(f, n) : lugar },
    ...(forma === "barras" ? [{ clave: "referencia" as const, texto: g.guias ? "Guías de 0 a 100" : g.pista ? "Barra de fondo" : "Sin guías" }] : []),
  ];
}

/** Luminancia percibida baja: sobre ese fondo van el texto y los logos en blanco. */
export function esOscuro(hex: string): boolean {
  const limpio = hex.replace("#", "");
  const largo = limpio.length === 3 ? limpio.split("").map((c) => c + c).join("") : limpio;
  const n = parseInt(largo, 16);
  if (!Number.isFinite(n)) return false;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 < 150;
}
