/**
 * Galería de tipos de gráfico del bloque seleccionado, dibujada con los datos
 * reales de su pregunta (prototipo aprobado, `galeria.js`;
 * `22-v18-maq-hab-galeria`).
 *
 * Cada opción es el bloque mismo en ese tipo, pintado en miniatura con el
 * resultado que R ya devolvió para el bloque: no pide nada nuevo ni calcula.
 * Los tipos que no sirven para la pregunta se muestran apagados con su causa
 * (`modelo/compatibles.ts`). Solo se ofrecen los tipos que ya tienen vista.
 *
 * La tarjeta entera es el botón (TarjetaAccionable); la elegida lleva
 * `aria-pressed`. La miniatura es decorativa: el nombre del tipo es el nombre
 * accesible.
 */

import { AccionPrincipal, TarjetaAccionable } from "../../../../components/TarjetaAccionable";
import { componenteDe, tieneVista } from "../bloques/registro";
import { CATALOGO } from "../modelo/catalogo";
import { adaptarAlTipo, tiposParaPregunta, type PerfilDePregunta } from "../modelo/compatibles";
import type { CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import type { Bloque, TipoBloque } from "../modelo/tipos";
import { MiniaturaDeTipo } from "./biblioteca/MiniaturaDeTipo";
import "./galeria.css";

export type GaleriaTiposProps = {
  bloque: Bloque;
  carga: CargaDeBloque;
  contexto: ContextoDeBloque;
  perfil: PerfilDePregunta;
  alElegir: (tipo: TipoBloque) => void;
};

/** Opciones de la galería: las de la pregunta que ya tienen vista, en su orden. */
export function opcionesDeGaleria(perfil: PerfilDePregunta, conVista: (t: TipoBloque) => boolean = tieneVista) {
  return tiposParaPregunta(perfil).filter((t) => conVista(t.tipo));
}

function Miniatura({ bloque, tipo, carga, contexto, perfil }: Omit<GaleriaTiposProps, "alElegir"> & { tipo: TipoBloque }) {
  const Componente = componenteDe(tipo);
  const adaptado = adaptarAlTipo(bloque, tipo, perfil.tipo);
  return (
    <div className="tablero-galeria-vista" aria-hidden="true">
      <div className="tb-pagina tablero-galeria-lienzo" data-movimiento="reducido">
        <Componente bloque={adaptado} carga={carga} contexto={{ ...contexto, movimientoReducido: true }} resaltado={null} />
      </div>
    </div>
  );
}

export default function GaleriaTipos({ bloque, carga, contexto, perfil, alElegir }: GaleriaTiposProps) {
  const opciones = opcionesDeGaleria(perfil);
  return (
    <ul className="tablero-galeria" data-qa-geometry-group={`tablero/galeria/${bloque.id}`} data-qa-geometry-contract="equal">
      {opciones.map((o) => {
        const elegido = o.tipo === bloque.tipo;
        return (
          <TarjetaAccionable
            key={o.tipo}
            as="li"
            seleccionada={elegido}
            deshabilitada={o.causa !== null}
            className={`tablero-galeria-tipo${o.causa ? " is-apagado" : ""}`}
            data-qa-geometry-member
          >
            {o.causa ? (
              <div className="tablero-galeria-vista is-vacia" aria-hidden="true">
                <MiniaturaDeTipo tipo={o.tipo} />
              </div>
            ) : (
              <Miniatura bloque={bloque} tipo={o.tipo} carga={carga} contexto={contexto} perfil={perfil} />
            )}
            <span className="tablero-galeria-pie">
              <AccionPrincipal onClick={() => alElegir(o.tipo)} aria-pressed={elegido} disabled={o.causa !== null} title={o.causa ?? undefined}>
                {CATALOGO[o.tipo].nombre}
              </AccionPrincipal>
              {o.causa ? <small>{o.causa}</small> : null}
            </span>
          </TarjetaAccionable>
        );
      })}
    </ul>
  );
}
