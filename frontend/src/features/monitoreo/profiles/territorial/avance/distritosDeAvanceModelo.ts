import type {
  MonitoreoTerritorialDashboard,
  TerritorialDistrictProgress,
  TerritorialQuotaProgressBlock,
  TerritorialQuotaProgressDistrict,
  TerritorialQuotaProgressItem,
  TerritorialResponseAuditRow,
} from "../../../../../api/client";
import { cuentanDelDistrito } from "./cuentanDelDistrito";
import { rotuloDeCiudad } from "../../../../hojasRuta/mapa/territorio/ciudades";
import { nombreDeDistrito, pctEntero, rotuloDeCelda } from "../rotulos";

/**
 * Avance › Resumen › Distritos (16 nov 2026). Lo que antes armaban las tarjetas
 * de distrito y el bloque de sexo y edad de `TerritorialAdvanceWorkbench`, con
 * los mismos datos y el lenguaje del kit de Resumen: nombres de distrito como se
 * escriben, "Cuentan / meta" sobre `district_progress`, y las cuotas de sexo y
 * edad sobre `route_quota_progress`. Puro.
 */

export type TonoDeDistrito = "completo" | "en-curso" | "sin-avance" | "sin-meta";

export type FilaDeDistrito = {
  /** Ubigeo, o el nombre del motor si el distrito no trae ubigeo. */
  clave: string;
  /** Para abrir el distrito en Recorrido por GPS (`foco=distrito:<ubigeo>`). Vacío si el motor no lo publica. */
  ubigeo: string;
  nombre: string;
  cuentan: number;
  meta: number | null;
  faltan: number | null;
  observacion: number;
  enCorte: number;
  /** "105 %", o "Sin meta". */
  avance: string;
  /** Para la barra: cuentan sobre meta, acotada a 1. */
  proporcion: number;
  tono: TonoDeDistrito;
};

export type SumaDeDistritos = {
  cuentan: number;
  meta: number | null;
  /** Σ max(0, meta − cuentan) por distrito: el excedente de un distrito no compensa a otro (Resumen sí compensa). */
  faltan: number;
  observacion: number;
  enCorte: number;
  avance: string;
};

/** Lo del corte que no cae en ningún distrito de la tabla (`advance` menos la suma de distritos). */
export type SinDistrito = { enCorte: number; cuentan: number };

export type GrupoDeCuota = {
  clave: string;
  rotulo: string;
  meta: number;
  logradas: number;
  faltan: number;
  proporcion: number;
};

export type DistritoConFaltante = {
  clave: string;
  nombre: string;
  meta: number;
  logradas: number;
  faltanSexo: number;
  faltanEdad: number;
};

export type CuotasDeSexoYEdad = {
  meta: number;
  /**
   * Σ `districts[i].validas` de la cuota. El motor arma cada distrito con `ubigeo == u | advance_block_ubigeo == u`,
   * así que un caso cuya respuesta y manzana caen en distritos distintos cuenta en los dos: no es la suma de la tabla.
   */
  logradas: number;
  /** Σ faltante por distrito, sin compensar. */
  faltan: number;
  /** Metas de grupo por distrito cumplidas, sobre todas las metas de grupo por distrito. */
  gruposCerrados: number;
  grupos: number;
  distritos: number;
  cerradas: boolean;
  /** Casos de la cuota cuyo sexo no es Hombre ni Mujer (vacío o un código sin grupo); no entran a ninguna meta de sexo. */
  sinGrupoDeSexo: number;
  sexo: GrupoDeCuota[];
  edad: GrupoDeCuota[];
  /** Sólo los distritos donde falta algún grupo de sexo o edad, de mayor a menor faltante. */
  conFaltante: DistritoConFaltante[];
};

export type GrupoDeDistribucion = { clave: string; rotulo: string; casos: number; proporcion: number };

/** Sin cuotas de sexo y edad: cómo se reparten las encuestas que cuentan para la meta. */
export type DistribucionDeLasQueCuentan = {
  casos: number;
  sexo: GrupoDeDistribucion[];
  edad: GrupoDeDistribucion[];
};

/**
 * Una ciudad del estudio (la provincia, por los 4 primeros dígitos del ubigeo) con el subtotal de sus distritos.
 * Solo se arma cuando el corte trae distritos de más de una provincia (diseño nacional o multiciudad).
 */
