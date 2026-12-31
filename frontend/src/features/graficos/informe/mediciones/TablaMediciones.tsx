// La tabla de una pregunta: un público por fila y una medición por columna. Las celdas anteriores se editan; la actual la
// calcula el motor. Pegar varias celdas de Excel sobre una llena desde ahí hacia la derecha y hacia abajo.

import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import type { Mediciones, VistaMediciones } from "../../../../api/graficosMediciones";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { Pencil } from "../../../../vendor/lucide-react";
import { celdaDe, conCifra, errorDeNombre, leerPorcentaje, tieneCifras } from "./modeloMediciones";
import { ROTULO_ACTUAL, ROTULO_ESTADO, ROTULO_ORIGEN } from "./textosMediciones";

type Cambiar = (f: (m: Mediciones) => Mediciones, aviso?: string) => Promise<boolean>;
const casos = (n: number) => `${formatoConteo(n)} ${n === 1 ? "caso" : "casos"}`;

export function TablaMediciones({ vista, pregunta, cambiar, onDetalle }: {
  vista: VistaMediciones; pregunta: VistaMediciones["preguntas"][number]; cambiar: Cambiar; onDetalle: (id: string) => void;
}) {
  const cuerpo = useRef<HTMLTableSectionElement>(null);

  // Enter baja a la fila siguiente, como en una hoja de cálculo.
  const alTeclear = (e: KeyboardEvent<HTMLInputElement>, i: number, j: number) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const destino = cuerpo.current?.querySelector<HTMLInputElement>(`input[data-celda="${i + (e.shiftKey ? -1 : 1)}-${j}"]`);
    if (destino) destino.focus(); else e.currentTarget.blur();
  };
  const alPegar = (e: ClipboardEvent<HTMLInputElement>, i: number, j: number): boolean => {
    const filas = e.clipboardData.getData("text").replace(/\r/g, "").replace(/\n+$/, "").split("\n").map((l) => l.split("\t"));
    if (filas.length === 1 && filas[0].length === 1) return false;
    const leidas = filas.flatMap((f, di) => f.flatMap((t, dj) => {
      const p = vista.publicos[i + di];
      const m = vista.anteriores[j + dj];
      const v = leerPorcentaje(t);
      return p && m && typeof v === "number" ? [{ p: p.clave, m: m.id, v }] : [];
    }));
    e.preventDefault();
    if (leidas.length) {
      void cambiar((x) => leidas.reduce((acc, c) => conCifra(acc, c.m, pregunta.id, c.p, { valor: c.v }), x),
        leidas.length === 1 ? "1 cifra pegada" : `${formatoConteo(leidas.length)} cifras pegadas`);
    }
    return true;
  };

  return (
    <div className="pulso-mediciones-tabla-marco">
      <table className="pulso-mediciones-tabla">
        <thead>
          <tr>
            <th scope="col">Público<small>% de quienes respondieron</small></th>
            {vista.anteriores.map((m) => {
              const e = m.estados.find((x) => x.pregunta === pregunta.id);
              const hay = tieneCifras(m, pregunta.id);
              return (
                <th key={m.id} scope="col">
                  <button type="button" className="pulso-mediciones-medicion" onClick={() => onDetalle(m.id)} title={m.fuente || undefined} aria-label={`Detalles de la medición ${m.rotulo}`}>
                    {m.rotulo} <Pencil size={12} aria-hidden="true" />
                  </button>
                  <small>{ROTULO_ORIGEN[m.origen]}</small>
                  <span className="pulso-mediciones-estado" data-estado={hay ? e?.estado : "vacio"}>{hay && e ? ROTULO_ESTADO[e.estado] : "Sin cifras"}</span>
                </th>
              );
            })}
            <th scope="col" className="is-actual">
              <NombreActual vista={vista} cambiar={cambiar} />
              <small>Calculada</small>
            </th>
          </tr>
        </thead>
        <tbody ref={cuerpo}>
          {vista.publicos.map((p, i) => {
            const a = pregunta.actuales.find((x) => x.publico === p.clave);
            return (
              <tr key={p.clave} className={p.visible ? undefined : "is-oculto"}>
                <th scope="row">
                  <PulsoSwitch size="sm" label={p.rotulo} checked={p.visible} title={p.visible ? "Va en la lámina" : "No va en la lámina"}
                    onCheckedChange={(visible) => { void cambiar((m) => {
                      const { [p.clave]: _, ...otros } = m.publicos;
                      return { ...m, publicos: visible === !p.total ? otros : { ...otros, [p.clave]: visible } };
                    }); }} />
                </th>
                {vista.anteriores.map((m, j) => {
                  const c = celdaDe(m, pregunta.id, p.clave);
                  const fuera = c.valor !== null && m.estados.find((x) => x.pregunta === pregunta.id)?.se_dibuja === false;
                  return (
                    <td key={m.id}>
                      <CeldaCifra valor={c.valor} fuera={fuera} nombre={`${p.rotulo}, ${m.rotulo}`} celda={`${i}-${j}`}
                        onTecla={(e) => alTeclear(e, i, j)} onPegar={(e) => alPegar(e, i, j)}
                        onCambio={(valor) => { void cambiar((x) => conCifra(x, m.id, pregunta.id, p.clave, { valor })); }} />
                      <small>{c.n !== null ? casos(c.n) : "\u00a0"}</small>
                    </td>
                  );
                })}
                <td className="is-actual">
                  <strong>{a && a.valor !== null ? `${a.valor}%` : "Sin dato"}</strong>
                  <small>{casos(a?.n ?? 0)}</small>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function CeldaCifra({ valor, fuera, nombre, celda, onCambio, onTecla, onPegar }: {
  valor: number | null; fuera: boolean; nombre: string; celda: string;
  onCambio: (v: number | null) => void; onTecla: (e: KeyboardEvent<HTMLInputElement>) => void; onPegar: (e: ClipboardEvent<HTMLInputElement>) => boolean;
}) {
  const guardado = valor === null ? "" : String(valor);
  const [texto, setTexto] = useState(guardado);
  useEffect(() => setTexto(guardado), [guardado]);
  const leido = leerPorcentaje(texto);
  const mal = leido === undefined;
  return (
    <PulsoInput size="sm" inputMode="decimal" className={fuera ? "is-fuera" : undefined} value={texto} maxLength={8} aria-label={nombre} data-celda={celda} invalid={mal}
      title={mal ? "Un porcentaje de 0 a 100" : fuera ? "No se dibuja" : undefined}
      onChange={(e) => setTexto(e.target.value)} onFocus={(e) => e.currentTarget.select()} onPaste={onPegar} onKeyDown={onTecla}
      onBlur={() => { if (!mal && leido !== valor) onCambio(leido); }} />
  );
}

function NombreActual({ vista, cambiar }: { vista: VistaMediciones; cambiar: Cambiar }) {
  const [texto, setTexto] = useState(vista.rotulo_actual);
  useEffect(() => setTexto(vista.rotulo_actual), [vista.rotulo_actual]);
  const error = texto.trim() ? errorDeNombre(texto, vista, vista.rotulo_actual) : "";
  return (
    <PulsoInput size="sm" className="pulso-mediciones-nombre" value={texto} placeholder={ROTULO_ACTUAL} maxLength={24} aria-label="Nombre de la medición actual" invalid={!!error} title={error || undefined}
      onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
      onBlur={() => { if (!error && texto.trim() !== vista.rotulo_actual) void cambiar((m) => ({ ...m, rotulo_actual: texto.trim() })); }} />
  );
}
