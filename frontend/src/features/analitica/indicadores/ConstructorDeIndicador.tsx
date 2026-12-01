// El constructor de un indicador (prototipo, `vConstructor`; capturas 06 a 13):
// la cabecera con el nombre editable, el tipo, el estado del guardado,
// Duplicar y Listo; a la izquierda la definición en tres partes (valor por
// caso, resumen del grupo, presentación y lectura) y a la derecha el
// resultado que da el motor. Cada cambio completo se guarda solo, con la
// revisión vigente; ante un conflicto se relee y el borrador espera.

import { useMemo, type ReactNode } from "react";

import type { CeldaDeIndicador, DimensionDeIndicadores, Indicador } from "../../../api/indicadores";
import { Alert } from "../../../components/Alert";
import { Panel } from "../../../components/Panel";
import { MesaDePestana } from "../../../components/procesamiento/MesaDePestana";
import { PanelDeMesa } from "../../../components/procesamiento/PanelDeMesa";
import { PulsoButton } from "../../../components/PulsoButton";
import { SaveStatusIndicator, type SaveState } from "../../../components/SaveStatusIndicator";
import { ArrowLeft } from "../../../vendor/lucide-react";
import { faltaEnBorrador, type Borrador } from "./borrador";
import { nombreDeDimension } from "./borradorAlDocumento";
import { GLIFO_DE_TIPO } from "./GaleriaDeIndicadores";
import { NOMBRE_DE_TIPO, formatoNumero, type EtiquetasDeBase } from "./modeloDeIndicadores";
import { fuentesNumericas, soloPreguntas, type PreguntaDeLaBase } from "./preguntasDeLaBase";
import { PresentacionYLectura, ResumenDelGrupo } from "./ResumenYPresentacion";
import { ResultadoDelIndicador } from "./ResultadoDelIndicador";
import { useIndicadoresStore, type CifraLeida, type EstadoDeGuardado } from "./store";
import type { CorteDisponible } from "./useEtiquetasDeLaBase";
import { ValorPorCaso } from "./ValorPorCaso";

function estadoVisible(g: EstadoDeGuardado): SaveState {
  if (g.fase === "guardado") return "saved";
  if (g.fase === "pendiente" || g.fase === "guardando") return "saving";
  if (g.fase === "error") return "error";
  return "dirty";
}

/** Una parte de la definición: un contenedor de la mesa que mide lo que lleva; la columna es la que se desplaza. */
function Parte({ zona, titulo, detalle, children }: { zona: string; titulo: string; detalle?: string | null; children: ReactNode }) {
  return (
    <PanelDeMesa zona={`indicadores-${zona}`} titulo={titulo} acciones={detalle ? <small className="ind-parte-detalle">{detalle}</small> : undefined}>
      {/* C1: los campos de una parte son secciones independientes; su alto lo da lo que llevan. */}
      <div className="ind-parte-cuerpo" data-qa-geometry-group={`analitica/indicadores-${zona}`} data-qa-geometry-contract="intrinsic">{children}</div>
    </PanelDeMesa>
  );
}

function detalleDelValor(t: CeldaDeIndicador | undefined): string | null {
  if (!t || t.n === null) return null;
  const partes = [`${formatoNumero(t.n, 0)} casos con valor`, `${formatoNumero(t.excluidos.sinDato, 0)} sin dato`];
  if (t.excluidos.cobertura > 0) partes.push(`${formatoNumero(t.excluidos.cobertura, 0)} fuera por cobertura`);
  return partes.join(", ");
}

