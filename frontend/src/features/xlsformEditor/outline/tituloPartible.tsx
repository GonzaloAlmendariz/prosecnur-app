// Un título que es un código ("personas_por_habitacion", un cálculo sin etiqueta) se parte después de cada guion bajo
// cuando no cabe, en vez de cortar la última letra a la línea siguiente ("personas_por_habitacio / n", 2026-12-08).

import { Fragment, type ReactNode } from "react";

export function tituloPartible(texto: string): ReactNode {
  if (/\s/.test(texto) || !texto.includes("_")) return texto;
  const partes = texto.split("_");
  return partes.map((p, i) => (
    <Fragment key={i}>
      {p}
      {i < partes.length - 1 ? <>_<wbr /></> : null}
    </Fragment>
  ));
}
