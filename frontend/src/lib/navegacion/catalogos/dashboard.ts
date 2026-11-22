import {
  Database,
  Filter,
  GitBranch,
  Layers,
  LayoutDashboard,
  ListChecks,
  MapPin,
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
