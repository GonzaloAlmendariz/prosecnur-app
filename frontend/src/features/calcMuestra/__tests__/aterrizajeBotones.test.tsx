/**
 * "Reiniciar como" es la acción principal y, durante el reinicio, los dos
 * botones se ven desactivados. Antes usaban `pulso-button is-primary`, una
 * clase que no existe (la del kit es `pulso-button--primary`).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AterrizajeDelPlanner } from "../AterrizajeDelPlanner";

const nada = () => undefined;
const decision = { tipo: "cambiar", desk: "acreditacion", titulo: "Acreditación", actual: "Aulas" } as const;

function pintar(reiniciando: boolean, confirmando = true) {
  return renderToStaticMarkup(
    <AterrizajeDelPlanner
      decision={decision}
      perdidas={[]}
      confirmando={confirmando}
      reiniciando={reiniciando}
      onEmpezar={nada}
      onPedirCambio={nada}
      onCancelar={nada}
      onConfirmar={nada}
    />,
  );
}

describe("botones del aterrizaje", () => {
  it("la acción principal usa la variante primaria del kit", () => {
    const html = pintar(false);
    expect(html).not.toContain("is-primary");
    expect(html).toMatch(/class="[^"]*pulso-button--primary[^"]*"[^>]*>Reiniciar como &quot;Acreditación&quot;/);
    expect(pintar(false, false)).toMatch(/pulso-button--primary[^>]*>Cambiar a &quot;Acreditación&quot;/);
  });

  it("durante el reinicio los dos botones quedan desactivados", () => {
    const html = pintar(true);
    expect(html.match(/disabled=""/g)?.length).toBe(2);
  });
});
