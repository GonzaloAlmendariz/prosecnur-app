// Las preguntas adicionales de un segmento en una base (R21): cuando el dato
// se reparte en varias preguntas (un distrito en `distrito_lima` y
// `distrito_otro`), cada una suma su mapa a la escala del segmento. Debajo del
// origen, una caja por adicional con su pregunta, su mapa y "Quitar", y el
// botón "Agregar otra pregunta". La lógica vive en `segmentosAdicionalesModel`.

import type { VariableDeBase } from "../../../api/equivalencias";
import type { CategoriaSegmento } from "../../../api/segmentos";
import { PulsoButton } from "../../../components/PulsoButton";
import { Plus, Trash2 } from "../../../vendor/lucide-react";
import type { LecturaCodigosObservados } from "../useCodigosObservados";
import { PreguntaOrigen } from "../variablesBase/SelectorPreguntas";
import { MapaDeCodigosSegmento } from "./MapaDeCodigosSegmento";
import {
  opcionesParaAdicional,
  puedeAgregarAdicional,
  rotuloAdicional,
  textoReglaAdicionales,
} from "./segmentosAdicionalesModel";
import type {
  AccionSegmento,
  AdicionalBorrador,
  CodigoDeOrigen,
  EntradaBorrador,
  FilaCodigo,
} from "./segmentosModel";

/** Lo que la sección de la base ya calculó de cada adicional. */
export type VistaAdicional = {
  adicional: AdicionalBorrador;
  codigos: CodigoDeOrigen[];
  filas: FilaCodigo[];
  ausente: boolean;
  lectura: LecturaCodigosObservados;
};

export type PreguntasAdicionalesProps = {
  base: string;
  /** Nombre de la base ante el usuario; vacío en un estudio de una base. */
  rotuloBase?: string;
  anclaId: string;
  /** `null` mientras llega el catálogo. */
  opciones: readonly VariableDeBase[] | null;
  entrada: EntradaBorrador;
  vistas: readonly VistaAdicional[];
  escala: readonly CategoriaSegmento[];
  despachar: (a: AccionSegmento) => void;
};

export function PreguntasAdicionales({
  base,
  rotuloBase = base,
  anclaId,
  opciones,
  entrada,
  vistas,
  escala,
  despachar,
}: PreguntasAdicionalesProps) {
  const total = vistas.length;
  const regla = textoReglaAdicionales(total);
  const puedeAgregar = puedeAgregarAdicional(opciones, entrada);
  if (total === 0 && !puedeAgregar) return null;

  return (
    <>
      {total > 0 && (
        // C1: las adicionales son preguntas independientes, de alto propio.
        <div
          className="pulso-seg-adicionales"
          data-qa-geometry-group="carga/segmentos/adicionales"
          data-qa-geometry-contract="intrinsic"
        >
          {vistas.map(({ adicional: a, codigos, filas, ausente, lectura }, i) => {
            const rotulo = rotuloAdicional(i, total);
            const idTitulo = `${anclaId}-${a.clave}`;
            return (
              <div key={a.clave} className="pulso-seg-adicional" role="group" aria-labelledby={idTitulo} data-qa-geometry-member>
                <div className="pulso-seg-adicional-cabeza">
                  <h4 id={idTitulo} className="pulso-seg-adicional-titulo">
                    {rotulo} {a.origen && <small>{a.origen}</small>}
                  </h4>
                  <PulsoButton
                    variant="ghost"
                    size="sm"
                    className="pulso-armon-btn"
                    aria-label={`Quitar ${rotulo.toLowerCase()} de ${rotuloBase || "la base"}`}
                    onClick={() => despachar({ tipo: "adicional-quitar", base, adicional: a.clave })}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    Quitar
                  </PulsoButton>
                </div>
                {opciones !== null && (
                  <PreguntaOrigen
                    opciones={opcionesParaAdicional(opciones, entrada, a.clave)}
                    variable={a.origen}
                    soloConLista={false}
                    rotulo={`${rotulo} en ${rotuloBase || "la base"}`}
                    etiquetaBuscar={`Buscar la ${rotulo.toLowerCase()} en ${rotuloBase || "la base"}`}
                    onElegir={(variable) => despachar({ tipo: "adicional-origen", base, adicional: a.clave, variable })}
                  />
                )}
                {a.origen && (
                  <MapaDeCodigosSegmento
                    base={base}
                    rotuloBase={rotuloBase}
                    pregunta={a}
                    adicional={a.clave}
                    codigos={codigos}
                    filas={filas}
                    ausente={ausente}
                    lectura={lectura}
                    escala={escala}
                    conPregunta
                    despachar={despachar}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
      {regla && <p className="pulso-armon-ayuda">{regla}</p>}
      {puedeAgregar && (
        <div className="pulso-seg-adicional-agregar">
          <PulsoButton
            variant="secondary"
            size="sm"
            className="pulso-armon-btn"
            onClick={() => despachar({ tipo: "adicional-agregar", base })}
          >
            <Plus size={13} aria-hidden="true" />
            Agregar otra pregunta
          </PulsoButton>
        </div>
      )}
    </>
  );
}
