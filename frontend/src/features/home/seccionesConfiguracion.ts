// Secciones de la configuración global y su lectura desde `?panel=configuracion&foco=…`.
// Archivo liviano: <ConfiguracionHost/> vive en el Layout (bundle principal) y no
// puede importar el diálogo, que se carga diferido.

export type SettingsTab = "project" | "appearance" | "connections" | "vocabulary" | "notes" | "credits";

/** El nombre de cada sección de Ajustes. Un aviso que manda a una la escribe "Ajustes, <nombre>" (mencionesDeAjustes.contract.test.ts). */
export const NOMBRE_DE_SECCION: Readonly<Record<SettingsTab, string>> = {
  connections: "Cuentas conectadas",
  project: "Proyecto",
  appearance: "Pantalla",
  vocabulary: "Vocabulario",
  notes: "Novedades",
  credits: "Acerca de",
};

/** Tarjeta de Conexiones a la que llega un enlace: la configuración abre en Conexiones, desplazada y con el foco en ella. */
export type TarjetaDeConfiguracion = "cloudflare";

/** Lo que se puede pedir al abrir la configuración: una sección o una tarjeta de Conexiones. */
export type DestinoDeConfiguracion = SettingsTab | TarjetaDeConfiguracion;

/** `foco` → tarjeta de Conexiones (`foco=cloudflare`, desde Publicación), o `null`. */
export function tarjetaDeConfiguracion(foco: string | null | undefined): TarjetaDeConfiguracion | null {
  return (foco ?? "").trim().toLowerCase() === "cloudflare" ? "cloudflare" : null;
}

/** `foco` → sección. Acepta "conexiones", el nombre con que enlaza Carga, y una tarjeta de Conexiones. */
export function seccionDeConfiguracion(foco: string | null | undefined): SettingsTab | null {
  const valor = (foco ?? "").trim().toLowerCase();
  if (valor === "conexiones" || tarjetaDeConfiguracion(valor)) return "connections";
  if (valor === "proyecto" || valor === "proteccion" || valor === "project") return "project";
  if (valor === "vocabulario") return "vocabulary";
  if (valor === "appearance" || valor === "connections" || valor === "vocabulary" || valor === "notes" || valor === "credits") return valor;
  return null;
}
