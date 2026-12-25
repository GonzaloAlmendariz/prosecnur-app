// Salida a campo › Paquetes: qué fichas se imprimen y en qué forma (ADR 0170). Une cada unidad del plan con su agenda,
// su aplicador y el estado de su ficha, y filtra por lugar en la muestra, facultad, día y estado.

import type { FichaImprimible } from "../../../api/materialFichas";
import type { CollectionUnit } from "../../../api/recopiladores";
import { fechaDia } from "../../../lib/formatoFecha";
import { fichasDelLote } from "./modeloFichasDelLote";
import { carpetaDeRol } from "./modeloPaquete";

export type FilaDeImpresion = {
  id: string;
  codigo: string;
  curso: string;
  facultad: string;
  /** "Titular", "Reemplazo 1", "Adicional" o "Fuera de la muestra". */
  rol: string;
  /** Código de la titular a la que reemplaza. */
  reemplazaA: string;
  fecha: string;
  hora: string;
  aula: string;
  aplicador: string;
  visita: FichaImprimible["visita"];
  estado: FichaImprimible["estado"];
  generadaEn: string;
  cambios: FichaImprimible["cambios"];
};

export type FiltrosDeImpresion = { rol: string; facultad: string; dia: string; estado: string; busqueda: string };
export type Entrega = "pdf" | "facultad" | "aplicador";

export const TODAS = "todas";
export const CON_FECHA = "con_fecha";
export const SIN_FECHA = "sin_fecha";
export const DESDE_HOY = "desde_hoy";
/** Las aulas que falta visitar: ni aplicadas, ni reemplazadas, ni con rechazo. */
export const POR_APLICAR = "por_aplicar";
export const PENDIENTES = "pendientes";
export const TITULAR = "Titular";
const FUERA_DE_LA_MUESTRA = "Fuera de la muestra";

const ROL_DE_CARPETA: Record<string, string> = { Titulares: TITULAR, Reemplazos: "Reemplazo", Adicionales: "Adicional" };

/** El lugar en la muestra, en singular y sin el cero de la carpeta: "Reemplazo 01" es "Reemplazo 1". */
export function rolDeLaUnidad(unit: CollectionUnit): string {
  const carpeta = carpetaDeRol(unit);
  return ROL_DE_CARPETA[carpeta] ?? carpeta.replace(/ 0+(\d)/, " $1");
}

export function filasDeImpresion(unidades: readonly CollectionUnit[], fichas: readonly FichaImprimible[]): FilaDeImpresion[] {
  const porId = new Map(fichas.map((f) => [f.unit_id, f]));
  const unidad = new Map(unidades.map((u) => [u.unit_id, u]));
  return fichasDelLote(unidades).map((l) => {
    const f = porId.get(l.unitId);
    const u = unidad.get(l.unitId);
    return {
      id: l.unitId, codigo: l.codigo, curso: l.curso, facultad: l.facultad,
      rol: u ? rolDeLaUnidad(u) : l.rol, reemplazaA: l.reemplazaA,
      fecha: f?.fecha ?? "", hora: f?.hora ?? "", aula: f?.aula ?? "", aplicador: f?.aplicador ?? "", visita: f?.visita ?? "",
      estado: f?.estado ?? "sin_generar", generadaEn: f?.generada_en ?? "", cambios: f?.cambios ?? [],
    };
  });
}

/** La que no tiene ficha y ya tiene día o se agregó a mano, o la que se imprimió y cambió, si su visita sigue pendiente. */
export function porActualizar(f: Pick<FilaDeImpresion, "estado" | "fecha" | "visita" | "rol">): boolean {
  if (f.visita) return false;
  return f.estado === "cambio" || (f.estado === "sin_generar" && (f.fecha !== "" || f.rol === FUERA_DE_LA_MUESTRA));
}

/** El día de hoy en la hora de esta computadora, como lo escribe la agenda: "2026-05-04". */
export function diaDeHoy(ahora: Date = new Date()): string {
  const dos = (v: number) => String(v).padStart(2, "0");
  return `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}`;
}

const PLURAL: Record<string, string> = { [TITULAR]: "Titulares", Adicional: "Adicionales" };
const n = (v: number) => v.toLocaleString("es-PE");
const cuentas = (valores: readonly string[]) => {
  const m = new Map<string, number>();
  for (const v of valores) if (v) m.set(v, (m.get(v) ?? 0) + 1);
  return m;
};

export type OpcionDeFiltro = { value: string; label: string };

/** Las opciones del filtro por lugar en la muestra: titulares, cada nivel de reemplazo, adicionales y las agregadas a mano. */
export function opcionesDeMuestra(lugares: readonly string[]): OpcionDeFiltro[] {
  const orden = (rol: string) => (rol === TITULAR ? "0" : rol.startsWith("Reemplazo") ? `1${rol.replace(/\D/g, "").padStart(3, "0")}` : rol === "Adicional" ? "2" : "3");
  const roles = [...cuentas(lugares)].sort((a, b) => orden(a[0]).localeCompare(orden(b[0])));
  return [{ value: TODAS, label: `Toda la muestra (${n(lugares.length)})` }, ...roles.map(([r, c]) => ({ value: r, label: `${PLURAL[r] ?? r} (${n(c)})` }))];
}

