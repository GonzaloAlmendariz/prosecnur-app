// Una categoría de la lista elegida: el asa para arrastrar (que también la mueve
// con Alt y las flechas), su código, su etiqueta y cuántos casos la eligieron,
// con una barra relativa a la más elegida. En una lista sin opciones en el
// formulario el valor registrado es lo único que hay: ocupa el lugar del código y
// de la etiqueta, sin repetir "Sin etiqueta" en cada fila (el aviso del panel dice
// por qué).

import type { KeyboardEvent } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import { formatoConteo } from "../../../lib/formatoNumero";
import { AsaDeArrastre } from "../../../components/AsaDeArrastre";
import { Combine } from "../../../vendor/lucide-react";

export function FilaDeCategoria({ code, etiqueta, casos, maximo, posicion, total, especial, valorSinEtiqueta = false, grupo = null, onTeclado }: {
  code: string;
  etiqueta: string;
  casos: number | undefined;
  maximo: number;
  posicion: number;
  total: number;
  especial: boolean;
  /** La lista no trae opciones en el formulario: el valor hace de rótulo. */
  valorSinEtiqueta?: boolean;
  /** La opción sale unida en tablas y gráficos: el nombre con que sale ("Agrupar opciones"). */
  grupo?: { etiqueta: string; clase: "union" | "otras" } | null;
  onTeclado: (e: KeyboardEvent<HTMLButtonElement>) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: code });
  const ancho = typeof casos === "number" && maximo > 0 ? Math.round((casos / maximo) * 100) : 0;
  return (
    <li
      ref={setNodeRef}
      className="categorias-categoria"
      data-especial={especial ? "" : undefined}
      data-arrastrando={isDragging ? "" : undefined}
      data-codigo={code}
      data-agrupada={grupo ? "" : undefined}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <AsaDeArrastre
        {...attributes}
        {...listeners}
        // dnd-kit le pone role="button" y su descripción; el nombre dice qué se mueve y dónde está.
        aria-roledescription="categoría ordenable"
        aria-label={`${valorSinEtiqueta && !etiqueta ? code : `${code} ${etiqueta || "sin etiqueta"}`}, posición ${posicion} de ${total}. Alt con las flechas la mueve`}
        className="categorias-asa"
        onKeyDown={onTeclado}
      />
      {valorSinEtiqueta && !etiqueta ? (
        <b className="categorias-etiqueta categorias-valor">{code}</b>
      ) : (
        <>
          <code className="categorias-codigo">{code}</code>
          <b className="categorias-etiqueta">
            {etiqueta || <span className="categorias-sin-etiqueta">Sin etiqueta</span>}
            {grupo ? (
              <span className="categorias-grupo" data-clase={grupo.clase} title={`En tablas y gráficos sale como "${grupo.etiqueta}"`}>
                <Combine size={12} aria-hidden="true" />
                {grupo.etiqueta}
              </span>
            ) : null}
          </b>
        </>
      )}
      <span className="categorias-barra" aria-hidden="true"><i style={{ width: `${ancho}%` }} /></span>
      <em className="categorias-casos">{typeof casos === "number" ? formatoConteo(casos) : ""}</em>
    </li>
  );
}
