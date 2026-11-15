/**
 * Lectura del histórico con varios estudios (ADR 0146), sin React.
 *
 * Todas las tasas por facultad salen del motor
 * (`calc_muestra_historico_efectividad_por_facultad`): aquí solo se eligen,
 * se ordenan y se rotulan. Rótulos del ADR 0146 punto 3: "Rendimiento" es
 * efectivas entre elegibles; "Ajuste por facultad" es F, sin "%"; "Promedio de
 * los estudios" y "Total del estudio" según el nivel. "Efectividad" no se usa.
 */
import type {
  CalcMuestraHistorico,
  CalcMuestraHistoricoEstudio,
  CalcMuestraHistoricoFacultad,
  CalcMuestraHistoricoModo,
  CalcMuestraHistoricoUsa,
} from "../../../../api/calcMuestraHistorico";
import type { CalcMuestraReferenciaAsistencia } from "../../../../api/calcMuestra";
import { enumerar } from "../../../../lib/enumerar";
import { formatoConteo, formatoConteoDe, SIN_CIFRA } from "../../../../lib/formatoNumero";

export const ROTULO_MODO: Record<CalcMuestraHistoricoModo, string> = {
  referencia: "La del estudio de referencia",
  promedio: "Promedio de los estudios",
  por_facultad: "Elegir por facultad",
};

/** Porcentaje con un decimal y espacio: "69.8 %". */
export function pct(v: number | null | undefined): string {
  return v == null || !Number.isFinite(v) ? SIN_CIFRA : `${(v * 100).toFixed(1)} %`;
}

/** F con dos decimales, sin "%": "1.06". */
export function ajuste(v: number | null | undefined): string {
  return v == null || !Number.isFinite(v) ? SIN_CIFRA : v.toFixed(2);
}

export function estudioDeReferencia(h: CalcMuestraHistorico | null | undefined): CalcMuestraHistoricoEstudio | null {
  if (!h || !h.referencia_id) return null;
  return h.estudios.find((e) => e.id === h.referencia_id) ?? null;
}

/** Nombre del estudio con su año entre paréntesis si el nombre no lo trae. */
export function etiquetaEstudio(e: Pick<CalcMuestraHistoricoEstudio, "nombre" | "anio">): string {
  if (e.anio == null || e.nombre.includes(String(e.anio))) return e.nombre;
  return `${e.nombre} (${e.anio})`;
}

/** Cabecera de la columna de un estudio en el panel por facultad: el año, o el nombre si no lo hay. */
export function etiquetaColumna(e: Pick<CalcMuestraHistoricoEstudio, "nombre" | "anio">): string {
  return e.anio != null ? String(e.anio) : e.nombre;
}

/** Estudios del más reciente al más antiguo; los sin año al final, en su orden de carga. */
export function estudiosPorAnio(h: CalcMuestraHistorico): CalcMuestraHistoricoEstudio[] {
  return h.estudios
    .map((e, i) => ({ e, i }))
    .sort((a, b) => {
      if (a.e.anio == null && b.e.anio == null) return a.i - b.i;
      if (a.e.anio == null) return 1;
      if (b.e.anio == null) return -1;
      return b.e.anio - a.e.anio || a.i - b.i;
    })
    .map(({ e }) => e);
}

/** "2023 a 2025", "2025" o `null` si ningún estudio declara año. */
export function rangoAnios(estudios: ReadonlyArray<Pick<CalcMuestraHistoricoEstudio, "anio">>): string | null {
  const anios = estudios.map((e) => e.anio).filter((a): a is number => a != null);
  if (!anios.length) return null;
  const min = Math.min(...anios);
  const max = Math.max(...anios);
  return min === max ? String(min) : `${min} a ${max}`;
}

/**
 * Rendimiento de los estudios que entran al promedio, al nivel del estudio:
 * Σ efectivas / Σ elegibles de los "Total del estudio" con el mismo
 * denominador que la referencia (ADR 0146 punto 7). Es una razón de sumas, no
 * la media de las tasas. `null` sin estudios o sin elegibles.
 */
