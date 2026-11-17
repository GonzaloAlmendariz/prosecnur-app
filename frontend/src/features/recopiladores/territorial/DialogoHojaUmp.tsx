// La hoja de ruta de una UMP en grande, con «Generar el PDF» (ADR 0118 §1,
// brecha B46; antes «Imprimir o descargar»). El PDF se entrega por el kit de
// entregables (ADR 0133): el botón del pie sólo se deshabilita y el contenedor
// queda al final del cuerpo. Panel direccionable `?panel=hoja&foco=<id_manzana>` sobre
// Territorial › Unidades; cerrar quita sólo el panel y deja la UMP resaltada.
//
// Abrir NO genera nada (Gonzalo, 2026-10-31): se ve la maqueta de la ficha con los
// datos de la UMP y el mapa real de la manzana. Sin vista previa en PNG aparte (Gonzalo,
// 2026-11-16: la nota que la ofrecía "me parece incnesaria cuanod ya tineele boto de generar
// abajo"): la hoja real es el PDF del pie.
//
// Contrato de Superficie: diálogo `lg` de alto fijo (C2): la maqueta llena el alto del cuerpo
// y el cuerpo es dueño de su scroll (C4).

import { useEffect } from "react";

import { apiHojasRutaFichaUmp } from "../../../api/hojasRuta";
import type { UnidadTerritorial } from "../../../api/materialTerritorial";
import { Dialog } from "../../../components/Dialog";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { ChevronLeft, ChevronRight, FileText, Printer } from "../../../vendor/lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { MaquetaFicha } from "./MaquetaFicha";
import { PANEL_HOJA_UMP } from "./panelesTerritorial";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import { rotuloZona } from "../../hojasRuta/mapa/territorio/resumenDistrito";
import "./ficha.css";

/** "Ate, zona 03200, manzana 039B, 5 viviendas, no alcanza": separado con comas, sin abreviar. */
export function subtituloDeLaHoja(u: Pick<UnidadTerritorial, "distrito" | "zona" | "manzana" | "viviendas">, motivo: string | null): string {
  return [
    u.distrito ? nombreDistrito(u.distrito) : "",
    u.zona ? `zona ${rotuloZona(u.zona)}` : "",
    u.manzana ? `manzana ${u.manzana}` : "",
    u.viviendas !== null ? `${u.viviendas.toLocaleString("es-PE")} ${u.viviendas === 1 ? "vivienda" : "viviendas"}` : "",
    motivo ?? "",
  ].filter(Boolean).join(", ");
}

type Props = {
  unidad: UnidadTerritorial | null;
  stale: boolean;
  /** M7: la hoja anterior y la siguiente en el orden de la lista (hrefs con el panel abierto). */
  hrefAnterior?: string | null;
  hrefSiguiente?: string | null;
  /** M8: lo que la revisión dice de esta UMP («no alcanza»…); null si está bien. */
  motivo?: string | null;
  /** El reemplazo de la titular o la titular del reemplazo, para la sección A de la ficha. */
  pareja?: UnidadTerritorial | null;
};

export function DialogoHojaUmp({ unidad, stale, hrefAnterior = null, hrefSiguiente = null, motivo = null, pareja = null }: Props) {
  const { abierto } = usePanelDireccionable(PANEL_HOJA_UMP);
  const navigate = useNavigate();
  // Con el diálogo abierto, ← y → pasan a la hoja anterior o siguiente (revisar 150 hojas sin cerrar y abrir).
  useEffect(() => {
    if (!abierto) return undefined;
    const alPulsar = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
      if (ev.key === "ArrowLeft" && hrefAnterior) navigate(hrefAnterior);
      if (ev.key === "ArrowRight" && hrefSiguiente) navigate(hrefSiguiente);
    };
    window.addEventListener("keydown", alPulsar);
    return () => window.removeEventListener("keydown", alPulsar);
  }, [abierto, hrefAnterior, hrefSiguiente, navigate]);
  const id = unidad?.unit_id ?? null;
  const gen = useGeneracion({ titulo: "Hoja de ruta", modulo: MODULO_MATERIAL, formato: "pdf", articulo: "la" });
  const generando = gen.estado.fase === "en_curso";
  const { cerrar } = gen;
  // Cambiar de UMP suelta el contenedor de la anterior (si seguía generando, sigue en la bandeja "Entregables").
  useEffect(() => { cerrar(); }, [id, cerrar]);

  const generarPdf = () => {
    if (!id) return;
    void gen.ejecutar(() => apiHojasRutaFichaUmp(id, "pdf"), { titulo: unidad ? `Hoja de ruta de ${unidad.label}` : "Hoja de ruta" });
  };

  return (
    <Dialog
      panel={PANEL_HOJA_UMP}
      size="lg"
      alto="fijo"
      icon={<FileText size={16} />}
      title={unidad ? `Hoja de ruta de ${unidad.label}` : "Hoja de ruta"}
      subtitle={unidad ? subtituloDeLaHoja(unidad, motivo) : undefined}
      bodyClassName="rec-terr-hoja-cuerpo"
      footer={(
        <>
          {/* Una pastilla con las dos flechas (como en el Catálogo), no dos enlaces sueltos; ← y → también pasan. */}
          <span className="rec-terr-ficha-paso rec-terr-hoja-pasos" role="group" aria-label="Pasar de hoja">
            {hrefAnterior
              ? <Link to={hrefAnterior} title="Hoja anterior (←)" aria-label="Hoja anterior"><ChevronLeft size={15} aria-hidden /></Link>
              : <span className="rec-terr-paso-apagado" aria-hidden><ChevronLeft size={15} /></span>}
            <span>{unidad?.label ?? ""}</span>
            {hrefSiguiente
              ? <Link to={hrefSiguiente} title="Hoja siguiente (→)" aria-label="Hoja siguiente"><ChevronRight size={15} aria-hidden /></Link>
              : <span className="rec-terr-paso-apagado" aria-hidden><ChevronRight size={15} /></span>}
          </span>
          <PulsoButton variant="primary" size="sm" disabled={!unidad || generando} onClick={generarPdf}>
            <Printer size={14} aria-hidden /> Generar el PDF
          </PulsoButton>
        </>
      )}
    >
      {!unidad ? (
        <EstadoVacio
          icono={<FileText size={20} />}
          titulo="Esa UMP no está en la muestra enviada"
          descripcion="Elige una UMP de la lista para ver su hoja."
        />
      ) : null}
      {unidad && stale ? (
        <p className="rec-terr-nota">La muestra cambió en Hojas de ruta desde el envío: la hoja se arma con la muestra vigente.</p>
      ) : null}
      {unidad ? <MaquetaFicha unidad={unidad} pareja={pareja} /> : null}
      <ContenedorEntregable estado={gen.estado} forma="bloque" onCerrar={gen.cerrar} />
    </Dialog>
  );
}
