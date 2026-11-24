/**
 * Bloques de la biblioteca, por familia (prototipo aprobado,
 * `22-v14-maq-despues-biblioteca-bloques`). Solo los tipos que el estudio
 * ofrece y que ya tienen vista. La tarjeta entera es el botón "Añadir": crea
 * el bloque vacío al final de la página y la pregunta se elige en el inspector.
 */

import { AccionPrincipal, TarjetaAccionable } from "../../../../../components/TarjetaAccionable";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { Plus, SearchX } from "../../../../../vendor/lucide-react";
import { tieneVista } from "../../bloques/registro";
import type { TipoBloque } from "../../modelo/tipos";
import { MaquetaDeTipo } from "../maquetas/MaquetaDeTipo";
import { gruposDeBloques } from "./modeloBiblioteca";

export type BibliotecaBloquesProps = {
  conTerritorio: boolean;
  busqueda: string;
  alAnadir: (tipo: TipoBloque) => void;
  alBorrarBusqueda: () => void;
  alBuscarEnPreguntas: () => void;
};

export function BibliotecaBloques({ conTerritorio, busqueda, alAnadir, alBorrarBusqueda, alBuscarEnPreguntas }: BibliotecaBloquesProps) {
  const grupos = gruposDeBloques(conTerritorio, tieneVista, busqueda);
  if (!grupos.length) {
    return (
      <EstadoVacio
        icono={<SearchX size={18} />}
        titulo={`Ningún bloque coincide con "${busqueda.trim()}"`}
        accion={
          <span className="tablero-bib-vacio-acciones">
            <PulsoButton size="sm" variant="secondary" onClick={alBorrarBusqueda}>Borrar búsqueda</PulsoButton>
            <PulsoButton size="sm" variant="ghost" onClick={alBuscarEnPreguntas}>Buscar en Preguntas</PulsoButton>
          </span>
        }
      />
    );
  }
  return (
    <div className="tablero-bib-grupos" data-qa-geometry-group="tablero/biblioteca/familias" data-qa-geometry-contract="intrinsic">
      {grupos.map((g) => (
        <section key={g.familia} className="tablero-bib-grupo" aria-label={g.familia} data-qa-geometry-member>
          <h4 className="tablero-bib-grupo-tit">{g.familia}</h4>
          <ul className="tablero-bib-tipos" data-qa-geometry-group={`tablero/biblioteca/bloques/${g.familia}`} data-qa-geometry-contract="equal">
            {g.tipos.map((e, i) => {
              // Con cuenta impar, la última ocupa las dos columnas: es otra variante, fuera del grupo de tarjetas pares.
              const ancha = i === g.tipos.length - 1 && i % 2 === 0;
              return (
              <TarjetaAccionable key={e.tipo} as="li" className={`tablero-bib-tipo-tarjeta${ancha ? " is-ancha" : ""}`} {...(ancha ? {} : { "data-qa-geometry-member": true })}>
                <span className="tablero-bib-tipo-vista">
                  <MaquetaDeTipo tipo={e.tipo} />
                </span>
                <span className="tablero-bib-tipo-pie">
                  <AccionPrincipal className="tablero-accion" onClick={() => alAnadir(e.tipo)} aria-label={`Añadir ${e.nombre}`}>
                    {e.nombre}
                  </AccionPrincipal>
                </span>
                <span className="tablero-bib-anadir" aria-hidden="true">
                  <Plus size={14} />
                </span>
              </TarjetaAccionable>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
