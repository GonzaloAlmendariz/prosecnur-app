// Análisis de indicadores (ADR 0153 §7; prototipo `analisis.js`, capturas 15 a
// 17): cuadrantes, brechas, diferencias entre grupos y distribución. El
// analista elige qué analizar; la app no arma análisis sugeridos.
//
// Toda cifra sale de `POST /api/indicadores/resumen` (la función única del
// motor), pedida aquí con `pedidosDe`. Este módulo solo ordena, resta y
// redacta cifras ya publicadas; una celda que el motor no publica (estado
// "insuf" o "sin") nunca se vuelve un cero: queda fuera con su causa.
// La relación caso a caso entre indicadores (correlación) no la publica el
// motor: esos análisis existen en la galería, sin crearse, con su causa.

import type { CeldaDeIndicador, Indicador, ResumenDeIndicador } from "../../../../api/indicadores";
import { formatoNumero, lista } from "../modeloDeIndicadores";

export type TipoDeAnalisis = "cuadrantes" | "brechas" | "diferencias" | "distribucion" | "resultado" | "relaciones";

export type TipoDisponible = {
  tipo: TipoDeAnalisis;
  nombre: string;
  glifo: string;
  descripcion: string;
  /** Si el motor publica lo que el análisis necesita; si no, la causa. */
  falta: string | null;
};

const FALTA_CORRELACION = "Sin cálculo todavía de la correlación caso a caso entre dos indicadores.";

export const TIPOS_DE_ANALISIS: readonly TipoDisponible[] = [
  { tipo: "cuadrantes", nombre: "Cuadrantes", glifo: "2 x 2", descripcion: "Dos medidas por punto, con cortes y nombres que pone el analista. Los puntos son indicadores o grupos.", falta: null },
  { tipo: "brechas", nombre: "Brechas", glifo: "A y B", descripcion: "Cada indicador entre dos grupos, contra su meta o contra su línea de base, ordenado por la diferencia.", falta: null },
  { tipo: "diferencias", nombre: "Diferencias entre grupos", glifo: "+ / -", descripcion: "Cada grupo frente al total, indicador por indicador, con el color según la distancia.", falta: null },
  { tipo: "resultado", nombre: "Relación con un resultado", glifo: "r, y", descripcion: "Indicadores que se mueven junto con un indicador de resultado, del más al menos relacionado.", falta: FALTA_CORRELACION },
  { tipo: "relaciones", nombre: "Relaciones entre indicadores", glifo: "r", descripcion: "Matriz de correlaciones entre los indicadores que tienen valor por caso.", falta: FALTA_CORRELACION },
  { tipo: "distribucion", nombre: "Distribución", glifo: "P50", descripcion: "Reparto de los casos de un indicador, en total y por grupo.", falta: null },
];

export function tipoDisponible(tipo: TipoDeAnalisis): TipoDisponible {
  return TIPOS_DE_ANALISIS.find((t) => t.tipo === tipo) ?? TIPOS_DE_ANALISIS[0];
}

export type MedidaDeCuadrante = "valor" | "dispersion" | "brecha_meta" | "diferencia_grupos";

export const MEDIDAS_DE_CUADRANTE: readonly { valor: MedidaDeCuadrante; nombre: string; corto: string }[] = [
  { valor: "valor", nombre: "Valor", corto: "valor" },
  { valor: "dispersion", nombre: "Dispersión entre casos", corto: "dispersión" },
  { valor: "brecha_meta", nombre: "Brecha a la meta", corto: "brecha a la meta" },
  { valor: "diferencia_grupos", nombre: "Diferencia entre grupos", corto: "diferencia entre grupos" },
];

export type CorteDeEje = { modo: "mediana" | "fijo"; valor: string };

export type AnalisisCuadrantes = {
  id: string; nombre: string; tipo: "cuadrantes";
  puntos: "indicadores" | "grupos";
  indicadores: string[];
  ejeX: MedidaDeCuadrante;
  ejeY: MedidaDeCuadrante;
  /** Variable de los grupos: la de los puntos o la de la diferencia entre grupos. */
  corte: string | null;
  indicadorX: string | null;
  indicadorY: string | null;
  corteX: CorteDeEje;
  corteY: CorteDeEje;
  /** Nombres que pone el analista, en el orden arriba izquierda, arriba derecha, abajo izquierda, abajo derecha. */
  nombres: [string, string, string, string];
};

