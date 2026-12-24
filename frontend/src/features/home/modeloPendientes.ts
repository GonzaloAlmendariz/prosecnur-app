// Lo que el estudio tiene por atender, en orden: primero lo que cambia una cifra que se publica, luego lo que quedó a
// medias y al final lo que falta empezar. Cada fila dice su motivo con el conteo y su base. El Inicio muestra tres.

import type { ProjectOverview } from "../../api/client";
import type { ProsecnurModuleMeta, ProsecnurModuleSlug } from "../../lib/modules";
import { nodoPorClave } from "../../lib/navegacion/manifiesto";
import { haceCuanto } from "../../lib/tiempoRelativo";
import { leerFecha, fechaCorta } from "../../lib/formatoFecha";
import { casosPorRevisar } from "./lecturaDeMonitoreo";
import type { ModuleCardView } from "./moduleCardModel";

export type Pendiente = {
  clave: string;
  slug: ProsecnurModuleSlug;
  /** Qué hay por atender, con su conteo. */
  motivo: string;
  /** La base del conteo o desde cuándo. */
  base: string;
  accion: { label: string; route: string };
  /** Mientras no cambie, la fila pospuesta sigue oculta. */
  marca: string;
};

export type ModuloDelInicio = { module: ProsecnurModuleMeta; view: ModuleCardView };

export const MAX_PENDIENTES = 3;
/** Un corte con más días que estos, en un campo que no llegó a su meta, está atrasado. */
export const DIAS_DE_UN_CORTE = 7;

const n = (v: number) => v.toLocaleString("es-PE");
const cuenta = (v: number, uno: string, varios: string) => `${n(v)} ${v === 1 ? uno : varios}`;

function rutaDeMonitoreo(family: string, seccion: "control" | "insumos"): string {
  const modo = family === "aulas_universitarias" ? "aulas" : family;
  return nodoPorClave(`monitoreo/${modo}/${seccion}`)?.href ?? "/monitoreo";
}

function diasDesde(iso: string, ahora: number): number | null {
  const fecha = leerFecha(iso);
  if (!fecha) return null;
  const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((dia(new Date(ahora)) - dia(fecha)) / 86400000);
}

