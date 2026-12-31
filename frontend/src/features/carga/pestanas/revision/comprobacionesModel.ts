// Carga › Revisión (ADR 0142, P4b R4; prototipo "carga-revision"): de la
// revisión que publica el motor (`/api/carga/review`) a la lista de
// comprobaciones de la mesa, la cifra y el estado de la cabecera, y la decisión
// sobre las columnas fuera del formulario. Lógica pura: la vista solo pinta.

import type { ColumnaADeclarar } from "../../../../api/baseVariables";
import type {
  CargaReviewPayload,
  CargaReviewPropia,
  CargaReviewPropias,
  CargaReviewSummaryPayload,
} from "../../../../api/client";
import type { EstadoDePestana } from "../../../../components/procesamiento/CabeceraDePestana";
import { enumerar } from "../../../../lib/enumerar";
import { fechaCorta } from "../../../../lib/formatoFecha";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { cargaReviewFuentesHallazgos } from "../../cargaReviewFuentesModel";
import { textoPorcentajeConDato } from "../../reconciliacionModel";
import { BORRADOR_COLUMNAS_VACIO, columnasADeclarar } from "../../variablesBase/variablesBaseModel";

export type TonoDeComprobacion = "ok" | "aviso" | "error" | "info" | "neutro";

export type ClaveDeComprobacion =
  | "formulario"
  | "respuestas"
  | "columnas"
  | "extra"
  | "codigos"
  | "fuentes"
  | "versiones"
  | "orden"
  | "opciones-sin-leer"
  | "universo"
  | "origen-externo";

export type Comprobacion = {
  clave: ClaveDeComprobacion;
  titulo: string;
  detalle: string;
  tono: TonoDeComprobacion;
  /** Lo que queda por decidir, en la pastilla de la fila. */
  pendientes?: number;
  /** "comprobacion" cuenta en la cifra de la cabecera; "declaracion" es opcional y no se juzga. */
  grupo: "comprobacion" | "declaracion";
};

export type EntradaDeRevision = {
  revision: CargaReviewPayload | null;
  leyendo: boolean;
  tieneFormulario: boolean;
  tieneRespuestas: boolean;
  /** El mapeo de códigos que la vista previa de la subida dejó por confirmar. */
  mapeoPendiente: boolean;
  /** Filas de la base revisada, si el estudio las publica. */
  filas: number | null;
  /** Se ofrece declarar el universo de análisis (misma condición con que se monta el filtro). */
  conUniverso: boolean;
  conOrigenExterno: boolean;
};

const plural = (n: number, uno: string, varios: string) => `${formatoConteo(n)} ${n === 1 ? uno : varios}`;

export function codigosPendientes(entrada: Pick<EntradaDeRevision, "revision" | "mapeoPendiente">): boolean {
  return entrada.mapeoPendiente || Boolean(entrada.revision?.choice_mapping.pending);
}

/** "Resuelto en Validación el 9 dic" cuando ya se decidieron todos los códigos fuera de lista, o `null`. */
export function codigosResueltos(revision: CargaReviewPayload | null): string | null {
  const fuera = revision?.codigos_fuera;
  if (!fuera || fuera.n > 0 || !fuera.preguntas.some((p) => p.resuelta)) return null;
  const dia = fechaCorta(fuera.resueltoEn);
  return dia ? `Resuelto en Validación el ${dia}` : "Resuelto en Validación";
}

/** La base no coincide con el formulario: faltan columnas que el formulario pide. */
export function estructuraIncompatible(revision: CargaReviewPayload | null): boolean {
  if (!revision) return false;
  const c = revision.compatibility;
  return !c.ok || c.status === "incompatible" || c.n_missing > 0;
}

