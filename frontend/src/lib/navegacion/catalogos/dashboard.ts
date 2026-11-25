import type { PanelDeclarado } from "../paneles";
import {
  Database,
  Filter,
  GitBranch,
  Layers,
  LayoutDashboard,
  ListChecks,
  MapPin,
  Package,
  Archive,
  ShieldCheck,
  type LucideIcon,
} from "../../../vendor/lucide-react";

export type DashboardPestanaId =
  | "resumen"
  | "relaciones"
  | "base_datos"
  | "dimensiones";

export type PestanaDashboard<Key extends DashboardPestanaId = DashboardPestanaId> = {
  readonly id: Key;
  readonly key: Key;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly to: string;
  readonly layoutPolicy: "viewport";
  readonly direccionPublicada: true;
};

function pestana<const Key extends DashboardPestanaId>(
  key: Key,
  label: string,
  icon: LucideIcon,
): PestanaDashboard<Key> {
  return {
    id: key,
    key,
    label,
    icon,
    to: `/tablero?pestana=${key}`,
    layoutPolicy: "viewport",
    // Publicada desde 2026-08-15: la pestaña activa vivía sólo en el store y
    // el recorrido del QA visual llegaba a Resumen y a ninguna otra. La
    // dirección se resuelve en `DashboardRuta`, que es lo que monta la ruta
    // de admin; el artefacto público corre fuera del Router y no la usa.
    direccionPublicada: true,
  };
}

/**
 * Estructura estable del Dashboard. El manifiesto del backend conserva en
 * runtime disponibilidad y motivo; la configuración decide visibilidad.
 */
export const DASHBOARD_PESTANAS = [
  pestana("resumen", "Resumen", LayoutDashboard),
  pestana("relaciones", "Relaciones", GitBranch),
  pestana("base_datos", "Base de datos", Database),
  pestana("dimensiones", "Dimensiones", Layers),
] as const;

export const DEFAULT_DASHBOARD_PESTANA_ID = DASHBOARD_PESTANAS[0].id;

/**
 * Secciones del módulo (plan de construcción del Dashboard, sección 3.4; ADR 0151,
 * enmienda de secciones). La primera es el Dashboard actual, que conserva el id
 * `dashboard` para que sus direcciones sigan abriendo lo mismo y que el módulo siga
 * aterrizando ahí mientras se construye el tablero nuevo (decisión C1 de Gonzalo).
 * Las otras cuatro son el tablero nuevo.
 */
export const SECCION_DASHBOARD_ANTERIOR = "dashboard";

export type TableroDatosPestanaId = "preguntas" | "filtros" | "agrupaciones" | "minimo" | "territorio";

export type PestanaDatosTablero<Key extends TableroDatosPestanaId = TableroDatosPestanaId> = {
  readonly id: Key;
  readonly key: Key;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly to: string;
  readonly layoutPolicy: "viewport";
  readonly direccionPublicada: true;
};

function pestanaDatos<const Key extends TableroDatosPestanaId>(key: Key, label: string, icon: LucideIcon): PestanaDatosTablero<Key> {
  return { id: key, key, label, icon, to: `/tablero?seccion=datos&pestana=${key}`, layoutPolicy: "viewport", direccionPublicada: true };
}

/**
 * Pestañas de la sección Datos del tablero nuevo (plan de construcción, sección 3.4;
 * etapa E3): catálogo cerrado. Las monta `tablero/datos/SeccionDatos`.
 */
export const TABLERO_PESTANAS_DATOS = [
  pestanaDatos("preguntas", "Preguntas", ListChecks),
  pestanaDatos("filtros", "Filtros", Filter),
  pestanaDatos("agrupaciones", "Agrupaciones", Layers),
  pestanaDatos("minimo", "Cifras y bases", ShieldCheck),
  pestanaDatos("territorio", "Territorio", MapPin),
] as const;

export const SECCIONES_TABLERO = ["datos", "diseno", "recorridos", "publicacion"] as const;
export type SeccionTableroId = (typeof SECCIONES_TABLERO)[number];

