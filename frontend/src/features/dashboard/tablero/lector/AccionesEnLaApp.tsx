/**
 * Acciones de la cabecera del lector en la Vista previa de la app: Pantalla completa en su ícono. Buscar aparece con
 * muchas páginas (`conBuscar`) y Vistas solo si el tablero ya tiene vistas guardadas o se llega por su dirección
 * (`?panel=vistas`). La imagen se baja de cada bloque. Gonzalo, 2026-12-22: los cuatro botones juntos sobraban.
 *
 * Las vistas viven en el documento (capa `vistas`) y su enlace se escribe con los parámetros canónicos de
 * `lib/navegacion`. Solo para la app; el orden y el contenedor son los del tablero publicado.
 */

import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "../../../../components/toasterStore";
import { copiarTexto } from "../../../../lib/portapapeles";
import { conFiltroTablero, conNivel, conVistaPreviaTablero } from "../../../../lib/navegacion/direccion";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { PANEL_VISTAS_TABLERO } from "../../panelesDashboard";
import { useLectorStore } from "../estado/useLectorStore";
import { useTableroStore } from "../estado/useTableroStore";
import type { FiltroActivo } from "../modelo/contratoVista";
import type { Bloque, Filtro, Pagina, Tablero, Vista } from "../modelo/tipos";
import { AccionesDelTablero } from "../envoltura/AccionesDelTablero";
import { BotonPantallaCompleta } from "./publicado/PantallaCompleta";
import { nombreSugerido, vistaNueva, VistasGuardadas } from "./publicado/VistasGuardadas";
import { BuscarEnElTablero, conBuscar } from "../envoltura/BuscarEnElTablero";
import { tituloDelBloque } from "../bloques/BloqueMarco";
import { rotulosDelBloque } from "../modelo/bases";

export type AccionesEnLaAppProps = {
  tablero: Tablero;
  pagina: Pagina;
  filtro: FiltroActivo;
  rotulo: (variable: string) => string;
  categoria: (variable: string, codigo: string) => string | null;
};

/** La Vista previa entera, desde un botón de la cabecera. */
const areaDelLector = (boton: HTMLElement) => boton.closest<HTMLElement>(".tablero-diseno");

export function AccionesEnLaApp({ tablero, pagina, filtro, rotulo, categoria }: AccionesEnLaAppProps) {
  const panel = usePanelDireccionable(PANEL_VISTAS_TABLERO);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const vistaActiva = useLectorStore((s) => s.vistaActiva);

  const enPalabras = (f: Filtro) => {
    const cat = categoria(f.variable, f.codigo);
    return cat ? `${rotulo(f.variable)}: ${cat}` : rotulo(f.variable);
  };
  const busquedaDe = (paginaId: string, filtroDe: readonly Filtro[]) => {
    let q = conVistaPreviaTablero(search, true);
    q = conNivel(q, "pestana", paginaId);
    q = conNivel(q, "panel", null);
    q = conNivel(q, "foco", null);
    return conFiltroTablero(q, filtroDe);
  };
  const enlaceDe = (v: Vista | null) => {
    const destino = v ?? { pagina: pagina.id, filtro: [...filtro] };
    return `${window.location.origin}${pathname}${busquedaDe(destino.pagina, destino.filtro)}`;
  };
  const editar = (siguiente: Tablero) => useTableroStore.getState().editar(siguiente);
  const documento = () => useTableroStore.getState().documento;

  const tituloDe = useCallback((p: Pagina, b: Bloque) => tituloDelBloque(b, rotulosDelBloque(tablero, p, b)), [tablero]);

  return (
    <AccionesDelTablero
      buscar={conBuscar(tablero.paginas) ? <BuscarEnElTablero paginas={tablero.paginas} tituloDe={tituloDe} abrirPagina={(id) => navigate(`${pathname}${busquedaDe(id, filtro)}`)} /> : undefined}
      vistas={tablero.vistas.length > 0 || panel.abierto ? (
        <VistasGuardadas
          vistas={tablero.vistas}
          paginas={tablero.paginas}
          activa={vistaActiva}
          abierto={panel.abierto}
          onAbierto={(abrir) => (abrir ? panel.abrir() : panel.cerrar())}
          sugerido={nombreSugerido(pagina.nombre, filtro.map((f) => categoria(f.variable, f.codigo) ?? f.codigo))}
          puedeGuardar
          onGuardar={(nombre) => {
            const doc = documento();
            if (!doc) return;
            const v = vistaNueva(doc.vistas, nombre, pagina.id, filtro);
            editar({ ...doc, vistas: [...doc.vistas, v] });
            useLectorStore.getState().abrirVista(v.id);
            toast.exito(`Vista guardada: ${v.nombre}`);
          }}
          onAbrir={(v) => {
            useLectorStore.getState().abrirVista(v.id);
            navigate(`${pathname}${busquedaDe(v.pagina, v.filtro)}`);
          }}
          onQuitar={(v) => {
            const doc = documento();
            if (!doc) return;
            editar({ ...doc, vistas: doc.vistas.filter((x) => x.id !== v.id) });
            if (useLectorStore.getState().vistaActiva === v.id) useLectorStore.getState().abrirVista(null);
          }}
          enlaceDe={enlaceDe}
          filtroEnPalabras={enPalabras}
          copiar={copiarTexto}
        />
      ) : undefined}
      pantalla={<BotonPantallaCompleta objetivo={areaDelLector} />}
    />
  );
}
