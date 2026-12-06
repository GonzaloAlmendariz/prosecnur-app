// indicadores.ts — cliente de los indicadores por base (ADR 0153; `api/R/router_indicadores.R`).
//
//   GET  /api/indicadores?base=           documento de la base con su revisión; la primera vez migra
//                                         Dimensiones y las calculadas, y lo informa en `migracion`
//   POST /api/indicadores/resumen         {base, indicador, grupo?, cruce?, distribucion?}: la cifra por
//                                         celda; `indicador` es un id o un borrador (vista previa: no escribe)
//   GET  /api/indicadores/usos?base=&id=  quién usa un indicador
//
//   PUT  /api/indicadores                 {base, documento, expected_revision}: reemplaza el contenido
//                                         de la base; 409 E_INDICADORES_REVISION con una revisión vieja
//
// Cada indicador y cada dimensión conserva lo que llegó (`crudo`): el PUT
// reemplaza la base entera y un campo que el normalizador no lee (la cifra
// anterior de la migración, su origen) tiene que volver tal cual.
//
// R serializa una lista de un elemento como escalar y un vector de largo uno sin
// desempacar; los normalizadores aceptan las dos formas y nunca inventan una cifra:
// lo que no llega como número queda en `null`. No se reexporta desde `client.ts`.

import { ApiError, apiFetch, handle, headers } from "./core";
import { escalar, lista, numeroONulo, registro, texto } from "./normalizarR";

export const TIPOS_INDICADOR = [
  "porcentaje",
  "neto",
  "promedio",
  "puntaje",
  "suma",
  "razon",
  "clasificacion",
  "compuesto",
  "formula",
] as const;
export type TipoIndicador = (typeof TIPOS_INDICADOR)[number];

export type SentidoLectura = "mayor_mejor" | "menor_mejor" | "neutro";

/** La lectura que declara el indicador (`indicadores_resumen_lectura.R`). */
export type LecturaDeclarada =
  | { tipo: "semaforo"; modo: "bandas"; cortes: [number, number]; sentido: SentidoLectura }
  | { tipo: "semaforo"; modo: "degradado"; min: number; max: number; sentido: SentidoLectura }
  | { tipo: "meta"; meta: number; linea_base: number; sentido: SentidoLectura };

/** Una pregunta de un puntaje de escala. */
export type PreguntaDelCaso = { variable: string; invertir: boolean };
/** Condición de base de un porcentaje: solo entran los casos que la cumplen. */
export type CondicionDeBase = { modo: "alguna" | "todas" | "ninguna"; condiciones: CondicionDelCaso[] };

/** Una parte del valor por caso que cita una columna, con su peso. */
export type ParteDelCaso = { variable: string; peso: number };
/** Una condición: por códigos o por un rango (`min`, `max`) sobre un número. */
export type CondicionDelCaso = { variable: string; codigos: string[]; min: number | null; max: number | null };
/** Un tramo de una clasificación por tramos: `desde` incluido, `hasta` excluido salvo en el último. */
export type TramoDelCaso = { codigo: string; etiqueta: string; desde: number; hasta: number };

/** El valor por caso: la calculada que lo materializa, si es del indicador. */
export type CasoDelIndicador = {
  regla: string;
  preguntas: PreguntaDelCaso[];
  componentes: ParteDelCaso[];
  fuentes: ParteDelCaso[];
  condiciones: CondicionDelCaso[];
  modo: string;
  rango: [number, number] | null;
  expresion: string;
  /** Fuente de una clasificación por tramos. */
  fuente: string;
  tramos: TramoDelCaso[];
  numerador: string;
  denominador: string;
  /** La calculada tal como llegó, para no perder lo que el normalizador no lee. */
  crudo: Record<string, unknown>;
};

export type ComponenteDelIndicador = { indicador: string; peso: number };
export type NivelDelIndicador = { codigo: string; etiqueta: string };

export type CifraAnterior = { valor: number | null; n: number | null; ponderado: boolean };

