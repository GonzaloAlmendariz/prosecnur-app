// "Agregar base" (Carga › Bases, R2): un recorrido de dos pasos, origen y
// datos, abierto por `panel=agregar-base`. Cada origen monta la pieza que ya
// lo resolvía: las tarjetas de subida de la carga simple, el catálogo de
// plataforma, Monitoreo, la base .sav, el formulario publicado y los
// asistentes de varias fuentes o varias encuestas a la vez, sin rediseñarlos.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { apiEstudioGet, type EstudioPayload } from "../../../../api/estudio";
import { Dialog } from "../../../../components/Dialog";
import { ErrorBlock } from "../../../../components/States";
import { mensajeSinCodigo } from "../mensajeSinCodigo";
import { StageStepper } from "../../../../components/StageStepper";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { ArrowLeft, Plus } from "../../../../vendor/lucide-react";
import { PulsoButton } from "../../../../components/PulsoButton";
import { BaseSavPanel } from "../../BaseSavPanel";
import { opcionesCanonicas } from "../../opcionesCanonicas";
import { CargaManualBaseLanes } from "../../CargaManualBaseLanes";
import { EntradasPrevistas } from "./EntradasPrevistas";
import { ICONO_DE_ALTA } from "./OrigenesALaVista";
import { OfertaEmparejamientoPorTexto } from "./OfertaEmparejamientoPorTexto";
import { AvisoFormularioPublicado } from "../../fuentes/AvisoFormularioPublicado";
import { NuevaBaseArchivos } from "../../fuentes/NuevaBaseArchivos";
import { NuevaBaseFormularioPublicado } from "../../fuentes/NuevaBaseFormularioPublicado";
import { useFormulariosPublicados } from "../../fuentes/useFormulariosPublicados";
import { IndependentSiblingsSurveyMonkeyWizard } from "../../independiente/IndependentSiblingsWizard";
import { IntegratedInstrumentsWizard } from "../../IntegratedInstrumentsWizard";
import { PANEL_AGREGAR_BASE } from "../../panelesCarga";
import type { MultiBaseStrategy } from "../../store";
import {
  origenDeLaDireccion,
  origenesDeAlta,
  previstasVisibles,
  searchConAgregarBase,
  searchSinPanelNiFoco,
  type OrigenDeAlta,
} from "./agregarBaseModel";

export type AgregarBaseProps = {
  varias: boolean;
  estrategia: MultiBaseStrategy;
  estudio: EstudioPayload | null;
  /** Con una base que ya existe el recorrido cambia su fuente: no agrega otra. */
  cambiaFuente: boolean;
  ocupado: boolean;
  /** La página prepara lo suyo para el origen (proveedor del catálogo, modo de carga). */
  onOrigen: (origen: OrigenDeAlta) => void;
  panelPlataforma: ReactNode;
  panelMonitoreo: ReactNode;
  subidaDeUnaBase: ReactNode;
  onEstudioCambiado: (payload: EstudioPayload) => Promise<void>;
  onBaseSavRegistrada: () => void;
  entradasPrevistas: number;
  /** Las entradas que ya existen: el número previsto no baja de ahí. */
  entradasMinimas: number;
  onEntradasPrevistas: (valor: number) => void;
  hayFormularioDeSesion: boolean;
  /**
   * El error de la última operación de carga. Se dibuja dentro del diálogo: en
   * la pila de avisos de la página quedaba detrás del velo y no se veía.
   */
  errorDeCarga?: string;
};

/**
 * C-05: el alto del diálogo cambia con el paso (el origen abraza su lista; los
 * datos tienen su alto). El cambio se anima 220 ms con salida suave, y sin
 * movimiento con `prefers-reduced-motion`.
 */
