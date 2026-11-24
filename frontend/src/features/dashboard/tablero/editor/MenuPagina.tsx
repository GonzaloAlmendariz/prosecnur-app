/**
 * Menú de una página (prototipo, captura `22-v15-maq-lienzo-menu-pagina`): renombrar,
 * duplicar, duplicar con otra categoría (la copia lleva esa categoría como filtro fijo
 * de la página) y borrar. La última página no se borra.
 */

import { Copy, Database, Filter, Pencil, Trash2 } from "../../../../vendor/lucide-react";
import type { FuenteDelTablero, Pagina, Tablero } from "../modelo/tipos";
import { rotuloPropioDelFiltro } from "../modelo/bases";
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
  /** Bases del estudio, solo si tiene varias: el menú ofrece cambiar la de la página. */
  bases?: readonly { base_datos: string; rotulo: string }[];
  baseActual?: string;
  alBasar?: (base: string) => void;
};

/** Categorías de cada filtro declarado, con el rótulo del documento o de la fuente. */
function gruposDeCategorias(tablero: Tablero, pagina: Pagina, fuente: FuenteDelTablero | null, alDuplicar: MenuPaginaProps["alDuplicar"], activa: string | null = null): GrupoDeMenu[] {
  return tablero.cortes.variables.flatMap((variable) => {
    const deFuente = fuente?.variables.find((v) => v.variable === variable);
    const categorias = deFuente?.categorias ?? [];
    if (!categorias.length) return [];
    const rotulo = rotuloPropioDelFiltro(tablero, variable, activa) ?? deFuente?.etiqueta ?? variable;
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

export function MenuPagina({ lugar, tablero, pagina, fuente, alCerrar, alRenombrar, alDuplicar, alBorrar, bases = [], baseActual, alBasar }: MenuPaginaProps) {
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
        ...(bases.length > 1 && alBasar
          ? [{
              id: "base",
              texto: "Base de la página",
              icono: Database,
              submenu: {
                titulo: "Base de la página",
                grupos: [{ id: "bases", opciones: bases.map((b) => ({ id: b.base_datos, texto: b.rotulo, causa: b.base_datos === baseActual ? "Es la base actual de la página." : undefined, alElegir: () => alBasar(b.base_datos) })) }],
              },
            }]
          : []),
      ],
    },
    {
      id: "borrar",
      opciones: [{ id: "borrar", texto: "Borrar", icono: Trash2, peligro: true, causa: tablero.paginas.length < 2 ? "El tablero necesita al menos una página." : undefined, alElegir: alBorrar }],
    },
  ];
  return <MenuFlotante lugar={lugar} ariaLabel={`Página ${pagina.nombre}`} grupos={grupos} alCerrar={alCerrar} />;
}
