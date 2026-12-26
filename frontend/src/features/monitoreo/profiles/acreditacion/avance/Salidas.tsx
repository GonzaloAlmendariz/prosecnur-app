import { useEffect } from "react";
import { FileCheck2 } from "lucide-react";
import type { MonitoreoAcreditacion, MonitoreoLastSheetsPublication } from "../../../../../api/client";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { usePanelDireccionable, type PanelDeclarado } from "../../../../../lib/navegacion/paneles";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { avanceContraMetas } from "../../../core/avanceContraMetas";
import { corteCorto, corteDeLaHoja } from "../../../core/barraComun";
import { pctConEspacio } from "../../../core/formatoComun";
import { HojaDelCliente, type TablaDelCliente } from "../../../salidas/estandar/HojaDelCliente";
import { SalidasDeMonitoreo } from "../../../salidas/estandar/SalidasDeMonitoreo";
import type { MonitoreoOutputsWorkbenchProps } from "../../../salidas/MonitoreoOutputsWorkbench";
import { useResumenDelCorte } from "../navegacion/resumenDelCorte";
import { RotuloEnBarra } from "../navegacion/rotuloDePestana";
import type { AcreditacionAdvanceCard } from "./tarjetasDeAvance";
import { DialogoCerrarCampo } from "./DialogoCerrarCampo";
import { estadoDelCierre, publicacionesFrenteAlCorte, type EstadoDelCierre } from "./salidasModelo";
import "./avance.css";
import "./salidasEntregables.css";
import "../insumos/insumos.css";
import "../insumos/reglas/reglas.css";

/** El cierre del campo es un diálogo direccionable: `panel=cerrar-campo`. */
export const PANEL_CERRAR_CAMPO: PanelDeclarado = { id: "cerrar-campo", label: "Cerrar campo", clase: "dialogo" };

/** La fila propia de acreditación en "Salidas del corte": el cierre del campo, con lo que falta para cerrarlo. */
export function filaDelCierre(cierre: EstadoDelCierre) {
  const pendientes = cierre.puntos.filter((p) => p.estado !== "ok");
  return {
    clave: "cierre",
    titulo: "Cierre del campo",
    estado: cierre.cerrado ? `Cerrado${cierre.cierreAt ? ` el ${corteCorto(cierre.cierreAt)}` : ""}` : pendientes.length ? `${formatoConteo(pendientes.length)} ${pendientes.length === 1 ? "pendiente" : "pendientes"}` : "Listo para cerrar",
    tono: cierre.cerrado ? "success" as const : pendientes.length ? "warn" as const : "info" as const,
    detalle: cierre.puntos.map((p) => `${p.rotulo}: ${p.valor}`).join(", "),
  };
}

/**
 * La tabla de la hoja del cliente, con el vocabulario y las columnas del PDF de acreditación
 * (`monitoreo_acreditacion_avance_pdf.R`): el avance manda sobre el UNIVERSO de cada público, y el mínimo esperado
 * va al lado, como referencia, sólo si algún público lo declara. "Cumplimiento del mínimo" lleva la misma fórmula
 * en filas y total (`avanceContraMetas`, D4 del checklist de zonas de 2026-11-15): completas sobre el mínimo, sin
 * techo, contando sólo los públicos con mínimo. "Faltan para el mínimo" del total suma lo que falta en cada público:
 * lo que sobra en uno no cubre lo que falta en otro.
 */
export function tablaDeAcreditacionDelCliente(tarjetas: readonly AcreditacionAdvanceCard[]): TablaDelCliente | null {
  if (!tarjetas.length) return null;
  const n = (v: number | null | undefined) => (v == null ? "—" : formatoConteo(v));
  const pct = (parte: number, total: number) => (total > 0 ? pctConEspacio((parte / total) * 100) : "—");
  const conMinimo = tarjetas.filter((c) => c.meta != null && c.meta > 0);
  const avance = avanceContraMetas(tarjetas.map((c) => ({ efectivas: c.effective, meta: c.meta })));
  const universo = tarjetas.reduce((t, c) => t + c.universe, 0);
  const completas = tarjetas.reduce((t, c) => t + c.effective, 0);
  const base = {
    cabecera: ["Público", "Universo", "Completas", "Avance sobre el universo"],
    numericas: [false, true, true, true],
  };
  if (!conMinimo.length) {
    return {
      ...base,
      filas: tarjetas.map((c) => ({ clave: c.id, celdas: [c.actor, n(c.universe), <b key="c">{n(c.effective)}</b>, pct(c.effective, c.universe)] })),
      total: ["Total", n(universo), n(completas), pct(completas, universo)],
    };
  }
  const cumplimiento = (avancePct: number | null) => (avancePct == null ? "—" : pctConEspacio(avancePct));
  return {
    cabecera: [...base.cabecera, "Mínimo esperado", "Cumplimiento del mínimo", "Faltan para el mínimo"],
    numericas: [...base.numericas, true, true, true],
    segunMetas: [undefined, undefined, undefined, undefined, "con-metas", "con-metas", "con-metas"],
    filas: tarjetas.map((c, indice) => ({
      clave: c.id,
      celdas: [
        c.actor, n(c.universe), <b key="c">{n(c.effective)}</b>, pct(c.effective, c.universe),
        n(avance.filas[indice].meta), cumplimiento(avance.filas[indice].avancePct), n(avance.filas[indice].faltan),
      ],
    })),
    total: [
      "Total", n(universo), n(completas), pct(completas, universo),
      n(avance.meta), cumplimiento(avance.avancePct), n(avance.faltan),
    ],
  };
}