export type AnalisisBrechas = {
  id: string; nombre: string; tipo: "brechas";
  contra: "grupos" | "meta" | "linea_base";
  corte: string | null;
  grupoA: string | null;
  grupoB: string | null;
  indicadores: string[];
  umbral: string;
};

export type AnalisisDiferencias = {
  id: string; nombre: string; tipo: "diferencias";
  corte: string | null;
  indicadores: string[];
  mostrar: "valor" | "diferencia";
};

export type AnalisisDistribucion = {
  id: string; nombre: string; tipo: "distribucion";
  indicador: string | null;
  corte: string | null;
};

export type Analisis = AnalisisCuadrantes | AnalisisBrechas | AnalisisDiferencias | AnalisisDistribucion;
export type TipoCreable = Analisis["tipo"];

const NOMBRE_NUEVO: Readonly<Record<TipoCreable, string>> = {
  cuadrantes: "Cuadrantes nuevos",
  brechas: "Brechas nuevas",
  diferencias: "Diferencias nuevas",
  distribucion: "Distribución nueva",
};

function idLibre(usados: readonly string[]): string {
  let n = 1;
  while (usados.includes(`analisis_${n}`)) n += 1;
  return `analisis_${n}`;
}

/**
 * Un análisis nuevo del tipo, vacío: el analista elige los indicadores, los
 * grupos y los cortes. `ocupados` son los ids guardados que la pantalla no
 * muestra: el nuevo no puede repetirlos.
 */
export function analisisNuevo(tipo: TipoCreable, existentes: readonly Analisis[], corteInicial: string | null, ocupados: readonly string[] = []): Analisis {
  const id = idLibre([...existentes.map((a) => a.id), ...ocupados]);
  const usados = new Set(existentes.map((a) => a.nombre.toLocaleLowerCase("es-PE")));
  let nombre = NOMBRE_NUEVO[tipo];
  for (let k = 2; usados.has(nombre.toLocaleLowerCase("es-PE")); k += 1) nombre = `${NOMBRE_NUEVO[tipo]} ${k}`;
  switch (tipo) {
    case "cuadrantes":
      return {
        id, nombre, tipo, puntos: "indicadores", indicadores: [], ejeX: "valor", ejeY: "dispersion", corte: corteInicial,
        indicadorX: null, indicadorY: null, corteX: { modo: "mediana", valor: "" }, corteY: { modo: "mediana", valor: "" },
        nombres: ["", "", "", ""],
      };
    case "brechas":
      return { id, nombre, tipo, contra: "grupos", corte: corteInicial, grupoA: null, grupoB: null, indicadores: [], umbral: "10" };
    case "diferencias":
      return { id, nombre, tipo, corte: corteInicial, indicadores: [], mostrar: "valor" };
    case "distribucion":
      return { id, nombre, tipo, indicador: null, corte: corteInicial };
  }
}

const TIPOS_CREABLES: readonly TipoCreable[] = ["cuadrantes", "brechas", "diferencias", "distribucion"];

function corteDeEje(v: unknown, defecto: CorteDeEje): CorteDeEje {
  if (!v || typeof v !== "object") return defecto;
  const r = v as Record<string, unknown>;
  return { modo: r.modo === "fijo" ? "fijo" : "mediana", valor: typeof r.valor === "string" ? r.valor : "" };
}

/**
 * Un análisis guardado en el documento, de vuelta como análisis. Cada campo se
 * toma si tiene la forma esperada; si no, queda el valor de un análisis nuevo
 * del mismo tipo. Un tipo que la pantalla no calcula todavía se descarta aquí.
 */
