// Telefónica › Entrega › Traspaso a Monitoreo (ADR 0155 §3, etapa 7; vista `telefonica.entrega.traspaso` del
// prototipo aprobado): el libro de barrido, las bases de supervisión por corte y los cortes que vuelven a Material.
// Usa la tabla y el vocabulario de campanas/filasDelTraspaso.ts; las filas de la campaña telefónica viven aquí desde
// la etapa 7 porque leen también la supervisión de la campaña.
//
// Regla del traspaso: cada fila sale de un dato real. Un estado que no se pudo leer es "Sin dato" con su causa.

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import type { SupervisionTelefonica } from "../../../api/materialTelefonicaSupervision";
import type { FilaDelTraspaso } from "../campanas/filasDelTraspaso";
import { nombrarCortes } from "./modeloCortes";

/** La supervisión de la campaña: `null` mientras se lee, `"error"` si la lectura falló. */
export type LecturaDeSupervision = SupervisionTelefonica | null | "error";

const DETALLE_DEL_LIBRO = "Status, intentos y responsable de cada caso";

/** Causa del libro cuando Monitoreo no lo toma de Material (`barrido.monitoreo_lo_toma`). */
export const CAUSA_OTRO_DOCUMENTO = "Monitoreo lee otro documento como barrido, conectado a mano en Insumos › Fuentes.";
export const CAUSA_OTRO_PAPEL = "Monitoreo tiene esta pestaña conectada como otra fuente, no como barrido.";

/** Lo que la cabecera de la campaña dice de su barrido; sale de la misma lectura que la fila del traspaso. */
export function lecturaDelBarrido(barrido: ConfigTelefonica["barrido"]): { label: string; tone: "success" | "warn" | "neutral" } {
  if (!barrido.construido) return { label: "Sheets del barrido sin crear", tone: "neutral" };
  if (barrido.del_cliente) return { label: "Conectado en Monitoreo", tone: "success" };
  if (barrido.monitoreo_lo_toma === "otro_documento") return { label: "Monitoreo lee otro documento", tone: "warn" };
  if (barrido.monitoreo_lo_toma === "otro_papel") return { label: "Conectado como otra fuente", tone: "warn" };
  if (barrido.conectado_en_monitoreo || barrido.monitoreo_lo_toma === "material") {
    return { label: "Conectado en Monitoreo", tone: "success" };
  }
  return { label: "Sin conectar en Monitoreo", tone: "warn" };
}

function filaDelLibro({ barrido }: ConfigTelefonica): FilaDelTraspaso {
  const base = { id: "libro", que: "Libro de barrido", como: "toma" as const, donde: "Insumos › Fuentes" };
  if (!barrido.construido) {
    return { ...base, detalle: DETALLE_DEL_LIBRO, estado: "sin-entregar", rotuloEstado: "Sin crear", causa: "Se crea en Material › Salida a campo › Entrega al equipo." };
  }
  // El Sheets que Monitoreo ya leía, tomado por la campaña: no se subió nada, Monitoreo sigue con su conexión.
  if (barrido.del_cliente) {
    return { ...base, detalle: `${DETALLE_DEL_LIBRO}; el Sheets que ya leía Monitoreo`, estado: "al-dia", rotuloEstado: "Conectado" };
  }
  const detalle = `${DETALLE_DEL_LIBRO}; subido al Drive del estudio`;
  switch (barrido.monitoreo_lo_toma) {
    case "material":
      return { ...base, detalle, estado: "al-dia", rotuloEstado: "En Drive" };
    case "otro_documento":
      return { ...base, detalle, estado: "desactualizado", rotuloEstado: "Otro documento", causa: CAUSA_OTRO_DOCUMENTO };
    case "otro_papel":
      return { ...base, detalle, estado: "desactualizado", rotuloEstado: "Con otro papel", causa: CAUSA_OTRO_PAPEL };
    default:
      // Backend anterior a la etapa 7: Monitoreo solo lo lee si se conectó a mano.
      return barrido.conectado_en_monitoreo
        ? { ...base, detalle, estado: "al-dia", rotuloEstado: "En Drive" }
        : { ...base, detalle, estado: "sin-entregar", rotuloEstado: "Sin conectar", causa: "Monitoreo todavía no lo tiene entre sus fuentes." };
  }
}

