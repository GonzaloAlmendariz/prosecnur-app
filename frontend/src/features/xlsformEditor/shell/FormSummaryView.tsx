// =============================================================================
// shell/FormSummaryView.tsx — pestaña "Resumen" del editor de formularios
// =============================================================================
// Rediseño 2026-10-15 ("esto puede verse muchísimo mejor"). Usa todo el ancho
// de la pestaña:
//   - una banda de cifras en lenguaje llano (sin jerga XLSForm);
//   - "Pendientes para publicar e imprimir", conectado a lo que el editor ya
//     sabe (lógica por revisar, escalas repetidas, avisos, preguntas sin lista,
//     previa del impreso), con su enlace;
//   - la composición en barras apiladas de UN sistema de color;
//   - las secciones como tabla ordenable con su peso, dueña de su scroll.
// Las cifras salen de `resumen/modeloResumen.ts`. Su propósito es DIAGNOSTICAR
// (ítem 50): una fila de la tabla se despliega ahí mismo con sus preguntas (la
// abierta es el `foco`), un tramo del recorrido resalta su fila, y al
// Constructor solo se va con el "Editar" de cada pregunta o con los botones de
// "Qué falta", que ya dicen adónde llevan. Una pestaña no se cierra.
// =============================================================================

import { CifrasEnTarjeta } from "../../../components/CifrasEnTarjeta";
import { useCallback, useMemo, useState } from "react";
import type { BuilderDiagnostic, BuilderStructure, XlsformEditorWorkbook } from "../types";
import { buildCatalogs } from "../parsing/buildIndex";
import { BarraComposicion } from "../resumen/BarraComposicion";
import { TiposConMaqueta } from "../resumen/TiposConMaqueta";
import { PendientesPublicar } from "../resumen/PendientesPublicar";
import { TablaSecciones } from "../resumen/TablaSecciones";
import { LineaTiempo } from "../resumen/LineaTiempo";
import {
  cifraCondicionales,
  pendientesParaPublicar,
  porcentaje,
  primerDiagnostico,
  rangoMinutos,
  resumirFormulario,
  type AccionPendiente,
} from "../resumen/modeloResumen";
import { claveSeccion, preguntasDeSeccion } from "../resumen/preguntasDeSeccion";
import { usePreviaImpreso } from "../impreso/storePrevia";
import { alternarFicha } from "./detalleEnSitio";
import { enfocarFilaDelConstructor } from "../resumen/enfocarFila";
// Las barras y los tramos usan los colores de datos (--pulso-data-*), que viven en tokens-datos.css y no entran con
// el arranque: sin este import, entrar directo a Formularios dejaba las barras sin color.
import "../../../app/tokens-datos.css";
// Hoja del Resumen partida en dos (revamp EM); el orden de estos imports es el de la cascada.
import "../styles/xf-summary/01-el-overlay-de-antes-sigue-ex.css";
import "../styles/xf-summary/02-secciones.css";
import "../resumen/resumen.css";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { FileText } from "../../../vendor/lucide-react";

import { RevisionContenido, type AccionesDeContenido } from "../contenido/RevisionContenido";
import { Panel } from "../../../components/Panel";
import { CabeceraDePestana } from "./CabeceraDePestana";
/** Lo que el editor sabe fuera de la estructura: lógica, listas, impreso y adónde llevar cada cosa. */
export type ContextoResumen = {
  formId: string | null;
  logica: { pendiente: boolean; externa: string | null };
  escalasRepetidas: number;
  /** Los números de la cabecera (`deriveEditorHeaderStatus`): errores y avisos locales, y las correcciones que el
   *  backend exige para publicar. El Resumen no los recuenta. */
  conteos: { errores: number; avisos: number; correcciones: number };
  onRevisarLogica?: () => void;
  onAbrirListas: () => void;
  onIrAPregunta: (name: string) => void;
  onIrImpreso: () => void;
};

export type FormSummaryViewProps = {
  /** Nombre del formulario en la biblioteca (el mismo del selector). El form_title va como secundario si difiere. */
  nombre?: string;
  workbook: XlsformEditorWorkbook;
  structure: BuilderStructure | null;
  diagnostics: BuilderDiagnostic[];
  /** "Ir al primero" de los avisos en "Qué falta": una acción explícita hacia el Constructor. */
  onSelectRow?: (rowIndex: number) => void;
  contexto: ContextoResumen;
  /** Clave de la sección desplegada en la tabla (el `foco` de la dirección), o null. */
  seccionAbierta: string | null;
  onSeccionAbierta: (clave: string | null) => void;
  contenido?: AccionesDeContenido;
};

function readFormTitle(workbook: XlsformEditorWorkbook): string {
  const idx = workbook.settings.columns.indexOf("form_title");
  if (idx < 0) return "";
  return (workbook.settings.rows[0]?.[idx] ?? "").trim();
}