export function rendimientoDelPromedio(
  h: CalcMuestraHistorico | null | undefined,
): { tasa: number; efectivas: number; elegibles: number; estudios: number } | null {
  const ref = estudioDeReferencia(h);
  if (!h || !ref) return null;
  const entran = h.estudios.filter((e) => e.denominador === ref.denominador && e.aulas_aplicadas > 0);
  const efectivas = entran.reduce((s, e) => s + e.total_estudio.efectivas, 0);
  const elegibles = entran.reduce((s, e) => s + e.total_estudio.elegibles, 0);
  if (!(elegibles > 0)) return null;
  return { tasa: efectivas / elegibles, efectivas, elegibles, estudios: entran.length };
}

/**
 * Año del estudio de referencia: el declarado en el histórico o, sin
 * histórico, el que traiga el periodo de la copia de referencia. Nunca se
 * inventa: sin año, `null`.
 */
export function anioDeReferencia(
  h: CalcMuestraHistorico | null | undefined,
  referencia: CalcMuestraReferenciaAsistencia | null | undefined,
): number | null {
  const ref = estudioDeReferencia(h);
  if (ref?.anio != null) return ref.anio;
  const periodo = referencia?.estudio?.periodo ?? "";
  const hit = /(?:19|20)\d{2}/.exec(periodo);
  return hit ? Number(hit[0]) : null;
}

/** Qué rendimiento usa hoy el cálculo, en una línea. */
export function textoRendimientoVigente(h: CalcMuestraHistorico | null | undefined): string | null {
  const ref = estudioDeReferencia(h);
  if (!h || !ref) return null;
  switch (h.efectividad_modo) {
    case "referencia":
      return `${ROTULO_MODO.referencia}: ${etiquetaEstudio(ref)}`;
    case "promedio": {
      const n = h.efectividad_por_facultad?.estudios_en_uso.length ?? h.estudios.length;
      return `${ROTULO_MODO.promedio} (${formatoConteoDe(n, "estudio")})`;
    }
    case "por_facultad":
      return `Elegido por facultad; las facultades sin elección usan ${etiquetaEstudio(ref)}`;
  }
}

/** Por qué no se pudo quitar un estudio (409 E_CALC_MUESTRA_HISTORICO_REFERENCIA_EN_USO). */
export function textoQuitarBloqueado(
  details: Record<string, unknown> | null | undefined,
  h: CalcMuestraHistorico | null | undefined,
): string {
  const motivo = typeof details?.motivo === "string" ? details.motivo : Array.isArray(details?.motivo) ? String(details?.motivo[0]) : "";
  if (motivo === "elegido_por_facultad") {
    const claves = (Array.isArray(details?.facultades) ? details.facultades : [details?.facultades])
      .map((c) => (Array.isArray(c) ? c[0] : c))
      .filter((c): c is string => typeof c === "string" && c.trim() !== "");
    const todas = [
      ...(h?.efectividad_por_facultad?.facultades ?? []),
      ...(h?.efectividad_por_facultad?.no_emparejadas ?? []),
    ];
    const nombres = claves.map((c) => todas.find((f) => f.clave === c)?.facultad ?? c);
    return nombres.length
      ? `No se puede quitar: el cálculo usa este estudio en ${enumerar(nombres)}. Elige otro estudio para ${nombres.length > 1 ? "esas facultades" : "esa facultad"} y vuelve a intentarlo.`
      : "No se puede quitar: el cálculo usa este estudio en algunas facultades. Elige otro estudio para ellas y vuelve a intentarlo.";
  }
  return "No se puede quitar: es el estudio de referencia. Marca otro estudio como referencia y vuelve a intentarlo.";
}

const MOTIVO_SIN_AJUSTE: Record<string, (kMin: number, k: number) => string> = {
  k_insuficiente: (kMin, k) => `1, con ${formatoConteoDe(k, "aula")} de ${kMin}`,
  fuera_de_rango: () => "1, fuera de rango",
  sin_aulas: () => "1, sin aulas",
  sin_estudios: () => "1, sin estudios",
  denominador_distinto: () => "1, otro denominador",
  denominador_desconocido: () => "1, sin denominador declarado",
};

/** El marco declara la tasa a mano: el motor lo dice con `declarado` o, desde la ronda 4, con `motivo = "declarado"`. */
function esDeclarado(usa: CalcMuestraHistoricoUsa): boolean {
  return usa.declarado || usa.motivo === "declarado";
}