function useAltoAnimado(selector: string, clave: string, abierto: boolean) {
  const previo = useRef<number | null>(null);
  useLayoutEffect(() => {
    const marco = abierto ? document.querySelector<HTMLElement>(selector) : null;
    if (!marco) {
      previo.current = null;
      return;
    }
    const nuevo = marco.getBoundingClientRect().height;
    const antes = previo.current;
    previo.current = nuevo;
    if (antes === null || Math.abs(antes - nuevo) < 2 || typeof marco.animate !== "function") return;
    if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    marco.animate([{ height: `${antes}px` }, { height: `${nuevo}px` }], { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  }, [selector, clave, abierto]);
}

export function AgregarBase(props: AgregarBaseProps) {
  const panel = usePanelDireccionable(PANEL_AGREGAR_BASE);
  const location = useLocation();
  const navigate = useNavigate();
  const cerrar = () => navigate({ pathname: location.pathname, search: searchSinPanelNiFoco(location.search) }, { replace: true });
  // Al cerrar, la dirección pierde el panel y el origen; el diálogo sigue 200 ms en pantalla mientras sale. Se
  // retiene la última dirección abierta para que su cuerpo, su pie y su alto no cambien durante la salida.
  const retenida = useRef(location.search);
  if (panel.abierto) retenida.current = location.search;
  const busqueda = retenida.current;
  const pedido = origenDeLaDireccion(busqueda);
  const enOrigen = pedido === null;
  // El paso "Origen" es una lista fija: el diálogo abraza su contenido. "Datos"
  // desde archivos es un formulario fijo (nombre y dos archivos): también. Los
  // demás orígenes montan asistentes que cambian de contenido: alto fijo con el
  // cuerpo dueño del scroll (política de `Dialog`, C2).
  const formularioFijo = enOrigen || (pedido === "archivos" && props.varias);
  // Donde "Crear la base" se monta en el pie (C-05): el pie es del diálogo.
  const [destinoAccion, setDestinoAccion] = useState<HTMLElement | null>(null);
  useAltoAnimado(".pulso-dialog.pulso-bases-agregar", pedido ?? "origen", panel.abierto);
  const volver = () => navigate({ pathname: location.pathname, search: searchConAgregarBase(busqueda, null) }, { replace: true });
  return (
    <Dialog
      open={panel.abierto}
      onOpenChange={(abierto) => { if (!abierto) cerrar(); }}
      size="lg"
      alto={formularioFijo ? "contenido" : "fijo"}
      title={props.cambiaFuente ? "Cambiar la fuente" : "Agregar base"}
      icon={<Plus size={16} aria-hidden="true" />}
      closeLabel="Cerrar el recorrido para agregar una base"
      className="pulso-bases-agregar"
      footer={enOrigen ? undefined : (
        <>
          <PulsoButton variant="secondary" size="md" onClick={volver}>
            <ArrowLeft size={14} aria-hidden="true" />Atrás
          </PulsoButton>
          <span ref={setDestinoAccion} className="pulso-bases-agregar-accion" />
        </>
      )}
    >
      {/* Sin condición: la primitiva solo monta el cuerpo mientras el diálogo está abierto o saliendo, y así
          conserva su último contenido hasta desmontarse. */}
      <Recorrido {...props} busqueda={busqueda} onCerrar={cerrar} destinoAccion={destinoAccion} />
    </Dialog>
  );
}

function Recorrido({
  varias,
  estrategia,
  estudio,
  cambiaFuente,
  ocupado,
  onOrigen,
  panelPlataforma,
  panelMonitoreo,
  subidaDeUnaBase,
  onEstudioCambiado,
  onBaseSavRegistrada,
  entradasPrevistas,
  entradasMinimas,
  onEntradasPrevistas,
  hayFormularioDeSesion,
  errorDeCarga,
  busqueda,
  onCerrar,
  destinoAccion,
}: AgregarBaseProps & { busqueda: string; onCerrar: () => void; destinoAccion: HTMLElement | null }) {
  const location = useLocation();
  const navigate = useNavigate();
  // Con una base el recorrido no ofrece "Formulario publicado": no se pide el catálogo.
  const publicados = useFormulariosPublicados(varias);
  const opciones = origenesDeAlta({ varias, estrategia, hayPublicados: publicados.formularios.length > 0 });
  const pedido = origenDeLaDireccion(busqueda);
  // Un origen que esta relación no ofrece (un enlace viejo) vuelve al primer paso.
  const origen = pedido && opciones.some((o) => o.id === pedido) ? pedido : null;
  const ir = (siguiente: OrigenDeAlta | null) =>
    navigate({ pathname: location.pathname, search: searchConAgregarBase(busqueda, siguiente) }, { replace: true });

  // Solo al cambiar de origen: `onOrigen` es una función nueva en cada render de la página.
  const avisarOrigen = useRef(onOrigen);
  avisarOrigen.current = onOrigen;
  useEffect(() => {
    if (origen) avisarOrigen.current(origen);
  }, [origen]);

  const opcion = opciones.find((o) => o.id === origen) ?? null;
  const bases = estudio ? Object.values(estudio.bases ?? {}) : [];
  const previstas = previstasVisibles({ estrategia, previstas: entradasPrevistas, existentes: entradasMinimas });

  return (
    <div className="pulso-bases-recorrido">
      <StageStepper
          ariaLabel={cambiaFuente ? "Pasos para cambiar la fuente" : "Pasos para agregar una base"}
          stages={[
            { key: "origen", label: "Origen", description: opcion?.rotulo, completed: Boolean(opcion) },
            { key: "datos", label: "Datos", disabled: !opcion, disabledReason: "Elige primero el origen" },
          ]}
          currentStage={opcion ? "datos" : "origen"}
          onStageChange={(paso) => { if (paso === "origen") ir(null); }}
      />
      {errorDeCarga ? <ErrorBlock label="No se pudo completar la carga" detail={mensajeSinCodigo(errorDeCarga)} /> : null}
      {errorDeCarga ? <OfertaEmparejamientoPorTexto /> : null}
      {cambiaFuente ? (
        <p className="pulso-bases-dato">Lo que traigas reemplaza el formulario o las respuestas que tiene la base.</p>
      ) : null}
      {opcion === null ? (
        <ul className="pulso-bases-origenes" aria-label={cambiaFuente ? "Origen de la base" : "Origen de la base nueva"}>
          {opciones.map((o) => {
            const Icono = ICONO_DE_ALTA[o.id];
            return (
              <li key={o.id}>
                <button type="button" className="pulso-bases-origen" data-origen={o.id} onClick={() => ir(o.id)}>
                  <span className="pulso-bases-tesela"><Icono size={16} aria-hidden="true" /></span>
                  <span className="pulso-bases-origen-texto">
                    <strong>{o.rotulo}</strong>
                    <small>{o.ayuda}</small>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="pulso-bases-recorrido-datos" data-origen={opcion.id}>
          {opcion.id === "formulario" && estudio ? (
            <NuevaBaseFormularioPublicado
              estudio={estudio}
              formularios={publicados.formularios}
              onCreada={async () => { await onEstudioCambiado(await apiEstudioGet()); onCerrar(); }}
            />
          ) : opcion.id === "surveymonkey" || opcion.id === "kobo" ? (
            panelPlataforma
          ) : opcion.id === "monitoreo" ? (
            panelMonitoreo
          ) : opcion.id === "sav" ? (
            <BaseSavPanel embebido disabled={ocupado} onRegistrada={() => { onBaseSavRegistrada(); onCerrar(); }} />
          ) : opcion.id === "archivos" ? (
            varias && estudio ? (
              <>
                <AvisoFormularioPublicado cuantos={publicados.formularios.length} onUsar={() => ir("formulario")} />
                <NuevaBaseArchivos estudio={estudio} onCambio={onEstudioCambiado} destinoAccion={destinoAccion} />
              </>
            ) : (
              subidaDeUnaBase
            )
          ) : opcion.id === "varias" && estudio ? (
            <>
            <EntradasPrevistas
              estrategia={estrategia}
              valor={previstas.valor}
              minimo={previstas.minimo}
              existentes={entradasMinimas}
              ocupado={ocupado}
              onCambio={onEntradasPrevistas}
            />
            {estrategia === "integrated" ? (
              <IntegratedInstrumentsWizard
                canonicalOptions={opcionesCanonicas(bases, hayFormularioDeSesion)}
                plannedInputCount={entradasPrevistas}
                disabled={ocupado}
                onImported={async (payload) => { await onEstudioCambiado(payload); onCerrar(); }}
              />
            ) : estrategia === "independent" ? (
              <IndependentSiblingsSurveyMonkeyWizard
                estudio={estudio}
                plannedInputCount={entradasPrevistas}
                canonicalOptions={opcionesCanonicas(bases, hayFormularioDeSesion)}
                disabled={ocupado}
                onImported={async (payload) => {
                  await onEstudioCambiado(payload);
                  window.dispatchEvent(new Event("pulso:session-changed"));
                  window.dispatchEvent(new CustomEvent("pulso:active-base-changed", {
                    detail: { active: payload.active_base, processing_mode: payload.processing_mode },
                  }));
                }}
              />
            ) : (
              <CargaManualBaseLanes
                plannedInputCount={previstas.valor}
                bases={bases}
                disabled={ocupado || estudio.n_bases >= estudio.max_bases}
                onChanged={onEstudioCambiado}
              />
            )}
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
