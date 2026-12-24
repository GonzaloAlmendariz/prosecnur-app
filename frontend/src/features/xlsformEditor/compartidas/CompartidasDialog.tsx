import { useState } from "react";
import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { cambiosDe, otrasConLaLista, type Copia, type Pregunta } from "./modeloCompartidas";

export type CopiaVista = Copia & { nombre: string; conRespuestas: boolean; preguntas: ReadonlyMap<string, Pregunta> };

function Cambio({ antes, ahora }: { antes: string; ahora: string }) {
  return <p>{antes ? <del>{antes}</del> : null} {ahora ? <ins>{ahora}</ins> : null}</p>;
}

export function CompartidasDialog({ antes, ahora, copias, ocupado, onCerrar, onDistintas, onAplicar }: {
  antes: Pregunta;
  ahora: Pregunta;
  copias: readonly CopiaVista[];
  ocupado: boolean;
  onCerrar: () => void;
  onDistintas: () => void;
  onAplicar: (formIds: ReadonlySet<string>) => void;
}) {
  const cambios = cambiosDe(antes, ahora);
  const recibe = (c: CopiaVista) => cambios.texto !== null || !c.conRespuestas;
  const [elegidos, setElegidos] = useState(() => new Set(copias.filter(recibe).map((c) => c.formId)));
  const n = elegidos.size;
  return (
    <Dialog
      open
      onOpenChange={(abierto) => { if (!abierto && !ocupado) onCerrar(); }}
      title="Pregunta en otros formularios"
      subtitle={ahora.texto}
      size="lg"
      footer={(
        <>
          <PulsoButton variant="secondary" disabled={ocupado} onClick={onDistintas}>Dejar distintas</PulsoButton>
          <PulsoButton variant="primary" disabled={ocupado || !n} onClick={() => onAplicar(elegidos)}>
            {ocupado ? "Aplicando" : n === 1 ? "Aplicar en 1 formulario" : `Aplicar en ${n} formularios`}
          </PulsoButton>
        </>
      )}
    >
      <ul className="xf-comp-lista">
        {copias.map((c) => {
          const otras = cambios.opciones && !c.conRespuestas ? otrasConLaLista(c.preguntas, c.codigo) : 0;
          return (
            <li key={c.formId}>
              <div className="xf-comp-lista__cab">
                <PulsoSwitch
                  size="sm"
                  label={c.nombre}
                  checked={elegidos.has(c.formId)}
                  disabled={ocupado || !recibe(c)}
                  onCheckedChange={(si) => setElegidos((e) => { const s = new Set(e); if (si) s.add(c.formId); else s.delete(c.formId); return s; })}
                />
                <code>{c.codigo}</code>
                <span>{c.conRespuestas ? "Con respuestas" : "Sin respuestas"}</span>
              </div>
              <div className="xf-comp-lista__cambio">
                {cambios.texto ? <Cambio {...cambios.texto} /> : null}
                {cambios.opciones && !c.conRespuestas ? cambios.opciones.map((o) => <Cambio key={`${o.antes}>${o.ahora}`} {...o} />) : null}
                {cambios.opciones && c.conRespuestas ? <p className="xf-comp-lista__nota">Sus opciones no cambian porque ya tiene respuestas.</p> : null}
                {otras ? <p className="xf-comp-lista__nota">El cambio de opciones alcanza a {otras} {otras === 1 ? "pregunta más" : "preguntas más"} con la misma lista.</p> : null}
              </div>
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}
