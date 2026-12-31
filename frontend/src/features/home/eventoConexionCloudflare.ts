// Aviso de que la conexión con Cloudflare cambió (guardada, probada o quitada en Ajustes, Cuentas conectadas).
// Archivo liviano: lo escuchan Publicación del tablero y la tarjeta, sin importarse entre sí.

export const EVENTO_CONEXION_CLOUDFLARE = "pulso:conexion-cloudflare";

export function avisarConexionCloudflare(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENTO_CONEXION_CLOUDFLARE));
}
