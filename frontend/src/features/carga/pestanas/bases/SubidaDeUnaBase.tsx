// Con una base, "Archivos" de "Agregar base" son dos pasos: el formulario y
// después las respuestas. Cada paso es una zona de arrastre y, con el archivo
// leído, lo que se encontró en él. El paso cuyo archivo se sube o se lee lo dice
// dentro de sí (3.2 y 3.3 del checklist de la subida).

import { useState } from "react";
import type { ChoiceCodeMapReview, NormalizedExportFormat } from "../../../../api/client";
import type { CambiosDeRespuestas } from "../../../../api/estudio";
import { apiCargaExportNormalized } from "../../../../api/xlsformEditor";
import { CifrasEnTarjeta, type CifraEnTarjeta } from "../../../../components/CifrasEnTarjeta";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { useArchivoEnTraslado } from "../../../../lib/archivoEnTraslado";
import { PulsoButton } from "../../../../components/PulsoButton";
import { Database, FileSpreadsheet } from "../../../../vendor/lucide-react";
import { RespuestasResumen, type DataPreview } from "../../RespuestasResumen";
import { baseLeidaConFormulario } from "../../respuestasResumenModel";
import { choiceMappingReviewFromPreview, type InstrumentoResumen } from "../cargaPaginaModelo";
import { PasoDeArchivo } from "../TarjetaSubida";
import { Alert } from "../../../../components/Alert";
import { frasesDelTrabajo, useTrabajoConservado } from "../../conservar/trabajoConservado";
import type { PasoDeArchivos } from "./agregarBaseModel";
import { FormularioDelEditor } from "./FormularioDelEditor";
import type { FormularioDelEditor as FormularioEditable } from "./formularioDelEditorModelo";
import { useFormulariosDelEditor } from "./useFormulariosDelEditor";

export type SubidaDeUnaBaseProps = {
  paso: PasoDeArchivos;
  /** Lo que la base ya tiene registrado: se muestra al reabrir el proyecto, cuando no hay lectura reciente. */
  registro: { formulario: string | null; respuestas: string | null; filas: number | null; columnas: number | null };
  ocupado: boolean;
  /** La fase de la operación en curso, como la dice la página ("Subiendo X", "Leyendo X"). */
  fase: string;
  tieneFormulario: boolean;
  tieneRespuestas: boolean;
  mapeoPendiente: boolean;
  formulario: InstrumentoResumen | null;
  vistaPrevia: DataPreview | null;
  cambios: CambiosDeRespuestas | null;
  onCerrarCambios: () => void;
  onRevisarMapeo: (mapeo: ChoiceCodeMapReview | null) => void;
  /** Devuelve si el archivo quedó cargado. */
  onSubir: (tipo: "xlsform" | "data", archivo?: File) => Promise<boolean>;
  onQuitar: (tipo: "xlsform" | "data") => void | Promise<void>;
  /** Usa el formulario hecho en el editor del proyecto; sin él, la opción no aparece. */
  onUsarDelEditor?: (formulario: FormularioEditable) => Promise<boolean>;
};

/** Lo que se conservó de Validación al cambiar el archivo de la base. */
function AvisoDeTrabajo() {
  const trabajo = useTrabajoConservado((s) => s.trabajo);
  const frases = trabajo ? frasesDelTrabajo(trabajo) : [];
  return frases.length ? <Alert kind="info">{frases.join(" ")}</Alert> : null;
}