export function comprobacionesDeRevision(entrada: EntradaDeRevision): Comprobacion[] {
  const { revision, leyendo, tieneFormulario, tieneRespuestas, filas } = entrada;
  const lista: Comprobacion[] = [
    {
      clave: "formulario",
      titulo: "Formulario",
      detalle: tieneFormulario ? "Cargado" : "Falta cargarlo en Bases",
      tono: tieneFormulario ? "ok" : "error",
      grupo: "comprobacion",
    },
    {
      clave: "respuestas",
      titulo: "Respuestas",
      detalle: !tieneRespuestas
        ? "Faltan cargarlas en Bases"
        : filas !== null
          ? plural(filas, "fila", "filas")
          : "Cargadas",
      tono: tieneRespuestas ? "ok" : "error",
      grupo: "comprobacion",
    },
  ];
  // Lo que sigue lo dice el motor: mientras lee, o sin revisión, no se afirma nada.
  if (revision && !leyendo) {
    const c = revision.compatibility;
    if (c.applied || c.expected_columns > 0) {
      const incompatible = estructuraIncompatible(revision);
      lista.push({
        clave: "columnas",
        titulo: "Preguntas con su columna",
        detalle: incompatible && c.n_missing > 0
          ? `Faltan ${plural(c.n_missing, "columna", "columnas")} del formulario`
          : `${formatoConteo(c.matched_columns)} de ${formatoConteo(c.expected_columns)}`,
        tono: incompatible ? "error" : "ok",
        pendientes: incompatible && c.n_missing > 0 ? c.n_missing : undefined,
        grupo: "comprobacion",
      });
    }
    lista.push(comprobacionDeColumnasPropias(revision));
    const mapeo = revision.choice_mapping;
    const pendiente = codigosPendientes(entrada);
    // "Coinciden con su lista" se afirma solo si el motor miró los valores (recorrido del 10-12: un 7 en una escala
    // de 1 a 4 pasaba con esa línea en verde).
    const fuera = revision.codigos_fuera ?? null;
    const conFuera = !pendiente && fuera !== null && fuera.n > 0;
    const resueltos = codigosResueltos(revision);
    lista.push({
      clave: "codigos",
      titulo: "Códigos de las opciones",
      detalle: pendiente
        ? `${plural(mapeo.n_questions, "pregunta", "preguntas")} con códigos por confirmar`
        : conFuera
          ? `${plural(fuera.n, "pregunta", "preguntas")} con códigos fuera de su lista`
          : resueltos
            ? resueltos
          : mapeo.status === "confirmed"
            ? "Mapeo confirmado"
            : fuera === null
              ? "Sin revisar los valores"
              : "Coinciden con su lista",
      tono: pendiente || conFuera ? "aviso" : fuera === null && mapeo.status !== "confirmed" ? "info" : "ok",
      pendientes: pendiente && mapeo.n_questions > 0 ? mapeo.n_questions : conFuera ? fuera.n : undefined,
      grupo: "comprobacion",
    });
    const hallazgos = cargaReviewFuentesHallazgos(revision.fuentes);
    if (hallazgos.length > 0) {
      const incompatibles = hallazgos.filter((h) => h.tono === "incompatible").length;
      const porRevisar = hallazgos.filter((h) => h.tono === "pending").length;
      lista.push({
        clave: "fuentes",
        titulo: "Emparejamiento entre fuentes",
        detalle: incompatibles > 0
          ? `${plural(incompatibles, "fuente quedó fuera", "fuentes quedaron fuera")}`
          : porRevisar > 0
            ? `${plural(porRevisar, "aviso", "avisos")} por revisar`
            : plural(hallazgos.length, "fuente emparejada", "fuentes emparejadas"),
        tono: incompatibles > 0 ? "error" : porRevisar > 0 ? "aviso" : "info",
        pendientes: incompatibles + porRevisar > 0 ? incompatibles + porRevisar : undefined,
        grupo: "comprobacion",
      });
    }
    if (revision.procedencia) {
      lista.push({
        clave: "versiones",
        titulo: "Versiones del formulario",
        detalle: `Se recolectó con ${formatoConteo(revision.procedencia.n_versiones)} versiones`,
        tono: "aviso",
        grupo: "comprobacion",
      });
    }
    const sinLeer = revision.opciones_sin_leer;
    if (sinLeer && sinLeer.n > 0) {
      lista.push({
        clave: "opciones-sin-leer",
        titulo: "Columnas de opción sin leer",
        detalle: `${plural(sinLeer.n, "columna no entró", "columnas no entraron")} a su pregunta`,
        tono: "aviso",
        pendientes: sinLeer.n,
        grupo: "comprobacion",
      });
    }
    const orden = revision.orden_editor;
    if (orden) {
      const omitidas = orden.omitidas.length;
      lista.push({
        clave: "orden",
        titulo: "Orden de opciones del editor",
        detalle: omitidas > 0
          ? `${plural(omitidas, "pregunta no lo sigue", "preguntas no lo siguen")}`
          : `${plural(orden.adoptadas.length, "pregunta lo usa", "preguntas lo usan")}`,
        tono: omitidas > 0 || orden.editor_distinto.length > 0 ? "aviso" : "info",
        grupo: "comprobacion",
      });
    }
  }
  if (entrada.conUniverso) {
    lista.push({ clave: "universo", titulo: "Universo de análisis", detalle: "Registros que cuentan", tono: "neutro", grupo: "declaracion" });
  }
  if (entrada.conOrigenExterno) {
    lista.push({ clave: "origen-externo", titulo: "Base preparada fuera", detalle: "Casos y variables retirados antes", tono: "neutro", grupo: "declaracion" });
  }
  return lista;
}