export function pendientesDelEstudio(modulos: readonly ModuloDelInicio[], overview: ProjectOverview, ahora: number = Date.now()): Pendiente[] {
  const { facts, metrics } = overview;
  const vista = (slug: ProsecnurModuleSlug) => modulos.find((m) => m.module.slug === slug)?.view;
  const corte = metrics.monitoreo_last_cut || "";
  const salida: Pendiente[] = [];
  const agrega = (slug: ProsecnurModuleSlug, clave: string, motivo: string, base: string, label: string, route: string, conteo: string | number = "") => {
    salida.push({ clave, slug, motivo, base, accion: { label, route }, marca: `${corte}|${conteo}` });
  };

  const monitoreo = vista("monitoreo");
  const m = facts.monitoreo;
  if (monitoreo && m) {
    // La vista ya descarta el conteo mientras el corte se regenera o falta leerlo.
    const porRevisar = monitoreo.state === "warning" ? casosPorRevisar(m) : 0;
    if (porRevisar > 0) {
      agrega("monitoreo", "monitoreo.revisar", cuenta(porRevisar, "caso por revisar", "casos por revisar"),
        m.collected > 0 ? `de ${cuenta(m.collected, "registro", "registros")}` : "",
        "Revisar casos", rutaDeMonitoreo(m.family, "control"));
    }
    const dias = corte ? diasDesde(corte, ahora) : null;
    if (dias !== null && dias > DIAS_DE_UN_CORTE && !(m.target > 0 && m.valid >= m.target)) {
      agrega("monitoreo", "monitoreo.corte", `Último corte del ${fechaCorta(corte, new Date(ahora))}`,
        `hace ${n(dias)} días, con ${m.target > 0 ? `${n(m.valid)} de ${n(m.target)} ${m.valid_label || "válidas"}` : cuenta(m.collected, "registro", "registros")}`,
        "Actualizar datos", rutaDeMonitoreo(m.family, "insumos"));
    }
  }

  const material = facts["material-campo"];
  const vistaMaterial = vista("material-campo");
  if (vistaMaterial?.viz.kind === "progress" && material && material.without_link > 0) {
    agrega("material-campo", "material.enlaces", cuenta(material.without_link, "titular sin enlace", "titulares sin enlace"),
      `de ${n(material.titulares)} titulares`, "Completar enlaces", vistaMaterial.action.route, material.without_link);
  }

  const procesamiento = vista("procesamiento");
  if (procesamiento?.state === "warning") {
    agrega("procesamiento", "procesamiento.revisar", procesamiento.sub, procesamiento.summary ?? "",
      procesamiento.action.label, procesamiento.action.route, procesamiento.sub);
  }

  const tablero = facts.dashboard?.tablero;
  const presentaciones = vista("dashboard");
  if (presentaciones && tablero && tablero.bloques > 0) {
    const paginas = cuenta(tablero.paginas, "página", "páginas");
    if (tablero.enlaces === 0) {
      agrega("dashboard", "dashboard.publicar", "Dashboard sin publicar", `${paginas}, ${cuenta(tablero.bloques, "bloque", "bloques")}`,
        "Publicar", "/tablero?seccion=publicacion");
    } else if (tablero.revision > tablero.revision_publicada) {
      agrega("dashboard", "dashboard.cambios", "Cambios del Dashboard sin publicar", `versión publicada ${haceCuanto(tablero.publicado_en, ahora) || "antes"}`,
        "Publicar", "/tablero?seccion=publicacion", tablero.revision_publicada);
    }
  }

  // Otra alerta del módulo que las filas de arriba no nombran.
  for (const { module: { slug }, view } of modulos) {
    if (view.state !== "warning" || !view.alert || salida.some((p) => p.slug === slug)) continue;
    agrega(slug, `${slug}.alerta`, view.alert, view.sub, view.action.label, view.action.route, view.alert);
  }

  // Lo que falta empezar: solo pasos que hoy se pueden dar, no los que esperan a otro módulo.
  const calculo = vista("calc-muestra");
  if (calculo && facts.calc.macro_familia !== "territorial" && !(overview.protocol.sample_target_n > 0) && !(facts.calc.aulas_titulares > 0)) {
    agrega("calc-muestra", "calculo.empezar", "Muestra sin calcular", "", "Calcular la muestra", calculo.action.route);
  }
  const hojas = vista("hojas-ruta");
  if (hojas && facts.hojas.aplica !== false && facts.hojas.blocks_count === 0 && hojas.state !== "ready" && hojas.state !== "warning") {
    const distritos = facts.hojas.districts_count;
    agrega("hojas-ruta", "hojas.empezar", hojas.sub, distritos > 0 ? cuenta(distritos, "distrito elegido", "distritos elegidos") : "",
      distritos > 0 ? "Generar las rutas" : "Elegir el territorio", hojas.action.route, distritos);
  }
  const formularios = vista("editor-xlsform");
  if (formularios && !(facts.editor.questions_count > 0) && !((facts.editor.instruments_count ?? 0) > 0)) {
    agrega("editor-xlsform", "formularios.empezar", "Cuestionario sin preguntas", "", formularios.action.label, formularios.action.route);
  }
  return salida;
}

/** El módulo no corresponde a este estudio: va en una línea, sin tarjeta. */
export const noAplica = (view: ModuleCardView): boolean => view.state === "pending" && view.statusLabel === "No aplica";

export type Pospuestos = Record<string, string>;

const claveDelAlmacen = (proyecto: string) => `prosecnur:home:pendientes-pospuestos:${proyecto}`;

export function leerPospuestos(proyecto: string, almacen: Pick<Storage, "getItem"> | null): Pospuestos {
  try {
    const valor: unknown = JSON.parse(almacen?.getItem(claveDelAlmacen(proyecto)) ?? "{}");
    return valor && typeof valor === "object" && !Array.isArray(valor)
      ? Object.fromEntries(Object.entries(valor).filter((e): e is [string, string] => typeof e[1] === "string"))
      : {};
  } catch {
    return {};
  }
}

export function guardarPospuestos(proyecto: string, pospuestos: Pospuestos, almacen: Pick<Storage, "setItem"> | null): void {
  try {
    almacen?.setItem(claveDelAlmacen(proyecto), JSON.stringify(pospuestos));
  } catch {
    // Sin almacenamiento, la fila queda pospuesta solo mientras el Inicio esté abierto.
  }
}

/** Una fila pospuesta vuelve cuando llega otro corte o cambia lo que la originó. */
export function separarPospuestos(pendientes: readonly Pendiente[], pospuestos: Pospuestos): { visibles: Pendiente[]; ocultos: Pendiente[] } {
  const oculta = (p: Pendiente) => pospuestos[p.clave] === p.marca;
  return { visibles: pendientes.filter((p) => !oculta(p)), ocultos: pendientes.filter(oculta) };
}
