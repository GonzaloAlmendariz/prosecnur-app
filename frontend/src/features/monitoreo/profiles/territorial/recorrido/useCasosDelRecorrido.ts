import { useEffect, useState } from "react";
import type { EstadoDeCasosDeUmp } from "../avance/useCasosDeUmp";
import { casosEnCache, pedirCasosDeUmp } from "./casosDeUmpEnCache";

function estadoInicial(ump: string | null, version: string): EstadoDeCasosDeUmp {
  if (!ump) return { tipo: "sin-ump" };
  const datos = casosEnCache(ump, version);
  return datos ? { tipo: "listo", ump, datos } : { tipo: "cargando", ump };
}

/** Mismo tipo, misma UMP y, si llegó, los mismos datos: no hace falta otro render. */
function mismoEstado(a: EstadoDeCasosDeUmp, b: EstadoDeCasosDeUmp): boolean {
  if (a.tipo !== b.tipo) return false;
  if (a.tipo === "sin-ump" || b.tipo === "sin-ump") return true;
  if (a.ump !== b.ump) return false;
  return a.tipo !== "listo" || b.tipo !== "listo" || a.datos === b.datos;
}

/**
 * Como `useCasosDeUmp`, con una petición por UMP y corte (`casosDeUmpEnCache`):
 * el doble montaje, una vuelta a la misma UMP o un panel que se vuelve a
 * montar reusan la que ya está en vuelo o llegó.
 */
export function useCasosDelRecorrido(ump: string | null, version = ""): EstadoDeCasosDeUmp {
  const [estado, setEstado] = useState<EstadoDeCasosDeUmp>(() => estadoInicial(ump, version));

  useEffect(() => {
    const inicial = estadoInicial(ump, version);
    setEstado((previo) => (mismoEstado(previo, inicial) ? previo : inicial));
    if (!ump || inicial.tipo === "listo") return undefined;
    let cancelado = false;
    pedirCasosDeUmp(ump, version)
      .then((datos) => {
        if (!cancelado) setEstado({ tipo: "listo", ump, datos });
      })
      .catch((error: unknown) => {
        if (!cancelado) setEstado({ tipo: "error", ump, mensaje: error instanceof Error ? error.message : String(error) });
      });
    return () => {
      cancelado = true;
    };
  }, [ump, version]);

  return estado;
}
