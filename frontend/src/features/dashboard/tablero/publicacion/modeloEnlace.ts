/**
 * Decisiones puras del enlace público en Cloudflare (contrato de publicación en Cloudflare, 3.6 y 3.7): la parte
 * legible del nombre con la regla de R, la dirección completa, la causa y la acción de cada fallo, "En línea
 * desde" y el texto de la confirmación de retiro. Sin React ni red.
 *
 * El sufijo aleatorio lo pone R (`GET /enlace/nombre`): aquí no se inventa. La validación local solo adelanta el
 * motivo de un texto demasiado corto o largo mientras llega la respuesta.
 */

import { causaDelFallo } from "./modeloPublicacion";
import type { ResumenDelPaquete } from "../modelo/tipos";

export type DestinoDePublicacion = "zip" | "html" | "enlace";

export const LEGIBLE_MIN = 3;
export const LEGIBLE_MAX = 40;
/** Ejemplo neutro del campo: nunca el título del tablero, del proyecto ni del estudio. */
export const EJEMPLO_DE_NOMBRE = "resultados-2026";

/** Parte legible igual que `.tablero_enlace_legible`: minúsculas, sin tildes, guiones entre palabras. */
export function parteLegible(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Motivo por el que lo escrito no vale todavía, con los textos de R; null si vale o si no hay nada escrito. */
export function motivoLocal(texto: string): string | null {
  if (!texto.trim()) return null;
  const n = parteLegible(texto).length;
  if (n < LEGIBLE_MIN) return `Al menos ${LEGIBLE_MIN} letras o números, por ejemplo "${EJEMPLO_DE_NOMBRE}".`;
  if (n > LEGIBLE_MAX) return `El nombre tiene ${n} caracteres y el máximo es ${LEGIBLE_MAX}.`;
  return null;
}

/** `https://<nombre>.<subdominio>.workers.dev`; null sin subdominio. */
export function urlDelEnlace(nombre: string | null, subdominio: string | null): string | null {
  if (!nombre || !subdominio) return null;
  return `https://${nombre}.${subdominio}.workers.dev`;
}

/** "resultados-2026-k3f9qa.equipo.workers.dev": la dirección sin el protocolo, para leerla en una fila. */
export function direccionVisible(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

// --- Fallos ---------------------------------------------------------------------------------

export type AccionDelFallo =
  | { id: "revision"; rotulo: "Volver a la revisión" }
  | { id: "conexiones"; rotulo: "Abrir Cuentas conectadas" }
  | { id: "nombre"; rotulo: "Corregir el nombre" }
  | { id: "reintentar"; rotulo: "Reintentar" }
  | { id: "reintentar_activacion"; rotulo: "Reintentar activación" };

export type FalloDelEnlace = { causa: string; accion: AccionDelFallo | null; conRecorridos: boolean };

export const TEXTO_SIN_CONEXION = "Falta conectar Cloudflare en Ajustes";
export const TEXTO_SUBIDA = "No se pudo subir el tablero; el enlace anterior sigue igual.";
export const TEXTO_ACTIVACION = "El tablero se subió pero el enlace no quedó activo.";
export const TEXTO_CANCELADO = "Publicación cancelada; no cambió nada en el enlace.";
export const TEXTO_NO_RESPONDE = "El enlace puede tardar unos minutos en responder.";

const TEXTO_DE_CODIGO: Record<string, string> = {
  E_CLOUDFLARE_SIN_CREDENCIAL: "Falta conectar Cloudflare en Ajustes, Cuentas conectadas.",
  E_CLOUDFLARE_TOKEN: "Cloudflare rechazó el token: revisa que siga activo y que tenga el permiso Workers Scripts: Edit sobre la cuenta.",
  E_CLOUDFLARE_CUENTA: "El identificador de cuenta no corresponde a una cuenta que este token pueda usar.",
  E_CLOUDFLARE_SIN_SUBDOMINIO: "La cuenta de Cloudflare todavía no tiene subdominio: elígelo en Workers y Pages antes de publicar.",
};

const DE_CREDENCIAL = new Set(Object.keys(TEXTO_DE_CODIGO));
const DE_NOMBRE = new Set(["E_CLOUDFLARE_NOMBRE", "E_CLOUDFLARE_NOMBRE_OCUPADO"]);

/**
 * Causa y acción de un fallo de la publicación con enlace (tabla "Fallo a mitad" de 3.7). Un fallo del armado
 * conserva la causa de siempre y vuelve a la revisión; los de la credencial abren Conexiones; los del nombre
 * vuelven a corregirlo; la subida y la red se reintentan; la activación se reintenta con el mismo nombre.
 */
export function falloDelEnlace(codigo: string | null, causaDelMotor: string, resumen: ResumenDelPaquete | null): FalloDelEnlace {
  if (codigo && DE_CREDENCIAL.has(codigo)) {
    return { causa: TEXTO_DE_CODIGO[codigo] ?? causaDelMotor, accion: { id: "conexiones", rotulo: "Abrir Cuentas conectadas" }, conRecorridos: false };
  }
  if (codigo && DE_NOMBRE.has(codigo)) {
    return { causa: causaDelMotor || "El nombre del enlace no vale: escribe otro.", accion: { id: "nombre", rotulo: "Corregir el nombre" }, conRecorridos: false };
  }
  switch (codigo) {
    case "E_CLOUDFLARE_SUBIDA":
      return { causa: TEXTO_SUBIDA, accion: { id: "reintentar", rotulo: "Reintentar" }, conRecorridos: false };
    case "E_CLOUDFLARE_ACTIVACION":
      return { causa: TEXTO_ACTIVACION, accion: { id: "reintentar_activacion", rotulo: "Reintentar activación" }, conRecorridos: false };
    case "E_CLOUDFLARE_RED":
      return { causa: causaDelMotor || "No hubo respuesta de Cloudflare: revisa la conexión a internet y vuelve a intentarlo.", accion: { id: "reintentar", rotulo: "Reintentar" }, conRecorridos: false };
    case "E_CLOUDFLARE_LIMITE":
      return { causa: causaDelMotor || "El tablero supera un límite de Cloudflare.", accion: { id: "revision", rotulo: "Volver a la revisión" }, conRecorridos: false };
    case "E_TABLERO_ENLACE_FALLO":
      return { causa: causaDelMotor || "No se pudo publicar el enlace del tablero.", accion: { id: "reintentar", rotulo: "Reintentar" }, conRecorridos: false };
    default: {
      // El armado del paquete: la causa de siempre, y de vuelta a la revisión.
      const armado = causaDelFallo(codigo, causaDelMotor, resumen);
      return { causa: armado.causa, accion: { id: "revision", rotulo: "Volver a la revisión" }, conRecorridos: armado.conRecorridos };
    }
  }
}

// --- Publicados -------------------------------------------------------------------------------

const DIA_MS = 86_400_000;

/** "hoy", "hace 1 día", "hace 47 días", contado en días de calendario hasta `ahora`. */
export function enLineaDesde(iso: string | null, ahora: Date = new Date()): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const inicio = (x: Date) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const dias = Math.max(0, Math.round((inicio(ahora) - inicio(d)) / DIA_MS));
  if (dias === 0) return "hoy";
  return `hace ${dias} ${dias === 1 ? "día" : "días"}`;
}

/** Texto de la confirmación de "Retirar". */
export function textoDeRetiro(url: string | null, nombre: string): string {
  return `Se borrará ${url ? direccionVisible(url) : nombre} de Cloudflare. Quien tenga el enlace dejará de ver el tablero. No se puede deshacer.`;
}

/** Estado de una fila de Publicados que no es "en línea": ya no está en la cuenta, o de otro proyecto. */
export function avisoDeLaFila(e: { enLaCuenta: boolean | null; enEsteProyecto: boolean; desactualizado: boolean }): string | null {
  if (e.enLaCuenta === false) return "Ya no está en la cuenta de Cloudflare";
  if (!e.enEsteProyecto) return "Publicado desde otro proyecto";
  if (e.desactualizado) return "El tablero cambió después de publicarse";
  return null;
}