export function opcionesDeFiltro(filas: readonly FilaDeImpresion[], hoy: string = diaDeHoy()): Record<"rol" | "facultad" | "dia" | "estado", OpcionDeFiltro[]> {
  const facultades = [...cuentas(filas.map((f) => f.facultad))].sort((a, b) => a[0].localeCompare(b[0], "es"));
  const dias = [...cuentas(filas.map((f) => f.fecha))].sort((a, b) => a[0].localeCompare(b[0]));
  const conFecha = filas.filter((f) => f.fecha).length;
  const desdeHoy = filas.filter((f) => f.fecha >= hoy).length;
  const pendientes = filas.filter((f) => f.estado !== "al_dia" && !f.visita).length;
  const porAplicar = filas.filter((f) => !f.visita).length;
  return {
    rol: opcionesDeMuestra(filas.map((f) => f.rol)),
    facultad: [{ value: TODAS, label: "Todas las facultades" }, ...facultades.map(([f, c]) => ({ value: f, label: `${f} (${n(c)})` }))],
    dia: [
      { value: TODAS, label: "Todas las fechas" },
      ...(desdeHoy && desdeHoy < conFecha ? [{ value: DESDE_HOY, label: `Desde hoy (${n(desdeHoy)})` }] : []),
      { value: CON_FECHA, label: `Con fecha (${n(conFecha)})` },
      { value: SIN_FECHA, label: `Sin fecha (${n(filas.length - conFecha)})` },
      ...dias.map(([d, c]) => ({ value: d, label: `${fechaDia(d)} (${n(c)})` })),
    ],
    estado: [{ value: TODAS, label: "Generadas o no" }, ...(porAplicar < filas.length ? [{ value: POR_APLICAR, label: `Por aplicar (${n(porAplicar)})` }] : []), { value: PENDIENTES, label: `Sin generar o cambiadas (${n(pendientes)})` }],
  };
}

/** Sin tildes ni mayúsculas, para buscar. */
export const plano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es-PE");

export function filtrarFilas(filas: readonly FilaDeImpresion[], f: FiltrosDeImpresion, hoy: string = diaDeHoy()): FilaDeImpresion[] {
  const partes = plano(f.busqueda).split(/\s+/).filter(Boolean);
  return filas.filter((x) => {
    if (f.rol !== TODAS && x.rol !== f.rol) return false;
    if (f.facultad !== TODAS && x.facultad !== f.facultad) return false;
    if (f.dia === DESDE_HOY ? !(x.fecha >= hoy) : f.dia === CON_FECHA ? !x.fecha : f.dia === SIN_FECHA ? Boolean(x.fecha) : f.dia !== TODAS && x.fecha !== f.dia) return false;
    if ((f.estado === PENDIENTES || f.estado === POR_APLICAR) && x.visita) return false;
    if (f.estado === PENDIENTES && x.estado === "al_dia") return false;
    if (!partes.length) return true;
    const t = plano(`${x.codigo} ${x.curso} ${x.facultad} ${x.aula} ${x.aplicador}`);
    return partes.every((p) => t.includes(p));
  });
}

/** El orden de las fichas en el PDF. Por fecha, lo que no la tiene va al final. */
export function enOrden(filas: readonly FilaDeImpresion[], porFecha: boolean): string[] {
  if (!porFecha) return filas.map((f) => f.id);
  const clave = (f: FilaDeImpresion) => `${f.fecha || "9999"} ${f.hora || "99"}`;
  return filas.map((f, i) => [f, i] as const).sort((a, b) => clave(a[0]).localeCompare(clave(b[0])) || a[1] - b[1]).map(([f]) => f.id);
}

const CAUSA: Record<FichaImprimible["cambios"][number], string> = { aula: "el aula", plantilla: "la plantilla", enlace: "el enlace" };

export const VISITA: Record<FichaImprimible["visita"], string> = { "": "Pendiente", aplicada: "Aplicada", reemplazada: "Reemplazada", rechazo: "Rechazo" };

/** "Cambió el aula y la plantilla". */
export function causaDelCambio(fila: Pick<FilaDeImpresion, "cambios">): string {
  const partes = fila.cambios.map((c) => CAUSA[c]);
  if (!partes.length) return "";
  return `Cambió ${partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`}`;
}

export function rotuloDeImprimir(entrega: Entrega, fichas: number): string {
  if (!fichas) return "Ninguna ficha elegida";
  const cuantas = `${n(fichas)} ${fichas === 1 ? "ficha" : "fichas"}`;
  if (entrega === "aplicador") return `Generar ${cuantas} por aplicador`;
  return entrega === "facultad" ? `Generar paquete de ${cuantas}` : `Generar PDF de ${cuantas}`;
}
