// La relación entre las bases del estudio (Carga › Bases, R2): una línea con
// su botón "Cambiar", que abre `panel=relacion` con la decisión completa. Antes
// esa decisión ocupaba todo el alto útil a 1024x600 y la lista de bases quedaba
// fuera de la vista.

import { useEffect, useState, type ComponentProps } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { EstudioPayload } from "../../../../api/estudio";
import { EstadoChip } from "../../../../components/EstadoChip";
import { PulsoButton } from "../../../../components/PulsoButton";
import { Sideover } from "../../../../components/Sideover";
import { Database, GitMerge, Layers, Network, Split } from "../../../../vendor/lucide-react";
import { CargaTopologyDecision } from "../../CargaTopologyDecision";
import { CargaTopologyPlanBanner } from "../../CargaTopologyPlanBanner";
import { panelAbiertoEn } from "../../../../lib/navegacion/paneles";
import type { CargaTopologyIntent } from "../../CargaTopologyModel";
import { PANEL_RELACION } from "../../panelesCarga";
import type { MultiBaseStrategy } from "../../store";
import { searchConRelacion } from "./agregarBaseModel";
import { AccionesDelEstudio, type EstudioDeVariasBases } from "./AccionesDelEstudio";
import { lineaDeRelacion, textoDeRelacion } from "./basesModel";
import { hayCambioPorAplicar, resolucionConBorrador } from "./relacionBorrador";

type Decision = ComponentProps<typeof CargaTopologyDecision>;

export type RelacionDeBases = {
  topologia: Decision["resolution"];
  intencion: Decision["intent"];
  ocupado: boolean;
  onCambiarIntencion: Decision["onIntentChange"];
  /** Varias bases elegidas y el estudio todavía sin preparar para ellas. */
  porActivar: boolean;
  estrategiaPorActivar: MultiBaseStrategy | null;
  onActivarVariasBases: (estrategia: MultiBaseStrategy) => void | Promise<void>;
  /** El estudio de varias bases, con sus acciones; `null` con una base. */
  estudio: EstudioDeVariasBases | null;
  onEstudioCambiado: (payload: EstudioPayload) => Promise<void>;
  /** El estudio dejó de ser de varias bases. */
  onSinVariasBases: () => Promise<void>;
};

function IconoDeRelacion({ texto }: { texto: string }) {
  const Icono = texto === "Una base"
    ? Database
    : texto === "Bases separadas"
      ? Layers
      : texto === "Una base con varias fuentes"
        ? GitMerge
        : texto === "Bases independientes"
          ? Split
          : Network;
  return <Icono size={15} aria-hidden="true" />;
}

/** La línea de la relación (prototipo "carga-bases"): su nombre, qué significa y "Cambiar". */
export function LineaDeRelacion({ relacion }: { relacion: RelacionDeBases }) {
  const location = useLocation();
  const navigate = useNavigate();
  // Con el estudio de varias bases, las bases madre: los grupos repetidos no son bases.
  const nBases = relacion.estudio ? relacion.estudio.bases.length - relacion.estudio.nGruposRepetidos : null;
  const { texto, detalle, descripcion } = lineaDeRelacion(textoDeRelacion(relacion.topologia, relacion.intencion), nBases);
  return (
    <div
      className="pulso-bases-relacion"
      role="group"
      aria-label="Relación entre las bases"
      data-qa-geometry-group="carga/bases-relacion"
      data-qa-geometry-contract="intrinsic"
    >
      <span className="pulso-bases-relacion-icono"><IconoDeRelacion texto={texto} /></span>
      <strong className="pulso-bases-relacion-texto">{texto}</strong>
      {detalle ? <span className="pulso-bases-relacion-detalle">{detalle}</span> : null}
      <span className="pulso-bases-relacion-descripcion">{descripcion}</span>
      {relacion.porActivar ? (
        <EstadoChip label="Por activar" tone="warn" detail="El estudio todavía no está preparado para varias bases." />
      ) : null}
      <PulsoButton
        variant="ghost"
        size="sm"
        className="pulso-bases-relacion-cambiar"
        aria-haspopup="dialog"
        aria-label="Cambiar la relación entre las bases"
        data-plf-abrir="relacion"
        onClick={() => navigate({ pathname: location.pathname, search: searchConRelacion(location.search) }, { replace: true })}
      >
        Cambiar
      </PulsoButton>
    </div>
  );
}

/**
 * `panel=relacion`: la decisión completa, con su causa cuando está fijada.
 * Lo elegido queda en borrador hasta "Aplicar" (pie, siempre a la vista:
 * deshabilitado mientras no hay nada que aplicar o la relación está fijada,
 * cuya causa dice el cuerpo); cerrar sin aplicar lo descarta. Activar varias bases, volver a una o quitar todas cambia de
 * pestaña (`pestana=bases`), y eso cierra el panel: no hace falta cerrarlo aquí.
 */
export function PanelDeRelacion({ relacion }: { relacion: RelacionDeBases }) {
  const location = useLocation();
  const abierto = panelAbiertoEn(location.search, PANEL_RELACION);
  const [borrador, setBorrador] = useState<CargaTopologyIntent>(null);
  useEffect(() => {
    if (!abierto) setBorrador(null);
  }, [abierto]);
  const porAplicar = hayCambioPorAplicar(relacion.topologia, relacion.intencion, borrador);
  const aplicar = () => {
    if (!porAplicar) return;
    relacion.onCambiarIntencion(borrador);
    setBorrador(null);
  };
  return (
    <Sideover
      panel={PANEL_RELACION}
      alto="contenido"
      title="Relación entre las bases"
      icon={<Network size={16} aria-hidden="true" />}
      className="pulso-bases-relacion-panel"
      footer={(
        <PulsoButton variant="primary" size="sm" disabled={relacion.ocupado || !porAplicar} onClick={aplicar}>
          Aplicar
        </PulsoButton>
      )}
    >
      <div className="pulso-bases-relacion-cuerpo">
        <CargaTopologyDecision
          resolution={resolucionConBorrador(relacion.topologia, borrador)}
          intent={borrador ?? relacion.intencion}
          disabled={relacion.ocupado}
          onIntentChange={setBorrador}
        />
        {relacion.porActivar && !porAplicar ? (
          <CargaTopologyPlanBanner
            strategy={relacion.estrategiaPorActivar}
            disabled={relacion.ocupado}
            onEnableMultiBase={relacion.onActivarVariasBases}
          />
        ) : null}
        {relacion.estudio ? (
          <AccionesDelEstudio
            estudio={relacion.estudio}
            ocupado={relacion.ocupado}
            onSinVariasBases={relacion.onSinVariasBases}
          />
        ) : null}
      </div>
    </Sideover>
  );
}
