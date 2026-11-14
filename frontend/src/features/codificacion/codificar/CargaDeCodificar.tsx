import { Skeleton } from "../../../components/Skeleton";
import { PanelDeMesa } from "../../../components/procesamiento/PanelDeMesa";
import { MessageSquare, Tags } from "../../../vendor/lucide-react";

/** Filas fantasma de la lista de respuestas y tarjetas de la de códigos: las de una pregunta corriente. */
const FILAS = 8;
const TARJETAS = 4;
const PREGUNTAS = 6;

/**
 * La mesa mientras llegan las respuestas (plan 8.3): las dos columnas en su sitio, con la silueta de lo
 * que traen (la pregunta en dos renglones, la barra del buscador, las filas y las tarjetas). Ninguna cifra
 * se escribe hasta tenerla, y la única señal en movimiento es el brillo de la silueta. No escribe
 * `data-audit-ready`: esa marca es de la vista con datos.
 */
export function CargaDeCodificar({ rotulo }: { rotulo: string }) {
  return (
    <>
      <PanelDeMesa zona="respuestas" titulo="Respuestas" icono={<MessageSquare size={15} />} ocupado>
        <div className="pulso-cc-carga" role="status" aria-busy="true">
          <span className="pulso-sr-only">{rotulo}</span>
          <div className="pulso-cc-carga-pregunta" aria-hidden="true">
            <Skeleton forma="texto" ancho="4.5rem" alto={22} className="pulso-skeleton--pastilla" />
            <Skeleton forma="titulo" ancho="62%" />
            <span className="pulso-cc-carga-tipo">
              <Skeleton forma="texto" ancho="3.5rem" alto={18} className="pulso-skeleton--pastilla" />
              <Skeleton forma="texto" ancho="3.5rem" alto={18} className="pulso-skeleton--pastilla" />
              <Skeleton forma="texto" ancho="9rem" alto={10} />
            </span>
          </div>
          <div className="pulso-cc-carga-busca" aria-hidden="true">
            <Skeleton forma="texto" alto={28} className="pulso-skeleton--pastilla" />
          </div>
          <div className="pulso-cc-carga-filas" aria-hidden="true">
            {Array.from({ length: FILAS }, (_, i) => (
              <Skeleton key={i} forma="fila" />
            ))}
          </div>
        </div>
      </PanelDeMesa>
      <PanelDeMesa zona="codigos" titulo="Códigos" icono={<Tags size={15} />} ocupado>
        <div className="pulso-cc-carga-filas" aria-hidden="true">
          {Array.from({ length: TARJETAS }, (_, i) => (
            <Skeleton key={i} forma="card" alto="4.5rem" />
          ))}
        </div>
      </PanelDeMesa>
    </>
  );
}

/** La lista de preguntas mientras se leen: filas con la anatomía de la real (etiqueta, tipo y barra). */
export function CargaDePreguntas() {
  return (
    <ul className="pulso-cc-preguntas-lista" aria-hidden="true">
      {Array.from({ length: PREGUNTAS }, (_, i) => (
        <li key={i} className="pulso-cc-carga-pregunta-fila">
          <Skeleton forma="texto" ancho={i % 2 ? "78%" : "90%"} />
          <Skeleton forma="texto" ancho="48%" alto={10} />
          <Skeleton forma="texto" alto={4} />
        </li>
      ))}
    </ul>
  );
}
