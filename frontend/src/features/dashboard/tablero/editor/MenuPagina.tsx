/**
 * Menú de una página (prototipo, captura `22-v15-maq-lienzo-menu-pagina`): renombrar,
 * duplicar, duplicar con otra categoría (la copia lleva esa categoría como filtro fijo
 * de la página) y borrar. La última página no se borra.
 */

import { Copy, Filter, Pencil, Trash2 } from "../../../../vendor/lucide-react";
import type { FuenteDelTablero, Pagina, Tablero } from "../modelo/tipos";
import { MenuFlotante, type GrupoDeMenu } from "./MenuFlotante";

export type MenuPaginaProps = {
  lugar: { x: number; y: number } | DOMRect;
  tablero: Tablero;
  pagina: Pagina;
  fuente: FuenteDelTablero | null;
  alCerrar: (devolverFoco: boolean) => void;
  alRenombrar: () => void;
  alDuplicar: (opciones?: { nombre: string; filtro: { variable: string; codigo: string } }) => void;
  alBorrar: () => void;
};

/** Categorías de cada filtro declarado, con el rótulo del documento o de la fuente. */
function gruposDeCategorias(tablero: Tablero, pagina: Pagina, fuente: FuenteDelTablero | null, alDuplicar: MenuPaginaProps["alDuplicar"]): GrupoDeMenu[] {
  return tablero.cortes.variables.flatMap((variable) => {
    const deFuente = fuente?.variables.find((v) => v.variable === variable);
    const categorias = deFuente?.categorias ?? [];
    if (!categorias.length) return [];
    const rotulo = tablero.rotulos[variable] ?? deFuente?.etiqueta ?? variable;
    return [{
      id: variable,
      rotulo,
      opciones: categorias.map((c) => {
        const etiqueta = c.etiqueta ?? c.codigo;
        return {
          id: `${variable}:${c.codigo}`,
          texto: etiqueta,
          alElegir: () => alDuplicar({ nombre: `${pagina.nombre}, ${etiqueta}`, filtro: { variable, codigo: c.codigo } }),
        };
      }),
    }];
  });
}

export function MenuPagina({ lugar, tablero, pagina, fuente, alCerrar, alRenombrar, alDuplicar, alBorrar }: MenuPaginaProps) {
  const categorias = gruposDeCategorias(tablero, pagina, fuente, alDuplicar);
  const grupos: GrupoDeMenu[] = [
    {
      id: "principal",
      opciones: [
        { id: "renombrar", texto: "Renombrar", icono: Pencil, atajo: "Doble clic", alElegir: alRenombrar },
        { id: "duplicar", texto: "Duplicar", icono: Copy, alElegir: () => alDuplicar() },
        ...(categorias.length
          ? [{ id: "categoria", texto: "Duplicar con otra categoría", icono: Filter, submenu: { titulo: "Duplicar con otra categoría", grupos: categorias } }]
          : []),
      ],
    },
    {
      id: "borrar",
      opciones: [{ id: "borrar", texto: "Borrar", icono: Trash2, peligro: true, deshabilitada: tablero.paginas.length < 2, alElegir: alBorrar }],
    },
  ];
  return <MenuFlotante lugar={lugar} ariaLabel={`Página ${pagina.nombre}`} grupos={grupos} alCerrar={alCerrar} />;
}
