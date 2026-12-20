// Pestaña Informe de Gráficos (GI1, Gonzalo 2026-12-19): lo que se declara una vez para todo el informe. Junta lo que
// vivía en cinco sitios (H18): la pestaña Reglas, el menú ⋯ (Diferencias del informe, Plan portátil, secciones JSON), la
// pestaña Plantillas y lo que se compara, que no tenía sitio. Un menú de partes a la izquierda (el mismo de Salida y
// Formato) y la parte elegida en el `foco`. Reglas y Estilo de cliente montan su pantalla tal cual: cada una es dueña de
// su desplazamiento; las demás partes se desplazan en el cuerpo de esta pestaña (un solo dueño por parte).

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ClipboardList, Scale } from "../../../vendor/lucide-react";
import { ListaPartes, type GrupoDePartes } from "../../../components/ListaPartes";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { CargaDeModulo } from "../../../components/CargaDeModulo";
import { useOptionalSession } from "../../../lib/SessionContext";
import { conNivel } from "../../../lib/navegacion/direccion";
import { searchConPanel, usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { searchConNivel, useSeccion } from "../../../lib/navegacion/useDireccion";
import { lazyWithReload } from "../../../lib/lazyWithReload";
import { nBasesPrincipalesDeEstado } from "../../../lib/tablasDependientes";
import { apiPlannerEstado, type PlannerEstado } from "../../../api/planner";
import type { DatosInformeRespuesta } from "../../../api/graficosDatosInforme";
import { EnlaceFichaDelEstudio } from "../../estudio/EnlaceFichaDelEstudio";
import { PANEL_DATOS_INFORME, PANEL_DIFERENCIAS_INFORME, PANEL_DIFERENCIAS_REGLA } from "../panelesGraficos";
import { DatosInformeDialog } from "../laminas/datosInforme/DatosInformeDialog";
import { useDatosInformeUi } from "../laminas/datosInforme/store";
import { ReglaDiferenciasDialog } from "../laminas/diferencias/ReglaDiferenciasDialog";
import { PlanPortatilContenido } from "../compartir/PlanPortatilContenido";
import { SeccionesJsonContenido } from "../compartir/SeccionesJsonContenido";
import { useCompartirPlan } from "../compartir/useCompartirPlan";
import { ProveedorRanuraAcciones } from "../compartir/ranuraAcciones";
import { itemsCompartirMenu } from "../compartir/menuCompartir";
import { modoMultibaseDelPlan } from "../modoMultibase";
import { useGraficosReportScope } from "../reportScope";
import { useVariables } from "../useVariables";
import { PARTES_INFORME, parteDeInforme, publicosDelInforme, textoVentana, type ParteInforme } from "./modeloInforme";
import "../estiloInforme/estiloInforme.css";
import "../salida/salida.css";
import "./informe.css";

const PestanaEstiloInforme = lazyWithReload(() => import("../estiloInforme/PestanaEstiloInforme"), "graficos-estilo-informe");
const PestanaPlantillas = lazyWithReload(() => import("../plantillas/PestanaPlantillas"), "graficos-plantillas");

const PREFIJO = "graficos-informe-parte";
const ID_DETALLE = "graficos-informe-detalle";

const DETALLE: Readonly<Record<ParteInforme, string>> = {
  compara: "Públicos, diferencias, medición anterior y ediciones",
  ficha: "Estudio, cliente y fechas de campo",
  reglas: "Redondeo, casos, base y Otros",
  "estilo-cliente": "Informe completo de un estudio que se repite",
  llevar: "Plan portátil y secciones",
};

export default function PestanaInforme() {
  const { foco } = useSeccion("procesamiento");
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const parte = parteDeInforme(foco);
  const elegir = (k: ParteInforme) => navigate({ pathname, search: conNivel(search, "foco", k) }, { replace: true });
  const grupos: GrupoDePartes<ParteInforme>[] = [
    { id: "declarar", titulo: "Se declara una vez", partes: PARTES_INFORME.slice(0, 3).map((p) => ({ clave: p.clave, rotulo: p.rotulo, detalle: DETALLE[p.clave] })) },
    { id: "contenido", titulo: "Contenido", partes: PARTES_INFORME.slice(3).map((p) => ({ clave: p.clave, rotulo: p.rotulo, detalle: DETALLE[p.clave] })) },
  ];
  const propia = parte === "compara" || parte === "ficha" || parte === "llevar";
  const carga = (rotulo: string) => <div data-audit-ready="false"><CargaDeModulo label={rotulo} /></div>;

  return (
    <div className="pulso-f6-informe pulso-informe" data-qa-surface="graficos/informe">
      <div className="pulso-informe-rejilla">
        <div className="pulso-informe-partes">
          <ListaPartes etiqueta="Partes del informe" grupos={grupos} actual={parte} onElegir={elegir} idPanel={ID_DETALLE} prefijoId={PREFIJO} />
        </div>
        <div key={parte} className="pulso-informe-detalle pulso-parte-entra" id={ID_DETALLE} role="region" aria-labelledby={`${PREFIJO}-${parte}`}>
          {propia ? (
            <div className="pulso-f6-informe-cuerpo" data-qa-scroll-owner="informe" data-audit-ready="graficos-informe">
              <div className="pulso-f6-informe-secciones pulso-informe-secciones" data-qa-geometry-group="graficos/informe-secciones" data-qa-geometry-contract="intrinsic">
                {parte === "compara" && <LoQueSeCompara />}
                {parte === "ficha" && <FichaTecnica />}
                {parte === "llevar" && <LlevarInforme />}
              </div>
            </div>
          ) : parte === "reglas" ? (
            <Suspense fallback={carga("Cargando las reglas")}><PestanaEstiloInforme /></Suspense>
          ) : (
            <Suspense fallback={carga("Cargando el estilo de cliente")}><PestanaPlantillas /></Suspense>
          )}
        </div>
      </div>
      <ReglaDiferenciasDialog />
      <DatosInformeDialog />
    </div>
  );
}

function Seccion({ titulo, children, acciones }: { titulo: string; children: ReactNode; acciones?: ReactNode }) {
  return (
    <Panel title={titulo} className="pulso-salida-bloque" aria-label={titulo} data-qa-geometry-member>
      {children}
      {acciones && <div className="pulso-salida-acciones">{acciones}</div>}
    </Panel>
  );
}

function LoQueSeCompara() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const sesion = useOptionalSession();
  const scope = useGraficosReportScope(search);
  const { sources, multi } = useVariables();
  const bases = multi ? sources.map((s) => s.name) : sources.slice(0, 1).map((s) => s.name);
  const modo = modoMultibaseDelPlan(sesion?.state?.estudio_processing_mode, nBasesPrincipalesDeEstado(sesion?.state), sesion?.state?.active_base, scope);
  const regla = usePanelDireccionable(PANEL_DIFERENCIAS_REGLA);
  // G8, G12 y G13: lo declarado en "Datos del informe" (públicos por variable, cifras anteriores y ediciones).
  const datosPanel = usePanelDireccionable(PANEL_DATOS_INFORME);
  const cargaDatos = useDatosInformeUi((s) => s.carga);
  const versionDatos = useDatosInformeUi((s) => s.version);
  useEffect(() => { void useDatosInformeUi.getState().cargar(); }, [versionDatos]);
  const respuesta = cargaDatos?.estado === "listo" ? cargaDatos.datos : null;
  const declarado = publicosDeclarados(respuesta);
  const publicos = declarado ?? publicosDelInforme(bases, modo.clave === "por-base");
  const anterior = respuesta?.informe?.medicion_anterior;
  const nCifras = anterior ? Object.keys(anterior.cifras).length : 0;
  const ediciones = respuesta?.informe?.ediciones ?? [];
  const abrirDatos = (
    <PulsoButton variant="secondary" size="sm" data-pulso-abre-panel={PANEL_DATOS_INFORME.id} onClick={datosPanel.abrir}>
      <ClipboardList size={14} aria-hidden="true" /> Datos del informe
    </PulsoButton>
  );
  const revisarMarcas = () => navigate({ pathname, search: searchConPanel(searchConNivel(search, "pestana", "laminas"), PANEL_DIFERENCIAS_INFORME) });
  const variasBases = nBasesPrincipalesDeEstado(sesion?.state) >= 2;
  return (
    <>
      <Seccion titulo="Públicos" acciones={abrirDatos}>
        <p className="pulso-salida-nota">{publicos.texto}</p>
        {publicos.nombres.length > 0 && (
          <ul className="pulso-informe-fichas" aria-label="Públicos del informe">
            {publicos.nombres.map((n) => <li key={n}>{n}</li>)}
          </ul>
        )}
      </Seccion>
      <Seccion
        titulo="Diferencias entre grupos"
        acciones={(
          <>
            <PulsoButton variant="secondary" size="sm" data-pulso-abre-panel={PANEL_DIFERENCIAS_REGLA.id} onClick={regla.abrir}>
              <Scale size={14} aria-hidden="true" /> Regla de diferencias
            </PulsoButton>
            <PulsoButton variant="secondary" size="sm" onClick={revisarMarcas}>Revisar las marcas por lámina</PulsoButton>
          </>
        )}
      >
        <p className="pulso-salida-nota">La regla vale para todo el informe: qué prueba se usa y desde qué diferencia una lámina marca a un grupo.</p>
      </Seccion>
      <Seccion
        titulo="Medición anterior"
        acciones={(
          <>
            {variasBases ? (
              <>
                <Link className="pulso-button pulso-button--secondary pulso-button--sm" to="/carga?pestana=equivalencias">Emparejar en Carga</Link>
                <Link className="pulso-button pulso-button--ghost pulso-button--sm" to="/analitica?pestana=comparativos">Ver en Analítica</Link>
              </>
            ) : (
              <Link className="pulso-button pulso-button--secondary pulso-button--sm" to="/carga?pestana=bases">Agregar la base en Carga</Link>
            )}
            <PulsoButton variant="secondary" size="sm" data-pulso-abre-panel={PANEL_DATOS_INFORME.id} onClick={datosPanel.abrir}>Escribir las cifras</PulsoButton>
          </>
        )}
      >
        <p className="pulso-salida-nota">
          La medición anterior entra como otra base del estudio, emparejada pregunta por pregunta con la actual, o con sus cifras escritas en Datos del informe.
        </p>
        {nCifras > 0 && anterior && (
          <p className="pulso-salida-nota">{`${anterior.rotulo || "Medición anterior"}: ${nCifras} ${nCifras === 1 ? "cifra escrita" : "cifras escritas"}.`}</p>
        )}
      </Seccion>
      <Seccion titulo="Ediciones" acciones={(
        <PulsoButton variant="secondary" size="sm" data-pulso-abre-panel={PANEL_DATOS_INFORME.id} onClick={datosPanel.abrir}>
          {ediciones.length ? "Cambiar las ediciones" : "Declarar ediciones"}
        </PulsoButton>
      )}>
        <p className="pulso-salida-nota">
          {ediciones.length
            ? "El mismo informe sobre los casos de cada edición. Se exportan desde el menú Exportar, en Por edición."
            : "Sin ediciones: el informe se exporta con todos los casos. Una edición repite el informe sobre los casos de un actor o una carrera."}
        </p>
        {ediciones.length > 0 && (
          <ul className="pulso-informe-fichas" aria-label="Ediciones del informe">
            {ediciones.map((e) => <li key={e.id}>{e.rotulo}</li>)}
          </ul>
        )}
      </Seccion>
    </>
  );
}

