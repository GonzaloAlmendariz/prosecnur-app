// Detalles de una medición anterior: su nombre y, para la pregunta abierta, cómo se hizo entonces (texto y opciones de la
// escala) y los casos de cada público. Con esos datos el motor dice si se puede comparar.

import { useEffect, useState } from "react";
import type { Mediciones, VistaMediciones } from "../../../../api/graficosMediciones";
import { Dialog } from "../../../../components/Dialog";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { CalendarDays } from "../../../../vendor/lucide-react";
import { celdaDe, conCifra, conDetalle, conPosicion, errorDeNombre, leerCasos, ordenPropio, sinMedicion } from "./modeloMediciones";
import { ROTULO_ORIGEN } from "./textosMediciones";

/** Radix reserva la cadena vacía. */
const PRIMERA = "\u0000primera";

type Borrador = { rotulo: string; tras: string; texto: string; opciones: string; casos: Record<string, string> };

export function DetalleMedicionDialog({ vista, id, pregunta, nombre, cambiar, onCerrar, onReleer }: {
  vista: VistaMediciones; id: string; pregunta: VistaMediciones["preguntas"][number] | undefined; nombre: string;
  cambiar: (f: (m: Mediciones) => Mediciones, aviso?: string) => Promise<boolean>; onCerrar: () => void; onReleer: (id: string) => void;
}) {
  const m = vista.anteriores.find((x) => x.id === id);
  const [b, setB] = useState<Borrador>({ rotulo: "", tras: "", texto: "", opciones: "", casos: {} });
  useEffect(() => {
    if (!m) return;
    const d = pregunta ? m.detalles[pregunta.id] : undefined;
    setB({
      rotulo: m.rotulo, tras: vista.anteriores[vista.anteriores.indexOf(m) - 1]?.id ?? "", texto: d?.texto ?? "", opciones: d?.opciones ? String(d.opciones) : "",
      casos: Object.fromEntries(vista.publicos.map((p) => [p.clave, String((pregunta && celdaDe(m, pregunta.id, p.clave).n) ?? "")])),
    });
    // Solo al abrir otra medición: un guardado de fondo no pisa lo que se está escribiendo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  if (!m || !pregunta) return null;

  const conCasos = vista.publicos.filter((p) => { const c = celdaDe(m, pregunta.id, p.clave); return c.valor !== null; });
  const errorNombre = errorDeNombre(b.rotulo, vista, m.rotulo);
  const opciones = leerCasos(b.opciones);
  const errorOpciones = opciones === undefined || (opciones !== null && (opciones < 2 || opciones > 20)) ? "De 2 a 20 opciones" : "";
  const malos = conCasos.some((p) => leerCasos(b.casos[p.clave] ?? "") === undefined);

  const guardar = async () => {
    const ok = await cambiar((x) => {
      let out: Mediciones = { ...x, anteriores: x.anteriores.map((a) => (a.id === id ? { ...a, rotulo: b.rotulo.trim() } : a)) };
      out = conDetalle(out, id, pregunta.id, { texto: b.texto.trim() || undefined, opciones: opciones ?? undefined });
      if (ordenPropio(vista)) out = conPosicion(out, id, b.tras);
      for (const p of conCasos) out = conCifra(out, id, pregunta.id, p.clave, { n: leerCasos(b.casos[p.clave] ?? "") ?? null });
      return out;
    });
    if (ok) onCerrar();
  };

  return (
    <Dialog open onOpenChange={(abierto) => { if (!abierto) onCerrar(); }} size="md" title={`Medición ${m.rotulo}`} subtitle={m.fuente ? `${ROTULO_ORIGEN[m.origen]}: ${m.fuente}` : ROTULO_ORIGEN[m.origen]}
      icon={<CalendarDays size={16} aria-hidden="true" />} footerHint={null}
      footerStatus={<PulsoButton variant="danger" size="sm" onClick={() => { onCerrar(); void cambiar((x) => sinMedicion(x, id), `Medición ${m.rotulo} retirada`); }}>Quitar la medición</PulsoButton>}
      footer={(
        <>
          <PulsoButton variant="secondary" onClick={onCerrar}>Cancelar</PulsoButton>
          <PulsoButton variant="primary" disabled={!!errorNombre || !!errorOpciones || malos} onClick={() => { void guardar(); }}>Guardar</PulsoButton>
        </>
      )}>
      <div className="pulso-mediciones-detalle">
        <div className="pulso-mediciones-detalle-fila">
          <PulsoField label="Nombre" error={errorNombre || undefined}><PulsoInput value={b.rotulo} maxLength={24} onChange={(e) => setB({ ...b, rotulo: e.target.value })} /></PulsoField>
          <PulsoButton variant="secondary" size="lg" onClick={() => onReleer(id)}>Leer de una base</PulsoButton>
        </div>
        {ordenPropio(vista) && (
          <PulsoField label="Orden">
            <PulsoSelect value={b.tras || PRIMERA} onValueChange={(v) => setB({ ...b, tras: v === PRIMERA ? "" : v })}
              options={[{ value: PRIMERA, label: "Primera" }, ...vista.anteriores.filter((x) => x.id !== id).map((x) => ({ value: x.id, label: `Después de ${x.rotulo}` }))]} />
          </PulsoField>
        )}
        <h3>{nombre}</h3>
        <PulsoFieldRow geometryGroup="graficos/mediciones/pregunta" className="pulso-mediciones-detalle-pregunta">
          <PulsoField label="Texto de la pregunta en esa medición"><PulsoInput value={b.texto} onChange={(e) => setB({ ...b, texto: e.target.value })} /></PulsoField>
          <PulsoField label="Opciones de la escala en esa medición" hint={'Sin contar "No sabe" ni "No precisa"'} error={errorOpciones || undefined}>
            <PulsoInput numeric inputMode="numeric" value={b.opciones} onChange={(e) => setB({ ...b, opciones: e.target.value })} />
          </PulsoField>
        </PulsoFieldRow>
        {conCasos.length > 0 && (
          <fieldset className="pulso-mediciones-casos">
            <legend>Casos por público</legend>
            {conCasos.map((p) => (
              <PulsoField key={p.clave} label={p.rotulo} error={leerCasos(b.casos[p.clave] ?? "") === undefined ? "Un número entero" : undefined}>
                <PulsoInput size="sm" numeric inputMode="numeric" value={b.casos[p.clave] ?? ""} onChange={(e) => setB({ ...b, casos: { ...b.casos, [p.clave]: e.target.value } })} />
              </PulsoField>
            ))}
          </fieldset>
        )}
      </div>
    </Dialog>
  );
}
