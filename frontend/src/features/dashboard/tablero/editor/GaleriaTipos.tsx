/**
 * Galería de tipos de gráfico del bloque seleccionado (prototipo aprobado,
 * `galeria.js`; `22-v18-maq-hab-galeria`).
 *
 * Cada opción es una maqueta dibujada para ese tipo (`maquetas/MaquetaDeTipo`),
 * no el bloque real encogido. Todas van en la misma rejilla de tres columnas,
 * con tres estados: elegida, disponible y no disponible. La que no sirve para
 * la pregunta se dibuja sin color y dice su causa al pasar el puntero o al
 * enfocarla (`modelo/compatibles.ts`); si le faltan preguntas de la misma
 * escala, su tarjeta abre "Completar". Solo se ofrecen los tipos que ya tienen
 * vista.
 *
 * La tarjeta entera es el botón (TarjetaAccionable); la elegida lleva
 * `aria-pressed`. La maqueta es decorativa: el nombre del tipo es el nombre
 * accesible.
 */

import { useId, useState } from "react";
import { AccionPrincipal, TarjetaAccionable } from "../../../../components/TarjetaAccionable";
import { Tooltip } from "../../../../components/Tooltip";
import { tieneVista } from "../bloques/registro";
import { CATALOGO } from "../modelo/catalogo";
import { tiposParaPregunta, type PerfilDePregunta } from "../modelo/compatibles";
import type { Bloque, TipoBloque, VariableDeFuente } from "../modelo/tipos";
import { CompletarTipo } from "./CompletarTipo";
import { MaquetaDeTipo } from "./maquetas/MaquetaDeTipo";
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
  perfil: PerfilDePregunta;
  alElegir: (tipo: TipoBloque) => void;
};

/** Opciones de la galería: las de la pregunta que ya tienen vista, en su orden. */
export function opcionesDeGaleria(perfil: PerfilDePregunta, conVista: (t: TipoBloque) => boolean = tieneVista) {
  return tiposParaPregunta(perfil).filter((t) => conVista(t.tipo));
}

/** Disponibles primero y, al final, los que no sirven para la pregunta: una sola rejilla. */
export function ordenDeGaleria<T extends { causa: string | null }>(opciones: readonly T[]): T[] {
  return [...opciones.filter((o) => o.causa === null), ...opciones.filter((o) => o.causa !== null)];
}

export default function GaleriaTipos({ bloque, perfil, alElegir, completar }: GaleriaTiposProps) {
  const opciones = ordenDeGaleria(opcionesDeGaleria(perfil));
  const [completando, setCompletando] = useState<TipoBloque | null>(null);
  const enCurso = completando ? opciones.find((o) => o.tipo === completando) : undefined;
  const id = useId();
  return (
    <div className="tablero-galeria-marco">
      <ul className="tablero-galeria" data-qa-geometry-group={`tablero/galeria/${bloque.id}`} data-qa-geometry-contract="equal">
        {opciones.map((o) => {
          const elegido = o.tipo === bloque.tipo;
          const nombre = CATALOGO[o.tipo].nombre;
          const seCompleta = o.causa !== null && !!o.completar && !!completar && completar.candidatas.length > 0;
          const apagada = o.causa !== null && !seCompleta;
          const idCausa = `${id}-${o.tipo}`;
          const accion = (
            <AccionPrincipal
              className="tablero-accion"
              onClick={() => {
                if (apagada) return;
                if (seCompleta) setCompletando(o.tipo);
                else alElegir(o.tipo);
              }}
              aria-pressed={seCompleta ? undefined : elegido}
              aria-expanded={seCompleta ? completando === o.tipo : undefined}
              aria-disabled={apagada || undefined}
              aria-describedby={o.causa ? idCausa : undefined}
            >
              {nombre}
            </AccionPrincipal>
          );
          return (
            <TarjetaAccionable
              key={o.tipo}
              as="li"
              seleccionada={elegido}
              deshabilitada={apagada}
              className="tablero-galeria-tipo"
              data-estado={elegido ? "elegida" : apagada ? "apagada" : seCompleta ? "incompleta" : "disponible"}
              data-qa-geometry-member
            >
              <span className="tablero-galeria-vista">
                <MaquetaDeTipo tipo={o.tipo} estado={elegido ? "elegida" : o.causa !== null ? "apagada" : "disponible"} />
              </span>
              <span className="tablero-galeria-pie">
                {o.causa ? <Tooltip texto={o.causa} lado="top">{accion}</Tooltip> : accion}
                {o.causa ? <span id={idCausa} className="pulso-sr-only">{o.causa}</span> : null}
              </span>
            </TarjetaAccionable>
          );
        })}
      </ul>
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