export type CiudadDelAvance = {
  /** Código de provincia (4 dígitos), o "" para los distritos sin ubigeo. */
  codigo: string;
  nombre: string;
  filas: FilaDeDistrito[];
  cuentan: number;
  meta: number | null;
  /** Σ lo que falta en cada distrito de la ciudad, sin compensar, como la suma de la tabla. */
  faltan: number | null;
  observacion: number;
  enCorte: number;
  avance: string;
  proporcion: number;
  tono: TonoDeDistrito;
  conAvance: number;
};

export type ModeloDistritos = {
  filas: FilaDeDistrito[];
  /** `null` con una sola provincia: la tabla lista distritos sin agrupar. */
  ciudades: CiudadDelAvance[] | null;
  suma: SumaDeDistritos;
  /** `null` si todo el corte cae en algún distrito, o si el corte no trae el total del avance. */
  sinDistrito: SinDistrito | null;
  conAvance: number;
  /** `null` cuando el estudio no declara cuotas de sexo y edad por distrito. */
  cuotas: CuotasDeSexoYEdad | null;
  distribucion: DistribucionDeLasQueCuentan;
};

function numero(valor: unknown): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor === "string" && valor.trim() !== "") {
    const convertido = Number(valor);
    return Number.isFinite(convertido) ? convertido : null;
  }
  return null;
}

const entero = (valor: unknown) => Math.max(0, Math.round(numero(valor) ?? 0));
const texto = (valor: unknown) => (valor == null ? "" : String(valor).trim());
const normal = (valor: unknown) => texto(valor).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
const proporcion = (parte: number, total: number) => (total > 0 ? Math.min(1, Math.max(0, parte / total)) : 0);

const HOMBRE = new Set(["1", "h", "hom", "hombre", "masculino", "m", "male", "varon"]);
const MUJER = new Set(["2", "mujer", "femenino", "f", "female"]);
export const SIN_GRUPO_DE_SEXO = "Sin grupo de sexo";

/**
 * El rótulo de un grupo. En sexo, los mismos códigos que el motor
 * (`.monitoreo_territorial_quota_sex_label`): "1" y "2" de la plataforma son Hombre y Mujer, vacío es "Sin dato" y
 * cualquier otro código ("3") queda sin grupo. En edad, los tramos como "18 a 29".
 */
export function rotuloDeGrupo(raw: unknown, dimension: "sexo" | "edad" = "sexo"): string {
  if (dimension === "edad") return rotuloDeCelda(raw);
  const valor = normal(raw);
  if (!valor) return "Sin dato";
  if (HOMBRE.has(valor)) return "Hombre";
  if (MUJER.has(valor)) return "Mujer";
  return SIN_GRUPO_DE_SEXO;
}

const esGrupoDeSexo = (rotulo: string) => rotulo === "Hombre" || rotulo === "Mujer";

/** El orden de lectura: Hombre, Mujer; los tramos de edad de menor a mayor; "Sin dato" al final. */
function ordenDeGrupo(rotulo: string, dimension: "sexo" | "edad"): number {
  const clave = normal(rotulo);
  if (clave === "sin dato") return 999;
  if (dimension === "sexo") {
    if (clave === "hombre" || clave === "masculino") return 0;
    if (clave === "mujer" || clave === "femenino") return 1;
    return 5;
  }
  if (clave.startsWith("menos de")) return -1;
  const inicio = rotulo.match(/\d+/);
  return inicio ? Number(inicio[0]) : 998;
}

function ordenar<T extends { rotulo: string }>(grupos: T[], dimension: "sexo" | "edad"): T[] {
  return [...grupos].sort((a, b) => ordenDeGrupo(a.rotulo, dimension) - ordenDeGrupo(b.rotulo, dimension)
    || a.rotulo.localeCompare(b.rotulo, "es-PE", { numeric: true }));
}

export function filasDelCorte(reports: MonitoreoTerritorialDashboard | null | undefined): TerritorialDistrictProgress[] {
  return reports?.advance?.district_progress?.length ? reports.advance.district_progress : reports?.district_progress ?? [];
}

