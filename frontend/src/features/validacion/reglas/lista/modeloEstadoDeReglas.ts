// El estado de las reglas en la mesa de Reglas (segunda pasada, V-09): qué
// dice cada regla antes de la primera auditoría, el filtro de estado (Todas,
// Sin evaluar, Con casos) y el título corto de cada regla.
//
// "Sin evaluar" deja de ser una entrada de la columna Familias: es un estado de
// la regla, y se elige con el filtro. El enlace guardado con
// `familia=sin-evaluar` (Explorar, Hallazgos, el panel de regla) sigue
// sirviendo: abre el filtro "Sin evaluar".
//
// Antes de la primera auditoría el motor marca todas las reglas como sin
// evaluar con la causa `sin_auditoria`. Eso no es una regla que falló: la base
// no se auditó, y lo dice una sola vez el aviso de la franja.

import type { CatalogoCompleto, ReglaDelCatalogo } from "../../../../api/validacionCatalogo";
import type { CifraDePestana } from "../../../../components/procesamiento/CifrasDePestana";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { FAMILIA_SIN_EVALUAR, hayAuditoria, type GrupoDeFamilias } from "./modeloCatalogo";

/** La causa que el motor da a toda regla de una base que no se auditó nunca. */
export const CAUSA_SIN_AUDITORIA = "sin_auditoria";

/**
 * "por-auditar" (X5, H8): las reglas creadas o cambiadas después de la última
 * auditoría, las mismas que cuenta el aviso "N reglas nuevas sin auditar". Su
 * opción solo aparece mientras hay alguna.
 */
export type FiltroDeEstado = "todas" | "sin-evaluar" | "con-casos" | "por-auditar";

export type OpcionDeFiltro = { valor: FiltroDeEstado; rotulo: string; n: number };

/** La regla espera la primera auditoría de la base: no falló, todavía no se contó. */
export function esperaLaPrimeraAuditoria(regla: Pick<ReglaDelCatalogo, "estado_evaluacion" | "causa_codigo">): boolean {
  return regla.estado_evaluacion === "sin_evaluar" && regla.causa_codigo === CAUSA_SIN_AUDITORIA;
}

/** Sin evaluar por una causa propia de la regla, no por falta de auditoría. */
export function sinEvaluarDeVerdad(regla: ReglaDelCatalogo): boolean {
  return regla.estado_evaluacion === "sin_evaluar" && !esperaLaPrimeraAuditoria(regla);
}

/** Con casos en la última auditoría. */
export function conCasos(regla: ReglaDelCatalogo): boolean {
  return regla.activa && (regla.ultima_auditoria?.n_casos ?? 0) > 0;
}

function cumple(regla: ReglaDelCatalogo, filtro: FiltroDeEstado): boolean {
  if (filtro === "sin-evaluar") return sinEvaluarDeVerdad(regla);
  if (filtro === "con-casos") return conCasos(regla);
  if (filtro === "por-auditar") return esperaLaProximaAuditoria(regla);
  return true;
}

/** Las reglas que deja ver el filtro, en el orden en que llegan. */
export function filtrarReglas(reglas: readonly ReglaDelCatalogo[], filtro: FiltroDeEstado): ReglaDelCatalogo[] {
  return filtro === "todas" ? [...reglas] : reglas.filter((r) => cumple(r, filtro));
}

/**
 * El filtro que rige: el elegido o, si nadie eligió, el que pide la dirección
 * (`familia=sin-evaluar`). Antes de la primera auditoría no hay filtro: todas
 * esperan la auditoría y ninguna tiene casos.
 */
export function filtroVigente(catalogo: CatalogoCompleto, elegido: FiltroDeEstado | null, familiaPedida: string | null): FiltroDeEstado {
  if (!hayAuditoria(catalogo)) return "todas";
  // Auditadas las nuevas, el filtro "Por auditar" ya no tiene qué mostrar.
  if (elegido === "por-auditar" && !catalogo.reglas.some(esperaLaProximaAuditoria)) return "todas";
  if (elegido) return elegido;
  return familiaPedida === FAMILIA_SIN_EVALUAR ? "sin-evaluar" : "todas";
}

