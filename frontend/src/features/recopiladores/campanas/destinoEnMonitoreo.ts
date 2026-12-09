// Dónde lee Monitoreo cada insumo del Traspaso, como dirección navegable.
//
// Cada fila del Traspaso dice "Sección › Pestaña" con los rótulos que ve el usuario en Monitoreo. Aquí ese texto
// se busca en el catálogo de pestañas de Monitoreo (`MONITOREO_PESTANAS`) del modo de la campaña: si existe, la
// fila lleva directo a esa pestaña; si no existe, no se inventa un destino (y el test de contrato falla, porque
// el rótulo quedó viejo). Así el texto de la fila y el enlace nunca dicen cosas distintas.

import {
  MONITOREO_PESTANAS,
  type MonitoreoModoId,
  type MonitoreoSeccionId,
  type PestanaMonitoreoCatalogo,
} from "../../../lib/navegacion/catalogos/monitoreo";
import { serializarDireccion } from "../../../lib/navegacion/direccion";

/** Rótulo de cada sección de Monitoreo, como se lee en su barra. */
const ROTULO_DE_SECCION: Readonly<Partial<Record<MonitoreoSeccionId, string>>> = {
  insumos: "Insumos",
  modelo: "Modelo",
  control: "Control",
  avance: "Avance",
};

const normal = (s: string) => s.trim().toLocaleLowerCase("es-PE");

/**
 * La dirección de Monitoreo que nombra `donde` ("Control › Equipo", "Control", "Insumos › Fuentes, Entrega de
 * Material") en el modo dado, o `null` si ese lugar no existe en Monitoreo.
 */
export function destinoEnMonitoreo(modo: MonitoreoModoId, donde: string): string | null {
  // Lo que va después de la coma es una aclaración ("Entrega de Material"), no parte de la dirección.
  const [lugar] = donde.split(",");
  const [rotuloSeccion, rotuloPestana] = lugar.split("›").map((p) => p.trim());
  const secciones = MONITOREO_PESTANAS[modo] as Partial<Record<MonitoreoSeccionId, readonly PestanaMonitoreoCatalogo[]>>;
  const seccion = (Object.keys(ROTULO_DE_SECCION) as MonitoreoSeccionId[])
    .find((s) => normal(ROTULO_DE_SECCION[s] ?? "") === normal(rotuloSeccion ?? ""));
  if (!seccion || !secciones[seccion]) return null;
  if (!rotuloPestana) return serializarDireccion({ modulo: "monitoreo", modo, seccion });
  const pestana = secciones[seccion]?.find((p) => normal(p.label) === normal(rotuloPestana));
  return pestana ? serializarDireccion({ modulo: "monitoreo", modo, seccion, pestana: pestana.id }) : null;
}
