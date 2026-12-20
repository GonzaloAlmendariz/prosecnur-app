// ¿Se pueden generar los archivos del informe? Una sola regla para el menú "Exportar", la cabecera y Salida.
//
// G14 (revamp de Gráficos aprobado el 2026-12-19) reemplaza a P8 (2026-10-11): exportar no se bloquea. Una lámina que no
// se puede dibujar se omite con aviso y la exportación sigue; los colores que faltan salen con los de la paleta y quedan
// como aviso en la revisión previa, con su arreglo en un clic. Sólo detiene la exportación lo que no deja armar ningún
// archivo: un informe sin láminas, el informe todavía cargando o el informe compartido sin sus bases aprobadas.
export function puedeGenerarInforme({ planSinErrores }: { planSinErrores: boolean; coloresPendientes?: number }): boolean {
  return planSinErrores;
}

/** Qué pasa con los colores que faltan al exportar (G14), igual en la revisión previa y en el menú. */
export const MOTIVO_COLORES_PENDIENTES = "esas respuestas salen con los colores de la paleta mientras no se fijen";

/**
 * Por qué "Exportar" no se puede usar ahora, con su causa. Null si se puede exportar. Los errores del plan ya no cuentan:
 * sus láminas se omiten (G14).
 */
export function motivoSinExportar({ padrePermite, laminas, compartidoSinAprobar = false }: { padrePermite: boolean; laminas: number; compartidoSinAprobar?: boolean }): string | null {
  if (laminas === 0) return "El informe no tiene láminas.";
  if (compartidoSinAprobar) return "El informe compartido se exporta cuando todas sus bases están aprobadas en Analítica.";
  if (!padrePermite) return "El informe todavía se está cargando.";
  return null;
}
