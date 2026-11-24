/**
 * Preguntas de la biblioteca, agrupadas por sección del cuestionario
 * (prototipo aprobado, `22-v14-maq-despues-biblioteca-variables`), con la
 * densidad de una lista de datos: un ícono por tipo de pregunta, el enunciado
 * y, si la pregunta es filtro del tablero, su marca. La fila entera es el botón
 * "Añadir": crea el bloque de la pregunta con su tipo de partida al final de la
 * página. El encabezado de una sección con varias añade de una vez las que faltan.
 */

import { useMemo } from "react";
import { AccionPrincipal, TarjetaAccionable } from "../../../../../components/TarjetaAccionable";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { Filter, ListPlus, Plus, SearchX } from "../../../../../vendor/lucide-react";
import type { Tablero, VariableDeFuente } from "../../modelo/tipos";
import { useArrastreDePregunta } from "../arrastre/ArrastreDePreguntas";
import { IconoDeTipo } from "../controles/IconoDeTipo";
import { gruposDePreguntas, preguntasDeLaPagina, rotuloDeAnadirSeccion, rotuloEnBiblioteca, seccionALaPagina, type GrupoDePreguntas, type SeccionALaPagina } from "./modeloBiblioteca";
import { anadirSeccion } from "./accionesBiblioteca";
import { tieneVista } from "../../bloques/registro";
import { useCapasVigentes } from "../../estado/baseVigente";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { baseActivaDe, useTableroStore } from "../../estado/useTableroStore";
import "./seccionEntera.css";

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

/** El encabezado de una sección: su nombre, cuántas preguntas lista y, con más de una, el botón que las añade. */
function CabeceraDeSeccion({ grupo, seccion, alAnadir }: { grupo: GrupoDePreguntas; seccion: SeccionALaPagina | null; alAnadir: (s: SeccionALaPagina) => void }) {
  const n = grupo.preguntas.length;
  const rotulo = seccion ? rotuloDeAnadirSeccion(seccion, n) : "";
  return (
    <div className="tablero-bib-grupo-cab">
      <h4 className="tablero-bib-grupo-tit">
        {grupo.seccion}
        <small>{n}</small>
      </h4>
      {seccion && n > 1 ? (
        <PulsoButton variant="ghost" size="sm" className="tablero-bib-grupo-anadir" disabled={!seccion.entran.length} aria-label={`${rotulo}, sección ${grupo.seccion}`} onClick={() => alAnadir(seccion)}>
          <ListPlus size={14} aria-hidden="true" />
          {rotulo}
        </PulsoButton>
      ) : null}
    </div>
  );
}

export function BibliotecaPreguntas({ tablero, variables, busqueda, alAnadir, alBorrarBusqueda, alBuscarEnBloques }: BibliotecaPreguntasProps) {
  const capas = useCapasVigentes(tablero);
  const grupos = gruposDePreguntas(variables, capas, busqueda);
  const activa = useTableroStore(baseActivaDe);
  // La página abierta en Diseño (la recuerda `TableroModulo`): sin ella no se sabe qué preguntas ya están.
  const abierta = useSeleccionStore((s) => s.ultimaPagina);
  const pagina = tablero.paginas.find((p) => p.id === abierta) ?? null;
  const enLaPagina = useMemo(() => (pagina ? preguntasDeLaPagina(tablero, pagina, activa) : null), [tablero, pagina, activa]);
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
          <CabeceraDeSeccion
            grupo={g}
            seccion={enLaPagina ? seccionALaPagina(g, variables, capas, busqueda, enLaPagina, tieneVista) : null}
            alAnadir={(s) => pagina && anadirSeccion(pagina.id, s)}
          />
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
