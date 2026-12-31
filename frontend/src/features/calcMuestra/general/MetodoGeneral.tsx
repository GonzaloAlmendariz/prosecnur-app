import { BarChart3, Flag, Grid3X3, Layers, Layers3, Send, Settings2, Shuffle, Target, Users, type LucideIcon } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import type { CalcMuestraComponente } from "../../../api/calcMuestra";
import { Panel } from "../../../components/Panel";
import { EmptyState } from "../../../components/States";
import { searchConNivel } from "../../../lib/navegacion/useDireccion";
import { MatrizServiciosTable } from "../ComponenteTablas";
import { fmtInt, setTecnica, type ComponentePatch } from "../sharedCore";
import { FlujoVertical } from "../universidad/ui";
import { AccionCalcular } from "./AccionCalcular";
import { nDelMarco } from "./bandaDisenoModelo";
import { cadenaDelN } from "./cadenaDelN";
import { METODOS_CLASICOS, productoLabel } from "./catalogos";
import { EstratosGeneral } from "./EstratosGeneral";
import { esTecnicaDeElementos } from "./modelo";
import { usaProporcionPorEstrato } from "./modeloEstratos";
import { curvasDeParametros, patchDeParametro } from "./modeloParametros";
import { useBorradorDeParametros } from "./useBorradorDeParametros";
import { CurvasParametros } from "./CurvasParametros";
import { MemoriaCalculoGeneral } from "./MemoriaCalculoGeneral";
import { ParametrosTecnicaVista } from "./ParametrosTecnica";
import { useCatalogoParametros, type EstadoCatalogo } from "./useCatalogoParametros";
import { useMuestraGeneral } from "./useMuestraGeneral";
import "./general.css";

/** El ícono de cada técnica en su tarjeta (maqueta de Muestra general). */
const ICONO_TECNICA: Record<string, LucideIcon> = {
  prob_aleatorio_simple: Users,
  prob_estratificado: Layers3,
  prob_estratificado_independiente: Layers,
  sistematico: Shuffle,
  prob_conglomerado_multietapico: Grid3X3,
  intencion_censal: BarChart3,
  barrido: Send,
  no_prob_cuotas: Target,
  no_prob_conveniencia: Flag,
};

type PropsMetodo = {
  comp: CalcMuestraComponente;
  /** La pestaña activa de Método (E15 · P2); sin ella, «Técnica». */
  pestana?: string;
  calculando: boolean;
  onCalcular: () => void;
  onComponente: (id: string, patch: ComponentePatch) => void;
  onReplaceComponente: (comp: CalcMuestraComponente) => void;
};

/**
 * Muestra general › Método, partido en pestañas como aulas (E15 · P2): la
 * técnica, los parámetros que consume (y el botón que calcula con ellos),
 * cómo sale el n —fórmula viva y cadena— y el reparto por estratos.
 */
export function MetodoGeneral(props: PropsMetodo) {
  const { estado, reintentar } = useCatalogoParametros();
  // Los estratos con marco declarado salen del archivo: se espera su lectura.
  const { cargado, marco } = useMuestraGeneral(props.comp.id);
  return (
    <MetodoGeneralVista
      {...props}
      catalogo={estado}
      marcoLeido={cargado}
      marcoN={nDelMarco(props.comp, marco)}
      onReintentar={reintentar}
    />
  );
}

/** Listo para el QA cuando el catálogo y el marco ya respondieron (bien o mal). */
export function metodoListo(catalogo: EstadoCatalogo, marcoLeido: boolean): boolean {
  return catalogo.fase !== "cargando" && marcoLeido;
}