/** Sin un motivo propio del histórico (k insuficiente, fuera de rango…): el F es el que daría. */
function sinOtroMotivo(usa: CalcMuestraHistoricoUsa): boolean {
  return !usa.motivo || usa.motivo === "declarado";
}

/** Texto de la celda "Ajuste por facultad". */
export function textoAjuste(usa: CalcMuestraHistoricoUsa, kMinimo: number): string {
  // Con el sello declarado a mano el motor manda `aplicado = FALSE` y
  // `declarado = TRUE`; sin otro motivo, la cifra es lo que daría el histórico.
  if (usa.aplicado || (esDeclarado(usa) && sinOtroMotivo(usa))) return ajuste(usa.multiplicador);
  const f = usa.motivo ? MOTIVO_SIN_AJUSTE[usa.motivo] : undefined;
  return f ? f(kMinimo, usa.k) : "1";
}

/** Estudios que tienen aulas aplicadas de esa facultad: los únicos elegibles para ella. */
export function estudiosConFacultad(f: CalcMuestraHistoricoFacultad): string[] {
  return f.por_estudio.filter((c) => c.k > 0).map((c) => c.estudio_id);
}

/** Estudio que usa hoy una facultad en modo "por_facultad" (el elegido o la referencia). */
export function estudioElegido(h: CalcMuestraHistorico, f: CalcMuestraHistoricoFacultad): string | null {
  const elegido = h.eleccion_por_facultad.find((e) => e.facultad_clave === f.clave)?.estudio_id;
  return elegido ?? f.usa.estudios[0] ?? h.referencia_id;
}

/**
 * La elección completa que se manda al motor al cambiar una facultad: conserva
 * las demás y reemplaza (o agrega) la de esa clave.
 */
export function eleccionCon(
  h: CalcMuestraHistorico,
  clave: string,
  estudioId: string,
): Array<{ facultad_clave: string; estudio_id: string }> {
  const resto = h.eleccion_por_facultad
    .filter((e) => e.facultad_clave !== clave)
    .map((e) => ({ facultad_clave: e.facultad_clave, estudio_id: e.estudio_id }));
  return [...resto, { facultad_clave: clave, estudio_id: estudioId }];
}

