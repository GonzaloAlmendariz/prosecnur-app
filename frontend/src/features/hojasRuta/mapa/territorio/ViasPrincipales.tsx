import { useState } from "react";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { LoadingBlock } from "../../../../components/States";
import { Route } from "../../../../vendor/lucide-react";
import { longitudLegible, type GrupoVias } from "../lienzo/calles";
import { TEXTO_SIN_CALLES, type SinCalles } from "./capaDentro";
import "./viasPrincipales.css";

/** Cuántas vías se ven por grupo antes de pedir el resto (la lista no abre otro scroll dentro del inspector, C4). */
export const VIAS_A_LA_VISTA = 6;

const PLURAL: Record<GrupoVias["rango"], string> = { 3: "vías expresas", 2: "avenidas", 1: "jirones" };

type Props = {
  /** null mientras cargan las calles del distrito. */
  grupos: readonly GrupoVias[] | null;
  sinCalles: SinCalles | null;
  resaltada: string | null;
  encuadrada: string | null;
  onResaltar: (clave: string | null) => void;
  onEncuadrar: (clave: string) => void;
};

/**
 * Vías principales del distrito en la tarjeta del inspector (Z4): agrupadas por jerarquía, cada una una vez y de la
 * más larga a la más corta. Al pasar el puntero (o el foco) se resalta en el mapa; el clic la encuadra.
 */
export function ViasPrincipales({ grupos, sinCalles, resaltada, encuadrada, onResaltar, onEncuadrar }: Props) {
  const [abiertos, setAbiertos] = useState<ReadonlySet<number>>(() => new Set());
  const conNombre = grupos?.some((g) => g.vias.length) ?? false;
  return (
    <section className="hr-vias" aria-labelledby="hr-vias-titulo">
      <h3 id="hr-vias-titulo" className="hr-vias-titulo">Vías principales</h3>
      {grupos === null ? (
        <LoadingBlock variant="inline" label="Cargando las calles del distrito" />
      ) : sinCalles ? (
        <EstadoVacio icono={<Route size={16} />} titulo="Sin mapa de calles" descripcion={TEXTO_SIN_CALLES[sinCalles]} />
      ) : !conNombre ? (
        <EstadoVacio icono={<Route size={16} />} titulo="Vías sin nombre" descripcion="La cartografía de este distrito no trae el nombre de sus vías." />
      ) : (
        <div className="hr-vias-grupos" data-qa-geometry-group="hojas-ruta/vias-principales" data-qa-geometry-contract="intrinsic">
          {grupos.map((g) => {
            const abierto = abiertos.has(g.rango);
            const vistas = abierto ? g.vias : g.vias.slice(0, VIAS_A_LA_VISTA);
            return (
              <div key={g.rango} className="hr-vias-grupo" data-qa-geometry-member="">
                <h4>
                  {g.titulo} <span>{g.vias.length}</span>
                </h4>
                <ul onMouseLeave={() => onResaltar(null)} data-qa-geometry-group={`hojas-ruta/vias-rango-${g.rango}`} data-qa-geometry-contract="equal">
                  {vistas.map((v) => (
                    <li key={v.clave}>
                      <button
                        type="button"
                        className="hr-vias-fila"
                        aria-pressed={encuadrada === v.clave}
                        data-resaltada={resaltada === v.clave || undefined}
                        title={`${v.nombre}: encuadrar en el mapa`}
                        onMouseEnter={() => onResaltar(v.clave)}
                        onFocus={() => onResaltar(v.clave)}
                        onBlur={() => onResaltar(null)}
                        onClick={() => onEncuadrar(v.clave)}
                      >
                        <i className="hr-via-muestra" data-rango={g.rango} aria-hidden="true" />
                        <span>{v.nombre}</span>
                        <small>{longitudLegible(v.longitudM)}</small>
                      </button>
                    </li>
                  ))}
                </ul>
                {g.vias.length > VIAS_A_LA_VISTA ? (
                  <button
                    type="button"
                    className="hr-vias-mas"
                    aria-expanded={abierto}
                    onClick={() => setAbiertos((prev) => {
                      const sig = new Set(prev);
                      if (sig.has(g.rango)) sig.delete(g.rango);
                      else sig.add(g.rango);
                      return sig;
                    })}
                  >
                    {abierto ? "Ver menos" : `Ver las ${g.vias.length} ${PLURAL[g.rango]}`}
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