type Cifra = { clave: string; rotulo: string; valor: string; detalle: string };

export function FormSummaryView({
  nombre,
  workbook,
  structure,
  diagnostics,
  onSelectRow,
  contexto,
  seccionAbierta,
  onSeccionAbierta,
  contenido,
}: FormSummaryViewProps) {
  const formTitle = useMemo(() => readFormTitle(workbook), [workbook]);
  const catalogos = useMemo(() => buildCatalogs(workbook.choices), [workbook]);
  const resumen = useMemo(() => resumirFormulario(structure, catalogos), [structure, catalogos]);
  const preguntasDe = useCallback(
    (seccionId: string) => preguntasDeSeccion(structure, catalogos, seccionId),
    [structure, catalogos],
  );
  // El tramo pedido en el "Recorrido en el tiempo": su fila se resalta y se trae a la vista.
  const [resaltada, setResaltada] = useState<{ id: string; clave: string } | null>(null);

  const previa = usePreviaImpreso();
  const estadoImpreso: "sin-previa" | "al-dia" | "vieja" =
    previa.fase !== "lista" || previa.formId !== contexto.formId
      ? "sin-previa"
      : previa.workbook === workbook ? "al-dia" : "vieja";

  const primero = primerDiagnostico(diagnostics, (fila) => structure?.byRow.get(fila)?.name || null);
  const pendientes = pendientesParaPublicar({
    logica: contexto.logica,
    escalasRepetidas: contexto.escalasRepetidas,
    diagnosticos: { ...contexto.conteos, primero },
    sinLista: resumen.sinLista,
    impreso: { estado: estadoImpreso, paginas: previa.cifras?.paginas ?? null },
  });

  const irA = (destino: AccionPendiente) => {
    if (destino.tipo === "revisar-logica") contexto.onRevisarLogica?.();
    else if (destino.tipo === "listas") contexto.onAbrirListas();
    else if (destino.tipo === "fila") {
      onSelectRow?.(destino.rowIndex);
      enfocarFilaDelConstructor(destino.rowIndex);
    }
    else if (destino.tipo === "pregunta") {
      contexto.onIrAPregunta(destino.name);
      if (destino.rowIndex != null) enfocarFilaDelConstructor(destino.rowIndex);
    }
    else contexto.onIrImpreso();
  };

  const condicionales = cifraCondicionales(resumen);
  const masLarga = [...resumen.filasSecciones].sort((a, b) => b.preguntas - a.preguntas)[0];
  const cifras: Cifra[] = [
    {
      clave: "preguntas",
      rotulo: "Preguntas",
      valor: String(resumen.preguntas),
      detalle: resumen.notas ? `y ${resumen.notas} ${resumen.notas === 1 ? "nota" : "notas"}` : "sin notas aparte",
    },
    {
      clave: "secciones",
      rotulo: "Secciones",
      valor: String(resumen.secciones),
      detalle: masLarga && masLarga.preguntas ? `la más larga tiene ${masLarga.preguntas}` : "sin secciones",
    },
    {
      clave: "obligatorias",
      rotulo: "Obligatorias",
      valor: String(resumen.obligatorias),
      detalle: `${porcentaje(resumen.obligatorias, resumen.preguntas)} de las preguntas`,
    },
    {
      clave: "condiciones",
      // Cuenta también la condición heredada de su sección: con "acepta = Sí" en la sección, sus preguntas no
      // aparecen siempre aunque no tengan condición propia. La causa separa las dos para que cuadre con la columna
      // "Condición propia" de la tabla (hallazgo 4, 2026-12-08).
      rotulo: condicionales.rotulo,
      valor: condicionales.valor,
      detalle: condicionales.causa
        ?? (contexto.logica.pendiente ? "la lógica está por revisar" : "todas aparecen siempre"),
    },
    {
      clave: "listas",
      rotulo: "Listas de opciones",
      valor: String(resumen.listas),
      detalle: contexto.escalasRepetidas
        ? `${contexto.escalasRepetidas} ${contexto.escalasRepetidas === 1 ? "escala repetida" : "escalas repetidas"}`
        : "ninguna escala repetida",
    },
    {
      clave: "duracion",
      rotulo: "Duración estimada",
      valor: resumen.preguntas ? rangoMinutos(resumen.segundosSinCondicion, resumen.segundos) : "—",
      detalle: resumen.preguntas
        ? resumen.segundosSinCondicion < resumen.segundos ? "según cuántas condiciones se cumplan" : `unos ${Math.round(resumen.segundos / resumen.preguntas)} s por pregunta`
        : "sin preguntas",
    },
  ];

  return (
    <div
      className="pulso-graph-overlay pulso-xfsum-overlay is-embebido"
      role="region"
      aria-label="Resumen del formulario"
      data-audit-ready="xlsform-resumen"
    >
      {/* El nombre del formulario ya va en la barra del módulo; las cifras, en las tarjetas de abajo. */}
      <CabeceraDePestana pestana="resumen" />

      <div className="pulso-xf-res" data-qa-scroll-owner="resumen">
        {/* Las cifras del kit (2026-12-09, revisión transversal): las mismas tarjetas que Dashboard y Material. */}
        <div className="pulso-xf-res-cifras" aria-label="El formulario en cifras">
          <CifrasEnTarjeta grupo="xlsform/resumen-cifras" cifras={cifras.map((c) => ({ id: c.clave, rotulo: c.rotulo, valor: c.valor, nota: c.detalle }))} />
        </div>

        <LineaTiempo
          filas={resumen.filasSecciones}
          segundos={resumen.segundos}
          resaltada={resaltada?.id ?? null}
          onResaltar={(fila) => setResaltada({ id: fila.id, clave: claveSeccion(fila) })}
        />

        {contenido?.sugerencias.length ? (
          <Panel
            className="pulso-xf-res-panel pulso-xf-res-contenido"
            noPadding
            aria-labelledby="xf-res-contenido-titulo"
            title={<span id="xf-res-contenido-titulo">Revisión de contenido</span>}
            actions={(
              <span className="pulso-xf-res-panel-nota">
                {contenido.sugerencias.length} {contenido.sugerencias.length === 1 ? "sugerencia" : "sugerencias"} en {resumen.preguntas} {resumen.preguntas === 1 ? "pregunta" : "preguntas"}
              </span>
            )}
          >
            <RevisionContenido {...contenido} />
          </Panel>
        ) : null}

        <div className="pulso-xf-res-cuerpo" data-qa-geometry-group="xlsform/resumen-cuerpo" data-qa-geometry-contract="intrinsic">
            <PendientesPublicar items={pendientes} onAccion={irA} />
            <Panel
              className="pulso-xf-res-panel pulso-xf-res-composicion"
              noPadding
              aria-labelledby="xf-res-composicion-titulo"
              data-qa-geometry-member=""
              data-qa-geometry-capacity="owned"
              title={<span id="xf-res-composicion-titulo">Composición</span>}
              actions={<span className="pulso-xf-res-panel-nota">{resumen.preguntas} preguntas</span>}
            >
              {resumen.preguntas === 0 ? (
                <EstadoVacio icono={<FileText size={16} />} titulo="Aún no hay preguntas" descripcion="Agrega la primera en el Constructor." />
              ) : (
                <div className="pulso-xf-res-comp-pila" data-qa-geometry-group="xlsform/resumen-composicion" data-qa-geometry-contract="intrinsic">
                  <TiposConMaqueta tipos={resumen.tipos} total={resumen.preguntas} />
                  <BarraComposicion
                    titulo="Obligatoriedad"
                    total={resumen.preguntas}
                    segmentos={[
                      { clave: "obligatorias", rotulo: "Obligatorias", valor: resumen.obligatorias },
                      { clave: "opcionales", rotulo: "Opcionales", valor: resumen.preguntas - resumen.obligatorias },
                    ]}
                  />
                  {resumen.listasPorUso.length > 1 ? (
                    <BarraComposicion
                      titulo="Listas más usadas"
                      total={resumen.conLista}
                      segmentos={[
                        ...resumen.listasPorUso.slice(0, 5).map((l) => ({ clave: l.lista, rotulo: l.lista, valor: l.preguntas })),
                        ...(resumen.listasPorUso.length > 5
                          ? [{ clave: "_otras", rotulo: "Otras listas", valor: resumen.listasPorUso.slice(5).reduce((a, l) => a + l.preguntas, 0) }]
                          : []),
                      ]}
                    />
                  ) : null}
                  <BarraComposicion
                    titulo="Forma de responder"
                    total={resumen.preguntas}
                    segmentos={[
                      { clave: "cerradas", rotulo: "Cerradas", valor: resumen.cerradas, detalle: "Se elige entre opciones" },
                      { clave: "abiertas", rotulo: "Abiertas", valor: resumen.abiertas, detalle: "Se escribe o se anota un número o una fecha" },
                    ]}
                  />
                </div>
              )}
            </Panel>
          <TablaSecciones
            filas={resumen.filasSecciones}
            kindDe={(id) => structure?.sections.get(id)?.kind ?? "root"}
            abierta={seccionAbierta}
            onAlternar={(clave) => {
              setResaltada(null);
              onSeccionAbierta(alternarFicha(seccionAbierta, clave));
            }}
            resaltada={resaltada?.clave ?? null}
            preguntasDe={preguntasDe}
            onEditarPregunta={contexto.onIrAPregunta}
          />
        </div>
      </div>
    </div>
  );
}
