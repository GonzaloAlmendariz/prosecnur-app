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

import { useEffect, useRef, type CSSProperties } from "react";
import { EstadoVacio } from "../bloques/estados";
import { componenteDe } from "../bloques/registro";
import type { CargaDeBloque, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import type { Bloque } from "../modelo/tipos";
import type { EntradaResuelta } from "./entradas";
import type { CargaDeEscena } from "./fuente";
import { avisoNoPublicado } from "./fuente";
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
  /**
   * Responder en vivo: clic (o Intro) en una opción del gráfico. La opción la dice el propio bloque al pasar el puntero
   * o el foco por ella (`alResaltar`, el mismo camino que el clic del lector publicado).
   */
  alOpcion?: (opcion: { variable: string; codigo: string }) => void;
};

const CLASE_DE_FORMA = { cifra: " is-cifra", cifras: " is-tres", burbujas: " is-mapa" } as const;

/** Solo las partes de las preguntas del tramo de una escala (se eligen, no se calculan). */
function cargaDelTramo(carga: CargaDeBloque, vista: Bloque, original: Bloque): CargaDeBloque {
  if (carga.estado !== "listo" || !carga.resultado || vista.tipo !== "escala" || vista === original) return carga;
  const propias = new Set(vista.consulta?.variables ?? []);
  if (propias.size === (original.consulta?.variables.length ?? 0) || !carga.resultado.partes.length) return carga;
  return { ...carga, resultado: { ...carga.resultado, partes: carga.resultado.partes.filter((p) => propias.has(p.clave)) } };
}

export function BloqueDeEscena({ entrada, lugar, carga, contexto, rotulo, nota, claveDeAnotacion, avisoSinBloque, oculto, prioridad, alOpcion }: BloqueDeEscenaProps) {
  // La opción bajo el puntero o con el foco: el clic la usa. El clic llega de la marca del gráfico (que tiene su
  // propio foco y responde a Intro), así que se escucha en el lugar del bloque y no lo vuelve un control.
  const encima = useRef<Resaltado>(null);
  const lugarDelBloque = useRef<HTMLDivElement | null>(null);
  const alOpcionRef = useRef(alOpcion);
  alOpcionRef.current = alOpcion;
  const conOpcion = alOpcion !== undefined;
  useEffect(() => {
    const el = lugarDelBloque.current;
    if (!el || !conOpcion) return undefined;
    const alClic = (e: MouseEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      const r = encima.current;
      if (!t?.closest('[data-marca="si"]') || !r) return;
      alOpcionRef.current?.(r);
    };
    el.addEventListener("click", alClic);
    return () => el.removeEventListener("click", alClic);
  });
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
    const aviso = carga.estado === "no_publicado" ? avisoNoPublicado(carga) : avisoSinBloque;
    return (
      <div className="tb-esc-bloque tb-lam-slot is-vacio" {...comun}>
        {cabeza}
        <EstadoVacio titulo={aviso.titulo} detalle={aviso.detalle} />
      </div>
    );
  }
  const Componente = componenteDe(vista.tipo);
  // Un filtro sobre la pregunta del propio bloque no lo parte: el bloque muestra el total y marca esa opción (una
  // dona la destaca y atenúa las demás, como las barras con la opción elegida).
  const preguntas = vista.consulta?.variables ?? [];
  const propio = entrada.filtro.find((f) => preguntas.length === 1 && preguntas[0] === f.variable) ?? null;
  const alResaltar = alOpcion
    ? (r: Resaltado) => {
        encima.current = r;
      }
    : undefined;
  return (
    <div
      className={`tb-esc-bloque tb-lam-slot is-grafico${forma}${alOpcion ? " is-vivo" : ""}`}
      {...comun}
      data-zoom-max={lugar.zoom}
      data-zoom-min={lugar.zoomMin}
      data-prioridad={prioridad?.length ? JSON.stringify(prioridad) : undefined}
      ref={lugarDelBloque}
    >
      {cabeza}
      <div className="tb-lam-bloque" data-tipo={vista.tipo} style={{ "--lam-zoom": lugar.zoom } as CSSProperties}>
        <Componente bloque={vista} carga={cargaDelTramo(carga, vista, original)} contexto={contexto} resaltado={propio ? { variable: propio.variable, codigo: propio.codigo } : null} alResaltar={alResaltar} />
      </div>
    </div>
  );
}
