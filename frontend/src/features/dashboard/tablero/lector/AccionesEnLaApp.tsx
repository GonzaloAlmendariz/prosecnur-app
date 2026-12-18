/**
 * Acciones de la cabecera del lector en la Vista previa de la app (E5;
 * prototipo `22-v18-lec-hab-resaltado`): Vistas, Imagen de la página y Pantalla
 * completa, en el orden y el contenedor de la envoltura (`envoltura/AccionesDelTablero`), los mismos del tablero
 * publicado. Las vistas se guardan en el documento (capa `vistas`) y su enlace se
 * escribe con los parámetros canónicos de `lib/navegacion`. El panel de vistas es
 * direccionable (`?panel=vistas`).
 *
 * Solo para la app. Los componentes que monta (`VistasGuardadas`, `BotonImagen`,
 * `BotonPantallaCompleta`) son los mismos que usará el visor.
 */

import { agruparFiltro, textoDeOpciones } from "../modelo/filtroConVarias";
import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { urlImagenTablero } from "../../../../api/dashboardTablero";
import { descargarLocal } from "../../../../components/entregables/entregaArchivo";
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
import { BotonImagen } from "./publicado/BotonImagen";
import { pieDeLaImagen } from "./publicado/ExportarImagen";
import { useLogosDeLaImagen } from "./logosDeLaImagen";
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
  /** "1,283 casos en el estudio": la base de la imagen de la página. */
  casos: string | null;
};

/** El nodo del lector desde un botón de la cabecera: la Vista previa entera o su página. */
const areaDelLector = (boton: HTMLElement) => boton.closest<HTMLElement>(".tablero-diseno");
const paginaDelLector = (boton: HTMLElement) => areaDelLector(boton)?.querySelector<HTMLElement>(".tb-pagina") ?? null;

export function AccionesEnLaApp({ tablero, pagina, filtro, rotulo, categoria, casos }: AccionesEnLaAppProps) {
  const panel = usePanelDireccionable(PANEL_VISTAS_TABLERO);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const vistaActiva = useLectorStore((s) => s.vistaActiva);
  // Los logos van arriba de la imagen de la página, como en la del visor.
  const logos = useLogosDeLaImagen(tablero.identidad.logos, urlImagenTablero);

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
      vistas={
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
      }
      imagen={
        <BotonImagen
          rotulo="Imagen de la página"
          conRotulo
          objetivo={paginaDelLector}
          entregar={descargarLocal}
          encabezado={() => ({
            titulo: pagina.nombre,
            antetitulo: tablero.identidad.titulo.trim() || null,
            logos: [...logos],
            pie: pieDeLaImagen({
              filtros: agruparFiltro(filtro).map((g) =>
                g.codigos.length === 1 ? enPalabras({ variable: g.variable, codigo: g.codigos[0] }) : `${rotulo(g.variable)}: ${textoDeOpciones(g.codigos.map((c) => categoria(g.variable, c) ?? c))}`,
              ),
              filtroFijo: pagina.filtro ? enPalabras(pagina.filtro) : null,
              base: casos ? `${casos}. Cada bloque dice su base en su pie.` : "Cada bloque dice su base en su pie.",
            }),
          })}
          alTerminar={(r) => (r.ok ? toast.exito("Imagen de la página descargada") : toast.error("No se pudo hacer la imagen", { detalle: r.causa }))}
        />
      }
      pantalla={<BotonPantallaCompleta objetivo={areaDelLector} conRotulo />}
    />
  );
}
