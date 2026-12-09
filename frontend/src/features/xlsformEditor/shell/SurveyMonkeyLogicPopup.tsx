// Popup de lógica de SurveyMonkey del editor. Extraído de XlsformEditorPage.tsx — refactor puro, revamp 2026-10-16.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, GitBranch } from "lucide-react";
import { Dialog } from "../../../components/Dialog";
import { type ChoiceCodeMap, type SurveyMonkeyVisualLogicRule } from "../../../api/client";
import "../styles/xf-sm-logica.css";
import { RuleWizard, type ConfirmedRule } from "../shell/RuleWizard";
import { buildSurveyMonkeyLogicPack, importSurveyMonkeyLogicPack, type SurveyMonkeyLogicPackWarning } from "../shell/surveyMonkeyLogicPack";
import { ConfigIoButtons } from "../../../components/ConfigIoButtons";
import type { XlsformEditorWorkbook } from "../types";
import { workbookWithSurveyMonkeyLogic, refreshSurveyMonkeyAdvancedRules, visualActionCountForFooter, mergeAdvancedLogicRules, mergeVisualLogicRules, choiceCodeMapsWithOverrides, mergeChoiceCodeMaps } from "../state/editorHelpers";

export function SurveyMonkeyLogicPopup({
  workbook,
  sourceName,
  rules,
  visualRules,
  existingKoboLogic,
  overrides,
  busy,
  reviewConfirmation,
  alternativa,
  onLogicDraftChange,
  onRulesChange,
  onVisualRulesChange,
  onOverridesChange,
  onClose,
  onApply,
}: {
  workbook: XlsformEditorWorkbook;
  sourceName: string | null;
  rules: ConfirmedRule[];
  visualRules: SurveyMonkeyVisualLogicRule[];
  existingKoboLogic: Array<{ name: string; label: string; relevant: string }>;
  overrides: Record<string, string[]>;
  busy: boolean;
  reviewConfirmation: boolean;
  /** Segunda vía al confirmar: la lógica se hizo fuera de Prosecnur. */
  alternativa?: ReactNode;
  onLogicDraftChange: (
    rules: ConfirmedRule[],
    visualRules: SurveyMonkeyVisualLogicRule[],
    overrides: Record<string, string[]>,
    choiceCodeMaps?: ChoiceCodeMap[],
  ) => void;
  onRulesChange: (rules: ConfirmedRule[]) => void;
  onVisualRulesChange: (rules: SurveyMonkeyVisualLogicRule[]) => void;
  onOverridesChange: (next: Record<string, string[]>, nextChoiceCodeMaps?: ChoiceCodeMap[]) => void;
  onClose: () => void;
  onApply: () => void;
}) {
  const [logicPackWarnings, setLogicPackWarnings] = useState<SurveyMonkeyLogicPackWarning[]>([]);
  const refreshedOnOpenRef = useRef(false);
  useEffect(() => {
    if (refreshedOnOpenRef.current || rules.length === 0) return;
    refreshedOnOpenRef.current = true;
    let cancelled = false;
    const choiceCodeMaps = choiceCodeMapsWithOverrides(
      workbook,
      overrides,
      workbook.surveyMonkeyLogic?.choice_code_maps ?? [],
    );
    const workbookForRefresh = workbookWithSurveyMonkeyLogic(
      workbook,
      rules,
      visualRules,
      overrides,
      choiceCodeMaps,
    );
    void refreshSurveyMonkeyAdvancedRules(rules, workbookForRefresh, overrides).then((refreshedRules) => {
      if (cancelled) return;
      const changed = JSON.stringify(refreshedRules) !== JSON.stringify(rules);
      const mapsChanged = JSON.stringify(choiceCodeMaps) !== JSON.stringify(workbook.surveyMonkeyLogic?.choice_code_maps ?? []);
      if (changed || mapsChanged) onLogicDraftChange(refreshedRules, visualRules, overrides, choiceCodeMaps);
    });
    return () => {
      cancelled = true;
    };
  }, [onLogicDraftChange, overrides, rules, visualRules, workbook]);

  async function exportLogicPack() {
    const choiceCodeMaps = choiceCodeMapsWithOverrides(
      workbook,
      overrides,
      workbook.surveyMonkeyLogic?.choice_code_maps ?? [],
    );
    return buildSurveyMonkeyLogicPack({
      workbook,
      advancedRules: rules,
      visualRules,
      choiceOrderOverrides: overrides,
      choiceCodeMaps,
      sourceName,
    });
  }

  async function importLogicPack(parsed: unknown) {
    const imported = importSurveyMonkeyLogicPack(parsed, workbook);
    const warnings = [...imported.warnings];
    const nextRules = mergeAdvancedLogicRules(rules, imported.advanced_rules);
    const nextVisualRules = mergeVisualLogicRules(visualRules, imported.visual_rules, warnings);
    const nextOverrides = { ...overrides };
    for (const [key, labels] of Object.entries(imported.choice_order_overrides)) {
      if (nextOverrides[key] && JSON.stringify(nextOverrides[key]) !== JSON.stringify(labels)) {
        warnings.push({
          severity: "warn",
          message: `La pregunta ${key} ya tenía un orden de opciones personalizado; se conservó el existente.`,
        });
        continue;
      }
      nextOverrides[key] = labels;
    }
    const nextChoiceCodeMaps = mergeChoiceCodeMaps(
      workbook.surveyMonkeyLogic?.choice_code_maps ?? [],
      imported.choice_code_maps,
      warnings,
    );
    const workbookForRefresh = workbookWithSurveyMonkeyLogic(
      workbook,
      nextRules,
      nextVisualRules,
      nextOverrides,
      nextChoiceCodeMaps,
    );
    const refreshedRules = await refreshSurveyMonkeyAdvancedRules(
      nextRules,
      workbookForRefresh,
      nextOverrides,
    );
    setLogicPackWarnings(warnings);
    onLogicDraftChange(refreshedRules, nextVisualRules, nextOverrides, nextChoiceCodeMaps);
    const total = imported.advanced_rules.length + visualActionCountForFooter(imported.visual_rules);
    return `${total} salto${total === 1 ? "" : "s"} cargado${total === 1 ? "" : "s"} para revisar`;
  }

  const saltos = visualActionCountForFooter(visualRules) + rules.length;

  return (
    <Dialog
      open
      onOpenChange={(abierto) => { if (!abierto) onClose(); }}
      size="lg"
      alto="fijo"
      dismissible={!busy}
      closeOnOutside={false}
      closeLabel="Cerrar lógica SurveyMonkey"
      title="Lógica SurveyMonkey"
      subtitle="Saltos por opción sin escribir código. Las condiciones complejas van en la ramificación avanzada."
      icon={<GitBranch size={16} aria-hidden="true" />}
      className="pulso-xf-sm-logica"
      footerStatus={
        reviewConfirmation && saltos === 0
          ? "Sin saltos configurados; confirma si ya verificaste que el formulario no los necesita."
          : `${saltos} salto${saltos === 1 ? "" : "s"} configurado${saltos === 1 ? "" : "s"}`
      }
      footer={
        <>
          {alternativa}
          <button type="button" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button
            type="button"
            className="pulso-primary"
            onClick={onApply}
            disabled={busy || (!reviewConfirmation && saltos === 0)}
          >
            <CheckCircle2 size={14} aria-hidden="true" /> {reviewConfirmation ? "Confirmar lógica revisada" : "Recalcular y aplicar"}
          </button>
        </>
      }
    >
      <div data-audit-ready="xlsform-logic" className="pulso-xf-sm-logica__cuerpo">
        <div className="pulso-xf-sm-logica__io">
          <ConfigIoButtons
            entregable="Lógica de SurveyMonkey"
            exportTitulo="Lógica de SurveyMonkey"
            exportLabel="Exportar lógica JSON"
            importLabel="Importar lógica JSON"
            onExport={exportLogicPack}
            onImport={importLogicPack}
          />
        </div>
        {logicPackWarnings.length > 0 ? (
          <div role="status" className="pulso-xf-sm-logica__avisos">
            <strong>Revisión del paquete importado</strong>
            <ul>
              {logicPackWarnings.slice(0, 8).map((warning, index) => (
                <li key={`${warning.message}-${index}`}>{warning.message}</li>
              ))}
            </ul>
            {logicPackWarnings.length > 8 ? (
              <div className="pulso-xf-sm-logica__mas">
                +{logicPackWarnings.length - 8} aviso{logicPackWarnings.length - 8 === 1 ? "" : "s"} adicional{logicPackWarnings.length - 8 === 1 ? "" : "es"}.
              </div>
            ) : null}
          </div>
        ) : null}
        <RuleWizard
          surveyId=""
          workbook={workbook}
          paginas={{}}
          paginasLabels={{}}
          confirmed={rules}
          visualRules={visualRules}
          existingKoboLogic={existingKoboLogic}
          onAdd={(rule) => onRulesChange([...rules, rule])}
          onUpdate={(id, rule) => onRulesChange(rules.map((current) => current.id === id ? rule : current))}
          onRemove={(id) => onRulesChange(rules.filter((rule) => rule.id !== id))}
          onClearAll={() => onRulesChange([])}
          onVisualRulesChange={onVisualRulesChange}
          overrides={overrides}
          choiceCodeMaps={workbook.surveyMonkeyLogic?.choice_code_maps ?? []}
          onOverridesChange={onOverridesChange}
        />
      </div>
    </Dialog>
  );
}