/** Clave de facultad tolerante a tildes y puntuación (la misma del resto de aulas). */
export function claveFacultadLibre(x: unknown): string {
  return String(x ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/**
 * Rendimiento que entra al cálculo por facultad, tal como lo publica el motor
 * (`usa.tasa` sobre los estudios del modo vigente), solo donde el ajuste se
 * aplica (k ≥ k mínimo). Indexado por la clave libre de la etiqueta y por la
 * clave del motor, para cruzar con los estratos.
 */
export function rendimientoVigentePorFacultad(
  h: CalcMuestraHistorico | null | undefined,
): Map<string, { tasa: number; k: number }> {
  const out = new Map<string, { tasa: number; k: number }>();
  for (const f of h?.efectividad_por_facultad?.facultades ?? []) {
    // Con el sello declarado el motor no lo aplica, pero el rendimiento
    // observado sigue siendo el mismo dato (k suficiente y sin otro motivo).
    const usable = f.usa.aplicado || (esDeclarado(f.usa) && sinOtroMotivo(f.usa));
    if (!usable || f.usa.tasa == null) continue;
    const v = { tasa: f.usa.tasa, k: f.usa.k };
    out.set(claveFacultadLibre(f.facultad), v);
    out.set(claveFacultadLibre(f.clave), v);
  }
  return out;
}

/** Advertencias que el panel lista: las que cambian una cifra o excluyen un estudio. */
const TIPOS_VISIBLES = new Set([
  "k_insuficiente",
  "multiplicador_fuera_de_rango",
  "denominador_distinto",
  "denominador_desconocido",
  "estudio_sin_aulas_utilizables",
  "cadenas_sin_numero",
  "aulas_sin_facultad",
  "equivalencia_division",
]);

export function advertenciasVisibles(h: CalcMuestraHistorico | null | undefined): Array<{ clave: string; texto: string }> {
  const ef = h?.efectividad_por_facultad;
  if (!h || !ef) return [];
  const nombre = (id: string | null) => {
    const e = id ? h.estudios.find((x) => x.id === id) : null;
    return e ? etiquetaEstudio(e) : null;
  };
  const vistos = new Set<string>();
  const out: Array<{ clave: string; texto: string }> = [];
  for (const a of ef.advertencias) {
    if (!TIPOS_VISIBLES.has(a.tipo)) continue;
    const estudio = nombre(a.estudio_id);
    const sujeto = a.facultad && estudio ? `${a.facultad} en ${estudio}` : a.facultad ?? estudio;
    const texto = sujeto ? `${sujeto}: ${a.mensaje}` : a.mensaje;
    if (vistos.has(texto)) continue;
    vistos.add(texto);
    const orden = out.length;
    out.push({ clave: [a.tipo, a.estudio_id ?? "", a.clave ?? "", orden].join("-"), texto });
  }
  return out;
}

/**
 * De dónde sale el rendimiento por facultad que usa el cálculo, para cerrar
 * una frase ("rindió 52.0 % en 2025"). Con año del estudio de referencia lo
 * nombra; sin año no inventa uno.
 */
export function fuenteDelRendimiento(
  h: CalcMuestraHistorico | null | undefined,
  referencia: CalcMuestraReferenciaAsistencia | null | undefined,
): string {
  const modo = h?.efectividad_modo ?? "referencia";
  if (modo === "promedio") return "en el promedio de los estudios anteriores";
  if (modo === "por_facultad") return "en el estudio elegido para esa facultad";
  const anio = anioDeReferencia(h, referencia);
  return anio != null ? `en ${anio}` : "en el estudio de referencia";
}

/**
 * Aviso del sello del marco frente al histórico, con su causa. `null` cuando
 * el marco ya usa el histórico vigente o no hay marco.
 */
export function avisoDelSello(
  sello: CalcMuestraHistorico["sello"] | null | undefined,
): { tono: "warn" | "info"; texto: string; reconstruir: boolean } | null {
  if (!sello) return null;
  if (sello.declaracion === "sello_anterior") {
    return {
      tono: "warn",
      texto: "El marco se construyó con un estudio de referencia anterior; reconstrúyelo para usar el vigente.",
      reconstruir: true,
    };
  }
  if (sello.declaracion === "sin_historico") {
    return {
      tono: "info",
      texto: "El marco usa un ajuste por facultad de una versión anterior, sin estudio anterior cargado.",
      reconstruir: false,
    };
  }
  if (sello.declaracion === "tasa_unica") {
    return {
      tono: "info",
      texto: sello.tasa_unica != null
        ? `El marco usa una sola tasa para todas las facultades (${pct(sello.tasa_unica)}), declarada a mano.`
        : "El marco usa una sola tasa para todas las facultades, declarada a mano.",
      reconstruir: false,
    };
  }
  if (sello.declaracion === "por_facultad" || sello.estado === "declarado") {
    return { tono: "info", texto: "El marco usa un ajuste por facultad declarado a mano.", reconstruir: false };
  }
  if (sello.estado === "desfasado") {
    return {
      tono: "warn",
      texto: "El marco se construyó con otro rendimiento histórico. Reconstruye el marco para que rija el de ahora; lo ya seleccionado no cambia, el cambio rige desde la próxima construcción.",
      reconstruir: true,
    };
  }
  return null;
}

/**
 * ¿La columna "Ajuste por facultad" muestra lo que el cálculo aplica o solo lo
 * que daría el histórico? Con el sello declarado a mano el motor no aplica el
 * histórico (`usa.aplicado = FALSE` en todas las facultades).
 */
export function ajusteSoloReferencial(h: CalcMuestraHistorico | null | undefined): boolean {
  if (!h) return false;
  // El motor marca todas las facultades (`declarado = TRUE`, `aplicado = FALSE`)
  // cuando el sello tiene cualquier declaración, también "sello_anterior".
  if (h.sello?.declaracion != null || h.sello?.estado === "declarado") return true;
  const facs = h.efectividad_por_facultad?.facultades ?? [];
  return facs.length > 0 && facs.every((f) => esDeclarado(f.usa) && !f.usa.aplicado);
}

/**
 * Estado de la pestaña Histórico, por su contenido (no por el archivo de
 * Fuentes): "ready" con al menos un estudio y el marco al día con él;
 * "working" si no hay estudio cargado (es opcional: no bloquea nada) o si el
 * marco se construyó con otro rendimiento y falta reconstruirlo.
 */
export function estadoPestanaHistorico(
  h: CalcMuestraHistorico | null | undefined,
  referenciaEnFuentes: boolean,
): "ready" | "working" {
  const hayEstudios = (h?.estudios.length ?? 0) > 0 || referenciaEnFuentes;
  if (!hayEstudios) return "working";
  if (h?.sello?.estado === "desfasado" || h?.sello?.declaracion === "sello_anterior") return "working";
  return "ready";
}

/**
 * Encabezados y cifra de "Usa" según el sello del marco. Con una tasa única
 * declarada, todas las facultades usan esa tasa. Con un ajuste por facultad
 * declarado o un sello anterior, el histórico no rige: las columnas dicen lo
 * que daría, no lo que usa el cálculo.
 */
export function columnasQueRigen(h: CalcMuestraHistorico | null | undefined): {
  usa: string;
  ajuste: string;
  usaDe: (f: CalcMuestraHistoricoFacultad) => number | null;
} {
  const decl = h?.sello?.declaracion ?? null;
  if (decl === "tasa_unica") {
    const tasa = h?.sello?.tasa_unica ?? null;
    return { usa: "Usa", ajuste: "Ajuste que daría el histórico", usaDe: () => tasa };
  }
  if (decl === "por_facultad" || decl === "sello_anterior" || ajusteSoloReferencial(h)) {
    return { usa: "Daría el histórico", ajuste: "Ajuste que daría el histórico", usaDe: (f) => f.usa.tasa };
  }
  return { usa: "Usa", ajuste: "Ajuste por facultad", usaDe: (f) => f.usa.tasa };
}

/**
 * Rendimiento por facultad para el sustento del dimensionamiento: solo si el
 * marco usa hoy el histórico (sello vigente, sin nada declarado a mano). Si no,
 * `null` y la columna referencial no se muestra.
 */
export function rendimientoParaSustento(
  h: CalcMuestraHistorico | null | undefined,
): Map<string, { tasa: number; k: number }> | null {
  if (!h || h.sello?.estado !== "vigente" || h.sello.declaracion != null) return null;
  return rendimientoVigentePorFacultad(h);
}

// --- Equivalencias de facultad (D16) ------------------------------------------

/** Una facultad de un estudio y la facultad del marco a la que se asigna (`null` sin asignar). */
export type FilaEquivalencia = {
  estudioId: string;
  estudio: string;
  origen: string;
  /** Aulas aplicadas de esa facultad que hoy no entran en ninguna facultad del marco. */
  sinPareja: number;
  destino: string | null;
};

/**
 * Filas de la tabla de equivalencias: las facultades de cada estudio sin
 * pareja en el marco (aviso `facultad_no_emparejada`) y las ya asignadas
 * (`historico.equivalencias`). Una asignada cuyo destino ya no está en el marco
 * conserva sus aulas sin pareja (aviso `equivalencia_sin_destino`).
 */
export function filasEquivalencias(h: CalcMuestraHistorico | null | undefined): FilaEquivalencia[] {
  if (!h) return [];
  const avisos = h.efectividad_por_facultad?.advertencias ?? [];
  const nombre = (id: string) => {
    const e = h.estudios.find((x) => x.id === id);
    return e ? etiquetaEstudio(e) : id;
  };
  const porClave = new Map<string, FilaEquivalencia>();
  const llave = (id: string, origen: string) => `${id}::${claveFacultadLibre(origen)}`;
  for (const eq of h.equivalencias) {
    const sinDestino = avisos.find(
      (a) => a.tipo === "equivalencia_sin_destino" && a.estudio_id === eq.estudio_id &&
        claveFacultadLibre(a.facultad_origen) === claveFacultadLibre(eq.facultad_origen),
    );
    porClave.set(llave(eq.estudio_id, eq.facultad_origen), {
      estudioId: eq.estudio_id,
      estudio: nombre(eq.estudio_id),
      origen: eq.facultad_origen,
      sinPareja: sinDestino?.k ?? 0,
      destino: eq.facultad_marco,
    });
  }
  for (const a of avisos) {
    if (a.tipo !== "facultad_no_emparejada" || !a.estudio_id || !a.facultad) continue;
    const k = llave(a.estudio_id, a.facultad);
    if (porClave.has(k)) continue;
    porClave.set(k, { estudioId: a.estudio_id, estudio: nombre(a.estudio_id), origen: a.facultad, sinPareja: a.k ?? 0, destino: null });
  }
  const orden = new Map(estudiosPorAnio(h).map((e, i) => [e.id, i]));
  return [...porClave.values()].sort(
    (x, y) => (orden.get(x.estudioId) ?? 99) - (orden.get(y.estudioId) ?? 99) || x.origen.localeCompare(y.origen, "es"),
  );
}

/** Facultades del marco vigente, a las que se puede asignar una del estudio. */
export function facultadesDelMarco(h: CalcMuestraHistorico | null | undefined): string[] {
  return (h?.efectividad_por_facultad?.facultades ?? []).map((f) => f.facultad);
}

/**
 * Las equivalencias completas de un estudio tras asignar `origen` a `destino`
 * (o quitarla con `null`). El motor reemplaza las de ese estudio en bloque.
 * Varias facultades al mismo destino son una fusión.
 */
export function equivalenciasCon(
  h: CalcMuestraHistorico,
  estudioId: string,
  origen: string,
  destino: string | null,
): Array<{ facultad_origen: string; facultad_marco: string }> {
  const clave = claveFacultadLibre(origen);
  const resto = h.equivalencias
    .filter((e) => e.estudio_id === estudioId && claveFacultadLibre(e.facultad_origen) !== clave)
    .map((e) => ({ facultad_origen: e.facultad_origen, facultad_marco: e.facultad_marco }));
  return destino ? [...resto, { facultad_origen: origen, facultad_marco: destino }] : resto;
}

/** Equivalencias que apuntan a una facultad que ya no está en el marco, nombrando la equivalencia. */
export function avisosEquivalencia(h: CalcMuestraHistorico | null | undefined): Array<{ clave: string; texto: string }> {
  if (!h) return [];
  return (h.efectividad_por_facultad?.advertencias ?? [])
    .filter((a) => a.tipo === "equivalencia_sin_destino")
    .map((a, i) => {
      const e = h.estudios.find((x) => x.id === a.estudio_id);
      return { clave: ["sin-destino", a.estudio_id ?? "", i].join("-"), texto: e ? `${etiquetaEstudio(e)}: ${a.mensaje}` : a.mensaje };
    });
}

/** Por qué no se pudo guardar una equivalencia (409 con motivo "elegido_por_facultad"). */
export function textoEquivalenciaBloqueada(
  details: Record<string, unknown> | null | undefined,
  h: CalcMuestraHistorico | null | undefined,
): string {
  const claves = (Array.isArray(details?.facultades) ? details.facultades : [details?.facultades])
    .map((c) => (Array.isArray(c) ? c[0] : c))
    .filter((c): c is string => typeof c === "string" && c.trim() !== "");
  const todas = [...(h?.efectividad_por_facultad?.facultades ?? []), ...(h?.efectividad_por_facultad?.no_emparejadas ?? [])];
  const nombres = claves.map((c) => todas.find((f) => f.clave === c)?.facultad ?? c);
  const donde = nombres.length ? ` en ${enumerar(nombres)}` : " en una facultad";
  const varias = nombres.length > 1;
  return `No se guardó: el cálculo usa este estudio${donde} y la equivalencia ${varias ? "las dejaría" : "la dejaría"} sin aulas. Elige otro estudio para ${varias ? "esas facultades" : "esa facultad"} en "Elegir por facultad" y vuelve a intentarlo.`;
}

// --- Meta del estudio (motor 4e4a7fdfc) ----------------------------------------

const SIN_META = "Sin meta declarada";
const SIN_LOGRADO = "Sin conteo de encuestas efectivas";

/** Diferencia con signo: "+120", "−45" (signo menos tipográfico), "0". */
function conSigno(v: number): string {
  const n = Math.round(v);
  if (n === 0) return "0";
  return `${n > 0 ? "+" : "−"}${formatoConteo(Math.abs(n))}`;
}

/** De dónde sale lo logrado, en pocas palabras (la base completa la publica el motor). */
const NOTA_LOGRADO: Record<string, string> = {
  cadena_efectividad: "Válidas de las aulas aplicadas",
  encuentros: "Del conteo de encuentros",
  cuotas: "Logradas de las facultades con cuota",
};

export type CifraDeLectura = { id: string; rotulo: string; valor: string; nota?: string; sinDato: boolean };

/**
 * Las cuatro cifras de la lectura de un estudio con los rótulos decididos.
 * Lo que falta dice su causa ("Sin meta declarada"), nunca 0 ni "0 %".
 */
export function cifrasDeLectura(e: CalcMuestraHistoricoEstudio): CifraDeLectura[] {
  const l = e.lectura;
  const deCuotas = l.meta_origen === "cuotas" || l.meta_origen === "cuotas_parcial";
  const causa = l.meta == null ? SIN_META : SIN_LOGRADO;
  return [
    {
      id: "meta",
      rotulo: deCuotas ? "Meta del estudio (suma de cuotas por facultad)" : "Meta del estudio",
      valor: l.meta == null ? SIN_META : formatoConteo(l.meta),
      nota: l.meta_origen === "cuotas_parcial"
        ? "Excluye las facultades sin cuota."
        : l.meta_origen === "diseno" ? "Declarada en el diseño" : undefined,
      sinDato: l.meta == null,
    },
    {
      id: "logrado",
      rotulo: "Encuestas efectivas logradas",
      valor: l.logrado == null ? SIN_LOGRADO : formatoConteo(l.logrado),
      nota: l.logrado_origen ? NOTA_LOGRADO[l.logrado_origen] : undefined,
      sinDato: l.logrado == null,
    },
    {
      id: "diferencia",
      rotulo: "Diferencia con la meta",
      valor: l.diferencia_meta == null ? causa : conSigno(l.diferencia_meta),
      sinDato: l.diferencia_meta == null,
    },
    {
      id: "cumplimiento",
      rotulo: "Cumplimiento de la meta",
      valor: l.cumplimiento == null || l.logrado == null ? causa : `${formatoConteo(l.logrado)} (${pct(l.cumplimiento)})`,
      sinDato: l.cumplimiento == null || l.logrado == null,
    },
  ];
}

/** Aviso cuando hay aulas aplicadas sin conteo de asistentes; `null` si no hay o no se sabe. */
export function avisoAulasSinObservar(e: CalcMuestraHistoricoEstudio): string | null {
  const n = e.lectura.aulas_sin_observar;
  if (n == null || n <= 0) return null;
  return n === 1
    ? "1 aula aplicada sin conteo de asistentes no entra en lo logrado."
    : `${formatoConteo(n)} aulas aplicadas sin conteo de asistentes no entran en lo logrado.`;
}

const MOTIVO_SIN_META: Record<string, string> = {
  sin_cuota: "Sin cuota en el libro",
  sin_cuota_emparejada: "Su cuota está bajo otro nombre sin emparejar",
  dividida: "Facultad dividida entre dos del marco",
  parcial: "Solo parte de sus facultades de origen tiene cuota",
};

const NOTA_SIN_PAREJA: Record<"sin_pareja" | "dividida", string> = {
  sin_pareja: "Sin pareja en el marco: asígnala en Equivalencias de facultad",
  dividida: "De una facultad dividida entre dos del marco",
};

export type FilaMetaFacultad = {
  facultad: string;
  meta: string;
  logradas: string;
  /** La cifra para sumar; `null` si falta. */
  metaNumero: number | null;
  logradasNumero: number | null;
  /** Por qué la facultad no tiene meta, o la condición de una cuota sin pareja. Va una vez, bajo el nombre. */
  nota?: string;
  /** La fila de cierre que suma la tabla. */
  esTotal?: boolean;
};

/**
 * Meta de cada facultad en un estudio (`meta` y `meta_logradas` de su celda)
 * y, al final, las cuotas del estudio que no emparejan con el marco
 * (`metas_sin_pareja`): con ellas la tabla suma la meta del estudio. Va en la
 * lectura del estudio, no junto al rendimiento: cuentan aulas distintas.
 * `[]` si el estudio no trae ninguna meta por facultad.
 */
export function metaPorFacultad(h: CalcMuestraHistorico | null | undefined, estudioId: string): FilaMetaFacultad[] {
  const estudio = h?.estudios.find((e) => e.id === estudioId);
  const filas = (h?.efectividad_por_facultad?.facultades ?? []).map((f) => ({
    facultad: f.facultad,
    celda: f.por_estudio.find((c) => c.estudio_id === estudioId) ?? null,
  }));
  const sinPareja = estudio?.metas_sin_pareja ?? [];
  if (!filas.some((f) => f.celda?.meta != null) && !sinPareja.length) return [];
  const emparejadas = filas.map(({ facultad, celda }): FilaMetaFacultad => {
    // Sin meta, el motivo va una sola vez como nota de la facultad: repetido en
    // las dos columnas de cifras se truncaba y se leía dos veces.
    const conMeta = celda?.meta != null;
    const motivo = celda?.meta_motivo ? MOTIVO_SIN_META[celda.meta_motivo] ?? celda.meta_motivo : "Sin cuota en el libro";
    return {
      facultad,
      meta: conMeta ? formatoConteo(celda.meta) : "",
      logradas: celda?.meta_logradas != null ? formatoConteo(celda.meta_logradas) : "",
      metaNumero: celda?.meta ?? null,
      logradasNumero: celda?.meta_logradas ?? null,
      ...(conMeta ? {} : { nota: motivo }),
    };
  });
  const extra = sinPareja.map((m): FilaMetaFacultad => ({
    facultad: m.facultad_origen,
    meta: m.meta != null ? formatoConteo(m.meta) : "",
    logradas: m.logradas != null ? formatoConteo(m.logradas) : "",
    metaNumero: m.meta,
    logradasNumero: m.logradas,
    nota: NOTA_SIN_PAREJA[m.motivo],
  }));
  return [...emparejadas, ...extra];
}

/**
 * Fila de cierre de "Meta por facultad". Se rotula "Total" solo cuando la suma
 * cuadra con la meta del estudio, o cuando no hay meta del estudio con que
 * compararla y ninguna facultad quedó sin meta. Con facultades sin meta y una
 * suma que no cuadra, dice que es parcial; sin faltantes y sin cuadrar, no se
 * muestra (una fila "Total" que no es el total sería peor que ninguna). `null`
 * también si ninguna fila trae meta.
 */
export function filaTotalMeta(
  filas: ReadonlyArray<FilaMetaFacultad>,
  metaDelEstudio: number | null | undefined,
): FilaMetaFacultad | null {
  const metas = filas.map((f) => f.metaNumero).filter((n): n is number => n != null);
  if (!metas.length) return null;
  const logradas = filas.map((f) => f.logradasNumero).filter((n): n is number => n != null);
  const meta = metas.reduce((s, n) => s + n, 0);
  const logradasTotal = logradas.length ? logradas.reduce((s, n) => s + n, 0) : null;
  const hayFaltantes = metas.length < filas.length;
  const cuadra = metaDelEstudio != null && Math.round(meta) === Math.round(metaDelEstudio);
  let facultad: string;
  if (cuadra || (metaDelEstudio == null && !hayFaltantes)) facultad = "Total";
  else if (hayFaltantes) facultad = "Total de las facultades con meta";
  else return null;
  return {
    facultad,
    meta: formatoConteo(meta),
    logradas: logradasTotal != null ? formatoConteo(logradasTotal) : "",
    metaNumero: meta,
    logradasNumero: logradasTotal,
    esTotal: true,
  };
}

const CAUSA_NO_ELEGIBLE = "sin cursos-horario elegibles en el marco";

/**
 * Todas las facultades del marco vigente para el selector de equivalencias.
 * El motor solo empareja con las que tienen cursos-horario elegibles (las
 * de `efectividad_por_facultad`); las demás se ofrecen desactivadas con su
 * causa, para que no parezca que faltan.
 */
export function opcionesDelMarco(
  h: CalcMuestraHistorico | null | undefined,
  aulaFrame: unknown,
): Array<{ facultad: string; elegible: boolean; causa?: string }> {
  const elegibles = facultadesDelMarco(h);
  const claves = new Set(elegibles.map(claveFacultadLibre));
  const extra: string[] = [];
  if (Array.isArray(aulaFrame)) {
    for (const fila of aulaFrame) {
      const fac = fila && typeof fila === "object" ? String((fila as Record<string, unknown>).faculty ?? "").trim() : "";
      const clave = claveFacultadLibre(fac);
      if (!fac || claves.has(clave)) continue;
      claves.add(clave);
      extra.push(fac);
    }
  }
  return [
    ...elegibles.map((facultad) => ({ facultad, elegible: true })),
    ...extra.map((facultad) => ({ facultad, elegible: false, causa: CAUSA_NO_ELEGIBLE })),
  ];
}