/** El rótulo de cada filtro, el mismo en el segmentado y en el vacío de la lista. */
export const ROTULO_DE_FILTRO: Readonly<Record<FiltroDeEstado, string>> = {
  todas: "Todas",
  "sin-evaluar": "Sin evaluar",
  "con-casos": "Con casos",
  "por-auditar": "Por auditar",
};

/**
 * Las opciones del filtro con su conteo; `null` antes de la primera auditoría.
 * "Por auditar" va al final y solo mientras hay reglas que esperan la próxima.
 */
export function opcionesDeFiltro(catalogo: CatalogoCompleto): OpcionDeFiltro[] | null {
  if (!hayAuditoria(catalogo)) return null;
  const porAuditar = catalogo.reglas.filter(esperaLaProximaAuditoria).length;
  return [
    { valor: "todas", rotulo: ROTULO_DE_FILTRO.todas, n: catalogo.reglas.length },
    { valor: "sin-evaluar", rotulo: ROTULO_DE_FILTRO["sin-evaluar"], n: catalogo.reglas.filter(sinEvaluarDeVerdad).length },
    { valor: "con-casos", rotulo: ROTULO_DE_FILTRO["con-casos"], n: catalogo.reglas.filter(conCasos).length },
    ...(porAuditar ? [{ valor: "por-auditar" as const, rotulo: ROTULO_DE_FILTRO["por-auditar"], n: porAuditar }] : []),
  ];
}

/**
 * El vacío de la lista de una familia (X5, H7): `filtro` si la familia tiene
 * reglas y el filtro no deja ver ninguna, `vacia` si no tiene reglas, `null`
 * si hay algo que mostrar.
 */
export type VacioDeLaFamilia =
  | { tipo: "filtro"; ocultas: number; filtro: FiltroDeEstado; rotulo: string }
  | { tipo: "vacia" };

export function vacioDeLaFamilia(total: number, visibles: number, filtro: FiltroDeEstado): VacioDeLaFamilia | null {
  if (visibles > 0) return null;
  if (total > 0 && filtro !== "todas") return { tipo: "filtro", ocultas: total, filtro, rotulo: ROTULO_DE_FILTRO[filtro] };
  return { tipo: "vacia" };
}

/**
 * La columna Familias sin la entrada "Sin evaluar" y, con un filtro, cada
 * familia del motor cuenta solo las reglas que el filtro deja ver. Una familia
 * lleva el punto ámbar si tiene reglas sin evaluar por una causa propia.
 * Las entradas que no son familias del motor (propias vacías, plan sin leer,
 * fuera de la auditoría) quedan como están.
 */
export function familiasConFiltro(
  grupos: readonly GrupoDeFamilias[],
  catalogo: CatalogoCompleto,
  filtro: FiltroDeEstado,
): GrupoDeFamilias[] {
  const porFamilia = new Map<string, ReglaDelCatalogo[]>();
  for (const r of catalogo.reglas) {
    const lista = porFamilia.get(r.familia) ?? [];
    lista.push(r);
    porFamilia.set(r.familia, lista);
  }
  return grupos.map((g) => {
    const entradas = g.entradas
      .filter((e) => e.clave !== FAMILIA_SIN_EVALUAR)
      .map((e) => {
        const reglas = porFamilia.get(e.clave);
        if (!reglas) return e;
        const aviso = e.aviso || reglas.some(sinEvaluarDeVerdad);
        const n = filtro === "todas" ? e.n : filtrarReglas(reglas, filtro).length;
        return { ...e, n, aviso: aviso || undefined };
      });
    const n = g.n === null || filtro === "todas" ? g.n : entradas.reduce((suma, e) => suma + (porFamilia.has(e.clave) ? e.n : 0), 0);
    return { ...g, n, entradas };
  });
}

/** Las causas de una regla que cambió después de la última auditoría y espera la próxima. */
const CAUSAS_POR_AUDITAR: ReadonlySet<string> = new Set(["sin_auditar", "editada_tras_auditoria"]);

