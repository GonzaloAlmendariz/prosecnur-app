// Pegar desde Excel: una tabla con los públicos en filas y las mediciones en columnas. Se empareja por nombre y se ve
// antes de guardar; una medición que no existe se crea.

import { useEffect, useMemo, useState } from "react";
import type { Mediciones, VistaMediciones } from "../../../../api/graficosMediciones";
import { Dialog } from "../../../../components/Dialog";
import { PulsoTable } from "../../../../components/PulsoTable";
import { PulsoButton } from "../../../../components/PulsoButton";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { ClipboardList } from "../../../../vendor/lucide-react";
import { PANEL_PEGAR_MEDICIONES } from "../../panelesGraficos";
import { conPegado, leerPegado } from "./modeloMediciones";

export function PegarMedicionesDialog({ vista, pregunta, nombre, cambiar }: {
  vista: VistaMediciones; pregunta: string; nombre: string; cambiar: (f: (m: Mediciones) => Mediciones, aviso?: string) => Promise<boolean>;
}) {
  const panel = usePanelDireccionable(PANEL_PEGAR_MEDICIONES);
  const [texto, setTexto] = useState("");
  const [guardando, setGuardando] = useState(false);
  useEffect(() => { if (!panel.abierto) setTexto(""); }, [panel.abierto]);
  const leido = useMemo(() => leerPegado(texto, vista), [texto, vista]);
  const n = leido.filas.reduce((s, f) => s + f.valores.filter((v) => v !== null).length, 0);
  const ejemplo = ["Público\t2024\t2025", ...vista.publicos.filter((p) => !p.total).slice(0, 2).map((p) => `${p.rotulo}\t`)].join("\n");

  const agregar = async () => {
    setGuardando(true);
    const ok = await cambiar((m) => conPegado(m, pregunta, leido), n === 1 ? "1 cifra agregada" : `${n} cifras agregadas`);
    setGuardando(false);
    if (ok) panel.cerrar();
  };

  return (
    <Dialog panel={PANEL_PEGAR_MEDICIONES} size="md" title="Pegar desde Excel" subtitle={nombre} icon={<ClipboardList size={16} aria-hidden="true" />} dismissible={!guardando}
      footer={(
        <>
          <PulsoButton variant="secondary" onClick={panel.cerrar} disabled={guardando}>Cancelar</PulsoButton>
          <PulsoButton variant="primary" onClick={() => { void agregar(); }} disabled={!n || guardando}>{n ? `Agregar ${n} ${n === 1 ? "cifra" : "cifras"}` : "Agregar"}</PulsoButton>
        </>
      )}>
      <div className="pulso-mediciones-pegar">
        <label htmlFor="mediciones-pegado">Tabla con los públicos en filas y las mediciones en columnas</label>
        <textarea id="mediciones-pegado" className="pulso-input" rows={7} value={texto} placeholder={ejemplo} spellCheck={false} onChange={(e) => setTexto(e.target.value)} />
        {leido.error && <p className="pulso-field-error" role="alert">{leido.error}</p>}
        {leido.sinPublico.length > 0 && <p className="pulso-salida-nota" role="status">Filas sin un público con ese nombre, que no se agregan: {leido.sinPublico.join(", ")}.</p>}
        {leido.filas.length > 0 && (
          <PulsoTable ariaLabel="Cifras que se agregan" filas={leido.filas} idDeFila={(f) => f.clave} altoMaximo={280} columnas={[
            { id: "publico", encabezado: "Público", ancho: 200, celda: (f) => f.publico },
            ...leido.columnas.map((c, j) => ({ id: `m-${j}`, encabezado: `${c.rotulo}, ${c.nueva ? "nueva" : "se actualiza"}`, ancho: 150, tipo: "cifra" as const,
              celda: (f: (typeof leido.filas)[number]) => { const v = f.valores[j]; return v === null ? "" : `${v}%`; } })),
          ]} />
        )}
      </div>
    </Dialog>
  );
}