/** Las comprobaciones que piden una decisión o impiden seguir. */
export function pideDecision(c: Comprobacion): boolean {
  return c.grupo === "comprobacion" && (c.tono === "aviso" || c.tono === "error");
}

/**
 * La comprobación que se abre sin que nadie elija: la primera que pide algo.
 * Sin pendientes no se abre ninguna y la mesa dice que no hay nada por decidir.
 */
export function comprobacionInicial(lista: readonly Comprobacion[]): ClaveDeComprobacion | null {
  const error = lista.find((c) => pideDecision(c) && c.tono === "error" && c.clave !== "formulario" && c.clave !== "respuestas");
  return (error ?? lista.find(pideDecision))?.clave ?? null;
}

/**
 * Si la revisión del motor deja algo por decidir. Es la misma lista que pinta
 * la mesa de Revisión, así que la pestaña y la cabecera no se contradicen (la
 * pestaña no puede decir "No hay incidencias" junto a "Por decidir").
 */
export function revisionConPendientes(revision: CargaReviewPayload | null, mapeoPendiente: boolean): boolean {
  if (!revision) return mapeoPendiente;
  return comprobacionesDeRevision({
    revision,
    leyendo: false,
    tieneFormulario: true,
    tieneRespuestas: true,
    mapeoPendiente,
    filas: null,
    conUniverso: false,
    conOrigenExterno: false,
  }).some(pideDecision);
}

export type CifrasDeRevision = { conformes: number; total: number };

export function cifrasDeRevision(lista: readonly Comprobacion[]): CifrasDeRevision {
  const juzgadas = lista.filter((c) => c.grupo === "comprobacion");
  return { conformes: juzgadas.filter((c) => c.tono === "ok" || c.tono === "info").length, total: juzgadas.length };
}

export function estadoDeRevision({
  lista,
  leyendo,
  conInsumos,
  resumen,
}: {
  lista: readonly Comprobacion[];
  leyendo: boolean;
  conInsumos: boolean;
  /** Varias bases: el avance del estudio entero. */
  resumen: CargaReviewSummaryPayload | null;
}): EstadoDePestana | null {
  if (!conInsumos) return null;
  if (leyendo) return { tono: "neutro", texto: "Revisando" };
  if (lista.some((c) => c.grupo === "comprobacion" && c.tono === "error")) return { tono: "bloqueado", texto: "Requiere atención" };
  if (lista.some(pideDecision)) return { tono: "atencion", texto: "Por decidir" };
  if (resumen && !resumen.all_ready) return { tono: "parcial", texto: "Otras bases por decidir" };
  return { tono: "listo", texto: "Sin pendientes" };
}

// ── Columnas fuera del formulario ────────────────────────────────────────────
//
// Un solo criterio, la declaración (ADR 0106; decisión de Gonzalo del
// 2026-12-08): una columna está incorporada si la base la declaró, lo mismo que
// dice Carga › Variables. La reconciliación legada (`reconciliation`) ya no se
// cuenta aquí.

/**
 * "N por incorporar" (aviso) mientras haya columnas sin declarar, "N
 * incorporadas" cuando todas lo están y "Ninguna" sin columnas fuera del
 * formulario. Si el motor no pudo leerlas, no se afirma nada.
 */
