/**
 * Menú del bloque (prototipo, captura `22-v15-maq-lienzo-menu-contextual`): tipo de
 * gráfico, editar título, duplicar y borrar, con sus atajos a la vista. Con varios
 * bloques seleccionados ofrece lo que vale para todos: alinear, duplicar y borrar.
 */

import { nombreDeAtajo } from "../../../../lib/teclado";
import {
  AlignLeft,
  ArrowUp,
  ArrowUpDown,
  Columns3,
  Copy,
  LayoutGrid,
  MoveHorizontal,
  Palette,
  Pencil,
  Trash2,
} from "../../../../vendor/lucide-react";
import { CATALOGO } from "../modelo/catalogo";
import type { Alineacion } from "../modelo/operaciones";
import type { Bloque } from "../modelo/tipos";
import { MenuFlotante, type GrupoDeMenu } from "./MenuFlotante";

export const ROTULO_ALINEACION: Record<Alineacion, string> = {
  izquierda: "Alinear a la izquierda",
  arriba: "Alinear arriba",
  ancho: "Igualar el ancho",
  alto: "Igualar el alto",
  repartir: "Repartir en una fila",
};

export const ICONO_ALINEACION = {
  izquierda: AlignLeft,
  arriba: ArrowUp,
  ancho: MoveHorizontal,
  alto: ArrowUpDown,
  repartir: Columns3,
} as const;

export type MenuBloqueProps = {
  lugar: { x: number; y: number } | DOMRect;
  /** Los bloques seleccionados, en el orden de la selección. */
  bloques: readonly Bloque[];
  alCerrar: (devolverFoco: boolean) => void;
  alEditarTitulo: (id: string) => void;
  /** Abre la pestaña Formato del inspector del bloque. */
  alFormato: () => void;
  alCambiarTipo: (id: string, tipo: Bloque["tipo"]) => void;
  alAlinear: (accion: Alineacion) => void;
  alDuplicar: () => void;
  alBorrar: () => void;
};

export function MenuBloque({ lugar, bloques, alCerrar, alEditarTitulo, alFormato, alCambiarTipo, alAlinear, alDuplicar, alBorrar }: MenuBloqueProps) {
  const solo = bloques.length === 1 ? bloques[0] : null;
  const grupos: GrupoDeMenu[] = [];
  if (solo) {
    const cambios = CATALOGO[solo.tipo].cambiaA;
    if (cambios.length) {
      grupos.push({
        id: "tipo",
        opciones: [{
          id: "tipo",
          texto: "Tipo de gráfico",
          icono: LayoutGrid,
          submenu: {
            titulo: "Tipo de gráfico",
            grupos: [{
              id: "tipos",
              opciones: cambios.map((t) => ({ id: t, texto: CATALOGO[t].nombre, alElegir: () => alCambiarTipo(solo.id, t) })),
            }],
          },
        }],
      });
    }
    grupos.push({
      id: "titulo",
      opciones: [
        { id: "titulo", texto: "Editar título", icono: Pencil, atajo: "Doble clic", alElegir: () => alEditarTitulo(solo.id) },
        { id: "formato", texto: "Formato", icono: Palette, alElegir: alFormato },
      ],
    });
  } else {
    grupos.push({
      id: "alinear",
      opciones: (Object.keys(ROTULO_ALINEACION) as Alineacion[]).map((a) => ({
        id: a,
        texto: ROTULO_ALINEACION[a],
        icono: ICONO_ALINEACION[a],
        alElegir: () => alAlinear(a),
      })),
    });
  }
  grupos.push({
    id: "acciones",
    opciones: [
      { id: "duplicar", texto: "Duplicar", icono: Copy, atajo: nombreDeAtajo("D"), alElegir: alDuplicar },
      { id: "borrar", texto: "Borrar", icono: Trash2, atajo: "Supr", peligro: true, alElegir: alBorrar },
    ],
  });
  return (
    <MenuFlotante
      lugar={lugar}
      ariaLabel={solo ? "Opciones del bloque" : "Opciones de los bloques seleccionados"}
      grupos={grupos}
      alCerrar={alCerrar}
    />
  );
}
