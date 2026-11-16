import { useEffect, useState } from "react";
import { apiMonitoreoTerritorialMap, type MonitoreoTerritorialPhase } from "../../../../../api/client";
import { marcasDeGps, type MarcaDeGps } from "./recorridoModel";

export type EstadoDeMarcas = { cargando: boolean; marcas: ReadonlyMap<string, MarcaDeGps> };

const SIN_MARCAS: ReadonlyMap<string, MarcaDeGps> = new Map();

/**
 * La capa de puntos GPS del motor (la misma que usa el mapa de Avance) con el grupo de cada formulario y la marca de
 * UMP que no calza. Si la capa no está preparada se pide prepararla; si falla, el recorrido agrupa por manzana.
 */
export function useGpsDeLaJornada(fase: MonitoreoTerritorialPhase, version: string): EstadoDeMarcas {
  const [estado, setEstado] = useState<EstadoDeMarcas>({ cargando: true, marcas: SIN_MARCAS });
  useEffect(() => {
    let cancelado = false;
    setEstado((previo) => ({ ...previo, cargando: true }));
    const traer = async () => {
      const guardada = await apiMonitoreoTerritorialMap({ phase: fase, layer: "gps_points", allowStale: true, prepare: false });
      const cache = guardada.cache && typeof guardada.cache === "object" ? (guardada.cache as { status?: unknown }) : null;
      if (cache?.status === "valid" && guardada.payload.points?.length) return guardada;
      return apiMonitoreoTerritorialMap({ phase: fase, layer: "gps_points", allowStale: true, prepare: true });
    };
    traer()
      .then((capa) => {
        if (!cancelado) setEstado({ cargando: false, marcas: marcasDeGps(capa.payload.points ?? []) });
      })
      .catch(() => {
        if (!cancelado) setEstado({ cargando: false, marcas: SIN_MARCAS });
      });
    return () => {
      cancelado = true;
    };
  }, [fase, version]);
  return estado;
}