export type Indicador = {
  id: string;
  nombre: string;
  tipo: TipoIndicador;
  columna: string;
  dimension: string | null;
  /** Fracción de preguntas o componentes que debe responder un caso para tener valor. */
  cobertura: number | null;
  resumen: string;
  unidad: string;
  decimales: number | null;
  lectura: LecturaDeclarada | null;
  componentes: ComponenteDelIndicador[];
  codigos: string[];
  positivos: string[];
  negativos: string[];
  niveles: NivelDelIndicador[];
  razon: "total" | "por_caso" | null;
  numerador: string;
  denominador: string;
  especiales: "fuera" | "en_base" | null;
  caso: CasoDelIndicador | null;
  /** El total que daba el cálculo anterior, cuando el indicador viene de la migración. */
  cifraAnterior: CifraAnterior | null;
  /** La cobertura venía del cálculo anterior (una respuesta basta) y no del defecto nuevo. */
  coberturaHeredada: boolean;
  /** Nombre corto para gráficos; vacío si no lo declara. */
  nombreCorto: string;
  /** Solo en un porcentaje; las condiciones que citan un indicador traen su id en `variable`. */
  baseCondicion: CondicionDeBase | null;
  /** Las condiciones de la base que citan un indicador (por su id), en el orden de `baseCondicion`. */
  baseCondicionCitaIndicador: boolean[];
  /** El indicador tal como llegó, sin `caso`: el PUT lo devuelve con lo editado encima. */
  crudo: Record<string, unknown>;
};

export type DimensionDeIndicadores = {
  id: string;
  nombre: string;
  padre: string | null;
  sintesis: string | null;
  /** El nombre del nivel en este estudio ("Dimensión", "Conductor"); vacío si no lo declara. */
  nivel: string;
  crudo: Record<string, unknown>;
};

export type MigracionDeIndicadores = {
  migrado: boolean;
  avisos: string[];
  error: string;
};

export type DocumentoDeIndicadores = {
  base: string;
  revision: number;
  dimensiones: DimensionDeIndicadores[];
  indicadores: Indicador[];
  /** Columnas anteriores que se leen como alias de un indicador (`idx_*`, `sub_*`); vuelven tal cual. */
  alias: Record<string, unknown>;
  /** Los análisis guardados de la base (Cuadrantes, Brechas…), con su configuración tal como se guardó. */
  analisis: Record<string, unknown>[];
  migracion: MigracionDeIndicadores | null;
};

export type EstadoDeCelda = "ok" | "insuf" | "sin";

export type LecturaDeCifra =
  | { tipo: "semaforo"; modo: "bandas"; nivel: "bajo" | "medio" | "alto"; tono: "malo" | "regular" | "bueno" | "neutro" }
  | { tipo: "semaforo"; modo: "degradado"; posicion: number; tono: "neutro" | null }
  | { tipo: "meta"; meta: number; lineaBase: number; avance: number; alcanzada: boolean };

export type ExcluidosDeCelda = {
  sinDato: number;
  cobertura: number;
  denominadorCero: number;
  pesoCero: number;
  /** Casos que no cumplen la condición de base de un porcentaje. */
  fueraDeBase: number;
};

/** Parte de una clasificación: el porcentaje en un nivel. */
export type ValorDeNivel = { codigo: string; valor: number | null };

export type CeldaDeIndicador = {
  columna: string;
  etiqueta: string;
  estado: EstadoDeCelda;
  /** Casos con valor; `null` cuando la celda no se publica (menos de 5). */
  n: number | null;
  /** En un porcentaje, los casos que cumplen. */
  numerador: number | null;
  /** En un neto, los que suman y los que restan. */
  numeradorNeto: { positivo: number; negativo: number } | null;
  denominador: number | null;
  valor: number | null;
  /** En una clasificación, el porcentaje de cada nivel. */
  distribucion: ValorDeNivel[] | null;
  desviacion: number | null;
  /** Margen de error al 95 % con el n efectivo de Kish (F5.2), en la unidad de la cifra; null donde no aplica. */
  margen: number | null;
  nEfectivo: number | null;
  /** Cuartiles ponderados, mínimo y máximo del valor por caso; solo en una celda publicada de valor numérico. */
  p25: number | null;
  p50: number | null;
  p75: number | null;
  minimo: number | null;
  maximo: number | null;
  lectura: LecturaDeCifra | null;
  excluidos: ExcluidosDeCelda;
  letras: string;
};