export function normalizarAnalisis(raw: Readonly<Record<string, unknown>>): Analisis | null {
  const tipo = TIPOS_CREABLES.find((t) => t === raw.tipo);
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  const nombre = typeof raw.nombre === "string" ? raw.nombre.trim() : "";
  if (!tipo || !id || !nombre) return null;
  const plantilla: Record<string, unknown> = { ...analisisNuevo(tipo, [], null), id, nombre };
  for (const [clave, defecto] of Object.entries(plantilla)) {
    if (clave === "id" || clave === "nombre" || clave === "tipo" || !(clave in raw)) continue;
    const v = raw[clave];
    if (clave === "corteX" || clave === "corteY") plantilla[clave] = corteDeEje(v, defecto as CorteDeEje);
    else if (clave === "nombres") {
      const n = Array.isArray(v) ? v : [];
      plantilla[clave] = [0, 1, 2, 3].map((k) => (typeof n[k] === "string" ? n[k] : ""));
    } else if (Array.isArray(defecto)) plantilla[clave] = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : defecto;
    else if (defecto === null) plantilla[clave] = typeof v === "string" && v !== "" ? v : null;
    else if (typeof defecto === "string") {
      const ok = typeof v === "string";
      // Los campos de opciones cerradas solo aceptan sus valores.
      const opciones: Readonly<Record<string, readonly string[]>> = {
        puntos: ["indicadores", "grupos"],
        ejeX: MEDIDAS_DE_CUADRANTE.map((m) => m.valor),
        ejeY: MEDIDAS_DE_CUADRANTE.map((m) => m.valor),
        contra: ["grupos", "meta", "linea_base"],
        mostrar: ["valor", "diferencia"],
      };
      const permitidos = opciones[clave];
      plantilla[clave] = ok && (!permitidos || permitidos.includes(v)) ? v : defecto;
    }
  }
  return plantilla as Analisis;
}

/** Los análisis del documento, en su orden; los que no se pueden leer no se muestran. */
export function analisisDelDocumento(crudos: readonly Readonly<Record<string, unknown>>[]): Analisis[] {
  return crudos.map(normalizarAnalisis).filter((a): a is Analisis => a !== null);
}

/** Duplicar: la misma configuración con otro id y ", copia" en el nombre. */
export function analisisDuplicado(a: Analisis, existentes: readonly Analisis[], ocupados: readonly string[] = []): Analisis {
  return { ...a, id: idLibre([...existentes.map((x) => x.id), ...ocupados]), nombre: `${a.nombre}, copia` } as Analisis;
}

// ---------------------------------------------------------------------------
// Qué se le pide al motor
// ---------------------------------------------------------------------------

/** Un pedido de cifra: el indicador (su id, o el indicador como objeto con otro resumen) y, si va, la variable de los grupos. */
export type PedidoDeCifra = { indicador: string | Record<string, unknown>; cruce: string | null; distribucion: boolean };

export function claveDePedido(p: PedidoDeCifra): string {
  return JSON.stringify([typeof p.indicador === "string" ? p.indicador : p.indicador, p.cruce, p.distribucion]);
}

/** Los tipos con valor numérico por caso: los únicos con distribución que dibujar. */
export function admiteDistribucion(ind: Indicador): boolean {
  if (ind.tipo === "razon") return ind.razon === "por_caso";
  return ["promedio", "puntaje", "suma", "compuesto", "formula"].includes(ind.tipo);
}

/** El indicador como objeto, con otro resumen: la misma función del motor, sin escribir (vista previa). */
export function conResumen(ind: Indicador, resumen: "promedio" | "mediana"): Record<string, unknown> {
  return { ...ind.crudo, resumen };
}

