// La relación entre las bases del estudio (Carga › Bases, R2): una línea con
// su botón "Cambiar", que abre `panel=relacion` con la decisión completa. Antes
// esa decisión ocupaba todo el alto útil a 1024x600 y la lista de bases quedaba
// fuera de la vista.

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { EstudioPayload } from "../../../../api/estudio";
import { Dialog } from "../../../../components/Dialog";
import { EstadoChip } from "../../../../components/EstadoChip";
import { PulsoButton } from "../../../../components/PulsoButton";
import { ErrorBlock } from "../../../../components/States";
import { Database, GitMerge, Layers, Network, Split } from "../../../../vendor/lucide-react";
import { CargaTopologyDecision } from "../../CargaTopologyDecision";
import { panelAbiertoEn } from "../../../../lib/navegacion/paneles";
import { PANEL_RELACION } from "../../panelesCarga";
import type { MultiBaseStrategy } from "../../store";
import { mensajeSinCodigo } from "../mensajeSinCodigo";
import {
  altaPedidaEnLaRelacion,
  searchConRelacion,
  searchSinFocoParaAgregar,
  searchTrasPrepararParaAgregar,
} from "./agregarBaseModel";
import { AccionesDelEstudio, type EstudioDeVariasBases } from "./AccionesDelEstudio";
import { lineaDeRelacion, textoDeRelacion } from "./basesModel";
import { accionDeAplicar, resolucionConBorrador } from "./relacionBorrador";
import type { CargaTopologyIntent } from "../../CargaTopologyModel";

type Decision = ComponentProps<typeof CargaTopologyDecision>;

export type RelacionDeBases = {
  topologia: Decision["resolution"];
  intencion: Decision["intent"];
  ocupado: boolean;
  onCambiarIntencion: Decision["onIntentChange"];
  /** El estudio ya está preparado para varias bases (o ya las tiene). */
  preparado: boolean;
  /** Varias bases elegidas y el estudio todavía sin preparar para ellas. */
  porActivar: boolean;
  estrategiaPorActivar: MultiBaseStrategy | null;
  /**
   * Prepara el estudio para varias bases con esa relación. Con `despues`, la
   * dirección a la que se sigue si sale bien (el recorrido "Agregar base");
   * sin ella, la pestaña Bases. Devuelve si salió bien.
   */
  onActivarVariasBases: (estrategia: MultiBaseStrategy, despues?: string) => Promise<boolean>;
  /** El error de la última operación de carga, para decir dentro del diálogo por qué no se preparó. */
  error: string;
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
 * `panel=relacion`: la decisión completa en un diálogo centrado, con su causa
 * cuando está fijada. Lo elegido queda en borrador hasta "Aplicar" (pie,
 * siempre a la vista: deshabilitado mientras no hay nada que aplicar o la
 * relación está fijada, cuya causa dice el cuerpo); cerrar sin aplicar lo
 * descarta. Una relación de varias bases sobre un estudio que todavía no está
 * preparado para ellas se aplica preparándolo: no hay un segundo paso.
 *
 * Abierto para agregar otra base (`foco=~agregar`, desde "Agregar base" o un
 * origen con una base que ya tiene archivos), dice por qué se pide la relación,
 * trae "Varias bases" marcada y, al preparar el estudio, sigue al recorrido
 * "Agregar base" en el origen pedido. Desde "Cambiar" no hay causa ni
 * continuación. Volver a una base o quitar todas cambia de pestaña, y eso
 * cierra el diálogo.
 */
export function PanelDeRelacion({ relacion }: { relacion: RelacionDeBases }) {
  const location = useLocation();
  const navigate = useNavigate();
  const abierto = panelAbiertoEn(location.search, PANEL_RELACION);
  // Al cerrar, la dirección pierde el panel; el diálogo sigue en pantalla mientras sale. Se retiene la última
  // dirección abierta para que la línea de causa no desaparezca durante la salida.
  const retenida = useRef(location.search);
  if (abierto) retenida.current = location.search;
  const pedida = altaPedidaEnLaRelacion(retenida.current);
  // Con el estudio ya preparado, o con una base fijada, no hay relación que elegir para agregar.
  const alta = relacion.preparado || relacion.topologia.modeLocked ? null : pedida;
  const [borrador, setBorrador] = useState<CargaTopologyIntent>(null);
  const [fallo, setFallo] = useState(false);
  useEffect(() => {
    if (!abierto) {
      setBorrador(null);
      setFallo(false);
    }
  }, [abierto]);
  // Para agregar otra base el estudio pasa a tener varias: "Varias bases" ya viene marcada.
  const visible: CargaTopologyIntent = borrador ?? (alta ? "multi" : null);
  const accion = accionDeAplicar({
    resolucion: relacion.topologia,
    intencion: relacion.intencion,
    borrador: visible,
    preparado: relacion.preparado,
    porActivar: relacion.porActivar,
    estrategiaPorActivar: relacion.estrategiaPorActivar,
  });
  const sinFoco = searchSinFocoParaAgregar(location.search);
  useEffect(() => {
    if (sinFoco !== null) navigate({ pathname: location.pathname, search: sinFoco }, { replace: true });
  }, [sinFoco, navigate, location.pathname]);
  const aplicar = async () => {
    if (accion.tipo === "ninguna") return;
    if (accion.tipo === "relacion") {
      relacion.onCambiarIntencion(accion.intencion);
      setBorrador(null);
      return;
    }
    setFallo(false);
    const despues = alta ? searchTrasPrepararParaAgregar(location.search, alta.origen, accion.estrategia) : undefined;
    const listo = await relacion.onActivarVariasBases(accion.estrategia, despues);
    if (!listo) setFallo(true);
  };
  return (
    <Dialog
      panel={PANEL_RELACION}
      size="md"
      alto="contenido"
      title="Relación entre las bases"
      subtitle={alta ? "Para agregar otra base, el estudio pasa a tener varias. Elige cómo se relacionan." : undefined}
      icon={<Network size={16} aria-hidden="true" />}
      closeLabel="Cerrar la relación entre las bases"
      className="pulso-bases-relacion-panel"
      footer={(
        <PulsoButton variant="primary" size="md" disabled={relacion.ocupado || accion.tipo === "ninguna"} onClick={() => void aplicar()}>
          Aplicar
        </PulsoButton>
      )}
    >
      <div className="pulso-bases-relacion-cuerpo">
        {fallo && relacion.error ? (
          <ErrorBlock label="No se pudo preparar el estudio para varias bases" detail={mensajeSinCodigo(relacion.error)} />
        ) : null}
        <CargaTopologyDecision
          resolution={resolucionConBorrador(relacion.topologia, visible)}
          intent={visible ?? relacion.intencion}
          disabled={relacion.ocupado}
          onIntentChange={setBorrador}
        />
        {relacion.estudio ? (
          <AccionesDelEstudio
            estudio={relacion.estudio}
            ocupado={relacion.ocupado}
            onSinVariasBases={relacion.onSinVariasBases}
          />
        ) : null}
      </div>
    </Dialog>
  );
}