export function SubidaDeUnaBase({
  paso,
  registro,
  ocupado,
  fase,
  tieneFormulario,
  tieneRespuestas,
  mapeoPendiente,
  formulario,
  vistaPrevia,
  cambios,
  onCerrarCambios,
  onRevisarMapeo,
  onSubir,
  onQuitar,
  onUsarDelEditor,
}: SubidaDeUnaBaseProps) {
  const enTraslado = useArchivoEnTraslado((s) => s.archivo);
  const delEditor = useFormulariosDelEditor();
  // Qué paso lanzó la operación en curso: la promesa dice cuándo termina y si el archivo quedó cargado.
  const [lanzada, setLanzada] = useState<"xlsform" | "data" | null>(null);
  // Los archivos cargados en este recorrido; los de antes los dice el registro de la base.
  const [cargados, setCargados] = useState<{ xlsform?: string; data?: string }>({});
  const seguir = async (tipo: "xlsform" | "data", nombre: string, operacion: () => Promise<boolean>) => {
    setLanzada(tipo);
    try {
      if (await operacion()) setCargados((previos) => ({ ...previos, [tipo]: nombre }));
    } finally {
      setLanzada(null);
    }
  };
  const enCurso = (tipo: "xlsform" | "data") => (lanzada === tipo && ocupado ? fase || "Subiendo el archivo" : null);

  if (paso === "formulario") {
    const cifras: CifraEnTarjeta[] = formulario
      ? [
          { id: "preguntas", rotulo: "Preguntas", valor: formatoConteo(formulario.n_preguntas) },
          ...((formulario.n_calculos ?? 0) > 0
            ? [{ id: "calculos", rotulo: "Cálculos", valor: formatoConteo(formulario.n_calculos ?? 0) }]
            : []),
          { id: "secciones", rotulo: "Secciones", valor: formatoConteo(formulario.n_secciones) },
          { id: "listas", rotulo: "Listas de opciones", valor: formatoConteo(formulario.n_listas_opciones) },
        ]
      : [];
    return (
      <>
      <AvisoDeTrabajo />
      <PasoDeArchivo
        key="xlsform"
        kind="xlsform"
        icon={FileSpreadsheet}
        title="Formulario del estudio"
        accept=".xlsx,.xls"
        acceptLabel="XLSForm en Excel (.xlsx)"
        archivo={cargados.xlsform ?? registro.formulario}
        done={tieneFormulario}
        ocupado={ocupado}
        enCurso={enCurso("xlsform")}
        resumen={cifras.length > 0 ? <CifrasEnTarjeta cifras={cifras} grupo="carga/subida-cifras-formulario" /> : null}
        alternativa={onUsarDelEditor ? (
          <FormularioDelEditor
            formularios={delEditor}
            ocupado={ocupado}
            onUsar={(f) => void seguir("xlsform", f.nombre, () => onUsarDelEditor(f))}
          />
        ) : null}
        onPick={(file) => { if (file) void seguir("xlsform", file.name, () => onSubir("xlsform", file)); }}
        onRemove={() => onQuitar("xlsform")}
      />
      </>
    );
  }

  const cifrasRegistradas: CifraEnTarjeta[] = registro.filas === null ? [] : [
    { id: "respuestas", rotulo: "Respuestas", valor: formatoConteo(registro.filas) },
    ...(registro.columnas === null ? [] : [{ id: "columnas", rotulo: "Columnas", valor: formatoConteo(registro.columnas) }]),
  ];
  return (
    <>
    <AvisoDeTrabajo />
    <PasoDeArchivo
      key="data"
      kind="data"
      icon={Database}
      title="Respuestas"
      accept=".xlsx,.xls,.csv,.sav,.zip,application/x-spss-sav,application/octet-stream,application/zip,application/x-zip-compressed"
      acceptLabel="Excel, CSV, SPSS (.sav) o ZIP"
      archivo={cargados.data ?? registro.respuestas}
      done={tieneRespuestas}
      ocupado={ocupado}
      enCurso={enCurso("data")}
      faltaFormulario={!tieneFormulario}
      resumen={vistaPrevia ? (
        <RespuestasResumen
          preview={vistaPrevia}
          cambios={cambios}
          onCerrarCambios={onCerrarCambios}
          mapeo={choiceMappingReviewFromPreview(vistaPrevia)
            ? {
                pendiente: !!vistaPrevia.normalizacion?.choice_code_maps?.requires_confirmation,
                onRevisar: () => onRevisarMapeo(choiceMappingReviewFromPreview(vistaPrevia)),
              }
            : null}
          exportar={baseLeidaConFormulario(vistaPrevia) && !mapeoPendiente
            ? { disabled: ocupado, generar: (format: NormalizedExportFormat) => apiCargaExportNormalized(format) }
            : null}
        />
      ) : cifrasRegistradas.length > 0 ? (
        <CifrasEnTarjeta cifras={cifrasRegistradas} grupo="carga/subida-cifras-registradas" />
      ) : null}
      alternativa={enTraslado && tieneFormulario ? (
        <span>
          <PulsoButton
            variant="primary"
            size="md"
            disabled={ocupado}
            onClick={() => {
              useArchivoEnTraslado.getState().retirar();
              void seguir("data", enTraslado.name, () => onSubir("data", enTraslado));
            }}
          >
            Usar "{enTraslado.name}"
          </PulsoButton>
        </span>
      ) : null}
      onPick={(file) => { if (file) void seguir("data", file.name, () => onSubir("data", file)); }}
      onRemove={() => onQuitar("data")}
    />
    </>
  );
}