export type BarraDeDistribucion = { desde: number; hasta: number; n: number; porcentaje: number };

/** La distribución del valor por caso, en toda la base; `sin` con menos de 5 casos, `no_aplica` con su causa. */
export type DistribucionDeIndicador =
  | {
      estado: "ok";
      de: "indicador" | "fuente";
      n: number;
      minimo: number;
      maximo: number;
      ponderado: boolean;
      barras: BarraDeDistribucion[];
      terciles: [number, number] | null;
      aviso: string;
    }
  | { estado: "sin" }
  | { estado: "no_aplica"; motivo: string };

export type ResumenDeIndicador = {
  /** La cifra es de un borrador que no se guardó. */
  vistaPrevia: boolean;
  distribucion: DistribucionDeIndicador | null;
  indicador: string;
  tipo: string;
  resumen: string;
  resumenRotulo: string;
  unidad: string;
  decimales: number | null;
  ponderado: boolean;
  total: CeldaDeIndicador;
  grupos: CeldaDeIndicador[];
  cruce: string | null;
  pie: string[];
  /** Consistencia interna de un puntaje de escala de dos preguntas o más; `null` en los demás tipos. */
  consistencia: ConsistenciaDeIndicador | null;
};

/**
 * Alfa de Cronbach ponderado sobre los casos que respondieron todas las
 * preguntas. `alfa` es `null` con menos de 30 de esos casos o si las respuestas
 * no varían, y `motivo` dice cuál.
 */
export type ConsistenciaDeIndicador = { alfa: number | null; preguntas: number; casos: number; motivo: string | null };

export type UsosDeIndicador = {
  indicadores: string[];
  dimensiones: string[];
  calculadas: string[];
  /** Citas `ind:<id>` en láminas, tablero y análisis; `admite` es falso mientras la superficie no las tiene. */
  graficos: number;
  tablero: number;
  analisis: number;
};

// ---------------------------------------------------------------------------
// Normalizadores
// ---------------------------------------------------------------------------

function textos(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(texto).filter((t) => t !== "");
  const t = texto(value);
  return t ? [t] : [];
}

function numeroO(value: unknown, defecto: number): number {
  return numeroONulo(value) ?? defecto;
}

function esTipo(value: string): value is TipoIndicador {
  return (TIPOS_INDICADOR as readonly string[]).includes(value);
}

function sentido(value: unknown): SentidoLectura {
  const s = texto(value);
  return s === "menor_mejor" || s === "neutro" ? s : "mayor_mejor";
}

function normalizarLecturaDeclarada(value: unknown): LecturaDeclarada | null {
  const r = registro(escalar(value));
  const tipo = texto(r.tipo);
  if (tipo === "meta") {
    const meta = numeroONulo(r.meta);
    const lineaBase = numeroONulo(r.linea_base);
    return meta === null || lineaBase === null ? null : { tipo: "meta", meta, linea_base: lineaBase, sentido: sentido(r.sentido) };
  }
  if (tipo !== "semaforo") return null;
  if (texto(r.modo) === "degradado") {
    const min = numeroONulo(r.min);
    const max = numeroONulo(r.max);
    return min === null || max === null ? null : { tipo: "semaforo", modo: "degradado", min, max, sentido: sentido(r.sentido) };
  }
  const cortes = (Array.isArray(r.cortes) ? r.cortes : []).map(numeroONulo);
  const [a, b] = cortes;
  if (cortes.length !== 2 || a == null || b == null) return null;
  return { tipo: "semaforo", modo: "bandas", cortes: [a, b], sentido: sentido(r.sentido) };
}

function partes(value: unknown): ParteDelCaso[] {
  return lista(value)
    .map((p) => ({ variable: texto(p.variable), peso: numeroO(p.peso, 1) }))
    .filter((p) => p.variable !== "");
}