/** La sección con el catálogo y el marco ya resueltos (separada para probarla sin efectos). */
export function MetodoGeneralVista({
  comp,
  calculando,
  onCalcular,
  onComponente,
  onReplaceComponente,
  catalogo,
  marcoLeido,
  marcoN,
  onReintentar,
  pestana = "metodo-tecnica",
}: PropsMetodo & {
  catalogo: EstadoCatalogo;
  marcoLeido: boolean;
  /** N vigente (archivo declarado o marco del estudio) para la cadena. */
  marcoN?: number;
  onReintentar: () => void;
}) {
  const matrizMode = (comp.marco.matriz_operativa?.length ?? 0) > 0;
  // El estratificado lleva su tabla aunque aún no tenga estratos: es donde se agregan.
  const borrador = useBorradorDeParametros(comp, onComponente);
  // Las curvas sólo con lo que la técnica consume (z y p de una proporción).
  const curvas = curvasDeParametros(catalogo.fase === "listo" ? catalogo.catalogo : null, borrador.comp);
  const estratosMode = !matrizMode && ((comp.marco.estratos?.length ?? 0) > 0 || usaProporcionPorEstrato(comp.tecnica));
  return (
    // El tabpanel es el de `PestanasMesa`, nombrado por su tab; esto es la
    // región de la sección, nombrada por el encabezado de la mesa (h2).
    <section
      id="cmv2-section-general-metodo"
      className="cmv2-tab-panel cmg-metodo-general"
      aria-labelledby="cmg-seccion-titulo"
      data-audit-ready={metodoListo(catalogo, marcoLeido) ? "true" : "false"}
      data-qa-geometry-group="calc-muestra/general-metodo"
      data-qa-geometry-contract="intrinsic"
    >
      {pestana === "metodo-tecnica" && (
        <Panel aria-labelledby="cmg-tecnica-titulo" title={<span id="cmg-tecnica-titulo">Tipo de cálculo</span>}>
          <div className="cmv2-method-grid" role="group" aria-label="Técnica de muestreo" data-qa-geometry-group="calc-muestra/general-tecnicas" data-qa-geometry-contract="equal">
            {METODOS_CLASICOS.map((metodo) => {
              const Icono = ICONO_TECNICA[metodo.id] ?? Settings2;
              return (
                <button
                  key={metodo.id}
                  type="button"
                  className={`cmv2-method cmg-eleccion ${comp.tecnica === metodo.id ? "is-active" : ""}`}
                  aria-pressed={comp.tecnica === metodo.id}
                  onClick={() => onReplaceComponente(setTecnica(comp, metodo.id))}
                >
                  <span className="cmg-eleccion-icono" aria-hidden="true"><Icono size={16} /></span>
                  <span className="cmg-eleccion-texto">
                    <small className="cmg-eleccion-antetitulo">{productoLabel(metodo.producto)}</small>
                    <strong>{metodo.label}</strong>
                    <small>{metodo.marco}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </Panel>
      )}
      {pestana === "metodo-parametros" && (
        <Panel aria-labelledby="cmg-parametros-titulo" title={<span id="cmg-parametros-titulo">Los que usa esta técnica</span>}>
          <ParametrosTecnicaVista
            // Al deshacer, los campos vuelven a leer el valor guardado.
            key={`${comp.id}-${borrador.vuelta}`}
            comp={borrador.comp}
            estado={catalogo}
            onReintentar={onReintentar}
            onParametro={(clave, valor) => {
              const parametros = patchDeParametro(clave, valor);
              if (parametros) borrador.cambiar(parametros);
            }}
            onImposible={borrador.marcarImposible}
          />
          <AccionCalcular
            calculado={Boolean(comp.resultado) && !borrador.pendiente}
            calculando={calculando}
            onCalcular={() => { borrador.aplicar(); onCalcular(); }}
            nota={borrador.pendiente && comp.resultado
              ? `El resultado anterior, ${fmtInt(comp.resultado.n_objetivo)} ${comp.resultado.n_objetivo === 1 ? "encuesta completa" : "encuestas completas"}, se conserva hasta calcular de nuevo.`
              : ""}
            motivo={marcoN === 0
              ? "Declara primero el N del marco en Marco."
              : borrador.imposibles.length > 0 ? `Corrige ${borrador.imposibles.join(" y ")} para calcular.` : null}
            onDeshacer={borrador.pendiente || borrador.imposibles.length > 0 ? borrador.deshacer : undefined}
          />
        </Panel>
      )}
      {pestana === "metodo-parametros" && curvas && <CurvasParametros curvas={curvas} />}
      {pestana === "metodo-memoria" && (
        <>
          <Panel
            className="cmg-cadena-n"
            aria-labelledby="cmg-cadena-titulo"
            eyebrow="Cadena"
            title={<span id="cmg-cadena-titulo">Del marco a la muestra a contactar</span>}
          >
            <FlujoVertical
              etapas={cadenaDelN(comp, marcoN ?? 0)}
              orientacion="horizontal"
              variante="tarjetas"
              destacada="campo"
              ariaLabel="Del marco a la muestra a contactar"
              geometryGroup="calc-muestra/general-cadena-del-n"
              geometryContract="equal"
            />
          </Panel>
          {esTecnicaDeElementos(comp.tecnica) ? (
            <MemoriaCalculoGeneral comp={comp} calculando={calculando} onCalcular={onCalcular} />
          ) : (
            <Panel aria-labelledby="cmg-memoria-vacia-titulo" title={<span id="cmg-memoria-vacia-titulo">Memoria de cálculo</span>}>
              <EmptyState
                variant="inline"
                icon={<Settings2 size={18} aria-hidden="true" />}
                title="Esta técnica no tiene fórmula de n"
                hint="Sólo las muestras de elementos llevan memoria con fórmula; esta técnica fija el n por cobertura o por cuotas."
              />
            </Panel>
          )}
        </>
      )}
      {pestana === "metodo-estratos" && (
        matrizMode ? <MatrizServiciosTable comp={comp} onComponente={onComponente} />
          : estratosMode ? <EstratosGeneral comp={comp} onComponente={onComponente} />
            : <EstratosNoAplican />
      )}
    </section>
  );
}

/** Vacío legítimo (C3/C5): la técnica no reparte por estratos; se cambia en Técnica. */
function EstratosNoAplican() {
  const location = useLocation();
  return (
    <Panel aria-labelledby="cmg-estratos-vacio-titulo" title={<span id="cmg-estratos-vacio-titulo">Reparto entre estratos</span>}>
      <EmptyState
        variant="inline"
        icon={<Layers3 size={18} aria-hidden="true" />}
        title="Esta técnica no reparte por estratos"
        hint="El n sale de una sola población. Para repartirlo entre estratos, elige una técnica estratificada."
        cta={(
          <Link className="cmv2-ghost" to={`${location.pathname}${searchConNivel(location.search, "pestana", "metodo-tecnica")}`}>
            Ir a Técnica
          </Link>
        )}
      />
    </Panel>
  );
}