export function comprobacionDeColumnasPropias(revision: CargaReviewPayload): Comprobacion {
  const base = { clave: "extra" as const, titulo: "Columnas fuera del formulario", grupo: "comprobacion" as const };
  const p = revision.propias;
  if (!p) return { ...base, detalle: "No se pudieron leer", tono: "aviso" };
  if (p.n_extra === 0) return { ...base, detalle: "Ninguna", tono: "ok" };
  if (p.n_por_incorporar > 0) {
    return {
      ...base,
      detalle: `${formatoConteo(p.n_por_incorporar)} por incorporar`,
      tono: "aviso",
      pendientes: p.n_por_incorporar,
    };
  }
  return { ...base, detalle: plural(p.n_declaradas, "incorporada", "incorporadas"), tono: "ok" };
}

/**
 * Aviso de las columnas sin declarar junto al paso a Validación (decisión de
 * Gonzalo del 2026-12-08): no se exige decidir cada columna antes de seguir,
 * pero se dice cuáles quedan fuera. Una columna sin declarar se conserva en la
 * base y no se analiza (ADR 0106). Nombra hasta tres y cuenta el resto.
 */
export function avisoDeColumnasSinDeclarar(propias: CargaReviewPropias | null | undefined): string | null {
  const faltan = (propias?.extra ?? []).filter((c) => !c.declarada).map((c) => c.name);
  if (faltan.length === 0) return null;
  const nombradas = faltan.length <= 3 ? faltan : [...faltan.slice(0, 2), `${formatoConteo(faltan.length - 2)} más`];
  const sujeto = faltan.length === 1 ? "1 columna sin declarar" : `${formatoConteo(faltan.length)} columnas sin declarar`;
  const verbo = faltan.length === 1 ? "se conserva en la base y no se analiza" : "se conservan en la base y no se analizan";
  return `${sujeto} (${enumerar(nombradas)}): ${verbo}.`;
}

export type FiltroDeColumnas = "por-incorporar" | "incorporadas" | "todas";

export const ROTULO_DE_ESTADO: Record<Exclude<FiltroDeColumnas, "todas">, string> = {
  "por-incorporar": "Por incorporar",
  incorporadas: "Incorporada",
};

export function estadoDeColumna(columna: Pick<CargaReviewPropia, "declarada">): Exclude<FiltroDeColumnas, "todas"> {
  return columna.declarada ? "incorporadas" : "por-incorporar";
}

export function conteoPorEstado(columnas: readonly CargaReviewPropia[]): Record<FiltroDeColumnas, number> {
  const conteo: Record<FiltroDeColumnas, number> = { "por-incorporar": 0, incorporadas: 0, todas: columnas.length };
  for (const c of columnas) conteo[estadoDeColumna(c)] += 1;
  return conteo;
}

/** El filtro con que se abre la tabla: las que faltan incorporar, si hay; si no, todas. */
export function filtroInicial(columnas: readonly CargaReviewPropia[]): FiltroDeColumnas {
  return columnas.some((c) => !c.declarada) ? "por-incorporar" : "todas";
}

export function columnasDelFiltro(columnas: readonly CargaReviewPropia[], filtro: FiltroDeColumnas): CargaReviewPropia[] {
  return filtro === "todas" ? [...columnas] : columnas.filter((c) => estadoDeColumna(c) === filtro);
}

/**
 * Lo que se envía al incorporar: las marcadas que todavía no están declaradas,
 * con la propuesta de Variables (`columnasADeclarar` sobre un borrador sin
 * etiquetas editadas), en el orden de la base. Es el mismo
 * `POST /api/carga/base-variables/declarar` que "Incorporar" en Variables.
 */
export function columnasAIncorporar(columnas: readonly CargaReviewPropia[], marcadas: readonly string[]): ColumnaADeclarar[] {
  return columnasADeclarar(columnas, { ...BORRADOR_COLUMNAS_VACIO, marcadas });
}

/** El dato que trae la columna: "48 (40 %)" o "Vacía". */
export function rotuloConDato(columna: Pick<CargaReviewPropia, "kind" | "n_fill" | "fill_pct">): string {
  if (columna.kind === "vacia" || columna.n_fill <= 0) return "Vacía";
  return `${formatoConteo(columna.n_fill)} (${textoPorcentajeConDato(columna.fill_pct)} %)`;
}