function normalizarCaso(value: unknown): CasoDelIndicador | null {
  const r = registro(escalar(value));
  const regla = texto(r.regla);
  if (!regla) return null;
  const rango = (Array.isArray(r.rango) ? r.rango : []).map(numeroONulo);
  const [lo, hi] = rango;
  return {
    regla,
    preguntas: lista(r.preguntas)
      .map((p) => ({ variable: texto(p.variable), invertir: escalar(p.invertir) === true }))
      .filter((p) => p.variable !== ""),
    componentes: partes(r.componentes),
    fuentes: partes(r.fuentes),
    condiciones: lista(r.condiciones)
      .map((c) => ({
        variable: texto(c.variable ?? c.indicador),
        codigos: textos(c.codigos),
        min: numeroONulo(c.min),
        max: numeroONulo(c.max),
      }))
      .filter((c) => c.variable !== ""),
    modo: texto(r.modo),
    rango: rango.length === 2 && lo != null && hi != null ? [lo, hi] : null,
    expresion: texto(r.expresion ?? r.formula),
    fuente: texto(r.fuente ?? r.indicador),
    tramos: lista(r.tramos).flatMap((t) => {
      const desde = numeroONulo(t.desde);
      const hasta = numeroONulo(t.hasta);
      const codigo = texto(t.codigo);
      return codigo && desde !== null && hasta !== null ? [{ codigo, etiqueta: texto(t.etiqueta), desde, hasta }] : [];
    }),
    numerador: texto(r.numerador),
    denominador: texto(r.denominador),
    crudo: r,
  };
}

function normalizarCifraAnterior(value: unknown): CifraAnterior | null {
  const r = registro(escalar(value));
  if (!Object.keys(r).length) return null;
  return { valor: numeroONulo(r.valor), n: numeroONulo(r.n), ponderado: escalar(r.ponderado) === true };
}

function normalizarCondicionDeBase(value: unknown): Pick<Indicador, "baseCondicion" | "baseCondicionCitaIndicador"> {
  const r = registro(escalar(value));
  const conds = lista(r.condiciones);
  if (!conds.length) return { baseCondicion: null, baseCondicionCitaIndicador: [] };
  const modo = texto(r.modo);
  const leidas = conds
    .map((c) => ({
      cita: texto(c.indicador) !== "",
      cond: { variable: texto(c.variable ?? c.indicador), codigos: textos(c.codigos), min: numeroONulo(c.min), max: numeroONulo(c.max) },
    }))
    .filter((c) => c.cond.variable !== "");
  return {
    baseCondicion: { modo: modo === "alguna" || modo === "ninguna" ? modo : "todas", condiciones: leidas.map((c) => c.cond) },
    baseCondicionCitaIndicador: leidas.map((c) => c.cita),
  };
}

/** Un indicador del documento; `null` si no trae id o su tipo no es uno de los nueve. */
export function normalizarIndicador(value: unknown): Indicador | null {
  const r = registro(value);
  const id = texto(r.id);
  const tipo = texto(r.tipo);
  if (!id || !esTipo(tipo)) return null;
  const razon = texto(r.razon);
  const especiales = texto(r.especiales);
  const migracion = registro(escalar(r.migracion));
  const sinCaso = Object.fromEntries(Object.entries(r).filter(([k]) => k !== "caso"));
  return {
    id,
    nombre: texto(r.nombre) || id,
    tipo,
    columna: texto(r.columna) || id,
    dimension: texto(r.dimension) || null,
    cobertura: numeroONulo(r.cobertura),
    resumen: texto(r.resumen),
    unidad: texto(r.unidad),
    decimales: numeroONulo(r.decimales),
    lectura: normalizarLecturaDeclarada(r.lectura),
    componentes: lista(r.componentes)
      .map((c) => ({ indicador: texto(c.indicador), peso: numeroO(c.peso, 1) }))
      .filter((c) => c.indicador !== ""),
    codigos: textos(r.codigos),
    positivos: textos(r.positivos),
    negativos: textos(r.negativos),
    niveles: lista(r.niveles)
      .map((n) => ({ codigo: texto(n.codigo), etiqueta: texto(n.etiqueta) }))
      .filter((n) => n.codigo !== ""),
    razon: razon === "total" || razon === "por_caso" ? razon : null,
    numerador: texto(r.numerador),
    denominador: texto(r.denominador),
    especiales: especiales === "fuera" || especiales === "en_base" ? especiales : null,
    caso: normalizarCaso(r.caso),
    cifraAnterior: normalizarCifraAnterior(r.cifra_anterior),
    // El motor quita la cifra anterior al cambiar la definición (también la cobertura): sin ella, la
    // cobertura ya no es la heredada del cálculo anterior.
    coberturaHeredada: texto(migracion.cobertura) === "una_respuesta" && Object.keys(registro(escalar(r.cifra_anterior))).length > 0,
    nombreCorto: texto(r.nombre_corto),
    ...normalizarCondicionDeBase(r.base_condicion),
    crudo: sinCaso,
  };
}