function filaDeDistrito(fila: TerritorialDistrictProgress): FilaDeDistrito {
  const cuentan = cuentanDelDistrito(fila);
  const metaCruda = numero(fila.meta);
  const meta = metaCruda == null ? null : Math.max(0, Math.round(metaCruda));
  const brecha = numero(fila.brecha);
  const faltan = meta == null ? null : Math.max(0, Math.round(brecha ?? meta - cuentan));
  // El avance del motor (`avance_pct`) manda; sin él, el mismo cociente que el motor.
  const avancePct = (cuentan === entero(fila.validas) ? numero(fila.avance_pct) : null) ?? (meta ? (cuentan / meta) * 100 : null);
  const ubigeo = texto(fila.ubigeo);
  return {
    clave: ubigeo || texto(fila.distrito) || "sin-distrito",
    ubigeo,
    nombre: nombreDeDistrito(fila.distrito),
    cuentan,
    meta,
    faltan,
    observacion: entero(fila.revision),
    enCorte: entero(fila.total),
    avance: meta == null || avancePct == null ? "Sin meta" : pctEntero(avancePct, 100),
    proporcion: meta ? proporcion(cuentan, meta) : 0,
    tono: meta == null ? "sin-meta" : (faltan ?? 0) <= 0 ? "completo" : cuentan <= 0 ? "sin-avance" : "en-curso",
  };
}

/* ---------- Cuotas de sexo y edad (`route_quota_progress`) ---------- */

type GrupoCrudo = { rotulo: string; meta: number; logradas: number; faltan: number };

function gruposDe(items: readonly TerritorialQuotaProgressItem[] | undefined, dimension: "sexo" | "edad"): GrupoCrudo[] {
  return (items ?? [])
    .map((item) => {
      const meta = entero(item?.target);
      const logradas = entero(item?.achieved);
      return { rotulo: rotuloDeGrupo(item?.label, dimension), meta, logradas, faltan: Math.max(0, Math.round(numero(item?.missing) ?? meta - logradas)) };
    })
    .filter((grupo) => grupo.meta > 0 || grupo.logradas > 0 || grupo.faltan > 0);
}

function sumarGrupos(grupos: readonly GrupoCrudo[], dimension: "sexo" | "edad"): GrupoDeCuota[] {
  const porRotulo = new Map<string, GrupoCrudo>();
  for (const grupo of grupos) {
    const clave = normal(grupo.rotulo);
    const actual = porRotulo.get(clave);
    if (actual) {
      actual.meta += grupo.meta;
      actual.logradas += grupo.logradas;
      actual.faltan += grupo.faltan;
    } else {
      porRotulo.set(clave, { ...grupo });
    }
  }
  return ordenar([...porRotulo.entries()].map(([clave, grupo]) => ({
    clave: `${dimension}-${clave || "sin-dato"}`,
    ...grupo,
    proporcion: proporcion(grupo.logradas, grupo.meta),
  })), dimension);
}

type DistritoDeCuota = {
  clave: string;
  nombre: string;
  meta: number;
  logradas: number;
  faltan: number;
  faltanSexo: number;
  faltanEdad: number;
  sexo: GrupoCrudo[];
  edad: GrupoCrudo[];
};

function metaDeCuota(explicita: unknown, sexo: readonly GrupoCrudo[], edad: readonly GrupoCrudo[]): number {
  const meta = numero(explicita);
  if (meta != null && meta > 0) return Math.round(meta);
  const deSexo = sexo.reduce((total, grupo) => total + grupo.meta, 0);
  return deSexo > 0 ? deSexo : edad.reduce((total, grupo) => total + grupo.meta, 0);
}

function distritoDeCuota(fila: TerritorialQuotaProgressDistrict): DistritoDeCuota {
  const sexo = gruposDe(fila.sex, "sexo");
  const edad = gruposDe(fila.age, "edad");
  const meta = metaDeCuota(fila.target, sexo, edad);
  const respaldo = sexo.reduce((total, grupo) => total + grupo.logradas, 0) || edad.reduce((total, grupo) => total + grupo.logradas, 0);
  const logradas = Math.max(0, Math.round(numero(fila.validas) ?? respaldo));
  const faltanSexo = Math.max(0, Math.round(numero(fila.sex_missing_total) ?? sexo.reduce((total, grupo) => total + grupo.faltan, 0)));
  const faltanEdad = Math.max(0, Math.round(numero(fila.age_missing_total) ?? edad.reduce((total, grupo) => total + grupo.faltan, 0)));
  return {
    clave: texto(fila.ubigeo) || normal(fila.distrito) || "sin-distrito",
    nombre: nombreDeDistrito(fila.distrito),
    meta,
    logradas,
    faltan: Math.max(0, Math.round(numero(fila.missing_total) ?? meta - logradas)),
    faltanSexo,
    faltanEdad,
    sexo,
    edad,
  };
}

