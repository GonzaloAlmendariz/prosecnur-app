import type { ReactNode } from "react";
import "./vistaDistrito.css";
import { CAPAS_DENTRO, TEXTO_SIN_CALLES, type CapaDentro, type SinCalles } from "./capaDentro";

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

/** El aviso sobre el mapa cuando el distrito no tiene calles (Z5): la leyenda se oculta en pantallas angostas. */
export function AvisoSinCalles({ causa }: { causa: SinCalles }) {
  return (
    <p className="hr-sin-calles" role="status">
      <b>Sin mapa de calles.</b> {TEXTO_SIN_CALLES[causa]}
    </p>
  );
}

/** Leyenda de la capa "Calles": los tres grosores, o la causa si el distrito no tiene calles. */
export function leyendaCalles(sinCalles: SinCalles | null): ReactNode {
  if (sinCalles) return <span>Sin mapa de calles. {TEXTO_SIN_CALLES[sinCalles]}</span>;
  return (
    <>
      <span><i className="hr-via-muestra" data-rango="3" />Vía expresa</span>
      <span><i className="hr-via-muestra" data-rango="2" />Avenida</span>
      <span><i className="hr-via-muestra" data-rango="1" />Jirón</span>
    </>
  );
}
