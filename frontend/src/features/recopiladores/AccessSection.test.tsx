import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type {
  CollectionDeployment,
  CollectionPlan,
  CollectionStatePayload,
} from "../../api/recopiladores";
import { AccessSection } from "./AccessSection";

// El plan trae adapter kobo_existing_v1 a propósito: AccessSection inicializa
// su selector con `currentDeployment?.adapter_id ?? plan?.adapter.id`, así
// que esto alcanza para que el render estático caiga en la rama Kobo sin
// simular un cambio de <select> — este repo no usa @testing-library/react,
// solo renderToStaticMarkup (ver PlanSection.test.tsx).
const plan: CollectionPlan = {
  schema: "collection_plan/v1",
  plan_id: "plan-1",
  adapter: { id: "kobo_existing_v1", version: 1 },
  source_ref: { module: "calc-muestra", run_id: "run-1", fingerprint: `sha256:${"1".repeat(64)}` },
  instrument_ref: { revision_id: "instrument-1", sha256: "2".repeat(64), provider: "kobo" },
  unit_type: "classroom_course_schedule",
  units: [{ unit_id: "unit-1", label: "Curso A" }],
  revision: 1,
  input_fingerprint: `sha256:${"3".repeat(64)}`,
};

function deploymentWithAssetUid(assetUid: string): CollectionDeployment {
  return {
    schema: "collection_deployment/v1",
    deployment_id: "dep-1",
    plan_id: "plan-1",
    plan_fingerprint: `sha256:${"3".repeat(64)}`,
    target: { provider: "kobo", asset_uid: assetUid },
    capabilities: { remote_write: { observed: false, source: "disabled_v1" } },
    bindings: [],
    coverage: { units_total: 0, units_with_access: 0, units_missing_access: 0 },
    sensitivity: { access_urls: "operational" },
    status: "draft",
  };
}

function payloadWith(deployment: CollectionDeployment | null): CollectionStatePayload {
  const state = {
    schema: "collection_state/v1" as const,
    state_revision: 0,
    plan,
    deployment,
  };
  return { ok: true, noop: true, seed_available: false, ...state, state };
}

function render(deployment: CollectionDeployment | null) {
  return renderToStaticMarkup(
    <AccessSection payload={payloadWith(deployment)} activeTab="canales" onState={() => undefined} />,
  );
}

describe("target Kobo — enlace personalizado", () => {
  it("la conexión se nombra en palabras del analista y lo interno va en el detalle técnico", () => {
    const markup = render(null);
    expect(markup).toContain("Identificador del formulario en Kobo");
    expect(markup).not.toMatch(/Asset|Return URL|collector ID|survey</);
    const detalle = markup.slice(markup.indexOf("Detalle técnico"));
    expect(detalle).toContain("Perfil de conexión");
    expect(detalle).toContain("Tipo de recurso en Kobo");
  });

  it("sin asset_uid guardado, el campo de personalizacion ofrece el nombre pelado", () => {
    const markup = render(null);
    expect(markup).toContain("Campo que recibe el código del aula");
    expect(markup).toContain("Página al terminar la encuesta");
    expect(markup).toContain('placeholder="collectorID"');
  });

  it("el placeholder sigue siendo el nombre pelado aunque haya asset_uid", () => {
    // Antes, con Asset UID el placeholder pasaba a "/<asset_uid>/collectorID"
    // porque ése era el default del motor. Desde el 2026-08-27 el default es el
    // campo pelado —el del operativo de 2025— y el placeholder tiene que decir
    // lo que el motor hará si el campo se deja vacío. Prometer la ruta XPath y
    // generar la pelada es la clase de desajuste que sólo se descubre
    // escaneando un QR ya impreso.
    const markup = render(deploymentWithAssetUid("aNNuP72AedZ886EoAUeV5o"));
    expect(markup).toContain('placeholder="collectorID"');
    expect(markup).not.toContain('placeholder="/aNNuP72AedZ886EoAUeV5o/collectorID"');
  });
});

describe("H27 — procedencia del deployment_active deducido", () => {
  function renderDerivado(derived: string[]) {
    const deployment: CollectionDeployment = {
      ...deploymentWithAssetUid("aX"),
      status: "prepared",
      target: { provider: "kobo", asset_uid: "aX", asset_type: "survey", deployment_active: true },
    };
    const payload: CollectionStatePayload = { ...payloadWith(deployment), deployment_derived_fields: derived };
    return renderToStaticMarkup(<AccessSection payload={payload} activeTab="canales" onState={() => undefined} />);
  }

  it("con target.deployment_active deducido, el interruptor sale encendido y con su procedencia", () => {
    const markup = renderDerivado(["target.deployment_active"]);
    expect(markup).toMatch(/role="switch"[^>]*aria-checked="true"[^>]*aria-describedby="[^"]*rec-activo-deducido/);
    expect(markup).toContain("Deducido del último chequeo.");
    expect(markup).toContain(">Confirmar<");
  });

  it("sin derivados, el interruptor encendido es un dato observado y no lleva marca", () => {
    const markup = renderDerivado([]);
    expect(markup).toMatch(/role="switch"[^>]*aria-checked="true"/);
    expect(markup).not.toContain("Deducido del último chequeo");
    expect(markup).not.toContain("rec-activo-deducido");
  });
});