function normalizarDimension(value: unknown): DimensionDeIndicadores | null {
  const r = registro(value);
  const id = texto(r.id);
  if (!id) return null;
  return {
    id,
    // Una dimensión recién agregada no tiene nombre hasta que se lo ponen (decisión 18).
    nombre: texto(r.nombre),
    padre: texto(r.padre) || null,
    sintesis: texto(r.sintesis) || null,
    nivel: texto(r.nivel),
    crudo: r,
  };
}

function normalizarMigracion(value: unknown): MigracionDeIndicadores | null {
  const r = registro(escalar(value));
  if (!Object.keys(r).length) return null;
  const error = registro(escalar(r.error));
  return { migrado: escalar(r.migrado) === true, avisos: textos(r.avisos), error: texto(error.message) };
}

/** `GET /api/indicadores`: lo que no es indicador ni dimensión se descarta aquí, nunca en la vista. */
export function normalizarDocumentoDeIndicadores(raw: unknown): DocumentoDeIndicadores {
  const r = registro(raw);
  const doc = registro(escalar(r.documento));
  return {
    base: texto(r.base),
    revision: numeroO(r.revision, 0),
    dimensiones: lista(doc.dimensiones).map(normalizarDimension).filter((d): d is DimensionDeIndicadores => d !== null),
    indicadores: lista(doc.indicadores).map(normalizarIndicador).filter((i): i is Indicador => i !== null),
    alias: registro(escalar(doc.alias)),
    analisis: lista(doc.analisis).map(registro).filter((a) => texto(a.id) !== "" && texto(a.tipo) !== ""),
    migracion: normalizarMigracion(r.migracion),
  };
}

function estadoDeCelda(value: unknown): EstadoDeCelda {
  const e = texto(value);
  return e === "ok" || e === "insuf" ? e : "sin";
}

function normalizarLecturaDeCifra(value: unknown): LecturaDeCifra | null {
  const r = registro(escalar(value));
  const tipo = texto(r.tipo);
  if (tipo === "meta") {
    const meta = numeroONulo(r.meta);
    const lineaBase = numeroONulo(r.linea_base);
    const avance = numeroONulo(r.avance);
    if (meta === null || lineaBase === null || avance === null) return null;
    return { tipo: "meta", meta, lineaBase, avance, alcanzada: escalar(r.alcanzada) === true };
  }
  if (tipo !== "semaforo") return null;
  if (texto(r.modo) === "degradado") {
    const posicion = numeroONulo(r.posicion);
    return posicion === null ? null : { tipo: "semaforo", modo: "degradado", posicion, tono: texto(r.tono) === "neutro" ? "neutro" : null };
  }
  const nivel = texto(r.nivel);
  const tono = texto(r.tono);
  if (nivel !== "bajo" && nivel !== "medio" && nivel !== "alto") return null;
  return {
    tipo: "semaforo",
    modo: "bandas",
    nivel,
    tono: tono === "malo" || tono === "regular" || tono === "bueno" ? tono : "neutro",
  };
}

