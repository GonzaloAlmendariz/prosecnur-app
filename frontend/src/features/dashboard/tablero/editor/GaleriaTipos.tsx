/**
 * Galería de tipos de gráfico del bloque seleccionado, dibujada con los datos
 * reales de su pregunta (prototipo aprobado, `galeria.js`;
 * `22-v18-maq-hab-galeria`).
 *
 * Cada opción es el bloque mismo en ese tipo, pintado en miniatura con el
 * resultado que R ya devolvió para el bloque: no pide nada nuevo ni calcula.
 * Las opciones van en una rejilla de hasta cuatro columnas, como en el
 * prototipo. Los tipos que no sirven para la pregunta van debajo, en una lista
 * que no se puede elegir, con su causa (`modelo/compatibles.ts`). Solo se
 * ofrecen los tipos que ya tienen vista.
 *
 * La tarjeta entera es el botón (TarjetaAccionable); la elegida lleva
 * `aria-pressed`. La miniatura es decorativa: el nombre del tipo es el nombre
 * accesible.
 */

import { useState } from "react";
import { PulsoButton } from "../../../../components/PulsoButton";
import { AccionPrincipal, TarjetaAccionable } from "../../../../components/TarjetaAccionable";
import { componenteDe, tieneVista } from "../bloques/registro";
import { CATALOGO } from "../modelo/catalogo";
import { adaptarAlTipo, tiposParaPregunta, type PerfilDePregunta } from "../modelo/compatibles";
import type { CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import type { Bloque, TipoBloque, VariableDeFuente } from "../modelo/tipos";
import { MiniaturaDeTipo } from "./biblioteca/MiniaturaDeTipo";
import { CompletarTipo } from "./CompletarTipo";
import "./galeria.css";

export type GaleriaTiposProps = {
  /** Para completar un tipo que pide más preguntas: candidatas de la misma escala y qué hacer al aplicar. */
  completar?: {
    candidatas: readonly VariableDeFuente[];
    rotulo: (v: VariableDeFuente) => string;
    yaTiene: number;
    tope: number;
    alCompletar: (tipo: TipoBloque, variables: string[]) => void;
  };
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

export default function GaleriaTipos({ bloque, carga, contexto, perfil, alElegir, completar }: GaleriaTiposProps) {
  const opciones = opcionesDeGaleria(perfil);
  const [completando, setCompletando] = useState<TipoBloque | null>(null);
  const enCurso = completando ? opciones.find((o) => o.tipo === completando) : undefined;
  const disponibles = opciones.filter((o) => o.causa === null);
  const apagadas = opciones.filter((o) => o.causa !== null);
  return (
    <div className="tablero-galeria-marco">
      <ul className="tablero-galeria" data-qa-geometry-group={`tablero/galeria/${bloque.id}`} data-qa-geometry-contract="equal">
        {disponibles.map((o) => {
          const elegido = o.tipo === bloque.tipo;
          return (
            <TarjetaAccionable key={o.tipo} as="li" seleccionada={elegido} className="tablero-galeria-tipo" data-qa-geometry-member>
              <Miniatura bloque={bloque} tipo={o.tipo} carga={carga} contexto={contexto} perfil={perfil} />
              <span className="tablero-galeria-pie">
                <AccionPrincipal onClick={() => alElegir(o.tipo)} aria-pressed={elegido}>
                  {CATALOGO[o.tipo].nombre}
                </AccionPrincipal>
              </span>
            </TarjetaAccionable>
          );
        })}
      </ul>
      {apagadas.length ? (
        <ul className="tablero-galeria-apagadas" aria-label="Tipos que no sirven para esta pregunta">
          {apagadas.map((o) => (
            <li key={o.tipo}>
              <span className="tablero-galeria-apagada-vista" aria-hidden="true">
                <MiniaturaDeTipo tipo={o.tipo} />
              </span>
              <span className="tablero-galeria-apagada-texto">
                <b>{CATALOGO[o.tipo].nombre}</b>
                <small>{o.causa}</small>
              </span>
              {o.completar && completar && completar.candidatas.length ? (
                <PulsoButton variant="secondary" size="sm" onClick={() => setCompletando(o.tipo)} aria-expanded={completando === o.tipo}>
                  Completar
                </PulsoButton>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {enCurso && enCurso.completar && completar ? (
        <CompletarTipo
          key={enCurso.tipo}
          tipo={enCurso.tipo}
          faltan={enCurso.completar}
          yaTiene={completar.yaTiene}
          tope={completar.tope}
          candidatas={completar.candidatas}
          rotulo={completar.rotulo}
          alCancelar={() => setCompletando(null)}
          alAplicar={(vars) => {
            setCompletando(null);
            completar.alCompletar(enCurso.tipo, vars);
          }}
        />
      ) : null}
    </div>
  );
}
