// El paquete de la base final para Procesamiento (territorial): el universo elegido, el job en el contenedor del
// kit y el resultado, cuyos archivos sueltos (data y XLSForm) van al pie. Lo comparten la tarjeta de la mesa
// anterior y la acción de la portada, que lo sube a su nivel para que el job siga al cambiar de salida.

import { useState } from "react";

import type { MonitoreoProcessingHandoffResult, MonitoreoProcessingHandoffUniverse } from "../../../../../api/monitoreo";
import { useEntrega } from "../../../entregas/useEntrega";
import { archivosDelPaqueteDeProcesamiento } from "../../archivosDeSalidas";

export function useEntregaDeProcesamiento(generar: (universo: MonitoreoProcessingHandoffUniverse) => Promise<MonitoreoProcessingHandoffResult>) {
  const entrega = useEntrega("Entrega a procesamiento", { formato: "zip", articulo: "la" });
  const [universo, setUniverso] = useState<MonitoreoProcessingHandoffUniverse>("processable");
  const [paquete, setPaquete] = useState<MonitoreoProcessingHandoffResult | null>(null);

  const elegirUniverso = (valor: MonitoreoProcessingHandoffUniverse) => {
    setUniverso(valor);
    setPaquete(null);
    entrega.cerrar();
  };

  const descargar = () => {
    setPaquete(null);
    void entrega.ejecutar(async () => {
      const result = await generar(universo);
      setPaquete(result);
      return result;
    });
  };

  return { entrega, universo, elegirUniverso, paquete, sueltos: archivosDelPaqueteDeProcesamiento(paquete), descargar };
}

export type EntregaDeProcesamiento = ReturnType<typeof useEntregaDeProcesamiento>;

/** Los dos universos del paquete, con el rótulo que ve el equipo. */
export const UNIVERSOS_DEL_PAQUETE: ReadonlyArray<{ valor: MonitoreoProcessingHandoffUniverse; rotulo: string }> = [
  { valor: "processable", rotulo: "Procesable (validada + revisión)" },
  { valor: "strict_validada", rotulo: "Sólo validada" },
];
