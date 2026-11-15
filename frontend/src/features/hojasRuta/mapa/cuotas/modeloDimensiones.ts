import {
  ESQUEMA_DIMENSIONES,
  codigoDe,
  type AmbitoSede,
  type CaracterCuota,
  type CeldaCuota,
  type DeclaracionCuotas,
  type DimensionCuota,
  type NivelCuota,
  type PartesPorNivel,
  type RepartoDimension,
  type SedeCuota,
  type TipoDimension,
} from "../../../../api/cuotasDimensiones";
import type { HojasRutaIntegratedConfig } from "../../../../api/hojasRuta";

/**
 * Modelo puro del editor de "Dimensiones de cuota" (ADR 0147), en Ajustes del diseño de Hojas de ruta.
 *
 * El borrador guarda las proporciones en porcentaje (lo que se teclea) y la declaración en partes que suman 1
 * (lo que valida R). La validación de aquí repite la de `hojas_ruta_dimensiones_cuota_validar` para no mandar
 * al servidor lo que va a rechazar, y dice la causa con el nombre que ve el usuario.
 */

export type AlcanceProporciones = "global" | "ciudad" | "zona";
export type AlcanceDimension = "todas" | "ciudades" | "zonas";

export type BorradorDimension = {
  clave: string;
  etiqueta: string;
  tipo: TipoDimension;
  reparto: RepartoDimension;
  niveles: NivelCuota[];
  alcanceProporciones: AlcanceProporciones;
  /** Porcentaje por nivel cuando las proporciones son globales. */
  porcentajes: Record<string, number | null>;
  /** Porcentaje por nivel en cada lugar (ciudad o ubigeo), cuando no son globales. */
  porcentajesPor: Record<string, Record<string, number | null>>;
  alcance: AlcanceDimension;
  lugares: string[];
  caracter: CaracterCuota;
};

export type BorradorCuotas = {
  dimensiones: BorradorDimension[];
  filtroEdad: { activo: boolean; min: number | null; max: number | null };
  sedes: SedeCuota[];
  fichas: { activo: boolean; meta: number | null; dimensiones: string[] };
};

export type Lugar = { id: string; nombre: string };
export type ContextoTerritorio = { zonas: readonly Lugar[]; ciudades: readonly Lugar[] };

export type Problema = { donde: string; mensaje: string };

// ---------------------------------------------------------------------------------------------------------
// Rótulos
// ---------------------------------------------------------------------------------------------------------

const minusculaInicial = (t: string) => (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñü]/.test(t) ? t.charAt(0).toLocaleLowerCase("es-PE") + t.slice(1) : t);

/**
 * El rótulo de una celda armado desde el catálogo, en el orden de las dimensiones: "Mujer, cursa". Sin "·"
 * (ADR 0147, consecuencias). Un código que no está en el catálogo se muestra tal cual: el servidor lo avisa.
 */
export function rotuloCelda(celda: CeldaCuota, catalogo: readonly DimensionCuota[]): string {
  const conocidas = catalogo.filter((d) => celda[d.clave] != null);
  const resto = Object.keys(celda).filter((k) => !catalogo.some((d) => d.clave === k));
  const partes = [
    ...conocidas.map((d) => d.niveles.find((n) => n.codigo === celda[d.clave])?.etiqueta || celda[d.clave]),
    ...resto.map((k) => celda[k]),
  ].filter(Boolean);
  return partes.map((p, i) => (i === 0 ? p : minusculaInicial(p))).join(", ") || "Total";
}

