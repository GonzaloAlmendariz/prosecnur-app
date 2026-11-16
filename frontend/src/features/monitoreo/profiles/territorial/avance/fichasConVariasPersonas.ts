import { enumerar } from "../../../../../lib/enumerar";
import { fmt } from "../rotulos";

/**
 * ADR 0149 §6: una ficha de cuotas es de un solo encuestador. El motor publica en `cuotas.fichas.items[]` quiénes
 * llegaron y `varias_personas`; aquí sale, por ficha, la frase que se pone bajo el encuestador. Un corte anterior no
 * trae esas claves y el mapa queda vacío.
 */
export function fichasConVariasPersonas(cuotas: unknown): ReadonlyMap<string, string> {
  const fichas = registro(registro(cuotas)?.fichas);
  const items = Array.isArray(fichas?.items) ? fichas.items : [];
  const resultado = new Map<string, string>();
  for (const crudo of items) {
    const item = registro(crudo);
    if (!item || item.varias_personas !== true) continue;
    const id = String(item.id ?? "").trim();
    const llegaron = (Array.isArray(item.llegaron) ? item.llegaron : []).flatMap((persona) => {
      const p = registro(persona);
      const codigo = String(p?.codigo ?? "").trim();
      const encuestas = Number(p?.encuestas);
      return codigo ? [Number.isFinite(encuestas) ? `${codigo} (${fmt(encuestas)})` : codigo] : [];
    });
    if (id) resultado.set(id, llegaron.length ? `Varias personas en la ficha. Llegaron: ${enumerar(llegaron)}` : "Varias personas en la ficha");
  }
  return resultado;
}

function registro(valor: unknown): Record<string, unknown> | null {
  return valor && typeof valor === "object" && !Array.isArray(valor) ? (valor as Record<string, unknown>) : null;
}
