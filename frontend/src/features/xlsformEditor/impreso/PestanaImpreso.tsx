// =============================================================================
// impreso/PestanaImpreso.tsx — pestaña «Impreso» del editor de formularios
// =============================================================================
// Reemplaza al diálogo «Configurar PDF» (2026-10-15), con la anatomía de la
// pestaña Word de Gráficos: partes a la izquierda (`ListaPartes`), tarjetas de
// detalle al centro y «Así queda» a la derecha con la previa real. La cabecera
// dice el formato y, si hay previa, sus cifras (páginas contadas en el PDF y
// preguntas del resumen del motor); exporta Word y PDF por `onExportForm`, y el
// resultado sale en el contenedor del kit de entregables, en bloque bajo la
// cabecera (ADR 0133): los botones solo se deshabilitan.
//
// La parte elegida es el `foco` de la dirección (`?pestana=impreso&foco=matrices`).
// En «Papel por pregunta» una fila abre sus ajustes de papel ahí mismo (ítem 50);
// al Constructor solo se va con «Editar en Constructor».
// =============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ListaPartes, type GrupoDePartes } from "../../../components/ListaPartes";
import { PulsoButton } from "../../../components/PulsoButton";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import type { XlsformPaperExportOptions } from "../../../api/xlsformEditor";
import type { MatrixCandidate } from "../parsing/detectMatrixCandidates";
import type { ConsentQuestion } from "../parsing/detectConsentQuestions";
import type { BuilderStructure } from "../types";
import { buildPaperExportOptions } from "../shell/pdfExportPreference";
import { textoPreguntaPlano } from "../helpers/markdownPregunta";
import { DetalleContenido, DetalleFormato, DetalleLogica } from "./DetallesDocumento";
import { DetalleMatrices } from "./DetalleMatrices";
import { DetallePapel } from "./DetallePapel";
import {
  PARTES_IMPRESO,
  esParteImpreso,
  filasConPapel,
  filasPapelVisibles,
  filasSinPapel,
  candidatasSugeribles,
  conSugerenciasApagadas,
  resumenDeParte,
  separarCandidatas,
  type ParteImpreso,
  matricesActivas,
} from "./modeloImpreso";
import { generarPrevia, previaVieja, usePreviaImpreso } from "./storePrevia";
import { PreviaImpreso } from "./PreviaImpreso";
import { primeraPagina, tituloDelFormulario } from "./primeraPagina";
import { useEstadoImpreso } from "./useEstadoImpreso";
import { VersionesImpreso } from "./VersionesImpreso";
import { LogicaImpresa } from "./LogicaImpresa";
import { EstilosImpreso } from "./EstilosImpreso";
import { EntregaImpreso, type EntregaImpresoVista } from "../entregas/EntregaImpreso";
import "./impreso.css";
import { CabeceraDePestana, chipConteo } from "../shell/CabeceraDePestana";

const ID_DETALLE = "xf-impreso-detalle";
const PREFIJO = "xf-impreso-parte";

export type PestanaImpresoProps = {
  formId: string | null;
  workbook: XlsformEditorWorkbook;
  structure: BuilderStructure | null;
  storageKey: string | null;
  candidatas: readonly MatrixCandidate[];
  consentimiento: readonly ConsentQuestion[];
  /** Nombre del archivo de la previa (el mismo que tendría el PDF exportado). */
  nombrePdf: string;
  /** Nombre del formulario en la biblioteca: el título impreso cuando el formulario no tiene `form_title`. */
  nombreDelFormulario?: string;
  /** Parte pedida por la dirección (`foco`). */
  parte: string | null;
  onParte: (parte: ParteImpreso) => void;
  /** Exportar de verdad (el `onExportForm` del editor): el resultado llega en `entrega`. */
  onExportar: (formato: "pdf" | "word", opciones: XlsformPaperExportOptions) => void;
  /** El impreso exportado en el contenedor del kit, con los avisos del motor. */
  entrega: EntregaImpresoVista;
  /** «Editar en Constructor» de la ficha de papel: la única salida al Constructor. */
  onIrAPregunta: (name: string) => void;
  /** Escribe un ajuste `paper_*` de la fila en el workbook, igual que «Datos › Ajustes de papel» del Constructor. */
  onCampoPapel: (rowIndex: number, campo: string, valor: string) => void;
  /** El editor tiene otro trabajo en curso (importar, aplicar lógica) o un impreso exportándose. */
  ocupado: boolean;
};

