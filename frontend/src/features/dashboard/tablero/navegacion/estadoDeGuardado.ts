// Lo que la barra del tablero dice del guardado: solo los dos estados que piden algo aquí, con su aviso debajo. En
// camino, guardado y sin guardar los dice el indicador del proyecto (features/project/EstadoDelArchivo.tsx).

import type { EstadoDeGuardado } from "../estado/useTableroStore";

export type ClaveDelEstado = "conflicto" | "error";
export type EstadoEnLaBarra = { clave: ClaveDelEstado; texto: string };

const TEXTO_DEL_ESTADO: Readonly<Record<ClaveDelEstado, string>> = {
  conflicto: "El tablero cambió",
  error: "No se pudo guardar",
};

export function estadoEnLaBarra(tablero: EstadoDeGuardado): EstadoEnLaBarra | null {
  return tablero === "conflicto" || tablero === "error" ? { clave: tablero, texto: TEXTO_DEL_ESTADO[tablero] } : null;
}