/** Sin `districts` en el corte, los distritos se arman con las manzanas titulares con cuota. */
function distritosDesdeManzanas(manzanas: readonly TerritorialQuotaProgressBlock[]): DistritoDeCuota[] {
  const grupos = new Map<string, TerritorialQuotaProgressBlock[]>();
  for (const manzana of manzanas) {
    if (!manzana?.configured || normal(manzana.tipo_manzana) === "reemplazo") continue;
    const clave = texto(manzana.ubigeo) || normal(manzana.distrito) || "sin-distrito";
    grupos.set(clave, [...(grupos.get(clave) ?? []), manzana]);
  }
  return [...grupos.entries()].map(([clave, filas]) => {
    const sexo = sumarGrupos(filas.flatMap((fila) => gruposDe(fila.sex, "sexo")), "sexo");
    const edad = sumarGrupos(filas.flatMap((fila) => gruposDe(fila.age, "edad")), "edad");
    return {
      clave,
      nombre: nombreDeDistrito(filas[0]?.distrito),
      meta: filas.reduce((total, fila) => total + metaDeCuota(fila.target, gruposDe(fila.sex, "sexo"), gruposDe(fila.age, "edad")), 0),
      logradas: filas.reduce((total, fila) => total + entero(fila.validas), 0),
      faltan: filas.reduce((total, fila) => total + Math.max(0, Math.round(numero(fila.missing_total) ?? entero(fila.target) - entero(fila.validas))), 0),
      faltanSexo: sexo.reduce((total, grupo) => total + grupo.faltan, 0),
      faltanEdad: edad.reduce((total, grupo) => total + grupo.faltan, 0),
      sexo,
      edad,
    };
  });
}

export function cuotasDeSexoYEdad(reports: MonitoreoTerritorialDashboard | null | undefined): CuotasDeSexoYEdad | null {
  const cuota = reports?.route_quota_progress;
  if (!cuota?.configured) return null;
  const todos = cuota.districts?.length ? cuota.districts.map(distritoDeCuota) : distritosDesdeManzanas(cuota.blocks ?? []);
  const activos = todos.filter((fila) => fila.meta > 0 || fila.sexo.length > 0 || fila.edad.length > 0);
  const todosLosSexos = sumarGrupos(activos.flatMap((fila) => fila.sexo), "sexo");
  // Sin dato y los códigos sin grupo no tienen meta: se declaran aparte, no como una barra más.
  const sexo = todosLosSexos.filter((grupo) => esGrupoDeSexo(grupo.rotulo) || grupo.meta > 0);
  // El motor solo publica los grupos con meta: un código sin grupo (el "3") no llega como fila. Por eso se mide por
  // distrito lo que falta entre las logradas y Hombre más Mujer, en los distritos que tienen cuota de sexo.
  const sinGrupoDeSexo = activos.reduce((total, fila) => {
    const conGrupo = fila.sexo.filter((grupo) => esGrupoDeSexo(grupo.rotulo));
    if (!conGrupo.length) return total;
    return total + Math.max(0, fila.logradas - conGrupo.reduce((suma, grupo) => suma + grupo.logradas, 0));
  }, 0);
  const edad = sumarGrupos(activos.flatMap((fila) => fila.edad), "edad");
  const meta = activos.reduce((total, fila) => total + fila.meta, 0);
  if (!(meta > 0) && !sexo.length && !edad.length) return null;
  // Las metas de grupo se fijan por distrito: "3 de 36" cuenta metas por distrito, no las 6 barras agregadas.
  const conMeta = activos.flatMap((fila) => [...fila.sexo, ...fila.edad]).filter((grupo) => grupo.meta > 0);
  const faltan = activos.reduce((total, fila) => total + fila.faltan, 0);
  const gruposCerrados = conMeta.filter((grupo) => grupo.faltan <= 0).length;
  return {
    meta,
    logradas: activos.reduce((total, fila) => total + fila.logradas, 0),
    faltan,
    gruposCerrados,
    grupos: conMeta.length,
    distritos: activos.length,
    cerradas: faltan === 0 && gruposCerrados === conMeta.length,
    sinGrupoDeSexo,
    sexo,
    edad,
    conFaltante: activos
      .filter((fila) => fila.faltanSexo + fila.faltanEdad > 0)
      .sort((a, b) => (b.faltanSexo + b.faltanEdad) - (a.faltanSexo + a.faltanEdad) || a.nombre.localeCompare(b.nombre, "es-PE"))
      .map(({ clave, nombre, meta: metaDelDistrito, logradas, faltanSexo, faltanEdad }) => ({ clave, nombre, meta: metaDelDistrito, logradas, faltanSexo, faltanEdad })),
  };
}

