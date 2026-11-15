import type { ReactNode } from "react";
import "./vistaDistrito.css";
import { CAPAS_DENTRO, type CapaDentro, type SinCalles } from "./capaDentro";

/** Selector de la capa dentro de un distrito: el mismo control que el de la ciudad, con "Calles" primero. */
export function SelectorCapaDentro({ capa, onCapa }: { capa: CapaDentro; onCapa: (c: CapaDentro) => void }) {
  return (
    <div className="hr-lienzo-capas" role="group" aria-label="Capa del distrito" data-capa-dentro="">
      {CAPAS_DENTRO.map(([id, label]) => (
        <button key={id} type="button" aria-pressed={capa === id} onClick={() => onCapa(id)}>{label}</button>
      ))}
    </div>
  );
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
