/**
 * Preguntas de la biblioteca, agrupadas por sección del cuestionario
 * (prototipo aprobado, `22-v14-maq-despues-biblioteca-variables`), con la
 * densidad de una lista de datos: un ícono por tipo de pregunta, el enunciado
 * y, si la pregunta es filtro del tablero, su marca. La fila entera es el botón
 * "Añadir": crea el bloque de la pregunta con su tipo de partida al final de la
 * página.
 */

import { AccionPrincipal, TarjetaAccionable } from "../../../../../components/TarjetaAccionable";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { Filter, Plus, SearchX } from "../../../../../vendor/lucide-react";
import type { Tablero, VariableDeFuente } from "../../modelo/tipos";
import { useArrastreDePregunta } from "../arrastre/ArrastreDePreguntas";
import { IconoDeTipo } from "../controles/IconoDeTipo";
import { gruposDePreguntas, rotuloEnBiblioteca } from "./modeloBiblioteca";
import { useCapasVigentes } from "../../estado/baseVigente";

export type BibliotecaPreguntasProps = {
  tablero: Tablero;
  variables: readonly VariableDeFuente[];
  busqueda: string;
  alAnadir: (v: VariableDeFuente) => void;
  alBorrarBusqueda: () => void;
  alBuscarEnBloques: () => void;
};

/** Una pregunta: la fila entera añade su bloque con un clic y, arrastrada, va al lienzo o a una casilla del panel. */
function FilaDePregunta({ v, rotulo, filtro, alAnadir }: { v: VariableDeFuente; rotulo: string; filtro: boolean; alAnadir: (v: VariableDeFuente) => void }) {
  const arrastre = useArrastreDePregunta({ variable: v.variable, rotulo, tipo: v.tipo });
  return (
    <TarjetaAccionable as="li" variante="fila" className={`tablero-bib-pregunta${arrastre.arrastrando ? " is-arrastrando" : ""}`} data-qa-geometry-member>
      <IconoDeTipo tipo={v.tipo} />
      <AccionPrincipal
        ref={arrastre.ref}
        {...arrastre.listeners}
        className="tablero-accion tablero-bib-pregunta-accion"
        onClick={() => alAnadir(v)}
        aria-label={`Añadir ${rotulo}`}
        title={v.etiqueta}
      >
        <span className="tablero-bib-pregunta-rot">{rotulo}</span>
      </AccionPrincipal>
      {filtro ? (
        <span className="tablero-bib-filtro" role="img" aria-label="Filtro del tablero" title="Filtro del tablero">
          <Filter size={12} aria-hidden="true" />
        </span>
      ) : null}
      <span className="tablero-bib-anadir" aria-hidden="true">
        <Plus size={14} />
      </span>
    </TarjetaAccionable>
  );
}

export function BibliotecaPreguntas({ tablero, variables, busqueda, alAnadir, alBorrarBusqueda, alBuscarEnBloques }: BibliotecaPreguntasProps) {
  const capas = useCapasVigentes(tablero);
  const grupos = gruposDePreguntas(variables, capas, busqueda);
  if (!grupos.length) {
    return (
      <EstadoVacio
        icono={<SearchX size={18} />}
        titulo={busqueda.trim() ? `Ninguna pregunta coincide con "${busqueda.trim()}"` : "El estudio no tiene preguntas para el tablero"}
        descripcion={busqueda.trim() ? "La búsqueda mira el enunciado, la sección y el tipo." : "Revisa las preguntas excluidas en Datos."}
        accion={
          busqueda.trim() ? (
            <span className="tablero-bib-vacio-acciones">
              <PulsoButton size="sm" variant="secondary" onClick={alBorrarBusqueda}>Borrar búsqueda</PulsoButton>
              <PulsoButton size="sm" variant="ghost" onClick={alBuscarEnBloques}>Buscar en Bloques</PulsoButton>
            </span>
          ) : null
        }
      />
    );
  }
  return (
    <div className="tablero-bib-grupos" data-qa-geometry-group="tablero/biblioteca/secciones" data-qa-geometry-contract="intrinsic">
      {grupos.map((g) => (
        <section key={g.id || "sin"} className="tablero-bib-grupo" aria-label={g.seccion} data-qa-geometry-member>
          <h4 className="tablero-bib-grupo-tit">
            {g.seccion}
            <small>{g.preguntas.length}</small>
          </h4>
          <ul className="tablero-bib-lista" data-qa-geometry-group={`tablero/biblioteca/${g.id || "sin"}`} data-qa-geometry-contract="intrinsic">
            {g.preguntas.map((v) => (
              <FilaDePregunta key={v.variable} v={v} rotulo={rotuloEnBiblioteca(v, capas.rotulos)} filtro={tablero.cortes.variables.includes(v.variable)} alAnadir={alAnadir} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
