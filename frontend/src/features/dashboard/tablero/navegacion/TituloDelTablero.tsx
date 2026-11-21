/**
 * Título del tablero en la barra del módulo, editable en sitio (prototipo, captura
 * `22-v15-maq-lienzo-titulo-en-sitio`). Es `identidad.titulo`, que la plantilla
 * llena con el nombre del estudio. Sin título, la barra no muestra un relleno gris:
 * dice "Tablero sin título" y un clic lo deja escribir.
 */

import { useState } from "react";

import { Pencil } from "../../../../vendor/lucide-react";
import { TextoEnSitio } from "../editor/TextoEnSitio";
import { LARGO_TITULO_TABLERO } from "../modelo/operaciones";

export type TituloDelTableroProps = {
  titulo: string;
  editable: boolean;
  alGuardar: (titulo: string) => void;
};

export function TituloDelTablero({ titulo, editable, alGuardar }: TituloDelTableroProps) {
  const [editando, setEditando] = useState(false);
  const vacio = !titulo.trim();
  if (editando) {
    return (
      <TextoEnSitio
        valor={titulo}
        etiqueta="Título del tablero"
        vacio="Título del tablero"
        largoMaximo={LARGO_TITULO_TABLERO}
        className="tablero-barra-titulo-campo"
        alGuardar={alGuardar}
        alTerminar={() => setEditando(false)}
      />
    );
  }
  if (!editable) {
    return <span className={`tablero-barra-titulo${vacio ? " is-vacio" : ""}`}>{vacio ? "Tablero sin título" : titulo}</span>;
  }
  return (
    <button
      type="button"
      className={`tablero-barra-titulo is-editable${vacio ? " is-vacio" : ""}`}
      aria-label={vacio ? "Tablero sin título: escribir el título" : `Título del tablero: ${titulo}. Editar`}
      title={vacio ? undefined : titulo}
      onClick={() => setEditando(true)}
    >
      <span className="tablero-barra-titulo-texto">{vacio ? "Tablero sin título" : titulo}</span>
      <Pencil size={12} aria-hidden="true" className="tablero-barra-titulo-lapiz" />
    </button>
  );
}