export function pedidosDe(a: Analisis, porId: ReadonlyMap<string, Indicador>): PedidoDeCifra[] {
  const out: PedidoDeCifra[] = [];
  const total = (id: string) => out.push({ indicador: id, cruce: null, distribucion: false });
  const porGrupo = (id: string, corte: string | null) => { if (corte) out.push({ indicador: id, cruce: corte, distribucion: false }); };
  switch (a.tipo) {
    case "cuadrantes":
      if (a.puntos === "grupos") {
        for (const id of [a.indicadorX, a.indicadorY]) if (id) porGrupo(id, a.corte);
      } else {
        for (const id of a.indicadores) {
          total(id);
          if (a.ejeX === "diferencia_grupos" || a.ejeY === "diferencia_grupos") porGrupo(id, a.corte);
        }
      }
      break;
    case "brechas":
      for (const id of a.indicadores) (a.contra === "grupos" ? porGrupo(id, a.corte) : total(id));
      break;
    case "diferencias":
      for (const id of a.indicadores) porGrupo(id, a.corte);
      break;
    case "distribucion": {
      const ind = a.indicador ? porId.get(a.indicador) : undefined;
      if (!ind || !admiteDistribucion(ind)) break;
      out.push({ indicador: conResumen(ind, "promedio"), cruce: a.corte, distribucion: true });
      out.push({ indicador: conResumen(ind, "mediana"), cruce: a.corte, distribucion: false });
      break;
    }
  }
  const vistos = new Set<string>();
  return out.filter((p) => {
    const k = claveDePedido(p);
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

// ---------------------------------------------------------------------------
// Cifras
// ---------------------------------------------------------------------------

/** El valor de una celda solo si el motor lo publica; si no, `null` (nunca un cero). */
export function valorPublicado(c: CeldaDeIndicador | null | undefined): number | null {
  return c && c.estado === "ok" && c.valor !== null && Number.isFinite(c.valor) ? c.valor : null;
}

export type BuscarCifra = (p: PedidoDeCifra) => ResumenDeIndicador | null;

export type GrupoDeCorte = { codigo: string; etiqueta: string };

function celdaDeGrupo(r: ResumenDeIndicador | null, codigo: string): CeldaDeIndicador | null {
  return r?.grupos.find((g) => g.columna === codigo) ?? null;
}

/** La mediana de cifras ya publicadas (un ordenamiento): el corte por defecto de los cuadrantes. */
export function mediana(valores: readonly number[]): number | null {
  if (!valores.length) return null;
  const o = [...valores].sort((a, b) => a - b);
  const n = o.length;
  return n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2;
}

export function medidaDeIndicador(
  medida: MedidaDeCuadrante,
  ind: Indicador,
  total: ResumenDeIndicador | null,
  porGrupo: ResumenDeIndicador | null,
): number | null {
  const v = valorPublicado(total?.total);
  switch (medida) {
    case "valor":
      return v;
    case "dispersion":
      return v === null ? null : total?.total.desviacion ?? null;
    case "brecha_meta":
      return v !== null && ind.lectura?.tipo === "meta" ? v - ind.lectura.meta : null;
    case "diferencia_grupos": {
      const vs = (porGrupo?.grupos ?? []).map(valorPublicado).filter((x): x is number => x !== null);
      return vs.length > 1 ? Math.max(...vs) - Math.min(...vs) : null;
    }
  }
}

export type Punto = { clave: string; nombre: string; x: number; y: number; cuadrante: 0 | 1 | 2 | 3 };

export type ResultadoCuadrantes = {
  puntos: Punto[];
  /** Puntos elegidos que no tienen alguna de las dos medidas publicadas. */
  fuera: string[];
  corteX: number | null;
  corteY: number | null;
  nombres: [string, string, string, string];
  ejeX: string;
  ejeY: string;
};

function nombreDeMedida(m: MedidaDeCuadrante): { nombre: string; corto: string } {
  return MEDIDAS_DE_CUADRANTE.find((x) => x.valor === m) ?? MEDIDAS_DE_CUADRANTE[0];
}

function minuscula(t: string): string {
  return t ? t.charAt(0).toLocaleLowerCase("es-PE") + t.slice(1) : t;
}

export function cuadrantes(
  a: AnalisisCuadrantes,
  porId: ReadonlyMap<string, Indicador>,
  grupos: readonly GrupoDeCorte[],
  cifra: BuscarCifra,
): ResultadoCuadrantes {
  const candidatos: { clave: string; nombre: string; x: number | null; y: number | null }[] = [];
  let ejeX: string;
  let ejeY: string;
  let cortoX: string;
  let cortoY: string;
  if (a.puntos === "grupos") {
    const ix = a.indicadorX ? porId.get(a.indicadorX) : undefined;
    const iy = a.indicadorY ? porId.get(a.indicadorY) : undefined;
    ejeX = ix?.nombre ?? "Sin indicador";
    ejeY = iy?.nombre ?? "Sin indicador";
    cortoX = minuscula(ix?.nombreCorto || ix?.nombre || "valor");
    cortoY = minuscula(iy?.nombreCorto || iy?.nombre || "valor");
    if (ix && iy && a.corte) {
      const rx = cifra({ indicador: ix.id, cruce: a.corte, distribucion: false });
      const ry = cifra({ indicador: iy.id, cruce: a.corte, distribucion: false });
      for (const g of grupos) {
        candidatos.push({ clave: g.codigo, nombre: g.etiqueta, x: valorPublicado(celdaDeGrupo(rx, g.codigo)), y: valorPublicado(celdaDeGrupo(ry, g.codigo)) });
      }
    }
  } else {
    const mx = nombreDeMedida(a.ejeX);
    const my = nombreDeMedida(a.ejeY);
    ejeX = mx.nombre;
    ejeY = my.nombre;
    cortoX = mx.corto;
    cortoY = my.corto;
    for (const id of a.indicadores) {
      const ind = porId.get(id);
      if (!ind) continue;
      const total = cifra({ indicador: id, cruce: null, distribucion: false });
      const grupo = a.corte ? cifra({ indicador: id, cruce: a.corte, distribucion: false }) : null;
      candidatos.push({ clave: id, nombre: ind.nombre, x: medidaDeIndicador(a.ejeX, ind, total, grupo), y: medidaDeIndicador(a.ejeY, ind, total, grupo) });
    }
  }
  const ok = candidatos.filter((p): p is { clave: string; nombre: string; x: number; y: number } => p.x !== null && p.y !== null);
  const fijo = (c: CorteDeEje) => {
    const t = c.valor.trim().replace(",", ".");
    const n = t ? Number(t) : Number.NaN;
    return Number.isFinite(n) ? n : null;
  };
  const corteX = a.corteX.modo === "fijo" ? fijo(a.corteX) : mediana(ok.map((p) => p.x));
  const corteY = a.corteY.modo === "fijo" ? fijo(a.corteY) : mediana(ok.map((p) => p.y));
  const porDefecto: [string, string, string, string] = [
    `Menor ${cortoX}, mayor ${cortoY}`,
    `Mayor ${cortoX}, mayor ${cortoY}`,
    `Menor ${cortoX}, menor ${cortoY}`,
    `Mayor ${cortoX}, menor ${cortoY}`,
  ];
  const nombres = porDefecto.map((n, k) => a.nombres[k]?.trim() || n) as [string, string, string, string];
  const puntos: Punto[] = corteX === null || corteY === null ? [] : ok.map((p) => ({
    ...p,
    cuadrante: ((p.x >= corteX ? 1 : 0) + (p.y >= corteY ? 0 : 2)) as 0 | 1 | 2 | 3,
  }));
  return { puntos, fuera: candidatos.filter((p) => p.x === null || p.y === null).map((p) => p.nombre), corteX, corteY, nombres, ejeX, ejeY };
}

export type FilaDeBrecha = {
  ind: Indicador;
  a: number | null;
  b: number | null;
  /** b menos a; `null` si falta alguna de las dos cifras. */
  diferencia: number | null;
  alta: boolean;
  celdaA: CeldaDeIndicador | null;
  celdaB: CeldaDeIndicador | null;
};

export type ResultadoBrechas = { filas: FilaDeBrecha[]; rotuloA: string; rotuloB: string; sinReferencia: string[] };

export function brechas(
  a: AnalisisBrechas,
  porId: ReadonlyMap<string, Indicador>,
  grupos: readonly GrupoDeCorte[],
  cifra: BuscarCifra,
): ResultadoBrechas {
  const umbral = Number(a.umbral.replace(",", ".")) || 0;
  const filas: FilaDeBrecha[] = [];
  const sinReferencia: string[] = [];
  let rotuloA: string;
  let rotuloB: string;
  if (a.contra === "grupos") {
    rotuloA = grupos.find((g) => g.codigo === a.grupoA)?.etiqueta ?? "Grupo A";
    rotuloB = grupos.find((g) => g.codigo === a.grupoB)?.etiqueta ?? "Grupo B";
    for (const id of a.indicadores) {
      const ind = porId.get(id);
      if (!ind || !a.corte || !a.grupoA || !a.grupoB) continue;
      const r = cifra({ indicador: id, cruce: a.corte, distribucion: false });
      const celdaA = celdaDeGrupo(r, a.grupoA);
      const celdaB = celdaDeGrupo(r, a.grupoB);
      filas.push({ ind, a: valorPublicado(celdaA), b: valorPublicado(celdaB), diferencia: null, alta: false, celdaA, celdaB });
    }
  } else {
    rotuloA = a.contra === "meta" ? "Meta" : "Línea de base";
    rotuloB = "Valor";
    for (const id of a.indicadores) {
      const ind = porId.get(id);
      if (!ind) continue;
      if (ind.lectura?.tipo !== "meta") {
        sinReferencia.push(ind.nombre);
        continue;
      }
      const r = cifra({ indicador: id, cruce: null, distribucion: false });
      const ref = a.contra === "meta" ? ind.lectura.meta : ind.lectura.linea_base;
      filas.push({ ind, a: ref, b: valorPublicado(r?.total), diferencia: null, alta: false, celdaA: null, celdaB: r?.total ?? null });
    }
  }
  for (const f of filas) {
    f.diferencia = f.a !== null && f.b !== null ? f.b - f.a : null;
    f.alta = f.diferencia !== null && Math.abs(f.diferencia) >= umbral;
  }
  // De la mayor diferencia a la menor; sin diferencia, al final.
  filas.sort((p, q) => (q.diferencia === null ? -1 : Math.abs(q.diferencia)) - (p.diferencia === null ? -1 : Math.abs(p.diferencia)));
  return { filas, rotuloA, rotuloB, sinReferencia };
}

export type CeldaDeDiferencia = { grupo: GrupoDeCorte; celda: CeldaDeIndicador | null; diferencia: number | null };
export type FilaDeDiferencias = { ind: Indicador; total: CeldaDeIndicador | null; celdas: CeldaDeDiferencia[]; mayor: number };

export function diferencias(
  a: AnalisisDiferencias,
  porId: ReadonlyMap<string, Indicador>,
  grupos: readonly GrupoDeCorte[],
  cifra: BuscarCifra,
): FilaDeDiferencias[] {
  if (!a.corte) return [];
  return a.indicadores.flatMap((id) => {
    const ind = porId.get(id);
    if (!ind) return [];
    const r = cifra({ indicador: id, cruce: a.corte, distribucion: false });
    const t = valorPublicado(r?.total);
    const celdas = grupos.map((g) => {
      const celda = celdaDeGrupo(r, g.codigo);
      const v = valorPublicado(celda);
      return { grupo: g, celda, diferencia: v !== null && t !== null ? v - t : null };
    });
    return [{ ind, total: r?.total ?? null, celdas, mayor: Math.max(0, ...celdas.map((c) => Math.abs(c.diferencia ?? 0))) }];
  });
}

export type FilaDeDistribucion = {
  clave: string;
  nombre: string;
  /** Casos con valor, si el motor lo publica (desde 5). */
  n: number | null;
  media: number | null;
  mediana: number | null;
  desviacion: number | null;
  /** Cuartiles ponderados, mínimo y máximo del valor por caso; solo en una celda publicada. */
  p25: number | null;
  p75: number | null;
  minimo: number | null;
  maximo: number | null;
  estado: CeldaDeIndicador["estado"];
};

/** Un dato de la celda solo si la celda se publica: con base insuficiente no se muestra ninguno. */
function datoPublicado(c: CeldaDeIndicador | null, v: number | null | undefined): number | null {
  return valorPublicado(c) === null || v === null || v === undefined || !Number.isFinite(v) ? null : v;
}

export function distribucionPorGrupo(
  a: AnalisisDistribucion,
  porId: ReadonlyMap<string, Indicador>,
  grupos: readonly GrupoDeCorte[],
  cifra: BuscarCifra,
): { filas: FilaDeDistribucion[]; resumen: ResumenDeIndicador | null } {
  const ind = a.indicador ? porId.get(a.indicador) : undefined;
  if (!ind || !admiteDistribucion(ind)) return { filas: [], resumen: null };
  const rp = cifra({ indicador: conResumen(ind, "promedio"), cruce: a.corte, distribucion: true });
  const rm = cifra({ indicador: conResumen(ind, "mediana"), cruce: a.corte, distribucion: false });
  const fila = (clave: string, nombre: string, p: CeldaDeIndicador | null, m: CeldaDeIndicador | null): FilaDeDistribucion => ({
    clave, nombre, n: p?.n ?? null, media: valorPublicado(p), mediana: valorPublicado(m),
    desviacion: datoPublicado(p, p?.desviacion), p25: datoPublicado(p, p?.p25), p75: datoPublicado(p, p?.p75),
    minimo: datoPublicado(p, p?.minimo), maximo: datoPublicado(p, p?.maximo), estado: p?.estado ?? "sin",
  });
  const filas = [fila("__total__", "Total", rp?.total ?? null, rm?.total ?? null)];
  if (a.corte) for (const g of grupos) filas.push(fila(g.codigo, g.etiqueta, celdaDeGrupo(rp, g.codigo), celdaDeGrupo(rm, g.codigo)));
  return { filas, resumen: rp };
}

// ---------------------------------------------------------------------------
// Resumen en palabras: dice dónde está lo más alto de lo que el análisis mide; no interpreta.
// ---------------------------------------------------------------------------

function conSigno(v: number, d: number): string {
  const t = formatoNumero(v, d);
  return v > 0 ? `+${t}` : t;
}

function decimales(ind: Indicador): number {
  return ind.decimales ?? 1;
}

export function resumenDeCuadrantes(r: ResultadoCuadrantes): string[] {
  return ([1, 0, 3, 2] as const).flatMap((k) => {
    const ps = r.puntos.filter((p) => p.cuadrante === k);
    return ps.length ? [`${r.nombres[k]}: ${lista(ps.map((p) => p.nombre))}.`] : [];
  });
}

export function resumenDeBrechas(r: ResultadoBrechas, umbral: string): string[] {
  const con = r.filas.filter((f) => f.diferencia !== null);
  if (!con.length) return [];
  const top = con[0];
  const unidad = top.ind.unidad === "%" ? " puntos porcentuales" : top.ind.unidad ? ` ${top.ind.unidad}` : "";
  const u = Number(umbral.replace(",", ".")) || 0;
  const altas = con.filter((f) => f.alta).length;
  return [
    `La mayor diferencia está en ${minuscula(top.ind.nombre)}: ${conSigno(top.diferencia ?? 0, decimales(top.ind))}${unidad} (${minuscula(r.rotuloB)} menos ${minuscula(r.rotuloA)}).`,
    `${formatoNumero(altas, 0)} de ${formatoNumero(con.length, 0)} ${con.length === 1 ? "indicador llega" : "indicadores llegan"} al umbral de ${formatoNumero(u, 1)}.`,
  ];
}

export function resumenDeDiferencias(filas: readonly FilaDeDiferencias[]): string[] {
  return filas.slice(0, 3).flatMap((f) => {
    const c = f.celdas.filter((x) => x.diferencia !== null).sort((p, q) => Math.abs(q.diferencia ?? 0) - Math.abs(p.diferencia ?? 0))[0];
    return c && c.diferencia !== null ? [`${f.ind.nombre}: ${c.grupo.etiqueta} es el grupo más alejado del total (${conSigno(c.diferencia, decimales(f.ind))}).`] : [];
  });
}

export function resumenDeDistribucion(ind: Indicador, filas: readonly FilaDeDistribucion[]): string[] {
  const t = filas[0];
  if (!t || t.estado !== "ok" || t.media === null || t.n === null) return [];
  const d = decimales(ind);
  const frases: string[] = [];
  if (t.p25 !== null && t.p75 !== null) {
    const u = ind.unidad && ind.unidad !== "%" ? ` ${ind.unidad}` : "";
    frases.push(`La mitad central de los casos está entre ${formatoNumero(t.p25, d)} y ${formatoNumero(t.p75, d)}${u}.`);
  }
  const partes = [`Media ${formatoNumero(t.media, d)}`];
  if (t.mediana !== null) partes.push(`mediana ${formatoNumero(t.mediana, d)}`);
  if (t.desviacion !== null) partes.push(`desviación ${formatoNumero(t.desviacion, d)}`);
  frases.push(`${lista(partes)}, con ${formatoNumero(t.n, 0)} casos.`);
  return frases;
}

/** Los grupos de una variable de corte, con la etiqueta de cada opción, en el orden del instrumento. */
export function gruposDeCorte(variable: string | null, etiquetas: Readonly<Record<string, { opciones: Readonly<Record<string, string>> }>>): GrupoDeCorte[] {
  if (!variable) return [];
  return Object.entries(etiquetas[variable]?.opciones ?? {}).map(([codigo, etiqueta]) => ({ codigo, etiqueta }));
}

/** Indicadores que entran a cuadrantes, brechas y diferencias: los que dan una cifra (la clasificación da un reparto). */
export function conCifraUnica(inds: readonly Indicador[]): Indicador[] {
  return inds.filter((i) => i.tipo !== "clasificacion");
}
