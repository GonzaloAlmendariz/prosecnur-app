// @vitest-environment happy-dom
/**
 * Una fila de cifras con una cifra que el motor no calcula (`partes_sin_calcular`): las demás se dibujan con su cifra y
 * la que falla muestra el guion y la causa en una frase, dentro de su celda.
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { contextoDelArnes, piezaDelArnes } from "../arnes/datosDelArnes";
import { FilaCifras } from "./FilaCifras";

it("marca solo la cifra que falla, con su causa", () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const p = piezaDelArnes({ tipo: "fila_cifras", categorias: 3, largo: "corto" } as Parameters<typeof piezaDelArnes>[0]);
  const items = p.bloque.consulta?.items ?? [];
  const falla = items[1].id;
  const base = p.resultado;
  if (!base) throw new Error("La pieza del arnés no trae resultado.");
  const resultado = { ...base, partes: base.partes.filter((x) => x.clave !== falla), partes_sin_calcular: { [falla]: { causa: "El código 99 parece una no respuesta.", etiqueta: "Satisfacción general" } } };
  const host = document.createElement("div");
  document.body.append(host);
  const raiz = createRoot(host);
  act(() => raiz.render(<FilaCifras bloque={p.bloque} carga={{ estado: "listo", resultado }} contexto={contextoDelArnes("lector", p.contexto)} resaltado={null} />));
  const cifras = [...host.querySelectorAll<HTMLElement>(".tb-cifras > *")];
  expect(cifras).toHaveLength(items.length);
  expect(cifras[1].dataset.estado).toBe("error");
  expect(cifras[1].textContent).toContain("El código 99 parece una no respuesta.");
  expect(cifras.filter((c) => c.dataset.estado === "error")).toHaveLength(1);
  act(() => raiz.unmount());
  host.remove();
});