/** Públicos declarados por variable en Datos del informe (G12), o `null` si el informe compara cada base. */
function publicosDeclarados(r: DatosInformeRespuesta | null): { texto: string; nombres: string[] } | null {
  const p = r?.informe?.publicos;
  if (!r || !p) return null;
  const v = r.variables.find((x) => x.variable === p.variable && (!p.base || x.base === p.base));
  const rotulo = v?.rotulo || p.variable;
  return {
    texto: `Cada categoría de "${rotulo}" es un público del informe en los gráficos de Síntesis.`,
    nombres: (v?.categorias ?? []).map((c) => c.rotulo),
  };
}

function FichaTecnica() {
  const [ficha, setFicha] = useState<PlannerEstado["planner"] | null | "error">(null);
  useEffect(() => {
    let vivo = true;
    apiPlannerEstado().then((e) => { if (vivo) setFicha(e.planner); }).catch(() => { if (vivo) setFicha("error"); });
    return () => { vivo = false; };
  }, []);
  const { sources, multi } = useVariables();
  if (ficha === null) return <CargaDeModulo label="Leyendo la ficha del estudio" />;
  if (ficha === "error") return <p className="pulso-f6-informe-motivo" role="alert">No se pudo leer la ficha del estudio.</p>;
  const e = ficha.estudio;
  const filas: [string, string][] = [
    ["Estudio", e.nombre],
    ["Código", e.codigo],
    ["Cliente", e.cliente],
    ["Objetivo", e.objetivo],
    ["Trabajo de campo", textoVentana(ficha.ventana.inicio, ficha.ventana.fin)],
  ];
  // Con una sola base su nombre es el interno ("default"): no dice nada y no se muestra.
  if (multi) filas.push(["Bases", sources.map((s) => s.name).join(", ")]);
  return (
    <Seccion titulo="Ficha técnica" acciones={<EnlaceFichaDelEstudio className="pulso-button pulso-button--secondary pulso-button--sm">Editar en la Ficha del estudio</EnlaceFichaDelEstudio>}>
      <p className="pulso-salida-nota">Lo lee la lámina de ficha técnica y la portada. Se escribe una vez en la Ficha del estudio.</p>
      <dl className="pulso-informe-ficha">
        {filas.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd className={v ? undefined : "is-vacio"}>{v || "Sin declarar"}</dd>
          </div>
        ))}
      </dl>
    </Seccion>
  );
}

