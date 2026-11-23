/**
 * El lienzo dice dónde cae una pregunta que se arrastra desde la biblioteca: registra en `useDestinoDeArrastre` cómo
 * se pasa del puntero a una celda de su rejilla (columnas de ancho fijo, filas medidas porque crecen con el
 * contenido) y devuelve la guía vigente para dibujarla (`CeldaFantasma`).
 */

import { useEffect, useRef, type RefObject } from "react";
import { lugarAlSoltar } from "../../modelo/lugarDeBloque";
import type { ConPosicion } from "../../modelo/rejilla";
import type { Posicion } from "../../modelo/tipos";
import { filaBajoElPunto, type Pasos } from "../geometriaLienzo";
import { useDestinoDeArrastre, type ResolverDeDestino } from "./useDestinoDeArrastre";

export function useGuiaDelLienzo(
  rejilla: RefObject<HTMLDivElement | null>,
  bloques: readonly ConPosicion[],
  leerPasos: () => Pasos,
  leerFilas: () => number[],
): Posicion | null {
  const guia = useDestinoDeArrastre((s) => s.guia);
  const vigentes = useRef(bloques);
  vigentes.current = bloques;
  useEffect(() => {
    const resolver: ResolverDeDestino = (punto, tamano) => {
      const el = rejilla.current;
      if (!el) return null;
      const caja = el.getBoundingClientRect();
      const pasos = leerPasos();
      return lugarAlSoltar(vigentes.current, tamano, {
        col: (punto.x - caja.left) / pasos.col,
        fila: filaBajoElPunto(punto.y - caja.top, leerFilas(), pasos),
      });
    };
    useDestinoDeArrastre.getState().registrar(resolver);
    return () => {
      useDestinoDeArrastre.getState().registrar(null);
      useDestinoDeArrastre.getState().limpiar();
    };
  }, [rejilla, leerPasos, leerFilas]);
  return guia;
}
