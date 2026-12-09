import { fechaDelEnvio, duracionDeCaso, type CasoDeDuracion } from "./calidadDuracionModelo";
import { codigoALaVista } from "./FichaDelCaso";
import { formatoConteo } from "../../../../lib/formatoNumero";

const enAlerta = (caso: CasoDeDuracion) => caso.clase === "corta" || caso.clase === "muy_corta";

/**
 * Los envíos cortos de un responsable como texto para mandárselos al
 * supervisor: una línea por caso con código, fecha, duración y por qué entra.
 * Monitoreo no reasigna ni anula: la revisión se hace en campo.
 */
export function mensajeDeCasosCortos(nombre: string, casos: readonly CasoDeDuracion[], umbral: string): string {
  const titulo = `Envíos válidos de ${nombre} en el 10 % más corto o de menos de ${umbral} (${formatoConteo(casos.length)})`;
  const lineas = casos.map((caso) => [
    codigoALaVista(caso.caso || caso.responseId) || "Sin código",
    caso.fecha ? fechaDelEnvio(caso.fecha) : "Sin fecha",
    duracionDeCaso(caso.segundos),
    enAlerta(caso) ? `Menos de ${umbral}` : "10 % más corto",
  ].join(", "));
  return [titulo, ...lineas].join("\n");
}
