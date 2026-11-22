/**
 * Tres cifras: tres ítems de una fila de cifras, grandes y en columnas (prototipo
 * aprobado, `MAQ['tres-cifras']`; `22-v14-rec2-*-tres-cifras`). Al presentar, una
 * cifra sin dato con el filtro de la lámina no deja un hueco: la fila se recompone
 * con las que se publican (X4), siempre que quede alguna.
 */

import { conItems, type PiezaDeLamina } from "../../modelo/maquetas";
import type { Resultado } from "../../modelo/tipos";
import { Apoyo, Cabecera, Pie, Ranura, type MaquetaProps } from "./comun";

/** Ítems cuya parte del resultado trae alguna celda publicable (se eligen, no se calculan). */
export function itemsConCifra(pieza: PiezaDeLamina, resultado: Resultado | null): string[] {
  const items = pieza.vista.consulta?.items ?? [];
  if (!resultado) return items.map((it) => it.id);
  const porClave = new Map(resultado.partes.map((x) => [x.clave, x.resultado]));
  return items
    .filter((it) => {
      const r = porClave.get(it.id);
      return r ? r.celdas.some((c) => c.estado === "publicable") : false;
    })
    .map((it) => it.id);
}

export function TresCifras(p: MaquetaProps) {
  let pieza = p.piezas.a;
  const carga = p.cargas.a;
  if (pieza && p.modo === "presentar" && carga?.estado === "listo") {
    const con = itemsConCifra(pieza, carga.resultado);
    if (con.length && con.length < (pieza.vista.consulta?.items.length ?? 0)) pieza = { ...pieza, vista: conItems(pieza.vista, con) };
  }
  return (
    <>
      <Cabecera p={p} />
      <div className="tb-lam-cuerpo is-tres">
        <Ranura p={p} pieza={pieza} clase="is-tres" zoom={1} />
      </div>
      <Apoyo texto={p.paso.apoyo} clase="is-lectura" />
      <Pie p={p} />
    </>
  );
}
