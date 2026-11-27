/**
 * Bloques de la biblioteca, por familia (prototipo aprobado, `22-v14-maq-despues-biblioteca-bloques`). Solo los tipos
 * que el estudio ofrece y que ya tienen vista. Rejilla pareja de dos columnas: todas las tarjetas miden lo mismo, con
 * la maqueta del tipo en su caja y, debajo, su nombre y el tamaño con que nace. Un solo marco por tarjeta: la caja de
 * la maqueta. La tarjeta entera es el botón "Añadir":
 * crea el bloque vacío al final de la página y la pregunta se elige en el inspector.
 *
 * Al final van los gráficos de resumen (`resumenesDeLaBiblioteca.ts`): su tarjeta no añade de una vez, abre el paso que
 * pide la pregunta de partida y lo que el resumen necesita, el mismo de la galería de tipos.
 */

import { AccionPrincipal, TarjetaAccionable } from "../../../../../components/TarjetaAccionable";
import { List, Plus } from "../../../../../vendor/lucide-react";
import { tieneVista } from "../../bloques/registro";
import type { TipoBloque } from "../../modelo/tipos";
import { MaquetaDeTipo } from "../maquetas/MaquetaDeTipo";
import { gruposDeBloques } from "./modeloBiblioteca";
import { FAMILIA_DE_RESUMENES, resumenesDeLaBiblioteca, type ResumenDeLaBiblioteca } from "./resumenesDeLaBiblioteca";
import { VacioDeBusqueda } from "./VacioDeBusqueda";

export type BibliotecaBloquesProps = {
  conTerritorio: boolean;
  busqueda: string;
  /** Con `estilo`, el bloque nace con él (el título de sección es un texto con ese estilo). */
  alAnadir: (tipo: TipoBloque, estilo?: "seccion") => void;
  /** Abre el paso de un gráfico de resumen: pide su pregunta de partida y lo que el resumen necesita. */
  alResumen: (clave: ResumenDeLaBiblioteca) => void;
  alBorrarBusqueda: () => void;
  alBuscarEnPreguntas: () => void;
};

export function BibliotecaBloques({ conTerritorio, busqueda, alAnadir, alResumen, alBorrarBusqueda, alBuscarEnPreguntas }: BibliotecaBloquesProps) {
  const grupos = gruposDeBloques(conTerritorio, tieneVista, busqueda);
  const resumenes = resumenesDeLaBiblioteca(busqueda);
  if (!grupos.length && !resumenes.length) {
    return (
      <VacioDeBusqueda
        titulo={`Ningún bloque coincide con "${busqueda.trim()}"`}
        alBorrar={alBorrarBusqueda}
        otra={{ rotulo: "Buscar en Preguntas", icono: <List size={14} aria-hidden="true" />, alIr: alBuscarEnPreguntas }}
      />
    );
  }
  return (
    <div className="tablero-bib-grupos" data-qa-geometry-group="tablero/biblioteca/familias" data-qa-geometry-contract="intrinsic">
      {grupos.map((g) => (
        <section key={g.familia} className="tablero-bib-grupo" aria-label={g.familia} data-qa-geometry-member>
          <h4 className="tablero-bib-grupo-tit">{g.familia}</h4>
          <ul className="tablero-bib-tipos" data-qa-geometry-group={`tablero/biblioteca/bloques/${g.familia}`} data-qa-geometry-contract="equal">
            {g.tipos.map((e) => (
              <TarjetaAccionable key={e.estilo ? `${e.tipo}-${e.estilo}` : e.tipo} as="li" variante="fila" className="tablero-bib-tipo-tarjeta" data-qa-geometry-member>
                <span className="tablero-bib-tipo-vista">
                  <MaquetaDeTipo tipo={e.tipo} variante={e.estilo} />
                </span>
                <span className="tablero-bib-tipo-pie">
                  <AccionPrincipal className="tablero-accion" onClick={() => alAnadir(e.tipo, e.estilo)} aria-label={`Añadir ${e.nombre}`}>
                    {e.nombre}
                  </AccionPrincipal>
                  <small className="tablero-bib-tipo-tamano">
                    <span aria-hidden="true">{`${e.ancho} × ${e.alto}`}</span>
                    <span className="pulso-sr-only">{`${e.ancho} columnas por ${e.alto} filas`}</span>
                  </small>
                </span>
                <span className="tablero-bib-anadir" aria-hidden="true">
                  <Plus size={14} />
                </span>
              </TarjetaAccionable>
            ))}
          </ul>
        </section>
      ))}
      {resumenes.length ? (
        <section className="tablero-bib-grupo" aria-label={FAMILIA_DE_RESUMENES} data-qa-geometry-member>
          <h4 className="tablero-bib-grupo-tit">{FAMILIA_DE_RESUMENES}</h4>
          <ul className="tablero-bib-tipos" data-qa-geometry-group="tablero/biblioteca/bloques/resumenes" data-qa-geometry-contract="equal">
            {resumenes.map((e) => (
              <TarjetaAccionable key={e.clave} as="li" variante="fila" className="tablero-bib-tipo-tarjeta" data-qa-geometry-member>
                <span className="tablero-bib-tipo-vista">
                  <MaquetaDeTipo tipo={e.tipo} />
                </span>
                <span className="tablero-bib-tipo-pie">
                  <AccionPrincipal className="tablero-accion" onClick={() => alResumen(e.clave)} aria-label={`Añadir ${e.nombre}`}>
                    {e.nombre}
                  </AccionPrincipal>
                  <small className="tablero-bib-tipo-tamano">
                    <span aria-hidden="true">{`${e.ancho} × ${e.alto}`}</span>
                    <span className="pulso-sr-only">{`${e.ancho} columnas por ${e.alto} filas`}</span>
                  </small>
                </span>
                <span className="tablero-bib-anadir" aria-hidden="true">
                  <Plus size={14} />
                </span>
              </TarjetaAccionable>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
