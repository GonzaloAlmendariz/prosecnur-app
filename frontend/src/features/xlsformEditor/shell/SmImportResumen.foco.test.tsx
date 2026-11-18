// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { FinalImportReviewModal } from "./ImportSurveyMonkeyDialog";

test("la confirmación del resumen recibe el foco al abrirse", () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(
    <FinalImportReviewModal
      surveyId="123456789"
      sectionCount={2}
      questionCount={12}
      fieldCount={20}
      visualRuleCount={1}
      advancedRuleCount={0}
      overrideCount={0}
      checked={false}
      submitting={false}
      onCheckedChange={vi.fn()}
      onCancel={vi.fn()}
      onConfirm={vi.fn()}
    />,
  ));
  const confirmacion = host.querySelector<HTMLElement>("[role='switch']");
  expect(confirmacion).not.toBeNull();
  expect(document.activeElement).toBe(confirmacion);
  act(() => root.unmount());
  host.remove();
});