function LlevarInforme() {
  const { search } = useLocation();
  const scope = useGraficosReportScope(search);
  const compartir = useCompartirPlan(scope);
  const [plan, json] = itemsCompartirMenu(compartir.disponibilidad);
  return (
    <>
      <PanelLlevar titulo="Llevar el informe a otro proyecto" etiqueta={plan.etiqueta}
        nota="Composición, estilos y ajustes del informe en un archivo. El formulario y las respuestas no viajan.">
        {plan.habilitado ? <PlanPortatilContenido control={compartir} /> : <p className="pulso-f6-informe-motivo" role="note">{plan.detalle}</p>}
      </PanelLlevar>
      <PanelLlevar titulo="Exportar o importar secciones" etiqueta={json.etiqueta}
        nota={`Un archivo JSON con las partes del informe elegidas, ${compartir.nSecciones} de ${compartir.totalSecciones} incluidas.`}>
        {json.habilitado ? <SeccionesJsonContenido control={compartir} /> : <p className="pulso-f6-informe-motivo" role="note">{json.detalle}</p>}
      </PanelLlevar>
      {(compartir.estado.mensaje || compartir.estado.error) && (
        <p className={compartir.estado.error ? "pulso-f6-informe-motivo" : "pulso-salida-nota"} role={compartir.estado.error ? "alert" : "status"}>
          {compartir.estado.error || compartir.estado.mensaje}
        </p>
      )}
    </>
  );
}

/**
 * Bloque de Llevar con el cuerpo del diálogo de compartir: el título y la nota los da el Panel y las acciones del cuerpo
 * (exportar, importar) suben a la cabecera por la ranura del diálogo. Así no queda una tarjeta dentro de otra.
 */
function PanelLlevar({ titulo, etiqueta, nota, children }: { titulo: string; etiqueta: string; nota: string; children: ReactNode }) {
  const [nodo, setNodo] = useState<HTMLElement | null>(null);
  return (
    <Panel title={titulo} className="pulso-salida-bloque" aria-label={etiqueta} data-qa-geometry-member
      actions={<div ref={setNodo} className="pulso-f6-informe-llevar-acciones" />}>
      <p className="pulso-salida-nota">{nota}</p>
      <ProveedorRanuraAcciones value={{ enDialogo: true, nodo }}>{children}</ProveedorRanuraAcciones>
    </Panel>
  );
}
