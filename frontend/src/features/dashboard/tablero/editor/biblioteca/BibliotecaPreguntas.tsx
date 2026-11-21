/**
 * Preguntas de la biblioteca, agrupadas por sección del cuestionario
 * (prototipo aprobado, `22-v14-maq-despues-biblioteca-variables`). Cada
 * tarjeta entera es el botón "Añadir": crea el bloque de la pregunta con su
 * tipo de partida al final de la página.
 */

import { AccionPrincipal, TarjetaAccionable } from "../../../../../components/TarjetaAccionable";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { Filter, Plus, SearchX } from "../../../../../vendor/lucide-react";
import { NOMBRE_DE_PREGUNTA } from "../../modelo/catalogo";
import type { Tablero, TipoPregunta, VariableDeFuente } from "../../modelo/tipos";
import { TONOS_CATEGORICOS } from "../../bloques/partes";
import { gruposDePreguntas, rotuloEnBiblioteca } from "./modeloBiblioteca";

/** Color del tipo de pregunta (tokens `--tipo-*`): una opción y escala comparten el de una opción. */
const TOKEN_DE_TIPO: Record<TipoPregunta, "so" | "sm" | "int"> = { unica: "so", escala: "so", multiple: "sm", numerica: "int" };
const ESTILO_DE_TIPO = {
  so: { background: "var(--tipo-so-bg)", color: "var(--tipo-so-fg)" },
  sm: { background: "var(--tipo-sm-bg)", color: "var(--tipo-sm-fg)" },
  int: { background: "var(--tipo-int-bg)", color: "var(--tipo-int-fg)" },
} as const;

export type BibliotecaPreguntasProps = {
  tablero: Tablero;
  variables: readonly VariableDeFuente[];
  busqueda: string;
  alAnadir: (v: VariableDeFuente) => void;
  alBorrarBusqueda: () => void;
  alBuscarEnBloques: () => void;
};

export function BibliotecaPreguntas({ tablero, variables, busqueda, alAnadir, alBorrarBusqueda, alBuscarEnBloques }: BibliotecaPreguntasProps) {
  const grupos = gruposDePreguntas(variables, tablero, busqueda);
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
    <div className="tablero-bib-grupos">
      {grupos.map((g) => (
        <section key={g.id || "sin"} className="tablero-bib-grupo" aria-label={g.seccion}>
          <h4 className="tablero-bib-grupo-tit">
            {g.seccion}
            <small>{g.preguntas.length}</small>
          </h4>
          <ul className="tablero-bib-lista" data-qa-geometry-group={`tablero/biblioteca/${g.id || "sin"}`} data-qa-geometry-contract="intrinsic">
            {g.preguntas.map((v) => {
              const rotulo = rotuloEnBiblioteca(v, tablero.rotulos);
              const filtro = tablero.cortes.variables.includes(v.variable);
              const token = TOKEN_DE_TIPO[v.tipo];
              return (
                <TarjetaAccionable key={v.variable} as="li" variante="fila" className="tablero-bib-pregunta" data-qa-geometry-member>
                  <span className="tablero-bib-pregunta-chips">
                    <span className="tablero-bib-tipo" style={ESTILO_DE_TIPO[token]}>
                      {NOMBRE_DE_PREGUNTA[v.tipo]}
                    </span>
                    {filtro ? (
                      <span className="tablero-bib-filtro">
                        <Filter size={11} aria-hidden="true" />
                        Filtro
                      </span>
                    ) : null}
                  </span>
                  <AccionPrincipal className="tablero-bib-pregunta-rot" onClick={() => alAnadir(v)} aria-label={`Añadir ${rotulo}`} title={v.etiqueta}>
                    {rotulo}
                  </AccionPrincipal>
                  {v.etiqueta && v.etiqueta !== rotulo ? <span className="tablero-bib-pregunta-enunciado">{v.etiqueta}</span> : null}
                  {v.categorias.length ? <Distribucion v={v} /> : null}
                  <Plus className="tablero-bib-anadir" size={14} aria-hidden="true" />
                </TarjetaAccionable>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/**
 * Tira con el reparto de casos por categoría, solo para las preguntas que la
 * fuente trae con sus casos (las que sirven de filtro). Los anchos son
 * geometría del dibujo: casos de la categoría sobre la suma de los casos que
 * la fuente lista, no una cifra que se publique.
 */
function Distribucion({ v }: { v: VariableDeFuente }) {
  const total = v.categorias.reduce((s, c) => s + c.n, 0);
  if (total <= 0) return null;
  return (
    <span className="tablero-bib-dist" aria-hidden="true">
      {v.categorias.map((c, i) => (
        <i key={c.codigo} style={{ flexGrow: c.n, background: TONOS_CATEGORICOS[i % 8] }} />
      ))}
    </span>
  );
}
