// Datos del banco de listas: el catálogo de ubigeos y la lista de países, pedidos al backend la primera vez que se abre
// el banco y guardados mientras dure la sesión de la app (no cambian entre formularios). Las respuestas y escalas no
// necesitan nada de esto.

import { useCallback, useEffect, useState } from "react";
import { apiCatalogoPaises, apiCatalogoUbigeoTabla, type FuenteDeCatalogo } from "../../../api/catalogoUbigeo";
import type { DatosBanco } from "./modeloBanco";

export type EstadoDatosBanco = {
  datos: DatosBanco;
  cargando: boolean;
  /** Causa en llano si alguno de los dos catálogos no llegó. */
  error: string | null;
  fuentes: { territorio: FuenteDeCatalogo | null; paises: FuenteDeCatalogo | null };
  reintentar: () => void;
};

type Cargado = { datos: DatosBanco; fuentes: EstadoDatosBanco["fuentes"] };

let pedido: Promise<Cargado> | null = null;

/** Los catálogos del banco, pedidos una sola vez por sesión (también los usan los bloques listos). */
export function cargarDatosBanco(): Promise<Cargado> {
  if (!pedido) {
    pedido = Promise.all([apiCatalogoUbigeoTabla(), apiCatalogoPaises()])
      .then(([t, p]) => ({ datos: { territorio: t.filas, paises: p.filas }, fuentes: { territorio: t.fuente, paises: p.fuente } }))
      .catch((e: unknown) => {
        pedido = null;
        throw e;
      });
  }
  return pedido;
}

const VACIO: Cargado = { datos: { territorio: null, paises: null }, fuentes: { territorio: null, paises: null } };

/** Pide los catálogos cuando `activo` pasa a verdadero; con `activo` falso no hace nada. */
export function useDatosBanco(activo: boolean): EstadoDatosBanco {
  const [cargado, setCargado] = useState<Cargado>(VACIO);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!activo || cargado.datos.territorio) return;
    let vivo = true;
    setCargando(true);
    setError(null);
    cargarDatosBanco()
      .then((c) => { if (vivo) setCargado(c); })
      .catch((e: unknown) => { if (vivo) setError(e instanceof Error && e.message ? e.message : "El servidor no respondió."); })
      .finally(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, [activo, cargado.datos.territorio, intento]);

  const reintentar = useCallback(() => setIntento((n) => n + 1), []);
  return { datos: cargado.datos, cargando, error, fuentes: cargado.fuentes, reintentar };
}
