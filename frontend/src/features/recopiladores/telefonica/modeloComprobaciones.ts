// modeloComprobaciones.ts: lo que la campaña telefónica debe tener antes de salir a campo (ADR 0161,
// Revisión). Cada comprobación lee un dato de la configuración y nombra la pestaña que la resuelve; no se
// inventa ninguna que la configuración no permita afirmar.

import type { CasoRevisado, RevisionTelefonica } from "../../../api/materialTelefonicaCasos";
import type { ConfigTelefonica, DiferenciaDelSheets } from "../../../api/materialTelefonica";
import type { GuionTelefonico } from "../../../api/materialTelefonicaGuion";
import { formatoConteo } from "../../../lib/formatoNumero";
import type { Etapa } from "../campanas/etapas";
import { textoSinEntregar } from "./modeloSinEntregar";
import { faltaElEstudio, problemasDelGuion, rellenosPendientes } from "./guion/modeloGuion";

export type Comprobacion = {
  id: string;
  rotulo: string;
  ok: boolean;
  /** Lo que hay (si está bien) o la causa (si falta). */
  detalle: string;
  seccion: Etapa;
  pestana: string;
  /** Los casos con el problema, para verlos sin salir de Revisión. */
  casos?: readonly CasoRevisado[];
};

function plural(n: number, uno: string, varios: string): string {
  return `${formatoConteo(n)} ${n === 1 ? uno : varios}`;
}

