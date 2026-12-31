// Importar un archivo que es otra versión de un cuestionario del estudio: se compara y se ofrece actualizarlo en su
// lugar. La versión que se reemplaza queda guardada en el proyecto.

import { useCallback, useState } from "react";
import { apiGuardarVersionAnterior, apiVersionAnterior, apiXlsformFormGet } from "../../../api/xlsformEditor";
import type { XlsformFormSource } from "../../../api/multiIntegrado";
import { apiUsosDelFormulario, type UsoEnModulo } from "../../../api/xlsformUsos";
import type { UseToastDeck } from "../shell/ToastDeck";
import type { XlsformEditorWorkbook } from "../types";
import { actualizarCon, compararVersiones, esOtraVersion, type Comparacion } from "./compararVersiones";

export type ArchivoImportado = { workbook: XlsformEditorWorkbook; source: XlsformFormSource; archivo: string };
export type VersionEncontrada = ArchivoImportado & {
  formId: string;
  nombre: string;
  mismoId: boolean;
  actual: XlsformEditorWorkbook;
  comparacion: Comparacion;
  usos: UsoEnModulo[];
};

type Entorno = {
  forms: readonly { id: string; name: string }[];
  activo: { id: string | null; workbook: XlsformEditorWorkbook | null };
  /** Abre el formulario en el editor, si no lo está. */
  abrir: (id: string) => Promise<void>;
  /** Pone el cuestionario en el formulario abierto, como un solo cambio que se puede deshacer. */
  poner: (workbook: XlsformEditorWorkbook) => void;
  alTerminar: () => void;
  toasts: Pick<UseToastDeck, "push">;
};

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function useVersionNueva({ forms, activo, abrir, poner, alTerminar, toasts }: Entorno) {
  const [version, setVersion] = useState<VersionEncontrada | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const contenido = useCallback(async (id: string) => (
    id === activo.id && activo.workbook ? activo.workbook : (await apiXlsformFormGet(id)).form?.workbook ?? null
  ), [activo.id, activo.workbook]);

  /** Busca de qué cuestionario del estudio es otra versión. TRUE si lo encontró y abrió la comparación. */
  const buscar = useCallback(async (importado: ArchivoImportado): Promise<boolean> => {
    let mejor: { formId: string; nombre: string; actual: XlsformEditorWorkbook; mismoId: boolean; parecido: number } | null = null;
    for (const f of forms) {
      const actual = await contenido(f.id).catch(() => null);
      const hallado = actual ? esOtraVersion(actual, importado.workbook) : null;
      if (hallado && (!mejor || hallado.parecido > mejor.parecido)) mejor = { formId: f.id, nombre: f.name, actual: actual!, ...hallado };
    }
    if (!mejor) return false;
    const { usos } = await apiUsosDelFormulario(mejor.formId).catch(() => ({ usos: [] as UsoEnModulo[] }));
    setVersion({ ...importado, ...mejor, usos, comparacion: compararVersiones(mejor.actual, importado.workbook) });
    return true;
  }, [contenido, forms]);

  const reemplazar = useCallback(async (formId: string, actual: XlsformEditorWorkbook, nuevo: XlsformEditorWorkbook, archivo: string) => {
    await apiGuardarVersionAnterior(formId, actual, archivo);
    await abrir(formId);
    poner(nuevo);
    alTerminar();
  }, [abrir, alTerminar, poner]);

  const volver = useCallback(async (formId: string) => {
    try {
      const [anterior, actual] = await Promise.all([apiVersionAnterior(formId), contenido(formId)]);
      if (!actual) return;
      await reemplazar(formId, actual, anterior.workbook, "");
      toasts.push({ kind: "success", title: "Versión anterior recuperada" });
    } catch (e) {
      toasts.push({ kind: "danger", title: "No se pudo volver a la versión anterior", detail: mensaje(e) });
    }
  }, [contenido, reemplazar, toasts]);

  const actualizar = useCallback(async () => {
    if (!version) return;
    setOcupado(true);
    try {
      await reemplazar(version.formId, version.actual, actualizarCon(version.actual, version.workbook), version.archivo);
      setVersion(null);
      toasts.push({
        kind: "success",
        title: "Cuestionario actualizado",
        detail: `La versión anterior de "${version.nombre}" queda guardada.`,
      });
    } catch (e) {
      toasts.push({ kind: "danger", title: "No se pudo actualizar el cuestionario", detail: mensaje(e) });
    } finally {
      setOcupado(false);
    }
  }, [reemplazar, toasts, version]);

  return { version, ocupado, buscar, actualizar, volver, cerrar: () => setVersion(null) };
}
