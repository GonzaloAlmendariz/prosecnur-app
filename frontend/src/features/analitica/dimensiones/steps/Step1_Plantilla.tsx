import { PanelDeMesa } from "../../../../components/procesamiento/PanelDeMesa";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { FilePlus2, FileSpreadsheet, Layers } from "../../../../vendor/lucide-react";
import { PANEL_IMPORTAR_DIMENSIONES } from "../../panelesAnalitica";
import { JsonImportPanel } from "../confirmar-import/JsonImportPanel";
import { PlantillaCard } from "../shared/PlantillaCard";
import { useDimensionesWizardStore } from "../store";

// Paso 1, punto de partida. Dos caminos:
//  - plantilla acordada: un JSON exportado de otro estudio se cruza con este
//    instrumento y el asistente salta al paso 3 con las coincidencias puestas;
//  - desde el instrumento: el asistente arranca vacío en el paso 2.
// La app no trae plantillas de ningún estudio: se importan como archivo.

export function Step1_Plantilla({ onAdvance }: { onAdvance: (toStep: 2 | 3 | 5) => void }) {
  const setDraft = useDimensionesWizardStore((s) => s.setDraft);
  const setVarsFaltantesJson = useDimensionesWizardStore((s) => s.setVarsFaltantesJson);
  const panelImportar = usePanelDireccionable(PANEL_IMPORTAR_DIMENSIONES);

  return (
    <div className="dimensiones-wizard-paso" data-columnas="1">
      <PanelDeMesa zona="asistente-inicio" titulo="Punto de partida" icono={<Layers size={16} aria-hidden="true" />}>
        {/* C1: dos caminos pares, mismo marco. */}
        <div
          className="dimensiones-opciones"
          data-qa-geometry-group="analitica/dimensiones-inicio"
          data-qa-geometry-contract="equal"
        >
          <PlantillaCard
            icono={FileSpreadsheet}
            titulo="Plantilla acordada"
            descripcion="Bloques e índices definidos en otro estudio. Se cruzan con las preguntas de este instrumento antes de calcular."
            accion="Cargar plantilla"
            onElegir={panelImportar.abrir}
          />
          <PlantillaCard
            icono={FilePlus2}
            titulo="Desde el instrumento"
            descripcion="Se eligen las listas de escala del instrumento y se agrupan sus preguntas en bloques."
            accion="Empezar con el instrumento"
            principal
            onElegir={() => onAdvance(2)}
          />
        </div>
      </PanelDeMesa>

      <JsonImportPanel
        open={panelImportar.abierto}
        onClose={panelImportar.cerrar}
        onApply={(parsed, faltantes) => {
          setDraft(parsed);
          setVarsFaltantesJson(faltantes);
          panelImportar.cerrar();
          // Las listas vienen en la plantilla: lo que se revisa a mano son los bloques.
          onAdvance(3);
        }}
      />
    </div>
  );
}
