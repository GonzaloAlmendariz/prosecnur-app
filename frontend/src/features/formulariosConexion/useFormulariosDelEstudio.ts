// Los formularios del estudio con su uso, su proyecto en Kobo y si un formulario de control cumple: una sola
// lectura para toda la biblioteca de Formularios (y para el panel de conectar fuente de Monitoreo).

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFormulariosDelEstudio, type FormularioDelEstudio } from "../../api/formulariosConexion";

export function useFormulariosDelEstudio(clave: string = "") {
  const [formularios, setFormularios] = useState<FormularioDelEstudio[]>([]);
  const [familia, setFamilia] = useState("");
  const [cargando, setCargando] = useState(true);
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    apiFormulariosDelEstudio()
      .then((r) => {
        if (!vigente) return;
        setFormularios(r.formularios);
        setFamilia(r.familia);
      })
      .catch(() => undefined)
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [clave, vuelta]);

  const porId = useMemo(() => new Map(formularios.map((f) => [f.id, f])), [formularios]);
  const recargar = useCallback(() => setVuelta((v) => v + 1), []);
  return { formularios, porId, familia, cargando, recargar };
}