export function PestanaImpreso({
  formId,
  workbook,
  structure,
  storageKey,
  candidatas: candidatasDetectadas,
  consentimiento,
  nombrePdf,
  nombreDelFormulario,
  parte: partePedida,
  onParte,
  onExportar,
  onIrAPregunta,
  onCampoPapel,
  entrega,
  ocupado,
}: PestanaImpresoProps) {
  // Solo se sugieren matrices con lista corta, y nacen apagadas (E7, 2026-10-20).
  const candidatas = useMemo(() => candidatasSugeribles(candidatasDetectadas), [candidatasDetectadas]);
  const {
    estado: estadoGuardado,
    actualizar,
    actualizarMatriz,
    sincronia,
    versiones,
    guardarVersion,
    usarVersion,
  } = useEstadoImpreso(storageKey, candidatas, formId);
  const estado = useMemo(
    () => ({ ...estadoGuardado, matrices: conSugerenciasApagadas(candidatas, estadoGuardado.matrices) }),
    [estadoGuardado, candidatas],
  );
  // Texto como lo lee la persona: sin markdown, sin `<br>` y con `${x}` como «[Etiqueta]».
  const etiquetas = useMemo(
    () => new Map((structure?.outline ?? []).map((n) => [n.name, n.label] as const)),
    [structure],
  );
  const plano = useCallback(
    (texto: string) => textoPreguntaPlano(texto, { etiquetaDe: (name) => etiquetas.get(name) }),
    [etiquetas],
  );
  const parte: ParteImpreso = esParteImpreso(partePedida) ? partePedida : "formato";
  const filas = useMemo(() => filasConPapel(structure), [structure]);
  // La fila de «Papel por pregunta» con sus ajustes abiertos (una a la vez).
  const [papelAbierto, setPapelAbierto] = useState<number | null>(null);
  // L36 · DOC.3 visto en vivo: con detalle y previa apilados (≤1280 px), la ficha abierta desde un bloque quedaba
  // fuera de la vista. Se desplaza solo la columna (scrollIntoView movería también la pestaña).
  const contenidoRef = useRef<HTMLDivElement>(null);
  const [fichaPedida, setFichaPedida] = useState<number | null>(null);
  useEffect(() => {
    if (fichaPedida === null) return;
    const columna = contenidoRef.current;
    const ficha = columna?.querySelector<HTMLElement>(`#xf-imp-papel-${fichaPedida}`)?.closest("li");
    setFichaPedida(null);
    if (!columna || !ficha) return;
    const caja = ficha.getBoundingClientRect();
    const marco = columna.getBoundingClientRect();
    if (caja.top >= marco.top && caja.top < marco.bottom - 40) return;
    columna.scrollTo({ top: columna.scrollTop + caja.top - marco.top - 24, behavior: "smooth" });
  }, [fichaPedida]);
  const filasPapel = useMemo(() => filasPapelVisibles(structure, papelAbierto), [structure, papelAbierto]);
  const sinPapel = useMemo(
    () => filasSinPapel(structure).filter((f) => f.rowIndex !== papelAbierto),
    [structure, papelAbierto],
  );
  const nombresConsent = useMemo(() => consentimiento.map((q) => q.name), [consentimiento]);
  // Sin título propio ni `form_title`, el impreso lleva el nombre de la biblioteca, no un texto de relleno (mapa de
  // módulos, 2026-12-10). El motor recibe el mismo título que dibuja la vista previa.
  const tituloDeRespaldo = tituloDelFormulario(workbook) ? "" : (nombreDelFormulario ?? "").trim();
  const opciones = useMemo(() => {
    const base = buildPaperExportOptions(estado, candidatas, nombresConsent);
    return !base.title && tituloDeRespaldo ? { ...base, title: tituloDeRespaldo } : base;
  }, [estado, candidatas, nombresConsent, tituloDeRespaldo]);

  const previa = usePreviaImpreso();
  const pagina = useMemo(() => {
    const p = primeraPagina(workbook, structure, estado.maxOptionsPerQuestion);
    // L36 · D-L36-5: «Así queda» dibuja el mismo título que imprimirá el motor.
    const propio = estado.documentTitle.trim();
    if (propio) return { ...p, titulo: propio };
    return !p.titulo && tituloDeRespaldo ? { ...p, titulo: tituloDeRespaldo } : p;
  }, [workbook, structure, estado.documentTitle, estado.maxOptionsPerQuestion, tituloDeRespaldo]);
  // Otra previa de otro formulario no se muestra: se descarta al llegar.
  useEffect(() => {
    if (previa.formId !== null && previa.formId !== formId) previa.descartar();
  }, [formId, previa]);
  const vieja = previaVieja(previa, opciones, workbook);
  const generando = previa.fase === "generando" || previa.fase === "descargando";
  const motivo = ocupado ? "Hay una exportación en curso." : generando ? "La previa se está generando." : null;
  const generar = () => {
    if (motivo) return;
    void generarPrevia({ formId, workbook, filename: nombrePdf, opciones });
  };

  const { matrices: reales } = separarCandidatas(candidatas);
  const grupos: GrupoDePartes<ParteImpreso>[] = [{
    id: "impreso",
    partes: PARTES_IMPRESO.map((p) => {
      const ctx = { candidatas, consentimiento, filasPapel: filas.length };
      const detalle = resumenDeParte(p.clave, estado, ctx);
      if (p.clave === "matrices") {
        return { ...p, detalle, estado: { tono: "conteo" as const, texto: String(reales.length) } };
      }
      if (p.clave === "papel") {
        return { ...p, detalle, estado: { tono: "conteo" as const, texto: String(filas.length) } };
      }
      // Formato, Lógica y Contenido no llevan estado: su detalle ya dice lo elegido. Las cuentas sí.
      return { ...p, detalle };
    }),
  }];

  const cifras = previa.fase === "lista" && previa.formId === formId ? previa.cifras : null;

  return (
    <div className="pulso-xf-imp" data-audit-ready="xlsform-impreso" data-qa-surface="xlsform/impreso">
      <CabeceraDePestana
        pestana="impreso"
        chips={[
          { id: "papel", valor: "A4", label: "papel", rank: 1 },
          ...(cifras?.paginas ? [chipConteo("paginas", cifras.paginas, "página", "páginas", { rank: 1 as const })] : []),
          ...(cifras ? [chipConteo("preguntas", cifras.preguntas, "pregunta", "preguntas")] : []),
        ]}
        control={(
          <span className="pulso-xf-imp-acciones">
            <PulsoButton variant="secondary" size="sm" onClick={() => onExportar("word", opciones)} disabled={ocupado}>
              Exportar Word
            </PulsoButton>
            <PulsoButton variant="primary" size="sm" onClick={() => onExportar("pdf", opciones)} disabled={ocupado}>
              Exportar PDF
            </PulsoButton>
          </span>
        )}
      />
      <EntregaImpreso entrega={entrega} />
      <div className="pulso-xf-imp-cuerpo">
        <div className="pulso-xf-imp-partes">
          <ListaPartes etiqueta="Partes del impreso" grupos={grupos} actual={parte} onElegir={onParte} idPanel={ID_DETALLE} prefijoId={PREFIJO} />
        </div>
        <div className="pulso-xf-imp-contenido" data-qa-scroll-owner="impreso" ref={contenidoRef}>
          <div
            id={ID_DETALLE}
            className="pulso-xf-imp-detalle"
            role="region"
            aria-labelledby={`${PREFIJO}-${parte}`}
            data-qa-geometry-group="xlsform/impreso-detalle"
            data-qa-geometry-contract="intrinsic"
          >
            {parte === "formato" && (
              <>
                <DetalleFormato estado={estado} actualizar={actualizar} tituloDelFormulario={tituloDelFormulario(workbook)} nombreDeRespaldo={tituloDeRespaldo} />
                <EstilosImpreso />
                <VersionesImpreso
                  sincronia={sincronia}
                  versiones={versiones}
                  puedeGuardar={formId !== null}
                  onGuardar={guardarVersion}
                  onUsar={usarVersion}
                />
              </>
            )}
            {parte === "logica" && (
              <>
                <DetalleLogica estado={estado} actualizar={actualizar} consentimiento={consentimiento} plano={plano} />
                <LogicaImpresa workbook={workbook} opciones={opciones} />
              </>
            )}
            {parte === "contenido" && <DetalleContenido estado={estado} actualizar={actualizar} />}
            {parte === "matrices" && <DetalleMatrices candidatas={candidatas} matrices={estado.matrices} onCambiar={actualizarMatriz} plano={plano} />}
            {parte === "papel" && (
              <DetallePapel
                filas={filasPapel}
                sinPapel={sinPapel}
                nodoDe={(rowIndex) => structure?.byRow.get(rowIndex)}
                abierta={papelAbierto}
                onAbrir={setPapelAbierto}
                onCampo={onCampoPapel}
                onEditar={onIrAPregunta}
                plano={plano}
              />
            )}
          </div>
          <PreviaImpreso previa={previa} vieja={vieja} motivo={motivo} onGenerar={generar} onLectura={(lectura) => previa.parchar({ lectura })}
            bloqueElegido={parte === "papel" && papelAbierto !== null ? structure?.byRow.get(papelAbierto)?.name ?? null : null}
            onElegirBloque={(nombre) => {
              // L36 · DOC.3: la pregunta elegida sobre la página abre su fila en «Papel por pregunta».
              const nodo = structure?.outline.find((n) => n.name === nombre);
              if (!nodo) return;
              onParte("papel");
              setPapelAbierto(nodo.rowIndex);
              setFichaPedida(nodo.rowIndex);
            }} estado={estado} hayMatrices={matricesActivas(reales, estado.matrices) > 0} pagina={pagina} />
        </div>
      </div>
    </div>
  );
}