export function ConstructorDeIndicador({
  base,
  borrador,
  guardado,
  doc,
  dims,
  preguntas,
  etiquetas,
  cortes,
  corte,
  onCorte,
  leida,
  revision,
  onVolver,
  onDuplicar,
  onGuardarBorrador,
}: {
  base: string;
  borrador: Borrador;
  guardado: EstadoDeGuardado;
  /** Los indicadores del documento vigente. */
  doc: readonly Indicador[];
  dims: readonly DimensionDeIndicadores[];
  /** Todas las preguntas de la base, también las columnas de los indicadores. */
  preguntas: readonly PreguntaDeLaBase[];
  etiquetas: EtiquetasDeBase;
  cortes: readonly CorteDisponible[];
  corte: string | null;
  onCorte: (variable: string) => void;
  leida: CifraLeida | undefined;
  revision: number;
  onVolver: () => void;
  onDuplicar: () => void;
  onGuardarBorrador: () => void;
}) {
  const editarBorrador = useIndicadoresStore((s) => s.editarBorrador);
  const porId = useMemo(() => new Map(doc.map((i) => [i.id, i])), [doc]);
  const guardadoInd = porId.get(borrador.id) ?? null;
  const propias = useMemo(() => soloPreguntas(preguntas, doc), [preguntas, doc]);
  const fuentes = useMemo(() => fuentesNumericas(preguntas, doc, borrador.id), [preguntas, doc, borrador.id]);
  const falta = faltaEnBorrador(borrador, preguntas);
  const errorDelMotor = guardado.fase === "error" ? guardado.mensaje : null;
  const resumen = leida?.fase === "lista" ? leida.resumen : null;
  const t = resumen?.total;
  const dimension = dims.find((d) => d.id === borrador.dimension) ?? null;

  const avisos = guardado.fase === "conflicto" ? (
    <Alert
      kind="warn"
      acciones={<PulsoButton variant="secondary" size="sm" onClick={onGuardarBorrador}>Guardar el borrador</PulsoButton>}
    >
      Los indicadores cambiaron mientras se editaba este: se releyeron y el borrador sigue sin guardar.
    </Alert>
  ) : errorDelMotor && borrador.tipo !== "formula" ? (
    <Alert kind="error">No se pudo guardar: {errorDelMotor}</Alert>
  ) : undefined;

  const cabecera = (
    <div className="pulso-cabecera-pestana ind-constructor-cabecera">
      <Panel noPadding className="pulso-cabecera-pestana-panel">
        <div className="ind-constructor-barra">
          <PulsoButton variant="icon" size="sm" aria-label="Volver al catálogo" title="Volver al catálogo" onClick={onVolver}>
            <ArrowLeft size={16} aria-hidden="true" />
          </PulsoButton>
          <span className="ind-glifo" aria-hidden="true">{GLIFO_DE_TIPO[borrador.tipo]}</span>
          <div className="ind-constructor-nombre">
            <small>Indicadores, {dimension ? nombreDeDimension(dimension) : "sin dimensión"}</small>
            <input
              className="ind-nombre-editable"
              aria-label="Nombre del indicador"
              value={borrador.nombre}
              maxLength={200}
              onChange={(e) => {
                const nombre = e.target.value;
                editarBorrador((b) => ({ ...b, nombre }));
              }}
            />
          </div>
          <span className="ind-chip-tipo">{NOMBRE_DE_TIPO[borrador.tipo]}</span>
          <SaveStatusIndicator state={estadoVisible(guardado)} variant="badge" />
          <PulsoButton variant="secondary" onClick={onDuplicar} disabled={borrador.nuevo}>Duplicar</PulsoButton>
          <PulsoButton variant="primary" onClick={onVolver}>Listo</PulsoButton>
        </div>
      </Panel>
    </div>
  );

  const props = { borrador, editar: editarBorrador, preguntas: propias, fuentes, inds: doc, etiquetas };

  return (
    <div className="ind-superficie ind-constructor" data-audit-ready={leida?.fase === "cargando" ? false : "analitica-indicadores"}>
      <MesaDePestana grupo="analitica/indicadores-constructor" columnas={2} cabecera={cabecera} avisos={avisos}>
        {/* C1 y C4: las tres partes son contenedores independientes que miden lo suyo; la columna es el único
            dueño del desplazamiento y la última parte se queda con el alto libre. */}
        <div className="ind-constructor-pila" data-qa-geometry-group="analitica/indicadores-partes" data-qa-geometry-contract="intrinsic">
          <Parte zona="valor-por-caso" titulo="Valor por caso" detalle={detalleDelValor(t)}>
            <ValorPorCaso {...props} indicador={guardadoInd} errorDelMotor={errorDelMotor} />
          </Parte>
          <Parte zona="resumen-del-grupo" titulo="Resumen del grupo" detalle={t && t.n !== null ? `Base: ${formatoNumero(t.n, 0)} casos` : null}>
            <ResumenDelGrupo borrador={borrador} editar={editarBorrador} preguntas={propias} />
          </Parte>
          <Parte zona="presentacion" titulo="Presentación y lectura">
            <PresentacionYLectura borrador={borrador} editar={editarBorrador} dims={dims} />
          </Parte>
        </div>
        <ResultadoDelIndicador
          base={base}
          ind={borrador.nuevo ? null : guardadoInd}
          porId={porId}
          leida={leida}
          falta={falta}
          etiquetas={etiquetas}
          cortes={cortes}
          corte={corte}
          onCorte={onCorte}
          vuelta={revision}
        />
      </MesaDePestana>
    </div>
  );
}