/**
 * El panel del cierre del campo: lo que se revisa para cerrarlo, punto por punto, y el botón que abre su diálogo
 * (`panel=cerrar-campo`). Cerrado el campo, sólo dice cuándo.
 */
export function PanelDelCierre({ cierre, alCerrar }: { cierre: EstadoDelCierre; alCerrar?: () => void }) {
  return (
    <div className="mon-sal-acc" data-salida-accion="cierre">
      <ul className="mon-sal-acc-puntos" aria-label="Condiciones para cerrar el campo" data-qa-geometry-group="monitoreo-salidas/cierre" data-qa-geometry-contract="intrinsic">
        {cierre.puntos.map((punto) => (
          <li key={punto.rotulo}>
            <span>{punto.rotulo}</span>
            <EstadoChip label={punto.valor} tone={punto.estado === "ok" ? "success" : "warn"} />
          </li>
        ))}
      </ul>
      {cierre.cerrado ? (
        <p className="mon-sal-acc-texto">{`Campo cerrado${cierre.cierreAt ? ` el ${corteCorto(cierre.cierreAt)}` : ""}.`}</p>
      ) : alCerrar ? (
        <div className="mon-sal-acc-botones">
          <PulsoButton variant="primary" size="sm" onClick={alCerrar}><FileCheck2 size={14} aria-hidden="true" /> Cerrar campo</PulsoButton>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Avance › Salidas de acreditación sobre el estándar de Salidas (4 nov 2026): el cierre del campo es la primera
 * fila de la lista y su panel abre el diálogo (`panel=cerrar-campo`); la hoja del cliente lleva el avance por
 * público, y cada salida común trae su acción en el panel.
 */
export function Salidas({
  corte,
  clienteSheets,
  internoSheets,
  acreditacion,
  guardando,
  error,
  onCerrarCampo,
  motor,
  encabezado,
}: {
  corte: string | null;
  clienteSheets: MonitoreoLastSheetsPublication | null | undefined;
  internoSheets: MonitoreoLastSheetsPublication | null | undefined;
  acreditacion: MonitoreoAcreditacion | null | undefined;
  guardando: boolean;
  error?: string | null;
  onCerrarCampo?: (planDeRefuerzo: string, aprobacion: boolean) => Promise<void>;
  motor: MonitoreoOutputsWorkbenchProps;
  /** El nombre del estudio en la hoja del cliente. */
  encabezado: string;
}) {
  const avance = useResumenDelCorte((estado) => estado.avance);
  const casos = useResumenDelCorte((estado) => estado.casos);
  const panel = usePanelDireccionable(PANEL_CERRAR_CAMPO);
  const publicaciones = publicacionesFrenteAlCorte(corte, clienteSheets, internoSheets);
  const cierre = estadoDelCierre({ tarjetas: avance?.tarjetas ?? [], esperan: casos?.esperan ?? null, publicaciones, acreditacion });
  // Cerrado el campo, el diálogo ya no tiene nada que confirmar: sale de la dirección.
  const { abierto, cerrar } = panel;
  useEffect(() => {
    if (cierre.cerrado && abierto) cerrar();
  }, [cierre.cerrado, abierto, cerrar]);
  return (
    <>
      <SalidasDeMonitoreo
        {...motor}
        rotulo={<RotuloEnBarra />}
        filasPropias={[{
          ...filaDelCierre(cierre),
          icono: FileCheck2,
          panel: <PanelDelCierre cierre={cierre} alCerrar={onCerrarCampo ? panel.abrir : undefined} />,
          vista: { bajada: "Revisión antes del cierre", contenido: null },
        }]}
        vistaPrevia={(
          <HojaDelCliente
            encabezado={encabezado}
            corte={corte ? corteDeLaHoja(corte) : ""}
            titulo="Avance por público"
            tabla={tablaDeAcreditacionDelCliente(avance?.tarjetas ?? [])}
            vacio="El corte todavía no trae el avance por público."
          />
        )}
      />
      {panel.abierto && onCerrarCampo && !cierre.cerrado ? (
        <DialogoCerrarCampo
          cierre={cierre}
          planInicial={acreditacion?.plan_refuerzo ?? ""}
          aprobacionInicial={Boolean(acreditacion?.aprobacion_metodologica)}
          guardando={guardando}
          error={error}
          onCerrar={panel.cerrar}
          panelId={PANEL_CERRAR_CAMPO.id}
          onCerrarCampo={(plan, aprobacion) => { void onCerrarCampo(plan, aprobacion); }}
        />
      ) : null}
    </>
  );
}