/** "I, II y III". Sin `enumerar`: ante un numeral romano ("II") cambiaría la "y" por "e". */
function conY(partes: readonly string[]): string {
  return partes.length <= 1 ? partes[0] ?? "" : `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
}

/** "I" de "Corte I"; un nombre propio que no empieza por "Corte " se usa entero. */
function numeroDelCorte(nombre: string): string {
  return nombre.replace(/^Corte\s+/i, "");
}

/** "Corte I subido", "Cortes I y II subidos". */
export function rotuloDeCortesSubidos(nombres: readonly string[]): string {
  if (nombres.length === 1) return `${nombres[0]} subido`;
  return `Cortes ${conY(nombres.map(numeroDelCorte))} subidos`;
}

function causaDeLectura(lectura: LecturaDeSupervision): string | null {
  if (lectura === "error") return "No se pudo leer la supervisión de la campaña.";
  return lectura?.causa ?? null;
}

function filaDeBases(lectura: LecturaDeSupervision): FilaDelTraspaso {
  const base = {
    id: "bases-supervision", que: "Bases de supervisión", detalle: "Una por corte de supervisión, con el Status final del supervisor",
    como: "toma" as const, donde: "Control › Supervisión",
  };
  if (lectura === null) return { ...base, estado: "sin-dato", rotuloEstado: "Leyendo" };
  const causa = causaDeLectura(lectura);
  if (lectura === "error" || causa) return { ...base, estado: "sin-dato", causa: causa ?? undefined };
  const cortes = nombrarCortes(lectura.cortes);
  if (!cortes.length) return { ...base, estado: "sin-entregar", rotuloEstado: "Sin cortes", causa: "Los cortes se fechan en Material › Seguimiento › Cortes de supervisión." };
  // Monitoreo lee la base de un corte cuando está en un Sheets (creado en Drive o pegado); el Excel no le llega.
  const subidos = cortes.filter((k) => k.generada?.tipo === "sheets").map((k) => k.nombre);
  if (!subidos.length) {
    return { ...base, estado: "sin-entregar", rotuloEstado: "Sin subir", causa: "La base de cada corte se sube en Material › Seguimiento › Cortes de supervisión." };
  }
  return { ...base, estado: "al-dia", rotuloEstado: rotuloDeCortesSubidos(subidos) };
}

function filaDeCortes(lectura: LecturaDeSupervision): FilaDelTraspaso {
  const base = {
    id: "cortes-supervision", que: "Cortes de supervisión", detalle: "Qué casos entran en cada corte lo decide Monitoreo y vuelve a Material",
    como: "vuelve" as const, donde: "Control › Supervisión",
  };
  if (lectura === null) return { ...base, estado: "sin-dato", rotuloEstado: "Leyendo" };
  const causa = causaDeLectura(lectura);
  if (lectura === "error" || causa) return { ...base, estado: "sin-dato", causa: causa ?? undefined };
  const cortes = nombrarCortes(lectura.cortes);
  if (!cortes.length) return { ...base, estado: "sin-entregar", rotuloEstado: "Sin cortes" };
  // `estado` es el del backend; un corte cerrado sin casos espera la selección de Monitoreo.
  const esperando = cortes.filter((k) => k.estado === "esperando" || (k.estado === null && k.casos === null && k.hasta < lectura.hoy));
  if (esperando.length) {
    return { ...base, estado: "sin-entregar", rotuloEstado: "Esperando a Monitoreo", causa: `Sin selección de casos: ${conY(esperando.map((k) => k.nombre))}.` };
  }
  if (!cortes.some((k) => k.casos !== null)) return { ...base, estado: "sin-entregar", rotuloEstado: "Ningún corte cerrado" };
  return { ...base, estado: "al-dia" };
}

export function filasDelTraspasoTelefonico(config: ConfigTelefonica, supervision: LecturaDeSupervision): FilaDelTraspaso[] {
  return [filaDelLibro(config), filaDeBases(supervision), filaDeCortes(supervision)];
}
