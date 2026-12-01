import { useEffect, useState } from "react";
import type { ProyectoAbierto, ProyectosAbiertosApi } from "../../features/project/types";
import { ordenarAbiertos } from "./lecturaProyecto";

/** La API de varios proyectos (ADR 0154), o null fuera de Electron o con un shell anterior. */
export function apiDeProyectos(): ProyectosAbiertosApi | null {
  if (typeof window === "undefined") return null;
  return window.prosecnurApi?.projects ?? null;
}

/**
 * Los proyectos abiertos, ordenados por apertura, vivos con `onChange`. `cargada` distingue "todavía no se sabe"
 * de "no hay ninguno": el lobby no pinta un vacío que no comprobó.
 */
export function useProyectosAbiertos(api: ProyectosAbiertosApi | null) {
  const [estado, setEstado] = useState<{ lista: ProyectoAbierto[]; cargada: boolean }>({ lista: [], cargada: false });
  useEffect(() => {
    if (!api) return undefined;
    let vivo = true;
    const fijar = (lista: ProyectoAbierto[]) => {
      if (vivo) setEstado({ lista: ordenarAbiertos(Array.isArray(lista) ? lista : []), cargada: true });
    };
    const soltar = api.onChange(fijar);
    api.list().then(fijar).catch(() => fijar([]));
    return () => {
      vivo = false;
      soltar();
    };
  }, [api]);
  return estado;
}