const enumerar = (xs: readonly string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}` : xs[0] ?? "");

/** En qué se quedó atrás el Sheets: le faltan columnas, no alcanzan sus filas o sus casos son de un Excel anterior. */
export function textoDeLaDiferencia(d: DiferenciaDelSheets): string {
  const partes = [
    d.ronda ? `es de la ronda ${d.ronda}` : "",
    d.columnas.length ? `no tiene ${d.columnas.length === 1 ? "la columna" : "las columnas"} ${enumerar(d.columnas.map((c) => `"${c}"`))}` : "",
    d.casos > d.filas ? `tiene ${plural(d.filas, "fila", "filas")} para ${plural(d.casos, "caso", "casos")}` : "",
    d.otra_base && !d.ronda ? "sus casos son de un Excel anterior" : "",
  ].filter(Boolean);
  const texto = enumerar(partes);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function comprobacionesTelefonicas(config: ConfigTelefonica): Comprobacion[] {
  const casos = config.muestra + config.backup;
  const sinDefinicion = config.status.filter((s) => !s.definicion.trim()).length;
  const faltanEnLibro = [
    !config.fecha_campo.trim() ? "la fecha de campo" : null,
    !config.enlace_encuesta.trim() ? "el enlace de la encuesta" : null,
  ].filter((x): x is string => Boolean(x));
  return [
    {
      id: "casos",
      rotulo: "Casos del cliente",
      ok: casos > 0,
      detalle: casos > 0
        ? `${plural(config.muestra, "caso", "casos")} de muestra y ${formatoConteo(config.backup)} de respaldo`
        : "La base del cliente no tiene casos todavía",
      seccion: "preparacion",
      pestana: "casos",
    },
    {
      id: "operadores",
      rotulo: "Operadores",
      ok: config.responsables.length > 0,
      detalle: config.responsables.length > 0
        ? plural(config.responsables.length, "operador", "operadores")
        : "Sin operadores, no hay a quién asignar los casos",
      seccion: "preparacion",
      pestana: "operadores",
    },
    {
      id: "status",
      rotulo: "Estados del barrido",
      ok: config.status.length > 0 && sinDefinicion === 0,
      detalle: config.status.length === 0
        ? "El catálogo de estados está vacío"
        : sinDefinicion > 0
          ? `${plural(sinDefinicion, "estado sin definición", "estados sin definición")}: el operador no sabe cuándo usarlo`
          : `${plural(config.status.length, "estado", "estados")} con su definición`,
      seccion: "preparacion",
      pestana: "estados",
    },
    {
      id: "informacion",
      rotulo: "Hoja Información del libro",
      ok: faltanEnLibro.length === 0,
      detalle: faltanEnLibro.length === 0
        ? "Fecha de campo y enlace de la encuesta anotados"
        : `Falta ${faltanEnLibro.join(" y ")}`,
      seccion: "preparacion",
      pestana: "plantilla",
    },
    ...(config.barrido.diferencia ? [{
      id: "sheets",
      rotulo: "Sheets del barrido",
      ok: false,
      detalle: textoDeLaDiferencia(config.barrido.diferencia),
      seccion: "salida" as const,
      pestana: "entrega",
    }] : []),
  ];
}

/**
 * Lo que se revisa en los casos: sin teléfono válido, teléfono repetido y casos que ya respondieron por otro canal. Marca,
 * no quita. Sin casos que revisar no agrega filas (ya lo dice "Casos del cliente").
 */
export function comprobacionesDeCasos(r: RevisionTelefonica): Comprobacion[] {
  if (!r.disponible) return [];
  const fila = (id: string, rotulo: string, x: RevisionTelefonica["repetidos"], bien: string, conCasos: (n: string) => string): Comprobacion => ({
    id, rotulo, seccion: "preparacion", pestana: "casos",
    ok: x.disponible && x.casos === 0,
    detalle: !x.disponible ? x.causa : x.casos === 0 ? bien : conCasos(plural(x.casos, "caso", "casos")),
    casos: x.lista,
  });
  const total = plural(r.total, "caso revisado", "casos revisados");
  return [
    fila("sin-telefono", "Teléfono válido", r.sinTelefono, `${total}, todos con un número válido`, (n) => `${n} sin un número válido`),
    fila("telefono-repetido", "Teléfonos repetidos", r.repetidos, "Ningún número está en más de un caso", (n) => `${n} comparten número con otro`),
    ...(r.sinAsignar ? [{
      ...fila("sin-asignar", "Casos con operador", r.sinAsignar, "Todos los casos de muestra tienen operador", (n) => `${n} de una cuota sin operadores`),
      seccion: "salida" as const, pestana: "asignacion",
    }] : []),
    ...(r.sinEntregar?.total ? [{
      id: "sin-entregar", rotulo: "Cambios sin entregar", ok: false, seccion: "salida" as const, pestana: "entrega",
      detalle: `${textoSinEntregar(r.sinEntregar)} desde la última entrega`,
    }] : []),
    ...(r.reparto.disponible ? [{
      id: "reparto-hoja", rotulo: "Reparto en la hoja de llamadas", seccion: "salida" as const, pestana: "asignacion",
      ok: r.reparto.casos === 0 || r.reparto.conservado,
      detalle: r.reparto.casos === 0
        ? "La hoja y Material tienen el mismo reparto"
        : `${plural(r.reparto.casos, "caso lo trabaja", "casos los trabaja")} otra persona en la hoja${r.reparto.conservado ? ", y se conserva el reparto de Material" : ""}`,
    }] : []),
    ...(r.respondieron ? [fila("ya-respondieron", "Respuestas por otro canal", r.respondieron, "Ningún caso respondió por otro canal", (n) => `${n} ya respondieron por otro canal`)] : []),
  ];
}

/** El guion se puede leer en la llamada: sin datos entre corchetes por completar, con el nombre del estudio y sin campos que ya no existen. */
export function comprobacionDelGuion(g: GuionTelefonico, estudioDeLaFicha?: string): Comprobacion {
  const problemas = problemasDelGuion(g, g.campos);
  const rellenos = [...rellenosPendientes(g), ...(faltaElEstudio(g, estudioDeLaFicha) ? ["el nombre del estudio"] : [])];
  return {
    id: "guion", rotulo: "Guion de llamada", seccion: "preparacion", pestana: "guion",
    ok: !problemas.length && !rellenos.length,
    detalle: problemas[0]?.replace(/\.$/, "") ?? (rellenos.length
      ? `Falta completar ${enumerar(rellenos)}`
      : `${plural(g.pasos.length, "paso", "pasos")} y ${plural(g.objeciones.length, "objeción preparada", "objeciones preparadas")}`),
  };
}
