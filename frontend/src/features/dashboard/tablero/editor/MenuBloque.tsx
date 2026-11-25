/**
 * Menú del bloque (prototipo, captura `22-v15-maq-lienzo-menu-contextual`): tipo de
 * gráfico, editar título, duplicar y borrar, con sus atajos a la vista. Con varios
 * bloques seleccionados ofrece lo que vale para todos: alinear, duplicar y borrar.
 *
 * "Tipo de gráfico" abre el panel de tipos del bloque (`galeria/GaleriaFlotante`), el mismo
 * del inspector y de la tecla T: ahí cada tipo se ve con las cifras del bloque, con el
 * recomendado y con los límites de cada uno. Se ofrece en los bloques con pregunta.
 *
 * Con más de una página ofrece copiar y mover a otra. Si en la otra cambia el filtro fijo
 * o la base, elegirla abre un paso más que lo dice y lo confirma. Un bloque que usa una
 * escena de un recorrido no se mueve: la acción sale apagada con su causa.
 */

import { nombreDeAtajo } from "../../../../lib/teclado";
import {
  AlignLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Columns3,
  Copy,
  FilePlus2,
  LayoutGrid,
  MoveHorizontal,
  Palette,
  Pencil,
  Trash2,
} from "../../../../vendor/lucide-react";
import { useBasesDelEstudio } from "../estado/useBases";
import { useTableroStore } from "../estado/useTableroStore";
import { CATALOGO } from "../modelo/catalogo";
import type { Alineacion } from "../modelo/operaciones";
import type { Bloque, Tablero } from "../modelo/tipos";
import { avisoDelDestino, causaDeNoMover, copiarAPagina, moverAPagina } from "./accionesDelEditor";
import { abrirGaleriaDeTipos, ATAJO_DE_TIPOS } from "./galeria/panelDeTipos";
import { MenuFlotante, type GrupoDeMenu, type OpcionDeMenu } from "./MenuFlotante";
import "./menuOtraPagina.css";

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
  /** El tipo se cambia en el panel de tipos; quien monta el menú puede seguir pasando esta acción, que ya no se usa. */
  alCambiarTipo?: (id: string, tipo: Bloque["tipo"]) => void;
  alAlinear: (accion: Alineacion) => void;
  alDuplicar: () => void;
  alBorrar: () => void;
};

const ROTULO_DE_LA_ACCION = { copiar: "Copiar", mover: "Mover" } as const;

/**
 * Copiar y mover a otra página: el grupo del menú con la lista de páginas. `null` con una sola página. La página
 * donde algo cambia abre un paso más, con lo que cambia y su confirmación.
 */
export function grupoDeOtraPagina(tablero: Tablero, ids: readonly string[], rotuloDeBase: (base: string) => string): GrupoDeMenu | null {
  const origen = tablero.paginas.find((p) => p.bloques.some((b) => b.id === ids[0]));
  const otras = tablero.paginas.filter((p) => p.id !== origen?.id);
  if (!origen || !otras.length) return null;
  const paginas = (accion: keyof typeof ROTULO_DE_LA_ACCION): GrupoDeMenu[] => [{
    id: accion,
    opciones: otras.map((p): OpcionDeMenu => {
      const nombre = p.nombre.trim() || "Página sin nombre";
      const alElegir = () => void (accion === "copiar" ? copiarAPagina : moverAPagina)(origen.id, p.id, ids);
      const aviso = avisoDelDestino(tablero, origen.id, p.id, ids, rotuloDeBase);
      if (!aviso) return { id: p.id, texto: nombre, alElegir };
      const titulo = `${ROTULO_DE_LA_ACCION[accion]} a "${nombre}"`;
      return {
        id: p.id,
        texto: nombre,
        submenu: { titulo, grupos: [{ id: "confirmar", rotulo: aviso, opciones: [{ id: "confirmar", texto: ROTULO_DE_LA_ACCION[accion], alElegir }] }] },
      };
    }),
  }];
  const causa = causaDeNoMover(tablero, ids);
  return {
    id: "otra-pagina",
    rotulo: causa ?? undefined,
    opciones: [
      { id: "copiar-a", texto: "Copiar a otra página", icono: FilePlus2, submenu: { titulo: "Copiar a otra página", grupos: paginas("copiar") } },
      { id: "mover-a", texto: "Mover a otra página", icono: ArrowRight, ...(causa ? { deshabilitada: true } : { submenu: { titulo: "Mover a otra página", grupos: paginas("mover") } }) },
    ],
  };
}

/**
 * ¿El bloque tiene panel de tipos? Los que muestran una pregunta (el mismo criterio de la sección "Tipo de gráfico"
 * del inspector): con consulta, con al menos una pregunta y que no sea una fila de cifras.
 */
export function tieneGaleriaDeTipos(b: Pick<Bloque, "tipo" | "consulta">): boolean {
  return CATALOGO[b.tipo].conConsulta && b.tipo !== "fila_cifras" && (b.consulta?.variables.length ?? 0) > 0;
}

export function MenuBloque({ lugar, bloques, alCerrar, alEditarTitulo, alFormato, alAlinear, alDuplicar, alBorrar }: MenuBloqueProps) {
  const solo = bloques.length === 1 ? bloques[0] : null;
  const tablero = useTableroStore((s) => s.documento);
  const bases = useBasesDelEstudio();
  const grupos: GrupoDeMenu[] = [];
  if (solo) {
    if (tieneGaleriaDeTipos(solo)) {
      grupos.push({
        id: "tipo",
        opciones: [{ id: "tipo", texto: "Tipo de gráfico", icono: LayoutGrid, atajo: ATAJO_DE_TIPOS, alElegir: abrirGaleriaDeTipos }],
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
  const otraPagina = tablero ? grupoDeOtraPagina(tablero, bloques.map((b) => b.id), bases.rotulo) : null;
  if (otraPagina) grupos.push(otraPagina);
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
