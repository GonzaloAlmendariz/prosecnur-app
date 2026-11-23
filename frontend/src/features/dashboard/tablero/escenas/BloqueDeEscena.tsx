/**
 * Un bloque en su lugar de la escena: el componente real del tablero, vuelto a dibujar a la caja de
 * su composición con la presentación de lámina (letra mayor, sin controles del tablero). Nunca se
 * amplía como imagen: crece hasta llenar su caja entre la escala mayor de su lugar y la menor legible, y queda
 * centrado (`ajuste.ts`); lo que con la menor no cabe se dice ("y 4 más"), sin cortar una fila.
 *
 * En una escena de varios bloques cada uno lleva su rótulo; en una comparación, el de su lado.
 * Un bloque que la escena no puede comparar lo dice. Lo que no está (bloque borrado, cifras que el
 * tablero publicado no trae) se dice dentro de su caja (C3).
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { CSSProperties } from "react";
import { EstadoVacio } from "../bloques/estados";
import { componenteDe } from "../bloques/registro";
import type { CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import type { Bloque } from "../modelo/tipos";
import type { EntradaResuelta } from "./entradas";
import type { CargaDeEscena } from "./fuente";
import { AVISO_NO_PUBLICADO } from "./fuente";
import type { LugarDeBloque } from "./reparto";

export type BloqueDeEscenaProps = {
  entrada: EntradaResuelta;
  lugar: LugarDeBloque;
  carga: CargaDeEscena;
  contexto: ContextoDeBloque | null;
  /** Rótulo sobre el bloque (varios bloques o comparación). */
  rotulo: string | null;
  /** Nota bajo el rótulo: por qué no se compara. */
  nota: string | null;
  /** Lugar de anotaciones (`a`, `b`): `Anotaciones` mide dentro de él. */
  claveDeAnotacion?: "a" | "b";
  avisoSinBloque: { titulo: string; detalle: string };
  /** Códigos de sus filas en el orden en que se quedan si no caben todas (`ajuste.ts`). */
  prioridad?: readonly string[];
  /** No se ve en esta capa (sigue en la escena siguiente y vuela en la otra). */
  oculto?: boolean;
};

const CLASE_DE_FORMA = { cifra: " is-cifra", cifras: " is-tres", burbujas: " is-mapa" } as const;

/** Solo las partes de las preguntas del tramo de una escala (se eligen, no se calculan). */
function cargaDelTramo(carga: CargaDeBloque, vista: Bloque, original: Bloque): CargaDeBloque {
  if (carga.estado !== "listo" || !carga.resultado || vista.tipo !== "escala" || vista === original) return carga;
  const propias = new Set(vista.consulta?.variables ?? []);
  if (propias.size === (original.consulta?.variables.length ?? 0) || !carga.resultado.partes.length) return carga;
  return { ...carga, resultado: { ...carga.resultado, partes: carga.resultado.partes.filter((p) => propias.has(p.clave)) } };
}

export function BloqueDeEscena({ entrada, lugar, carga, contexto, rotulo, nota, claveDeAnotacion, avisoSinBloque, oculto, prioridad }: BloqueDeEscenaProps) {
  const estilo: CSSProperties = { left: `${lugar.x}px`, top: `${lugar.y}px`, width: `${lugar.w}px`, height: `${lugar.h}px` };
  const forma = entrada.comparado ? "" : entrada.entrada.forma ? CLASE_DE_FORMA[entrada.entrada.forma] : "";
  const comun = {
    "data-esc-clave": entrada.clave,
    "data-oculto": oculto ? "" : undefined,
    "data-tenue": lugar.tenue ? "" : undefined,
    "data-principal": lugar.principal ? "" : undefined,
    "data-clave": claveDeAnotacion,
    style: estilo,
  };
  const cabeza = rotulo || nota ? (
    <span className="tb-esc-bloque-cab">
      {rotulo ? <span className="tb-esc-rot">{rotulo}</span> : null}
      {nota ? <span className="tb-esc-nota">{nota}</span> : null}
    </span>
  ) : null;
  const { vista, original } = entrada;
  // En la vista general, un bloque que la escena no lista marca su lugar con su nombre, atenuado.
  if (lugar.tenue) {
    return (
      <div className="tb-esc-bloque tb-lam-slot is-lugar" {...comun}>
        {cabeza}
      </div>
    );
  }
  if (!vista || !original || !contexto || carga.estado === "no_publicado") {
    const aviso = carga.estado === "no_publicado" ? AVISO_NO_PUBLICADO : avisoSinBloque;
    return (
      <div className="tb-esc-bloque tb-lam-slot is-vacio" {...comun}>
        {cabeza}
        <EstadoVacio titulo={aviso.titulo} detalle={aviso.detalle} />
      </div>
    );
  }
  const Componente = componenteDe(vista.tipo);
  return (
    <div className={`tb-esc-bloque tb-lam-slot is-grafico${forma}`} {...comun} data-zoom-max={lugar.zoom} data-zoom-min={lugar.zoomMin} data-prioridad={prioridad?.length ? JSON.stringify(prioridad) : undefined}>
      {cabeza}
      <div className="tb-lam-bloque" data-tipo={vista.tipo} style={{ "--lam-zoom": lugar.zoom } as CSSProperties}>
        <Componente bloque={vista} carga={cargaDelTramo(carga, vista, original)} contexto={contexto} resaltado={null} />
      </div>
    </div>
  );
}