/** La regla se creó o cambió después de la última auditoría: entra en la próxima. */
export function esperaLaProximaAuditoria(regla: Pick<ReglaDelCatalogo, "activa" | "estado_evaluacion" | "causa_codigo">): boolean {
  return regla.activa && regla.estado_evaluacion === "sin_evaluar" && CAUSAS_POR_AUDITAR.has(regla.causa_codigo ?? "");
}

/**
 * El aviso de la franja después de auditar: cuántas reglas esperan la próxima
 * auditoría ("3 reglas nuevas sin auditar"); `null` si no hay ninguna o si la
 * base no se auditó nunca (eso lo dice su propio aviso).
 */
export function avisoPorAuditar(catalogo: CatalogoCompleto): { n: number; texto: string } | null {
  if (!hayAuditoria(catalogo)) return null;
  const pendientes = catalogo.reglas.filter(esperaLaProximaAuditoria);
  const n = pendientes.length;
  if (!n) return null;
  const nuevas = pendientes.every((r) => r.causa_codigo === "sin_auditar");
  const cambiadas = pendientes.every((r) => r.causa_codigo === "editada_tras_auditoria");
  const que = nuevas
    ? n === 1 ? "regla nueva" : "reglas nuevas"
    : cambiadas
      ? n === 1 ? "regla cambiada" : "reglas cambiadas"
      : "reglas nuevas o cambiadas";
  return { n, texto: `${formatoConteo(n)} ${que} sin auditar.` };
}

/** La familia que se pide en la dirección, sin "Sin evaluar", que ya no es familia. */
export function familiaPedidaSinEstado(familia: string | null): string | null {
  return familia === FAMILIA_SIN_EVALUAR ? null : familia;
}

/**
 * Las cifras de la cabecera. Antes de la primera auditoría "sin evaluar" son
 * todas las reglas y repite lo que dice el aviso: no se muestra.
 */
export function cifrasConEstado(cifras: readonly CifraDePestana[], catalogo: CatalogoCompleto): CifraDePestana[] {
  if (hayAuditoria(catalogo)) return [...cifras];
  return cifras.filter((c) => c.clave !== "sin-evaluar");
}

// --- Título corto --------------------------------------------------------------

function mayuscula(texto: string): string {
  return texto ? texto.charAt(0).toLocaleUpperCase("es") + texto.slice(1) : texto;
}

/**
 * El título de una regla del formulario sin la pregunta, que ya va en la ficha
 * de la frase: "Respuesta obligatoria en "Edad"" es "Obligatoria"; "Salto de
 * "Edad": vacía cuando le correspondía" es "Vacía cuando le correspondía";
 * ""Edad" entre 18 y 99" es "Entre 18 y 99". Una regla propia conserva el
 * nombre que le puso el equipo, y lo que no calza con ningún molde también.
 */
export function tituloCorto(regla: Pick<ReglaDelCatalogo, "origen" | "familia" | "nombre" | "frase">): string {
  const nombre = regla.nombre;
  if (regla.origen === "propia") return nombre;
  // Solo se quita la pregunta si la frase la muestra en su ficha.
  if (!regla.frase.some((p) => p.tipo === "pregunta")) return nombre;
  let m: RegExpMatchArray | null;
  switch (regla.familia) {
    case "obligatoria":
      return /^Respuesta obligatoria en ".*"$/s.test(nombre) ? "Obligatoria" : nombre;
    case "salto":
      if ((m = nombre.match(/^Sección ".*": (.+)$/s))) return `Sección ${m[1]}`;
      if ((m = nombre.match(/^Salto de ".*": (.+)$/s))) return mayuscula(m[1]);
      return /^Salto de ".*"$/s.test(nombre) ? "Salto" : nombre;
    case "restriccion":
      if ((m = nombre.match(/^".*" ((?:entre|mayor|menor) .+)$/s))) return mayuscula(m[1]);
      return /^Restricción de ".*"$/s.test(nombre) ? "Restricción" : nombre;
    case "filtro_opciones":
      return /^Filtro de opciones de ".*"$/s.test(nombre) ? "Filtro de opciones" : nombre;
    case "calculo":
      return /^Valor calculado de ".*"$/s.test(nombre) ? "Valor calculado" : nombre;
    default:
      return nombre;
  }
}
