/**
 * Título de sección: un texto con `aspecto.estilo = "seccion"` (`modelo/estiloDeBloque.ts`). Un encabezado a todo el
 * ancho, sin caja, que divide la página en partes, con una línea de apoyo opcional (`aspecto.subtitulo`) y una línea
 * fina debajo. No lleva cabecera de tarjeta, cuerpo ni pie; conserva el tamaño de su celda (C2) y el título se apoya
 * abajo, junto a los bloques que encabeza, en una celda de una fila (`TAMANO_DE_SECCION`).
 *
 * Es un `h2`: los títulos de los bloques de la sección son `h3`.
 */

import { useId, type CSSProperties } from "react";
import type { BloqueProps } from "../modelo/contratoVista";
import { altoDeclarado, altoDelMarco, textoDelAspecto } from "./BloqueMarco";
import { EstadoPorCompletar } from "./estados";

export function TituloDeSeccion({ bloque, contexto }: Pick<BloqueProps, "bloque" | "contexto">) {
  const id = useId();
  const titulo = textoDelAspecto(bloque.aspecto, "titulo");
  const apoyo = textoDelAspecto(bloque.aspecto, "subtitulo");
  return (
    <article
      className="tb-bloque tb-seccion"
      data-tipo="texto"
      data-estilo="seccion"
      style={{ "--tb-alto-px": altoDelMarco(bloque), "--tb-alto-min": `${altoDeclarado(bloque)}px` } as CSSProperties}
      aria-labelledby={titulo ? id : undefined}
      aria-label={titulo ? undefined : "Título de sección"}
    >
      {titulo ? (
        <>
          <h2 className="tb-seccion-titulo" id={id} title={titulo}>
            {titulo}
          </h2>
          {apoyo ? <p className="tb-seccion-apoyo">{apoyo}</p> : null}
        </>
      ) : (
        <EstadoPorCompletar titulo="Sin título" instruccion="El título se escribe en el panel." modo={contexto.modo} />
      )}
    </article>
  );
}
