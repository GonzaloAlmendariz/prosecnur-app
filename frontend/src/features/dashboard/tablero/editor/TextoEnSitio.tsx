/**
 * Campo para escribir un nombre en su sitio (prototipo, `editarTitulo`): toma el
 * texto actual seleccionado, Enter o salir del campo guarda, Esc descarta. Lo usan
 * el título del tablero en la barra, el nombre de una página en su pestaña y el
 * título de un bloque en el lienzo.
 */

import { useEffect, useRef, useState, type KeyboardEvent as EventoDeTeclado } from "react";

export type TextoEnSitioProps = {
  valor: string;
  /** Nombre accesible del campo ("Título del tablero"). */
  etiqueta: string;
  /** Lo que dice el campo vacío. */
  vacio?: string;
  largoMaximo?: number;
  className?: string;
  /** El campo mide lo que el texto que lleva, con un tope en CSS, en vez de un ancho fijo. */
  alAnchoDelTexto?: boolean;
  alGuardar: (texto: string) => void;
  /** Al terminar, se guarde o no; quien lo abrió devuelve el foco. */
  alTerminar: () => void;
};

export function TextoEnSitio({ valor, etiqueta, vacio, largoMaximo, className, alAnchoDelTexto, alGuardar, alTerminar }: TextoEnSitioProps) {
  const [texto, setTexto] = useState(valor);
  const ref = useRef<HTMLInputElement | null>(null);
  const hecho = useRef(false);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  const terminar = (guardar: boolean) => {
    if (hecho.current) return;
    hecho.current = true;
    if (guardar && texto.trim() !== valor.trim()) alGuardar(texto);
    alTerminar();
  };

  const alTeclear = (e: EventoDeTeclado<HTMLInputElement>) => {
    // Las teclas del campo no llegan a los atajos del lienzo (Supr, flechas, Cmd o Ctrl Z).
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      terminar(true);
    } else if (e.key === "Escape") {
      e.preventDefault();
      terminar(false);
    }
  };

  return (
    <input
      ref={ref}
      type="text"
      className={`tablero-texto-en-sitio${className ? ` ${className}` : ""}`}
      aria-label={etiqueta}
      placeholder={vacio}
      value={texto}
      maxLength={largoMaximo}
      style={alAnchoDelTexto ? { width: `${Math.max(texto.length, 8) + 2}ch` } : undefined}
      onChange={(e) => setTexto(e.target.value)}
      onKeyDown={alTeclear}
      onBlur={() => terminar(true)}
      onPointerDown={(e) => e.stopPropagation()}
    />
  );
}
