// "Agregar base" (Carga › Bases, R2): un recorrido por pasos abierto por
// `panel=agregar-base`. Primero el origen; después lo que ese origen pide, que
// con una base desde archivos es un paso por archivo. Cada origen monta la pieza que ya
// lo resolvía: las tarjetas de subida de la carga simple, el catálogo de
// plataforma, Monitoreo, la base .sav, el formulario publicado y los
// asistentes de varias fuentes o varias encuestas a la vez, sin rediseñarlos.

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { apiEstudioGet, type EstudioPayload } from "../../../../api/estudio";
import { Dialog } from "../../../../components/Dialog";
import { ErrorBlock } from "../../../../components/States";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { mensajeSinCodigo } from "../mensajeSinCodigo";
import { StageStepper, type StageStepperItem } from "../../../../components/StageStepper";
import { useArchivoEnTraslado } from "../../../../lib/archivoEnTraslado";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { ArrowLeft, ArrowRight, Plus } from "../../../../vendor/lucide-react";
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
import { FUENTE_DE } from "../catalogoPlataforma";
import { PANEL_AGREGAR_BASE } from "../../panelesCarga";
import type { MultiBaseStrategy } from "../../store";
import {
  origenDeLaDireccion,
  origenesDeAlta,
  pasoAlEntrar,
  pasoDeLaDireccion,
  previstasVisibles,
  searchConAgregarBase,
  searchSinPanelNiFoco,
  type OpcionDeOrigen,
  type OrigenDeAlta,
  type PasoDeArchivos,
} from "./agregarBaseModel";

/** La importación de plataforma como paso del recorrido. */
export type ImportacionDelRecorrido = {
  proveedor: "surveymonkey" | "kobo";
  terminada: boolean;
  /** Terminó y dejó la base en el estudio. */
  lograda: boolean;
  /** Olvida el desenlace: el recorrido vuelve a elegir la fuente. */
  descartar: () => void;
  tarjeta: ReactNode;
};

