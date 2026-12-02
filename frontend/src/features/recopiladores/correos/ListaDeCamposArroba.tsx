// La lista que abre "@" bajo un texto del panel derecho (ítem 14): los campos
// de cada persona con su rótulo. El foco se queda en el texto; la opción
// activa la anuncia `aria-activedescendant` del campo.

import { useEffect, useRef } from "react";

import type { CampoDeArroba } from "./arrobaDeCampos";
import "./correosArroba.css";

type Props = {
  id: string;
  campos: readonly CampoDeArroba[];
  activo: number;
  onActivar: (indice: number) => void;
  onElegir: (key: string) => void;
};

/** El id de una opción, para `aria-activedescendant`. */
export function idDeOpcion(id: string, key: string): string {
  return `${id}-${key}`;
}

export function ListaDeCamposArroba({ id, campos, activo, onActivar, onElegir }: Props) {
  const lista = useRef<HTMLUListElement | null>(null);

  // C4: la lista y su opción activa quedan a la vista dentro del panel que desplaza.
  useEffect(() => {
    lista.current?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, []);
  useEffect(() => {
    const opcion = lista.current?.children[activo];
    if (opcion instanceof HTMLElement) opcion.scrollIntoView?.({ block: "nearest" });
  }, [activo]);

  return (
    <ul
      ref={lista}
      id={id}
      role="listbox"
      aria-label="Campos de cada persona"
      className="rec-arroba"
      data-qa-geometry-group="material-campo/correo/arroba"
      data-qa-geometry-contract="equal"
    >
      {campos.map((campo, i) => (
        <li
          key={campo.key}
          id={idDeOpcion(id, campo.key)}
          role="option"
          aria-selected={i === activo}
          className={`rec-arroba-opcion${i === activo ? " is-activo" : ""}`}
          onMouseEnter={() => onActivar(i)}
          // El clic no le quita el foco al texto: el campo cae donde estaba el cursor.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onElegir(campo.key)}
        >
          {campo.label}
        </li>
      ))}
    </ul>
  );
}