function normalizarCelda(value: unknown): CeldaDeIndicador {
  const r = registro(value);
  const ex = registro(escalar(r.excluidos));
  const crudoValor = r.valor;
  const distribucion = Array.isArray(crudoValor) && crudoValor.some((v) => typeof v === "object" && v !== null)
    ? lista(crudoValor).map((v) => ({ codigo: texto(v.codigo), valor: numeroONulo(v.valor) })).filter((v) => v.codigo !== "")
    : null;
  const num = escalar(r.numerador);
  const numRegistro = registro(num);
  const numeradorNeto = "positivo" in numRegistro || "negativo" in numRegistro
    ? { positivo: numeroO(numRegistro.positivo, 0), negativo: numeroO(numRegistro.negativo, 0) }
    : null;
  return {
    columna: texto(r.columna),
    etiqueta: texto(r.etiqueta) || texto(r.columna),
    estado: estadoDeCelda(r.estado),
    n: numeroONulo(r.n),
    numerador: numeradorNeto || Array.isArray(num) ? null : numeroONulo(num),
    numeradorNeto,
    denominador: numeroONulo(r.denominador),
    valor: distribucion ? null : numeroONulo(crudoValor),
    distribucion,
    desviacion: numeroONulo(r.desviacion),
    margen: numeroONulo(r.margen),
    nEfectivo: numeroONulo(r.n_efectivo),
    p25: numeroONulo(r.p25),
    p50: numeroONulo(r.p50),
    p75: numeroONulo(r.p75),
    minimo: numeroONulo(r.minimo),
    maximo: numeroONulo(r.maximo),
    lectura: normalizarLecturaDeCifra(r.lectura),
    excluidos: {
      sinDato: numeroO(ex.sin_dato, 0),
      cobertura: numeroO(ex.cobertura, 0),
      denominadorCero: numeroO(ex.denominador_cero, 0),
      pesoCero: numeroO(ex.peso_cero, 0),
      fueraDeBase: numeroO(ex.fuera_de_base, 0),
    },
    letras: texto(r.letras),
  };
}

/** La distribución del valor por caso; lo que no llega completo se lee como `sin`, nunca como barras en cero. */
export function normalizarDistribucion(value: unknown): DistribucionDeIndicador | null {
  const r = registro(escalar(value));
  const estado = texto(r.estado);
  if (!estado) return null;
  if (estado === "no_aplica") return { estado, motivo: texto(r.motivo) };
  if (estado !== "ok") return { estado: "sin" };
  const minimo = numeroONulo(r.minimo);
  const maximo = numeroONulo(r.maximo);
  const barras = lista(r.barras).flatMap((b) => {
    const desde = numeroONulo(b.desde);
    const hasta = numeroONulo(b.hasta);
    return desde === null || hasta === null ? [] : [{ desde, hasta, n: numeroO(b.n, 0), porcentaje: numeroO(b.porcentaje, 0) }];
  });
  if (minimo === null || maximo === null || !barras.length) return { estado: "sin" };
  const t = (Array.isArray(r.terciles) ? r.terciles : []).map(numeroONulo);
  const [t1, t2] = t;
  return {
    estado: "ok",
    de: texto(r.de) === "fuente" ? "fuente" : "indicador",
    n: numeroO(r.n, 0),
    minimo,
    maximo,
    ponderado: escalar(r.ponderado) === true,
    barras,
    terciles: t.length === 2 && t1 != null && t2 != null ? [t1, t2] : null,
    aviso: texto(r.aviso),
  };
}

/** `POST /api/indicadores/resumen`: una celda vacía o rota se lee como "sin", nunca como cero. */
export function normalizarResumenDeIndicador(raw: unknown): ResumenDeIndicador {
  const r = registro(raw);
  const cruce = registro(escalar(r.cruce));
  return {
    vistaPrevia: escalar(r.vista_previa) === true,
    distribucion: normalizarDistribucion(r.distribucion),
    indicador: texto(r.indicador),
    tipo: texto(r.tipo),
    resumen: texto(r.resumen),
    resumenRotulo: texto(r.resumen_rotulo),
    unidad: texto(r.unidad),
    decimales: numeroONulo(r.decimales),
    ponderado: escalar(r.ponderado) === true,
    total: normalizarCelda(r.total),
    grupos: lista(r.grupos).map(normalizarCelda),
    cruce: texto(cruce.variable) || null,
    pie: textos(r.pie),
    consistencia: normalizarConsistencia(r.consistencia),
  };
}

function normalizarConsistencia(value: unknown): ConsistenciaDeIndicador | null {
  const c = registro(escalar(value));
  const preguntas = numeroONulo(c.preguntas);
  if (preguntas === null) return null;
  return { alfa: numeroONulo(c.alfa), preguntas, casos: numeroO(c.casos, 0), motivo: texto(c.motivo) || null };
}

