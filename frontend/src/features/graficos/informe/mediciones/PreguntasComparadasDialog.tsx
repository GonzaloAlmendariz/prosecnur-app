// Elegir las preguntas que se comparan: las de opción única y múltiple de la base actual que todavía no están.
// Una múltiple se agrega otra vez mientras le queden respuestas sin comparar.

import { formatoConteo } from "../../../../lib/formatoNumero";
import { useEffect, useMemo, useState } from "react";
import type { Mediciones, VistaMediciones } from "../../../../api/graficosMediciones";
import { Dialog } from "../../../../components/Dialog";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { paraBuscar } from "../../../../lib/busqueda";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { ListPlus } from "../../../../vendor/lucide-react";
import { PANEL_PREGUNTAS_COMPARADAS } from "../../panelesGraficos";
import { conPreguntas, sePuedeAgregar } from "./modeloMediciones";

export function PreguntasComparadasDialog({ vista, cambiar, onAgregadas }: {
  vista: VistaMediciones; cambiar: (f: (m: Mediciones) => Mediciones) => Promise<boolean>; onAgregadas: (id: string) => void;
}) {
  const panel = usePanelDireccionable(PANEL_PREGUNTAS_COMPARADAS);
  const [busca, setBusca] = useState("");
  const [elegidas, setElegidas] = useState<readonly string[]>([]);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => { if (!panel.abierto) { setBusca(""); setElegidas([]); } }, [panel.abierto]);

  const libres = useMemo(() => vista.candidatas.filter((c) => sePuedeAgregar(c, vista.preguntas)), [vista]);
  const visibles = libres.filter((c) => paraBuscar(`${c.rotulo} ${c.variable}`).includes(paraBuscar(busca)));
  const n = elegidas.length;

  const agregar = async () => {
    setGuardando(true);
    let primera = "";
    const ok = await cambiar((m) => {
      const sig = conPreguntas(m, libres.filter((c) => elegidas.includes(c.variable)));
      primera = sig.preguntas[m.preguntas.length]?.id ?? "";
      return sig;
    });
    setGuardando(false);
    if (ok) { onAgregadas(primera); panel.cerrar(); }
  };

  return (
    <Dialog panel={PANEL_PREGUNTAS_COMPARADAS} size="md" alto="fijo" title="Agregar preguntas" icon={<ListPlus size={16} aria-hidden="true" />} dismissible={!guardando}
      footer={(
        <>
          <PulsoButton variant="secondary" onClick={panel.cerrar} disabled={guardando}>Cancelar</PulsoButton>
          <PulsoButton variant="primary" onClick={() => { void agregar(); }} disabled={!n || guardando}>{n ? `Agregar ${n} ${n === 1 ? "pregunta" : "preguntas"}` : "Agregar"}</PulsoButton>
        </>
      )}>
      <div className="pulso-mediciones-elegir">
        <PulsoInput type="search" size="sm" value={busca} placeholder="Buscar por texto o código" aria-label="Buscar una pregunta" onChange={(e) => setBusca(e.target.value)} />
        {visibles.length ? (
          <ul aria-label="Preguntas de la base actual">
            {visibles.map((c) => (
              <li key={c.variable}>
                <PulsoSwitch size="sm" label={c.rotulo} description={`${c.variable}, ${c.tipo === "varias" ? "varias respuestas" : "una respuesta"}, ${formatoConteo(c.opciones.length)} opciones`} checked={elegidas.includes(c.variable)}
                  onCheckedChange={(si) => setElegidas((e) => (si ? [...e, c.variable] : e.filter((x) => x !== c.variable)))} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="pulso-salida-nota" role="status">{libres.length ? `Ninguna pregunta contiene "${busca.trim()}".` : "Todas las preguntas de opciones ya se comparan."}</p>
        )}
      </div>
    </Dialog>
  );
}