export function esSeccionTablero(id: string | null | undefined): id is SeccionTableroId {
  return typeof id === "string" && (SECCIONES_TABLERO as readonly string[]).includes(id);
}

// --- Recorridos del tablero nuevo (ADR 0151, etapa E7) -------------------------------------
//
// La sección Recorridos resuelve `pestana` contra el documento: es el id estable de un
// recorrido. `pestana=nuevo` abre los recorridos listos para crear uno; `foco` es el id de la
// escena elegida. La presentación, la vista del expositor y el patrón de lámina cuelgan de la sección.

/** `pestana=nuevo`: la galería de recorridos listos, aunque el tablero ya tenga recorridos. */
export const PESTANA_RECORRIDO_NUEVO = "nuevo";

/**
 * `panel=maquetas`, retirado (contrato de escenas, sección 5): la composición es un grupo del panel de la escena,
 * no un panel direccionable. Un enlace guardado con este valor abre la sección sin panel y la dirección se
 * reescribe sin él; no se escribe en navegación nueva ni entra a `PANELES_RECORRIDOS`.
 */
export const PANEL_MAQUETAS_RETIRADO = "maquetas";

/** Recorridos › la presentación del recorrido a pantalla completa, desde la lámina de `foco`. */
export const PANEL_PRESENTAR_RECORRIDO: PanelDeclarado = {
  id: "presentar",
  label: "Presentar el recorrido",
  clase: "dialogo",
};

/** Recorridos › la presentación con la vista del expositor (lámina actual, siguiente, nota y reloj). */
export const PANEL_EXPOSITOR_RECORRIDO: PanelDeclarado = {
  id: "expositor",
  label: "Vista del expositor",
  clase: "dialogo",
};

/** Recorridos › el patrón de lámina del recorrido abierto (logo, pie, numeración y márgenes). */
export const PANEL_PATRON_RECORRIDO: PanelDeclarado = {
  id: "patron",
  label: "Patrón de escena",
  clase: "popover",
};

export const PANELES_RECORRIDOS = [
  PANEL_PRESENTAR_RECORRIDO,
  PANEL_EXPOSITOR_RECORRIDO,
  PANEL_PATRON_RECORRIDO,
] as const satisfies readonly PanelDeclarado[];

// --- Diseño del tablero nuevo (ADR 0151) ----------------------------------------------------

/**
 * Diseño › todos los tipos de gráfico del bloque de `foco`, cada uno dibujado con sus cifras y los no disponibles con
 * su causa. Lo abren "Todos los tipos" del inspector, el menú del bloque y la tecla T (`editor/galeria/`).
 */
export const PANEL_TIPOS_DE_GRAFICO: PanelDeclarado = {
  id: "tipos",
  label: "Tipo de gráfico",
  clase: "sideover",
};

export const PANELES_DISENO = [PANEL_TIPOS_DE_GRAFICO] as const satisfies readonly PanelDeclarado[];

// --- Publicación del tablero nuevo (ADR 0151, etapa E8) ------------------------------------

export type TableroPublicacionPestanaId = "paquete" | "publicados";

export type PestanaPublicacionTablero<Key extends TableroPublicacionPestanaId = TableroPublicacionPestanaId> = {
  readonly id: Key;
  readonly key: Key;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly to: string;
  readonly layoutPolicy: "viewport";
  readonly direccionPublicada: true;
};

function pestanaPublicacion<const Key extends TableroPublicacionPestanaId>(key: Key, label: string, icon: LucideIcon): PestanaPublicacionTablero<Key> {
  return { id: key, key, label, icon, to: `/tablero?seccion=publicacion&pestana=${key}`, layoutPolicy: "viewport", direccionPublicada: true };
}

/**
 * Pestañas de la sección Publicación (plan de construcción, sección 3.4; etapa E8): catálogo cerrado. Las monta
 * `tablero/publicacion/SeccionPublicacion`.
 */
export const TABLERO_PESTANAS_PUBLICACION = [
  pestanaPublicacion("paquete", "Paquete", Package),
  pestanaPublicacion("publicados", "Publicados", Archive),
] as const;
