// Dónde usan los demás módulos el código de cada pregunta. La ficha lo consulta antes de cambiar un código o de
// eliminar, y el cambio en los módulos sigue al del cuestionario: si se deshace, los módulos también vuelven.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { apiRenombrarEnModulos, apiUsosDelFormulario, type UsoEnModulo, type UsosDelFormulario } from "../../../api/xlsformUsos";
import type { UseToastDeck } from "../shell/ToastDeck";
import type { XlsformEditorWorkbook } from "../types";

export type Usos = {
  de: (codigos: readonly string[]) => UsoEnModulo[];
  compartida: (codigo: string) => boolean;
  conRespuestas: boolean;
  /** Lleva a los módulos un cambio de código ya hecho en el cuestionario. */
  cambiar: (de: string, a: string) => void;
};

const SIN_USOS: Usos = { de: () => [], compartida: () => false, conRespuestas: false, cambiar: () => undefined };
/** Cambios de código por formulario. Fuera del componente: el historial del editor sobrevive al cambio de módulo. */
const PARES = new Map<string, { de: string; a: string; hecho: boolean }[]>();

const Contexto = createContext<Usos>(SIN_USOS);
export const useUsos = () => useContext(Contexto);
/** Para montar la ficha con usos conocidos. */
export const UsosFijos = Contexto.Provider;

/** Sentido en que falta llevar el cambio a los módulos, según los códigos que hay ahora en el cuestionario. */
export function sentidoPendiente(par: { de: string; a: string; hecho: boolean }, codigos: ReadonlySet<string>): "ida" | "vuelta" | null {
  const conNuevo = codigos.has(par.a) && !codigos.has(par.de);
  const conAnterior = codigos.has(par.de) && !codigos.has(par.a);
  if (conNuevo && !par.hecho) return "ida";
  return conAnterior && par.hecho ? "vuelta" : null;
}

function codigosDe(workbook: XlsformEditorWorkbook | null): Set<string> {
  const c = workbook?.survey.columns.indexOf("name") ?? -1;
  return new Set(c < 0 ? [] : workbook!.survey.rows.map((f) => (f[c] ?? "").trim()).filter(Boolean));
}

async function renombrar(formId: string, de: string, a: string): Promise<string[]> {
  const { llevarCambiosAlMotor } = await import("../../project/llevarCambiosAlMotor");
  await llevarCambiosAlMotor();
  const modulos = await apiRenombrarEnModulos(formId, de, a);
  // El plan de Gráficos vive en memoria aunque el módulo esté cerrado y se escribe al guardar el proyecto: con el
  // código anterior repondría lo que se acaba de cambiar. Al abrir Gráficos se vuelve a leer.
  if (modulos.includes("Gráficos")) (await import("../../graficos/store")).usePlanStore.getState().reset();
  return modulos;
}

export function UsosEnModulosProvider({ formId, workbook, toasts, onDeshacer, children }: {
  formId: string | null;
  workbook: XlsformEditorWorkbook | null;
  toasts: Pick<UseToastDeck, "push">;
  onDeshacer: () => void;
  children: ReactNode;
}) {
  const [datos, setDatos] = useState<UsosDelFormulario | null>(null);
  const cola = useRef<Promise<unknown>>(Promise.resolve());
  const abierto = Boolean(workbook);
  const { push } = toasts;

  const leer = useCallback((id: string) => apiUsosDelFormulario(id).then(setDatos, () => setDatos(null)), []);
  useEffect(() => {
    setDatos(null);
    if (formId && abierto) void leer(formId);
  }, [abierto, formId, leer]);

  const cambiar = useCallback((de: string, a: string) => {
    if (formId) PARES.set(formId, [...(PARES.get(formId) ?? []), { de, a, hecho: false }]);
  }, [formId]);

  useEffect(() => {
    const pares = formId ? PARES.get(formId) : null;
    if (!formId || !workbook || !pares) return;
    const codigos = codigosDe(workbook);
    for (const par of pares) {
      const sentido = sentidoPendiente(par, codigos);
      if (!sentido) continue;
      par.hecho = sentido === "ida";
      const [de, a] = sentido === "ida" ? [par.de, par.a] : [par.a, par.de];
      cola.current = cola.current.then(() => renombrar(formId, de, a)).then((modulos) => {
        if (sentido === "ida" && modulos.length) {
          push({
            kind: "info",
            title: `Código cambiado en ${modulos.length} ${modulos.length === 1 ? "módulo" : "módulos"}`,
            detail: modulos.join(", "),
            action: { label: "Deshacer", onClick: onDeshacer },
          });
        }
        return leer(formId);
      }).catch((e: unknown) => {
        par.hecho = !par.hecho;
        push({ kind: "danger", title: `Los módulos conservan el código "${de}"`, detail: e instanceof Error ? e.message : String(e), durationMs: 0 });
      });
    }
  }, [formId, leer, onDeshacer, push, workbook]);

  const valor = useMemo<Usos>(() => (datos ? {
    de: (codigos) => datos.usos.filter((u) => codigos.includes(u.variable)),
    compartida: (codigo) => datos.compartidas.includes(codigo),
    conRespuestas: datos.conRespuestas,
    cambiar,
  } : SIN_USOS), [cambiar, datos]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
