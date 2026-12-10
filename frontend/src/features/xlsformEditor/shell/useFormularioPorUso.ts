// Efecto del ir y volver desde otro módulo (ver formularioPorUsoDireccion.ts): con `panel=nuevo-control` o
// `nuevo-registro` en la dirección pide al servidor el formulario de ese uso (lo crea desde su contrato si no existe),
// refresca la biblioteca y deja `form_id` en la dirección, que es lo que abre el formulario.

import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { apiFormularioPorUso } from "../../../api/formulariosIngesta";
import { searchTrasCrear, usoPedido } from "./formularioPorUsoDireccion";

type Opciones = {
  /** Proyecto abierto: sin proyecto no se crea nada. */
  habilitado: boolean;
  refrescarBiblioteca: () => Promise<unknown>;
  avisar: (aviso: { kind: "success" | "warn"; title: string; detail?: string }) => void;
};

export function useFormularioPorUso({ habilitado, refrescarBiblioteca, avisar }: Opciones): void {
  const location = useLocation();
  const navigate = useNavigate();
  const uso = usoPedido(location.search);
  const enCurso = useRef(false);
  // El aviso cambia en cada render: se lee del render más reciente sin volver a disparar el efecto.
  const avisarRef = useRef(avisar);
  avisarRef.current = avisar;
  useEffect(() => {
    if (!uso || !habilitado || enCurso.current) return;
    enCurso.current = true;
    const search = location.search;
    apiFormularioPorUso(uso)
      .then(async (r) => {
        await refrescarBiblioteca().catch(() => undefined);
        navigate({ pathname: location.pathname, search: searchTrasCrear(search, r.form_id) }, { replace: true });
        const que = uso === "control" ? "formulario de control" : "formulario de registro";
        avisarRef.current(r.creado
          ? { kind: "success", title: `Se creó el ${que}`, detail: `"${r.nombre}" ya trae los campos que pide su uso. Personalízalo y publícalo en Kobo.` }
          : { kind: "success", title: `Se abrió el ${que}`, detail: `"${r.nombre}" ya existía en el proyecto.` });
      })
      .catch((e: unknown) => {
        const p = new URLSearchParams(search);
        p.delete("panel");
        navigate({ pathname: location.pathname, search: `?${p.toString()}` }, { replace: true });
        avisarRef.current({ kind: "warn", title: "No se pudo armar el formulario", detail: e instanceof Error ? e.message : undefined });
      })
      .finally(() => { enCurso.current = false; });
  }, [uso, habilitado, location.pathname, location.search, navigate, refrescarBiblioteca]);
}
