import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ProjectLifecycleDialog, { avisoDeBaseCliente } from "../ProjectLifecycleDialog";

// ADR 0156: la base del cliente de las rondas telefónicas viaja en el `.pulso`,
// así que compartir el proyecto es compartir nombres y teléfonos. Al guardar se
// dice en una línea; sin base, nada.

function pintar(baseClienteRondas?: number): string {
  const noop = () => undefined;
  return renderToStaticMarkup(
    <ProjectLifecycleDialog
      intent="manage"
      projectName="PDM"
      projectPath="/ruta/PDM.pulso"
      dirty
      lastSavedAt={null}
      baseClienteRondas={baseClienteRondas}
      busy={false}
      action={null}
      error=""
      notice=""
      onCancel={noop}
      onSave={noop}
      onSaveAs={noop}
      onSaveAndContinue={noop}
      onContinueWithoutSave={noop}
    />,
  );
}

describe("aviso de la base del cliente al guardar", () => {
  it("dice cuántas rondas, en singular o plural", () => {
    expect(avisoDeBaseCliente(1)).toBe("Este proyecto lleva la base del cliente de 1 ronda telefónica");
    expect(avisoDeBaseCliente(2)).toBe("Este proyecto lleva la base del cliente de 2 rondas telefónicas");
    expect(avisoDeBaseCliente([3])).toBe("Este proyecto lleva la base del cliente de 3 rondas telefónicas");
  });

  it("sin base, o con un backend viejo que no lo manda, no dice nada", () => {
    expect(avisoDeBaseCliente(0)).toBeNull();
    expect(avisoDeBaseCliente(undefined)).toBeNull();
    expect(pintar()).not.toContain("proyecto-base-cliente");
  });

  it("con base, el diálogo lo dice en una línea", () => {
    expect(pintar(1)).toContain("Este proyecto lleva la base del cliente de 1 ronda telefónica.");
  });
});