/** "por sexo y condición de estudio": las dimensiones en una frase, en minúscula y con "y" antes de la última. */
export function frasePorDimensiones(dims: readonly Pick<DimensionCuota, "etiqueta">[]): string {
  const nombres = dims.map((d) => minusculaInicial(d.etiqueta.trim())).filter(Boolean);
  if (!nombres.length) return "";
  if (nombres.length === 1) return `por ${nombres[0]}`;
  return `por ${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

/** Las dimensiones que rigen alguna unidad, en el orden del catálogo. */
export function dimensionesEnUso(catalogo: readonly DimensionCuota[], claves: Iterable<string>): DimensionCuota[] {
  const usadas = new Set(claves);
  return catalogo.filter((d) => usadas.has(d.clave));
}

/** Clave o código a partir de un nombre: minúsculas, sin tildes, guion bajo. */
export function codigoDesdeNombre(nombre: string): string {
  return nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

const REPARTO_NOMBRE: Record<RepartoDimension, string> = { censo: "según el censo", igual: "en partes iguales", proporciones: "con proporciones declaradas" };

/** Una línea para la navegación de Ajustes: "Sexo y condición de estudio, fichas de 8". */
export function resumenDeclaracion(decl: DeclaracionCuotas): string {
  const nombres = decl.dimensiones.map((d) => d.etiqueta);
  const base = nombres.length === 1 ? nombres[0] : `${nombres.slice(0, -1).join(", ")} y ${minusculaInicial(nombres[nombres.length - 1])}`;
  const m = decl.fichas?.meta_por_celda;
  if (decl.fichas && m) {
    const celdas = decl.fichas.dimensiones.reduce((a, k) => a * (decl.dimensiones.find((d) => d.clave === k)?.niveles.length ?? 1), 1);
    return `${base}, fichas de ${m * celdas}`;
  }
  return base;
}

/** Población (ADR 0147 §3): las categóricas no tienen dato censal y usan el reparto declarado. */
export function avisosSinCenso(decl: DeclaracionCuotas | null | undefined): string[] {
  if (!decl) return [];
  return decl.dimensiones
    .filter((d) => d.tipo === "categorica")
    .map((d) => `${d.etiqueta} no tiene dato censal: se reparte ${d.reparto === "proporciones" ? "con las proporciones declaradas" : "en partes iguales"} entre sus ${d.niveles.length} niveles.`);
}

export const nombreReparto = (r: RepartoDimension) => REPARTO_NOMBRE[r];

// ---------------------------------------------------------------------------------------------------------
// Borrador ⇄ declaración
// ---------------------------------------------------------------------------------------------------------

const aPorcentaje = (p: PartesPorNivel, niveles: readonly NivelCuota[]): Record<string, number | null> =>
  Object.fromEntries(niveles.map((n) => [n.codigo, p[n.codigo] == null ? null : Math.round(p[n.codigo] * 100 * 1000) / 1000]));

const nivelesDeSexo = (): NivelCuota[] => [{ codigo: "hombre", etiqueta: "Hombre" }, { codigo: "mujer", etiqueta: "Mujer" }];

export function borradorDimension(d: DimensionCuota, caracter: CaracterCuota = "meta", ciudades: readonly string[] = []): BorradorDimension {
  const por = d.proporciones_por ?? {};
  const lugaresPor = Object.keys(por);
  const alcanceProporciones: AlcanceProporciones = lugaresPor.length ? (lugaresPor.every((k) => ciudades.includes(k)) ? "ciudad" : "zona") : "global";
  const ap = d.aplica_en ?? {};
  const alcance: AlcanceDimension = ap.ciudades?.length ? "ciudades" : ap.zonas?.length ? "zonas" : "todas";
  return {
    clave: d.clave,
    etiqueta: d.etiqueta,
    tipo: d.tipo,
    reparto: d.reparto,
    niveles: d.tipo === "sexo" ? nivelesDeSexo() : d.niveles.map((n) => ({ ...n })),
    alcanceProporciones,
    porcentajes: aPorcentaje(d.proporciones ?? {}, d.niveles),
    porcentajesPor: Object.fromEntries(lugaresPor.map((k) => [k, aPorcentaje(por[k], d.niveles)])),
    alcance,
    lugares: alcance === "ciudades" ? [...(ap.ciudades ?? [])] : alcance === "zonas" ? [...(ap.zonas ?? [])] : [],
    caracter,
  };
}

/** Lo heredado sexo × rango de edad como punto de partida de la declaración. */
export function declaracionHeredada(config: Pick<HojasRutaIntegratedConfig, "subquota_var" | "age_ranges">): DeclaracionCuotas {
  const dims: DimensionCuota[] = [];
  if (config.subquota_var === "sexo") dims.push({ clave: "sexo", etiqueta: "Sexo", tipo: "sexo", reparto: "censo", niveles: nivelesDeSexo() });
  dims.push({
    clave: "edad",
    etiqueta: "Edad",
    tipo: "rango_edad",
    reparto: "censo",
    niveles: (config.age_ranges ?? []).map((r) => ({ codigo: codigoDe(r.id), etiqueta: r.label, min: r.min, max: r.max ?? null })),
  });
  return { schema: ESQUEMA_DIMENSIONES, dimensiones: dims };
}

export function borradorDesdeDeclaracion(decl: DeclaracionCuotas, caracter: Partial<Record<string, CaracterCuota>> = {}, ciudades: readonly string[] = []): BorradorCuotas {
  return {
    dimensiones: decl.dimensiones.map((d) => borradorDimension(d, caracter[d.clave] ?? "meta", ciudades)),
    filtroEdad: { activo: Boolean(decl.filtro_edad), min: decl.filtro_edad?.min ?? null, max: decl.filtro_edad?.max ?? null },
    sedes: (decl.sedes ?? []).map((s) => structuredClone(s)),
    fichas: { activo: Boolean(decl.fichas), meta: decl.fichas?.meta_por_celda ?? null, dimensiones: [...(decl.fichas?.dimensiones ?? [])] },
  };
}

const aParte = (pct: number | null | undefined) => (pct == null ? Number.NaN : Math.round((pct / 100) * 1e9) / 1e9);

function partesDe(pcts: Record<string, number | null>, niveles: readonly NivelCuota[]): PartesPorNivel {
  return Object.fromEntries(niveles.map((n) => [n.codigo, aParte(pcts[n.codigo])]));
}

export function declaracionDesdeBorrador(b: BorradorCuotas): DeclaracionCuotas {
  const tieneEdad = b.dimensiones.some((d) => d.tipo === "rango_edad");
  const decl: DeclaracionCuotas = {
    schema: ESQUEMA_DIMENSIONES,
    dimensiones: b.dimensiones.map((d) => {
      const out: DimensionCuota = { clave: d.clave, etiqueta: d.etiqueta.trim(), tipo: d.tipo, reparto: d.reparto, niveles: d.niveles.map((n) => ({ ...n, etiqueta: n.etiqueta.trim() })) };
      if (d.reparto === "proporciones") {
        if (d.alcanceProporciones === "global") out.proporciones = partesDe(d.porcentajes, d.niveles);
        else out.proporciones_por = Object.fromEntries(Object.entries(d.porcentajesPor).map(([k, v]) => [k, partesDe(v, d.niveles)]));
      }
      if (d.alcance !== "todas" && d.lugares.length) out.aplica_en = d.alcance === "ciudades" ? { ciudades: [...d.lugares] } : { zonas: [...d.lugares] };
      return out;
    }),
  };
  if (!tieneEdad && b.filtroEdad.activo) decl.filtro_edad = { min: b.filtroEdad.min, max: b.filtroEdad.max };
  if (b.sedes.length) decl.sedes = b.sedes.map((s) => structuredClone(s));
  if (b.fichas.activo) decl.fichas = { meta_por_celda: b.fichas.meta, dimensiones: [...b.fichas.dimensiones] };
  return decl;
}

export function caracterDesdeBorrador(b: BorradorCuotas): Record<string, CaracterCuota> {
  return Object.fromEntries(b.dimensiones.map((d) => [d.clave, d.caracter]));
}

// ---------------------------------------------------------------------------------------------------------
// Ediciones (puras: devuelven un borrador nuevo)
// ---------------------------------------------------------------------------------------------------------

export function nuevaDimension(b: BorradorCuotas, tipo: TipoDimension): BorradorDimension {
  const usadas = new Set(b.dimensiones.map((d) => d.clave));
  // Una categórica nace sin código: lo toma de su nombre al escribirlo (conEtiqueta).
  const base = tipo === "sexo" ? "sexo" : tipo === "rango_edad" ? "edad" : "";
  let clave = base;
  for (let i = 2; base && usadas.has(clave); i++) clave = `${base}_${i}`;
  const niveles: NivelCuota[] =
    tipo === "sexo" ? nivelesDeSexo()
      : tipo === "rango_edad" ? [{ codigo: "r1", etiqueta: "18 a 29", min: 18, max: 29 }, { codigo: "r2", etiqueta: "30 a más", min: 30, max: null }]
      : [{ codigo: "", etiqueta: "" }, { codigo: "", etiqueta: "" }];
  return {
    clave,
    etiqueta: tipo === "sexo" ? "Sexo" : tipo === "rango_edad" ? "Edad" : "",
    tipo,
    reparto: tipo === "categorica" ? "igual" : "censo",
    niveles,
    alcanceProporciones: "global",
    porcentajes: {},
    porcentajesPor: {},
    alcance: "todas",
    lugares: [],
    caracter: "meta",
  };
}

/** Cambiar el nombre arrastra la clave mientras la clave siga siendo la que salió del nombre anterior. */
export function conEtiqueta<T extends { etiqueta: string }>(x: T, etiqueta: string, campo: keyof T & string, actual: string): T {
  const automatica = !actual || actual === codigoDesdeNombre(x.etiqueta);
  return { ...x, etiqueta, ...(automatica ? { [campo]: codigoDesdeNombre(etiqueta) } : {}) };
}

/** Lo mismo para lo que se nombra con `nombre` (sedes y ámbitos). */
export function conNombre<T extends { nombre: string; id: string }>(x: T, nombre: string): T {
  const automatica = !x.id || x.id === codigoDesdeNombre(x.nombre) || /^(sede|area|distritos)(_\d+)?$/.test(x.id);
  return { ...x, nombre, ...(automatica && codigoDesdeNombre(nombre) ? { id: codigoDesdeNombre(nombre) } : {}) };
}

/** Renombrar el código de un nivel arrastra sus porcentajes. */
export function renombrarCodigoNivel(d: BorradorDimension, i: number, codigo: string): BorradorDimension {
  const viejo = d.niveles[i]?.codigo;
  const mover = (r: Record<string, number | null>) => {
    if (!viejo || viejo === codigo || !(viejo in r)) return r;
    const { [viejo]: v, ...resto } = r;
    return { ...resto, [codigo]: v };
  };
  return {
    ...d,
    niveles: d.niveles.map((n, j) => (j === i ? { ...n, codigo } : n)),
    porcentajes: mover(d.porcentajes),
    porcentajesPor: Object.fromEntries(Object.entries(d.porcentajesPor).map(([k, v]) => [k, mover(v)])),
  };
}

export function quitarNivel(d: BorradorDimension, i: number): BorradorDimension {
  const codigo = d.niveles[i]?.codigo;
  const sin = (r: Record<string, number | null>) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== codigo));
  return { ...d, niveles: d.niveles.filter((_, j) => j !== i), porcentajes: sin(d.porcentajes), porcentajesPor: Object.fromEntries(Object.entries(d.porcentajesPor).map(([k, v]) => [k, sin(v)])) };
}

/** Cambiar el alcance de las proporciones arma una fila por lugar con los porcentajes globales como punto de partida. */
export function conAlcanceProporciones(d: BorradorDimension, alcance: AlcanceProporciones, lugares: readonly Lugar[]): BorradorDimension {
  if (alcance === "global") return { ...d, alcanceProporciones: alcance, porcentajesPor: {} };
  return { ...d, alcanceProporciones: alcance, porcentajesPor: Object.fromEntries(lugares.map((l) => [l.id, { ...(d.porcentajesPor[l.id] ?? d.porcentajes) }])) };
}

/** Celdas de una ficha: el producto de los niveles de las dimensiones que van dentro. */
export function celdasDeFicha(b: BorradorCuotas): number {
  return b.fichas.dimensiones.reduce((a, k) => a * (b.dimensiones.find((d) => d.clave === k)?.niveles.length ?? 1), 1);
}

export function nuevaSede(b: BorradorCuotas): SedeCuota {
  const usadas = new Set(b.sedes.map((s) => s.id));
  let id = "sede_1";
  for (let i = 2; usadas.has(id); i++) id = `sede_${i}`;
  return { id, nombre: "", cuota_en: "zona", zonas: [] };
}

export function nuevoAmbito(s: SedeCuota, tipo: AmbitoSede["tipo"]): AmbitoSede {
  const usados = new Set((s.ambitos ?? []).map((a) => a.id));
  const base = tipo === "area" ? "area" : "distritos";
  let id = base;
  for (let i = 2; usados.has(id); i++) id = `${base}_${i}`;
  return tipo === "area"
    ? { id, nombre: "", tipo, estrato: {}, centros_poblados: [], tope_por_punto: null }
    : { id, nombre: "", tipo, estrato: {}, zonas: [...s.zonas] };
}

// ---------------------------------------------------------------------------------------------------------
// Validación (antes de enviar)
// ---------------------------------------------------------------------------------------------------------

export const sumaPorcentajes = (r: Record<string, number | null>, niveles: readonly NivelCuota[]) =>
  Math.round(niveles.reduce((a, n) => a + (r[n.codigo] ?? 0), 0) * 1000) / 1000;

const nombreDe = (d: BorradorDimension, i: number) => (d.etiqueta.trim() ? `"${d.etiqueta.trim()}"` : `La dimensión ${i + 1}`);
const fmtPct = (v: number) => `${String(v)} %`;

function validarPorcentajes(r: Record<string, number | null>, d: BorradorDimension, nombre: string, donde: string, lugar: string): Problema[] {
  const faltan = d.niveles.filter((n) => r[n.codigo] == null || !Number.isFinite(r[n.codigo]));
  if (faltan.length) return [{ donde, mensaje: `Las proporciones de ${nombre}${lugar} no tienen parte para ${faltan.map((n) => n.etiqueta || n.codigo || "un nivel sin nombre").join(", ")}.` }];
  if (d.niveles.some((n) => (r[n.codigo] ?? 0) < 0)) return [{ donde, mensaje: `Las proporciones de ${nombre}${lugar} no pueden ser negativas.` }];
  const suma = sumaPorcentajes(r, d.niveles);
  if (Math.abs(suma - 100) > 0.001) return [{ donde, mensaje: `Las proporciones de ${nombre}${lugar} suman ${fmtPct(suma)}: deben sumar 100 %.` }];
  return [];
}

/**
 * Lo que el servidor rechazaría, con su causa. Una lista vacía habilita "Guardar". `donde` identifica el
 * campo para marcarlo (`dim:<i>`, `dim:<i>:prop`, `sede:<i>`, `fichas`, `filtro`).
 */
export function validarBorrador(b: BorradorCuotas, ctx: ContextoTerritorio): Problema[] {
  const out: Problema[] = [];
  if (!b.dimensiones.length) out.push({ donde: "dims", mensaje: "Declara al menos una dimensión o vuelve a sexo y rango de edad." });
  const nombreLugar = (id: string) => ctx.zonas.find((z) => z.id === id)?.nombre ?? ctx.ciudades.find((c) => c.id === id)?.nombre ?? id;
  b.dimensiones.forEach((d, i) => {
    const donde = `dim:${i}`;
    const nombre = nombreDe(d, i);
    if (!d.etiqueta.trim()) out.push({ donde, mensaje: `La dimensión ${i + 1} necesita un nombre.` });
    if (!d.clave.trim()) out.push({ donde, mensaje: `${nombre} necesita un código.` });
    else if (b.dimensiones.findIndex((x) => x.clave === d.clave) !== i) out.push({ donde, mensaje: `El código "${d.clave}" se repite en dos dimensiones.` });
    if (d.reparto === "censo" && d.tipo === "categorica") out.push({ donde, mensaje: `${nombre} no tiene población censal: el reparto por censo solo existe para sexo y rango de edad.` });
    if (d.niveles.length < 2) out.push({ donde, mensaje: `${nombre} necesita al menos 2 niveles.` });
    const codigos = d.niveles.map((n) => n.codigo.trim());
    if (codigos.some((c) => !c)) out.push({ donde, mensaje: `Cada nivel de ${nombre} necesita un código.` });
    else if (new Set(codigos).size !== codigos.length) out.push({ donde, mensaje: `Los niveles de ${nombre} repiten un código.` });
    if (d.niveles.some((n) => !n.etiqueta.trim())) out.push({ donde, mensaje: `Cada nivel de ${nombre} necesita un nombre.` });
    if (d.tipo === "rango_edad") {
      for (const n of d.niveles) {
        if (n.min == null || (n.max != null && n.max < n.min)) out.push({ donde, mensaje: `El rango "${n.etiqueta || n.codigo}" necesita una edad mínima y una máxima que no sea menor.` });
      }
    }
    if (d.reparto === "proporciones") {
      if (d.alcanceProporciones === "global") out.push(...validarPorcentajes(d.porcentajes, d, nombre, `${donde}:prop`, ""));
      else {
        const lugares = Object.keys(d.porcentajesPor);
        if (!lugares.length) out.push({ donde: `${donde}:prop`, mensaje: `${nombre} se reparte por proporciones y no las declara para ningún lugar.` });
        for (const k of lugares) out.push(...validarPorcentajes(d.porcentajesPor[k], d, nombre, `${donde}:prop`, ` en ${nombreLugar(k)}`));
      }
    }
    if (d.alcance !== "todas" && !d.lugares.length) out.push({ donde, mensaje: `Elige en qué ${d.alcance === "ciudades" ? "ciudades" : "zonas"} rige ${nombre}.` });
  });
  for (const tipo of ["sexo", "rango_edad"] as const) {
    if (b.dimensiones.filter((d) => d.tipo === tipo).length > 1) out.push({ donde: "dims", mensaje: `Solo puede haber una dimensión de ${tipo === "sexo" ? "sexo" : "rango de edad"}.` });
  }
  const fe = b.filtroEdad;
  if (fe.activo && !b.dimensiones.some((d) => d.tipo === "rango_edad") && (fe.min == null || (fe.max != null && fe.max < fe.min))) {
    out.push({ donde: "filtro", mensaje: "El filtro de edad necesita una edad mínima y una máxima que no sea menor." });
  }
  const enSede = new Map<string, string>();
  b.sedes.forEach((s, i) => {
    const donde = `sede:${i}`;
    const nombre = s.nombre.trim() || `La sede ${i + 1}`;
    if (!s.nombre.trim()) out.push({ donde, mensaje: `La sede ${i + 1} necesita un nombre.` });
    if (!s.zonas.length) out.push({ donde, mensaje: `${nombre} no tiene zonas.` });
    for (const z of s.zonas) {
      const otra = enSede.get(z);
      if (otra) out.push({ donde, mensaje: `${nombreLugar(z)} está en ${otra} y en ${nombre}.` });
      else enSede.set(z, nombre);
    }
    const ambitos = s.ambitos ?? [];
    if (ambitos.length && s.cuota_en !== "sede") out.push({ donde, mensaje: `${nombre} declara ámbitos, que solo aplican cuando la cuota va en la sede.` });
    for (const a of ambitos) {
      const na = a.nombre.trim() || a.id;
      if (a.tipo === "area") {
        const cps = a.centros_poblados ?? [];
        const cods = cps.map((c) => c.codigo.trim());
        if (!cps.length || cods.some((c) => !c) || new Set(cods).size !== cods.length) out.push({ donde, mensaje: `El área ${na} necesita su lista de centros poblados, cada uno con un código propio.` });
        if (a.tope_por_punto == null || a.tope_por_punto < 1) out.push({ donde, mensaje: `El área ${na} necesita un tope de encuestas por centro poblado.` });
      } else {
        const fpz = Object.values(a.fichas_por_zona ?? {});
        if (fpz.some((v) => !Number.isInteger(v) || v < 0)) out.push({ donde, mensaje: `Las fichas por distrito de ${na} deben ser números enteros no negativos.` });
      }
    }
  });
  if (b.fichas.activo) {
    if (!b.fichas.dimensiones.length) out.push({ donde: "fichas", mensaje: "Elige qué dimensiones van dentro de la ficha." });
    if (b.fichas.meta == null || b.fichas.meta < 1) out.push({ donde: "fichas", mensaje: "Las fichas necesitan una meta por celda de al menos 1 encuesta." });
  }
  return out;
}

/** ¿El borrador cambió respecto de lo guardado? */
export const mismoBorrador = (a: BorradorCuotas, b: BorradorCuotas) => JSON.stringify(a) === JSON.stringify(b);