/* ---------- Sin cuotas: sexo y edad de las que cuentan (`response_audit`) ---------- */

/**
 * Si una respuesta cuenta para la meta. Con `advance_valid` booleano manda el motor (es la máscara de
 * `advance.validas`); la regla de respaldo es la que usaba el tablero para cortes sin esa columna.
 */
export function cuentaParaLaMeta(fila: TerritorialResponseAuditRow): boolean {
  if (typeof fila.advance_valid === "boolean") return fila.advance_valid;
  if (fila.advance_status === "validada" || fila.validation_status === "validada") return true;
  return fila.source_effective === true && fila.observation_status !== "no_valida";
}

/** Tramos de edad de la distribución (sin cuota declarada no hay tramos del estudio que usar). */
export function tramoDeEdad(valor: unknown): string {
  const edad = numero(valor);
  if (edad == null) return "Sin dato";
  if (edad < 18) return "Menos de 18";
  if (edad < 25) return "18 a 24";
  if (edad < 35) return "25 a 34";
  if (edad < 45) return "35 a 44";
  if (edad < 55) return "45 a 54";
  if (edad < 65) return "55 a 64";
  return "65 o más";
}

function distribuir(rotulos: readonly string[], dimension: "sexo" | "edad"): GrupoDeDistribucion[] {
  const conteo = new Map<string, number>();
  for (const rotulo of rotulos) conteo.set(rotulo, (conteo.get(rotulo) ?? 0) + 1);
  return ordenar([...conteo.entries()].map(([rotulo, casos]) => ({
    clave: `${dimension}-${normal(rotulo) || "sin-dato"}`,
    rotulo,
    casos,
    proporcion: proporcion(casos, rotulos.length),
  })), dimension);
}

export function distribucionDeLasQueCuentan(reports: MonitoreoTerritorialDashboard | null | undefined): DistribucionDeLasQueCuentan {
  const filas = (reports?.response_audit ?? []).filter(cuentaParaLaMeta);
  return {
    casos: filas.length,
    sexo: distribuir(filas.map((fila) => rotuloDeGrupo(fila.sex, "sexo")), "sexo"),
    edad: distribuir(filas.map((fila) => tramoDeEdad(fila.age)), "edad"),
  };
}

/* ---------- Ciudades (provincia del ubigeo) ---------- */

const provinciaDe = (ubigeo: string) => (/^\d{6}$/.test(ubigeo) ? ubigeo.slice(0, 4) : "");

/**
 * Rótulo de cada ciudad según las manzanas de la ruta (`provincia` de `block_progress` o `route_blocks`): el nombre de
 * la ciudad como en Territorio y en Recorrido, con la provincia entre paréntesis si se llama distinto ("Chimbote
 * (Santa)").
 */
export function nombresDeProvincia(reports: MonitoreoTerritorialDashboard | null | undefined): Map<string, string> {
  const nombres = new Map<string, string>();
  for (const manzana of [...(reports?.block_progress ?? []), ...(reports?.route_blocks ?? [])]) {
    const codigo = provinciaDe(texto(manzana?.ubigeo));
    const nombre = texto(manzana?.provincia);
    if (codigo && nombre && !nombres.has(codigo)) nombres.set(codigo, rotuloDeCiudad(codigo, nombre, true));
  }
  return nombres;
}

/**
 * Agrupa las filas por ciudad, con los atrasados primero: menor avance sobre la meta, y a igual avance la que más
 * le falta. Dentro de cada ciudad los distritos siguen el orden de la tabla. `null` si hay una sola provincia.
 */
