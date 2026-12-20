// Word, Cierre (W7 del rediseño, 2026-10-15): el contacto de la contraportada. Escribe `documento_word.contacto`
// (correo, dirección, web), que el motor ya lee; un campo vacío usa el dato de PULSO PUCP. El logo viene de Identidad.

import { useLocation, useNavigate } from "react-router-dom";
import { conNivel } from "../../../lib/navegacion/direccion";
import { searchConNivel } from "../../../lib/navegacion/useDireccion";
import { usePlanStore } from "../store";
import { PulsoButton } from "../../../components/PulsoButton";
import { CampoTexto } from "./DetalleDocumento";
import { CONTACTO_RECETARIO, type ClaveContacto } from "./modeloCierreWord";

const CAMPOS: readonly { clave: ClaveContacto; etiqueta: string; max: number }[] = [
  { clave: "correo", etiqueta: "Correo", max: 120 },
  { clave: "web", etiqueta: "Web", max: 120 },
  { clave: "direccion", etiqueta: "Dirección", max: 200 },
];

export function DetalleCierre() {
  const dw = usePlanStore((s) => s.documentoWord);
  const setDw = usePlanStore((s) => s.setDocumentoWord);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const ir = (pestana: string, foco: string) => navigate({ pathname, search: conNivel(searchConNivel(search, "pestana", pestana), "foco", foco) });
  const contacto = dw.contacto ?? {};
  return (
    <section className="pulso-f6-informe-seccion" aria-label="Contraportada" data-qa-geometry-member data-seccion="word-cierre">
      <h3 className="pulso-f6-w-titulo">Contraportada</h3>
      <p className="pulso-f6-informe-ayuda">El logo al centro y, debajo, una línea de contacto. Un campo vacío usa el dato de PULSO PUCP.</p>
      <div className="pulso-f6-w-campos">
        {CAMPOS.map((c) => (
          <CampoTexto key={c.clave} etiqueta={c.etiqueta} valor={contacto[c.clave] ?? ""} placeholder={CONTACTO_RECETARIO[c.clave]} max={c.max}
            ayuda={contacto[c.clave] ? "Propio de este informe." : undefined}
            onGuardar={(v) => setDw({ ...dw, contacto: { ...contacto, [c.clave]: v } })} />
        ))}
      </div>
      {/* Gonzalo (2026-12-02): ninguna acción con aspecto de enlace; las dos idas son botones del kit. */}
      <div className="pulso-f6-w-idas">
        <span className="pulso-f6-informe-ayuda">El logo de la contraportada se elige en Formato y las respuestas Otros, en Reglas.</span>
        <span className="pulso-f6-w-idas-botones">
          <PulsoButton variant="secondary" size="sm" onClick={() => ir("identidad", "logos")}>Logos en Formato</PulsoButton>
          {/* Reglas vive en Informe: la pestaña vieja "reglas" es un alias que se lee pero no se escribe. */}
          <PulsoButton variant="secondary" size="sm" onClick={() => ir("informe", "reglas")}>Otros en Reglas</PulsoButton>
        </span>
      </div>
    </section>
  );
}
