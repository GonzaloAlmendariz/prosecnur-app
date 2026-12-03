import type { ReactNode } from "react";
import { SelectorPlegable } from "../lienzo/SelectorPlegable";
import "./vistaDistrito.css";
import { CAPAS_DENTRO, type CapaDentro, type SinCalles } from "./capaDentro";

/** Selector de la capa dentro de un distrito: el plegable del lienzo, con "Calles" primero. */
export function SelectorCapaDentro({ capa, onCapa, sinManzanas = false }: { capa: CapaDentro; onCapa: (c: CapaDentro) => void; sinManzanas?: boolean }) {
  // Un distrito fuera de las ciudades del atlas no tiene manzanas ni calles: solo su capa de centros poblados.
  const opciones = sinManzanas ? CAPAS_DENTRO.filter(([c]) => c === "centros") : CAPAS_DENTRO;
  return <SelectorPlegable opciones={opciones} activa={capa} onCambio={onCapa} etiqueta="Capa del distrito" data-capa-dentro="" />;
}

/**
 * Leyenda de la capa "Calles": los tres grosores. Sin calles no hay leyenda ni aviso sobre el mapa: la causa la dice una
 * sola vez el vacío de "Vías principales", en el inspector y en todos los anchos (Z15 c: en Cayma a 1366 salía tres veces,
 * en la leyenda, en un aviso flotante y en el inspector).
 */
export function leyendaCalles(sinCalles: SinCalles | null): ReactNode {
  if (sinCalles) return null;
  return (
    <>
      <span><i className="hr-via-muestra" data-rango="3" />Vía expresa</span>
      <span><i className="hr-via-muestra" data-rango="2" />Avenida</span>
      <span><i className="hr-via-muestra" data-rango="1" />Jirón</span>
    </>
  );
}