function citas(value: unknown): number {
  return numeroO(registro(escalar(value)).citas, 0);
}

/** `GET /api/indicadores/usos`. */
export function normalizarUsosDeIndicador(raw: unknown): UsosDeIndicador {
  const r = registro(raw);
  return {
    indicadores: textos(r.indicadores),
    dimensiones: textos(r.dimensiones),
    calculadas: textos(r.calculadas),
    graficos: citas(r.graficos),
    tablero: citas(r.tablero),
    analisis: citas(r.analisis),
  };
}

// ---------------------------------------------------------------------------
// Rutas
// ---------------------------------------------------------------------------

export async function apiIndicadoresLeer(base: string, opciones: { signal?: AbortSignal } = {}): Promise<DocumentoDeIndicadores> {
  const res = await apiFetch(`/api/indicadores?base=${encodeURIComponent(base)}`, { headers: headers(), signal: opciones.signal });
  return normalizarDocumentoDeIndicadores(await handle<unknown>(res));
}

export type PedidoDeResumen = {
  base: string;
  /** El id de un indicador guardado o el borrador como objeto (vista previa, no escribe). */
  indicador: string | Record<string, unknown>;
  cruce?: string | null;
  distribucion?: boolean;
};

export async function apiIndicadoresResumen(
  pedido: PedidoDeResumen,
  opciones: { signal?: AbortSignal } = {},
): Promise<ResumenDeIndicador> {
  const cuerpo: Record<string, unknown> = { base: pedido.base, indicador: pedido.indicador };
  if (pedido.cruce) cuerpo.cruce = pedido.cruce;
  if (pedido.distribucion) cuerpo.distribucion = true;
  const res = await apiFetch("/api/indicadores/resumen", {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify(cuerpo),
    signal: opciones.signal,
  });
  return normalizarResumenDeIndicador(await handle<unknown>(res));
}

export async function apiIndicadoresUsos(base: string, id: string, opciones: { signal?: AbortSignal } = {}): Promise<UsosDeIndicador> {
  const res = await apiFetch(
    `/api/indicadores/usos?base=${encodeURIComponent(base)}&id=${encodeURIComponent(id)}`,
    { headers: headers(), signal: opciones.signal },
  );
  return normalizarUsosDeIndicador(await handle<unknown>(res));
}

/**
 * El contenido de una base tal como lo pide el PUT: dimensiones, indicadores,
 * alias y análisis. El PUT reemplaza la base entera: lo que no viaja se borra.
 */
export type ContenidoDeIndicadores = {
  dimensiones: Record<string, unknown>[];
  indicadores: Record<string, unknown>[];
  alias: Record<string, unknown>;
  analisis: Record<string, unknown>[];
};

export type PedidoDeGuardado = { base: string; contenido: ContenidoDeIndicadores; revision: number };

/**
 * `PUT /api/indicadores`: reemplaza el contenido de la base con la revisión
 * que se tenía abierta. Devuelve el documento ya guardado, con la revisión
 * nueva y la columna que el motor le dio a cada indicador.
 */
export async function apiIndicadoresGuardar(pedido: PedidoDeGuardado): Promise<DocumentoDeIndicadores> {
  const res = await apiFetch("/api/indicadores", {
    method: "PUT",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ base: pedido.base, documento: pedido.contenido, expected_revision: pedido.revision }),
  });
  return normalizarDocumentoDeIndicadores(await handle<unknown>(res));
}

/** ¿El PUT se rechazó porque otra escritura subió la revisión? */
export function esRevisionVieja(e: unknown): boolean {
  return e instanceof ApiError && e.code === "E_INDICADORES_REVISION";
}

/** El mensaje de un error de la API sin el código que `handle` le agrega al final. */
export function mensajeDeError(e: unknown): string {
  // `handle` separa el código con un punto medio (U+00B7); aquí se quita.
  if (e instanceof ApiError) return e.message.replace(new RegExp(` \u00b7 ${e.code}$`), "");
  return e instanceof Error ? e.message : String(e);
}