export type AgregarBaseProps = {
  varias: boolean;
  estrategia: MultiBaseStrategy;
  estudio: EstudioPayload | null;
  /**
   * Con una base que ya existe el recorrido cambia su fuente: no agrega otra.
   * Rige lo que valía al abrir el diálogo: subir el primer formulario no lo
   * convierte en "Cambiar la fuente" a mitad del recorrido.
   */
  cambiaFuente: boolean;
  /** Con una base: lo que ya tiene. Los pasos "Formulario" y "Respuestas" lo dicen y el pie sigue o termina. */
  unaBase: { tieneFormulario: boolean; tieneRespuestas: boolean; preguntas: number | null; respuestas: number | null };
  ocupado: boolean;
  /** La página prepara lo suyo para el origen (proveedor del catálogo, modo de carga). */
  onOrigen: (origen: OrigenDeAlta) => void;
  /** Recibe el pie del diálogo, donde va "Importar". */
  panelPlataforma: (destinoAccion: HTMLElement | null) => ReactNode;
  importacion: ImportacionDelRecorrido | null;
  panelMonitoreo: ReactNode;
  subidaDeUnaBase: (paso: PasoDeArchivos) => ReactNode;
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

type Paso = "origen" | "datos" | "importacion" | PasoDeArchivos;

/**
 * C-05: la caja del diálogo cambia con el paso (el origen abraza su lista; los
 * asistentes piden más ancho). El cambio se anima 220 ms con salida suave, y sin
 * movimiento con `prefers-reduced-motion`.
 */
function useCajaAnimada(selector: string, clave: string, abierto: boolean) {
  const previo = useRef<{ alto: number; ancho: number } | null>(null);
  useLayoutEffect(() => {
    const marco = abierto ? document.querySelector<HTMLElement>(selector) : null;
    if (!marco) {
      previo.current = null;
      return;
    }
    const nuevo = { alto: marco.offsetHeight, ancho: marco.offsetWidth };
    const antes = previo.current;
    previo.current = nuevo;
    const igual = antes !== null && Math.abs(antes.alto - nuevo.alto) < 2 && Math.abs(antes.ancho - nuevo.ancho) < 2;
    if (antes === null || igual || typeof marco.animate !== "function") return;
    if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    marco.animate([{ height: `${antes.alto}px`, width: `${antes.ancho}px` }, { height: `${nuevo.alto}px`, width: `${nuevo.ancho}px` }], { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  }, [selector, clave, abierto]);
}

export function AgregarBase(props: AgregarBaseProps) {
  const panel = usePanelDireccionable(PANEL_AGREGAR_BASE);
  const location = useLocation();
  const navigate = useNavigate();
  const cerrar = () => {
    // El desenlace se vio: la próxima vez el recorrido empieza por elegir la fuente.
    if (props.importacion?.terminada) props.importacion.descartar();
    useArchivoEnTraslado.getState().retirar();
    navigate({ pathname: location.pathname, search: searchSinPanelNiFoco(location.search) }, { replace: true });
  };
  // Al cerrar, la dirección pierde el panel y el origen; el diálogo sigue 200 ms en pantalla mientras sale. Se
  // retiene la última dirección abierta para que su cuerpo, su pie y su alto no cambien durante la salida.
  const retenida = useRef(location.search);
  if (panel.abierto) retenida.current = location.search;
  const busqueda = retenida.current;
  // Si cambia la fuente o agrega una base se decide al abrir y no cambia mientras está abierto (3.1).
  const abiertoAntes = useRef(false);
  const cambiaFuenteAlAbrir = useRef(props.cambiaFuente);
  if (panel.abierto && !abiertoAntes.current) cambiaFuenteAlAbrir.current = props.cambiaFuente;
  abiertoAntes.current = panel.abierto;
  const cambiaFuente = cambiaFuenteAlAbrir.current;
  const pedido = origenDeLaDireccion(busqueda);
  // Con varias bases el catálogo dice si se ofrece "Formulario publicado"; se pide al abrir, y con una base no.
  const abiertoAlgunaVez = useRef(false);
  if (panel.abierto) abiertoAlgunaVez.current = true;
  const publicados = useFormulariosPublicados(props.varias && abiertoAlgunaVez.current);
  const opciones = origenesDeAlta({ varias: props.varias, estrategia: props.estrategia, hayPublicados: publicados.formularios.length > 0 });
  // Un origen que esta relación no ofrece (un enlace viejo) vuelve al primer paso.
  const opcion = opciones.find((o) => o.id === pedido) ?? null;
  const enOrigen = opcion === null;
  const dePlataforma = opcion?.id === "surveymonkey" || opcion?.id === "kobo";
  // La importación de esta plataforma, mientras corre o hasta que se descarta su desenlace. Al cerrarse el diálogo se
  // retiene la última, para que el cuerpo no cambie mientras sale.
  const importacionVista = useRef<ImportacionDelRecorrido | null>(null);
  if (panel.abierto) importacionVista.current = dePlataforma && props.importacion?.proveedor === opcion.id ? props.importacion : null;
  const importacion = importacionVista.current;
  const deUnaBase = opcion?.id === "archivos" && !props.varias;
  // Sin paso en la dirección, el que corresponde a lo que la base tenía al entrar a "Archivos": cargar el
  // formulario no salta al paso siguiente antes de que se lea su resultado.
  const enArchivosAntes = useRef(false);
  const pasoInicial = useRef<PasoDeArchivos>("formulario");
  if (deUnaBase && !enArchivosAntes.current) pasoInicial.current = pasoAlEntrar(props.unaBase);
  enArchivosAntes.current = deUnaBase;
  const paso: Paso = enOrigen ? "origen" : deUnaBase ? (pasoDeLaDireccion(busqueda) ?? pasoInicial.current) : importacion ? "importacion" : "datos";
  // El origen y los archivos son una sola tarea por paso: ancho medio. Los asistentes de los demás orígenes piden el grande.
  const size = enOrigen || dePlataforma || pedido === "archivos" ? "md" : "lg";
  // "Origen" y la base nueva desde archivos son contenido fijo: abrazan. Los pasos de una base y los asistentes
  // cambian de contenido: alto fijo con el cuerpo dueño del scroll (C2).
  const alto = enOrigen || (pedido === "archivos" && props.varias) ? "contenido" : "fijo";
  // Donde "Crear la base" se monta en el pie (C-05): el pie es del diálogo.
  const idMotivo = useId();
  const [destinoAccion, setDestinoAccion] = useState<HTMLElement | null>(null);
  useCajaAnimada(".pulso-dialog.pulso-bases-agregar", opcion?.id ?? "origen", panel.abierto);
  const ir = (siguiente: OrigenDeAlta | null, pasoSiguiente?: PasoDeArchivos) =>
    navigate({ pathname: location.pathname, search: searchConAgregarBase(busqueda, siguiente, pasoSiguiente) }, { replace: true });
  const volver = () => {
    if (paso === "respuestas") ir("archivos", "formulario");
    else if (paso === "importacion" && importacion?.terminada) importacion.descartar();
    else ir(null);
  };
  const { tieneFormulario, tieneRespuestas } = props.unaBase;
  const enTraslado = useArchivoEnTraslado((s) => s.archivo);
  const motivo = paso === "formulario" && !tieneFormulario
    ? enTraslado ? `Falta el formulario de "${enTraslado.name}"` : "Falta el formulario"
    : paso === "respuestas" && !tieneRespuestas ? "Faltan las respuestas" : null;
  return (
    <Dialog
      open={panel.abierto}
      onOpenChange={(abierto) => { if (!abierto) cerrar(); }}
      size={size}
      alto={alto}
      stepper={(
        <StageStepper
          className="pulso-bases-pasos"
          ariaLabel={cambiaFuente ? "Pasos para cambiar la fuente" : "Pasos para agregar una base"}
          stages={pasosDelRecorrido(opcion, deUnaBase, props.unaBase, importacion)}
          currentStage={paso}
          onStageChange={(siguiente: Paso) => {
            if (siguiente === "origen") ir(null);
            else if (siguiente === "datos") importacion?.descartar();
            else if (siguiente !== "importacion") ir("archivos", siguiente);
          }}
        />
      )}
      title={cambiaFuente ? "Cambiar la fuente" : "Agregar base"}
      icon={<Plus size={16} aria-hidden="true" />}
      closeLabel="Cerrar el recorrido para agregar una base"
      className={deUnaBase ? "pulso-bases-agregar pulso-bases-agregar--archivos" : "pulso-bases-agregar"}
      footer={enOrigen ? undefined : (
        <>
          <PulsoButton variant="secondary" size="md" disabled={paso === "importacion" && !importacion?.terminada} onClick={volver}>
            <ArrowLeft size={14} aria-hidden="true" />Atrás
          </PulsoButton>
          <span ref={setDestinoAccion} className="pulso-bases-agregar-accion" />
          {paso === "importacion" ? (
            <PulsoButton variant={importacion?.lograda ? "primary" : "secondary"} size="md" onClick={cerrar}>
              {importacion?.lograda ? "Listo" : "Cerrar"}
            </PulsoButton>
          ) : null}
          {deUnaBase ? (
            <span className="pulso-bases-crear">
              {motivo && !props.ocupado ? <small id={idMotivo} className="pulso-bases-crear-motivo">{motivo}</small> : null}
              <PulsoButton
                variant="primary"
                size="md"
                disabled={props.ocupado || motivo !== null}
                aria-describedby={motivo && !props.ocupado ? idMotivo : undefined}
                onClick={paso === "formulario" ? () => ir("archivos", "respuestas") : cerrar}
              >
                {paso === "formulario" ? <>Siguiente<ArrowRight size={14} aria-hidden="true" /></> : "Listo"}
              </PulsoButton>
            </span>
          ) : null}
        </>
      )}
    >
      {/* Sin condición: la primitiva solo monta el cuerpo mientras el diálogo está abierto o saliendo, y así
          conserva su último contenido hasta desmontarse. */}
      <Recorrido
        {...props}
        cambiaFuente={cambiaFuente}
        paso={paso}
        importacionVista={importacion}
        opciones={opciones}
        opcion={opcion}
        publicados={publicados.formularios}
        ir={ir}
        onCerrar={cerrar}
        destinoAccion={destinoAccion}
      />
    </Dialog>
  );
}

/** Los pasos a la vista: desde archivos, uno por archivo con lo que se leyó en él; desde una plataforma, la fuente y su importación. */
function pasosDelRecorrido(
  opcion: OpcionDeOrigen | null,
  porArchivo: boolean,
  unaBase: AgregarBaseProps["unaBase"],
  importacion: ImportacionDelRecorrido | null,
): StageStepperItem<Paso>[] {
  const corriendo = importacion !== null && !importacion.terminada;
  const primero: StageStepperItem<Paso> = {
    key: "origen",
    label: "Origen",
    description: opcion?.rotulo,
    completed: Boolean(opcion),
    disabled: corriendo,
    disabledReason: "Hay una importación en curso",
  };
  if (opcion?.id === "surveymonkey" || opcion?.id === "kobo") {
    return [
      primero,
      {
        key: "datos",
        label: FUENTE_DE[opcion.id].paso,
        completed: importacion !== null,
        disabled: corriendo,
        disabledReason: "Hay una importación en curso",
      },
      {
        key: "importacion",
        label: "Importación",
        completed: importacion?.lograda ?? false,
        disabled: importacion === null,
        disabledReason: `Elige primero ${FUENTE_DE[opcion.id].una}`,
      },
    ];
  }
  if (!porArchivo || !opcion) {
    return [primero, { key: "datos", label: "Datos", disabled: !opcion, disabledReason: "Elige primero el origen" }];
  }
  const { tieneFormulario, tieneRespuestas, preguntas, respuestas } = unaBase;
  return [
    primero,
    {
      key: "formulario",
      label: "Formulario",
      completed: tieneFormulario,
      description: tieneFormulario && preguntas !== null ? formatoConteoDe(preguntas, "pregunta") : undefined,
    },
    {
      key: "respuestas",
      label: "Respuestas",
      completed: tieneRespuestas,
      description: tieneRespuestas && respuestas !== null ? formatoConteoDe(respuestas, "respuesta") : undefined,
      disabled: !tieneFormulario,
      disabledReason: "Carga primero el formulario",
    },
  ];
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
  paso,
  importacionVista,
  opciones,
  opcion,
  publicados,
  ir,
  onCerrar,
  destinoAccion,
}: AgregarBaseProps & {
  paso: Paso;
  importacionVista: ImportacionDelRecorrido | null;
  opciones: OpcionDeOrigen[];
  /** El origen elegido; `null` en el primer paso o si la relación no ofrece el que pide la dirección (un enlace viejo). */
  opcion: OpcionDeOrigen | null;
  publicados: ReturnType<typeof useFormulariosPublicados>["formularios"];
  ir: (origen: OrigenDeAlta | null) => void;
  onCerrar: () => void;
  destinoAccion: HTMLElement | null;
}) {
  const origen = opcion?.id ?? null;

  // Solo al cambiar de origen: `onOrigen` es una función nueva en cada render de la página.
  const avisarOrigen = useRef(onOrigen);
  avisarOrigen.current = onOrigen;
  useEffect(() => {
    if (origen) avisarOrigen.current(origen);
  }, [origen]);

  const bases = estudio ? Object.values(estudio.bases ?? {}) : [];
  const previstas = previstasVisibles({ estrategia, previstas: entradasPrevistas, existentes: entradasMinimas });

  return (
    <div className="pulso-bases-recorrido">
      {errorDeCarga ? <ErrorBlock label="No se pudo completar la carga" detail={mensajeSinCodigo(errorDeCarga)} /> : null}
      {errorDeCarga ? <OfertaEmparejamientoPorTexto /> : null}
      {cambiaFuente && opcion?.id !== "archivos" && paso !== "importacion" ? (
        <p className="pulso-bases-dato">
          Lo que traigas reemplaza el formulario o las respuestas que tiene la base. Las reglas propias se conservan. Las
          decisiones de limpieza que identifican sus casos por número de fila se retiran.
        </p>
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
              formularios={publicados}
              onCreada={async () => { await onEstudioCambiado(await apiEstudioGet()); onCerrar(); }}
            />
          ) : opcion.id === "surveymonkey" || opcion.id === "kobo" ? (
            importacionVista
              ? <div className="pulso-bases-importacion">{importacionVista.tarjeta}</div>
              : panelPlataforma(destinoAccion)
          ) : opcion.id === "monitoreo" ? (
            panelMonitoreo
          ) : opcion.id === "sav" ? (
            <BaseSavPanel embebido disabled={ocupado} onRegistrada={() => { onBaseSavRegistrada(); onCerrar(); }} />
          ) : opcion.id === "archivos" ? (
            varias && estudio ? (
              <>
                <AvisoFormularioPublicado cuantos={publicados.length} onUsar={() => ir("formulario")} />
                <NuevaBaseArchivos
                  estudio={estudio}
                  onCambio={async (payload) => { await onEstudioCambiado(payload); onCerrar(); }}
                  destinoAccion={destinoAccion}
                />
              </>
            ) : (
              subidaDeUnaBase(paso === "respuestas" ? "respuestas" : "formulario")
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