export function agruparPorCiudad(filas: readonly FilaDeDistrito[], reports: MonitoreoTerritorialDashboard | null | undefined): CiudadDelAvance[] | null {
  const codigos = new Set(filas.map((fila) => provinciaDe(fila.ubigeo)).filter(Boolean));
  if (codigos.size < 2) return null;
  const nombres = nombresDeProvincia(reports);
  const grupos = new Map<string, FilaDeDistrito[]>();
  for (const fila of filas) {
    const codigo = provinciaDe(fila.ubigeo);
    grupos.set(codigo, [...(grupos.get(codigo) ?? []), fila]);
  }
  return [...grupos.entries()].map(([codigo, filasDeCiudad]): CiudadDelAvance => {
    const conMeta = filasDeCiudad.filter((fila) => fila.meta != null);
    const cuentan = filasDeCiudad.reduce((total, fila) => total + fila.cuentan, 0);
    const meta = conMeta.length ? conMeta.reduce((total, fila) => total + (fila.meta ?? 0), 0) : null;
    const faltan = conMeta.length ? conMeta.reduce((total, fila) => total + (fila.faltan ?? 0), 0) : null;
    return {
      codigo,
      nombre: codigo ? nombres.get(codigo) ?? rotuloDeCiudad(codigo, `Provincia ${codigo}`) : "Sin ubigeo",
      filas: filasDeCiudad,
      cuentan,
      meta,
      faltan,
      observacion: filasDeCiudad.reduce((total, fila) => total + fila.observacion, 0),
      enCorte: filasDeCiudad.reduce((total, fila) => total + fila.enCorte, 0),
      avance: meta ? pctEntero(cuentan, meta) : "Sin meta",
      proporcion: meta ? proporcion(cuentan, meta) : 0,
      tono: meta == null ? "sin-meta" : (faltan ?? 0) <= 0 ? "completo" : cuentan <= 0 ? "sin-avance" : "en-curso",
      conAvance: filasDeCiudad.filter((fila) => fila.cuentan > 0).length,
    };
  }).sort((a, b) => (a.meta == null ? 1 : 0) - (b.meta == null ? 1 : 0)
    || a.proporcion - b.proporcion
    || (b.faltan ?? 0) - (a.faltan ?? 0)
    || a.nombre.localeCompare(b.nombre, "es-PE"));
}

/* ---------- El modelo de la vista ---------- */

export function construirDistritos(reports: MonitoreoTerritorialDashboard | null | undefined): ModeloDistritos {
  const filas = filasDelCorte(reports)
    .map(filaDeDistrito)
    // Primero los que menos avanzan: es donde hay que mirar.
    .sort((a, b) => (a.meta == null ? 1 : 0) - (b.meta == null ? 1 : 0)
      || a.proporcion - b.proporcion
      || (b.faltan ?? 0) - (a.faltan ?? 0)
      || a.nombre.localeCompare(b.nombre, "es-PE"));
  const conMeta = filas.filter((fila) => fila.meta != null);
  const cuentan = filas.reduce((total, fila) => total + fila.cuentan, 0);
  const enCorte = filas.reduce((total, fila) => total + fila.enCorte, 0);
  const totalDelCorte = numero(reports?.advance?.total_respuestas);
  const cuentanDelCorte = numero(reports?.advance?.validas);
  const sinDistrito = totalDelCorte == null || !filas.length ? null : {
    enCorte: Math.max(0, Math.round(totalDelCorte) - enCorte),
    // Sobre las válidas de cada distrito: con cuotas, las que cierran una celda son menos y la resta daría de más.
    cuentan: Math.max(0, Math.round(cuentanDelCorte ?? 0) - filasDelCorte(reports).reduce((total, fila) => total + entero(fila.validas), 0)),
  };
  const meta = conMeta.length ? conMeta.reduce((total, fila) => total + (fila.meta ?? 0), 0) : null;
  return {
    filas,
    ciudades: agruparPorCiudad(filas, reports),
    suma: {
      cuentan,
      meta,
      faltan: conMeta.reduce((total, fila) => total + (fila.faltan ?? 0), 0),
      observacion: filas.reduce((total, fila) => total + fila.observacion, 0),
      enCorte,
      avance: meta ? pctEntero(cuentan, meta) : "Sin meta",
    },
    sinDistrito: sinDistrito && (sinDistrito.enCorte > 0 || sinDistrito.cuentan > 0) ? sinDistrito : null,
    conAvance: filas.filter((fila) => fila.cuentan > 0).length,
    cuotas: cuotasDeSexoYEdad(reports),
    distribucion: distribucionDeLasQueCuentan(reports),
  };
}
