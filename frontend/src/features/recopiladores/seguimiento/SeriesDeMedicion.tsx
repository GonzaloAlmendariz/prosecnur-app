// Flujo de respuesta > Series: grupos de campañas que se miden juntas. Los
// botones de agrupación rápida proponen series con las campañas elegidas (el
// resultado reemplaza las series guardadas); cada serie se renombra, se filtra
// por la dirección del correo o se quita, y "Nueva serie con las campañas
// elegidas" suma una a mano. Todo se guarda en el estudio al cambiar.
//
// Contrato de Superficie: `.../flujo/series` (intrinsic).

import { useState } from "react";

import { apiSeriesRapidas, type CriterioDeSeries, type Serie, type ViaDeSerie } from "../../../api/mailMedicion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo } from "../../../lib/formatoNumero";
import { Layers, Loader2, Plus, Trash2 } from "../../../vendor/lucide-react";
import { CRITERIOS_DE_SERIES, serieNueva, titulosDeSerie } from "./modeloMedicion";
import { useMedicionStore } from "./storeMedicion";
import { useOperacion } from "./useOperacion";

const AMBAS = "__ambas__";
const VIAS: { value: string; label: string }[] = [
  { value: AMBAS, label: "Ambas" },
  { value: "institucional", label: "Institucional" },
  { value: "personal", label: "Personal" },
];

const plural = (n: number, a: string, b: string) => (n === 1 ? a : b);

export function SeriesDeMedicion() {
  const estado = useMedicionStore((s) => s.estado);
  const elegidas = useMedicionStore((s) => s.elegidas);
  const op = useOperacion<void>();
  const [nombres, setNombres] = useState<Record<string, string>>({});
  if (!estado) return null;
  const series = estado.series;

  const guardar = (nuevas: Serie[]) => op.correr(async () => {
    const ok = await useMedicionStore.getState().guardar({ series: nuevas });
    if (!ok) throw new Error(useMedicionStore.getState().error || "No se pudieron guardar las series.");
  }, "No se pudieron guardar las series.");

  const agrupar = (por: CriterioDeSeries) => op.correr(async () => {
    const propuestas = await apiSeriesRapidas({ campanas: elegidas, por });
    const ok = await useMedicionStore.getState().guardar({ series: propuestas });
    if (!ok) throw new Error(useMedicionStore.getState().error || "No se pudieron guardar las series.");
  }, "No se pudieron agrupar las campañas.");

  const renombrar = (s: Serie) => {
    const nombre = (nombres[s.id] ?? s.nombre).trim();
    setNombres((n) => Object.fromEntries(Object.entries(n).filter(([id]) => id !== s.id)));
    if (!nombre || nombre === s.nombre) return;
    void guardar(series.map((x) => (x.id === s.id ? { ...x, nombre } : x)));
  };

  const sinElegidas = elegidas.length === 0;
  const columnas: PulsoTableColumna<Serie>[] = [
    {
      id: "nombre", encabezado: "Serie", ancho: 240,
      celda: (s) => (
        <PulsoInput
          size="sm"
          aria-label={`Nombre de la serie ${s.nombre}`}
          value={nombres[s.id] ?? s.nombre}
          maxLength={80}
          disabled={op.corriendo}
          onChange={(e) => setNombres((n) => ({ ...n, [s.id]: e.target.value }))}
          onBlur={() => renombrar(s)}
          onKeyDown={(e) => { if (e.key === "Enter") renombrar(s); }}
        />
      ),
    },
    {
      id: "campanas", encabezado: "Campañas", ancho: 360,
      celda: (s) => {
        const titulos = titulosDeSerie(s, estado.catalogo);
        return (
          <span className="rec-med-serie-campanas" title={titulos.join("\n")}>
            <b>{formatoConteo(s.campanas.length)} {plural(s.campanas.length, "campaña", "campañas")}</b>
            {titulos.length ? <small>{titulos.join("; ")}</small> : null}
          </span>
        );
      },
    },
    {
      id: "via", encabezado: "Dirección del correo", ancho: 180,
      celda: (s) => (
        <PulsoSelect
          size="sm"
          ariaLabel={`Dirección del correo, ${s.nombre}`}
          value={s.via || AMBAS}
          disabled={op.corriendo}
          options={VIAS}
          onValueChange={(v) => {
            const via = (v === AMBAS ? "" : v) as ViaDeSerie;
            if (via !== s.via) void guardar(series.map((x) => (x.id === s.id ? { ...x, via } : x)));
          }}
        />
      ),
    },
    {
      id: "quitar", encabezado: "", ancho: 64,
      celda: (s) => (
        <PulsoButton
          variant="ghost"
          size="sm"
          aria-label={`Quitar la serie ${s.nombre}`}
          title="Quitar la serie"
          disabled={op.corriendo}
          onClick={() => void guardar(series.filter((x) => x.id !== s.id))}
        >
          <Trash2 size={14} aria-hidden />
        </PulsoButton>
      ),
    },
  ];

  return (
    <section className="rec-seg-tarjeta" aria-labelledby="rec-med-series" data-qa-geometry-group="material-campo/correo/seguimiento/flujo/series" data-qa-geometry-contract="intrinsic">
      <header className="rec-seg-cabeza">
        <h3 id="rec-med-series" className="rec-seg-titulo"><Layers size={16} aria-hidden /> Series</h3>
        {op.corriendo ? <Loader2 size={14} className="pulso-spin" aria-label="Guardando" /> : null}
      </header>
      <div className="rec-seg-fila" role="group" aria-label="Agrupar las campañas elegidas">
        <span className="rec-seg-acciones">
          {CRITERIOS_DE_SERIES.map((c) => (
            <PulsoButton
              key={c.por}
              variant="secondary"
              size="sm"
              disabled={sinElegidas || op.corriendo}
              title={sinElegidas ? "Elige campañas en Campañas enviadas." : undefined}
              onClick={() => void agrupar(c.por)}
            >
              {c.rotulo}
            </PulsoButton>
          ))}
        </span>
        <PulsoButton
          variant="ghost"
          size="sm"
          className="rec-med-serie-nueva"
          disabled={sinElegidas || op.corriendo}
          title={sinElegidas ? "Elige campañas en Campañas enviadas." : undefined}
          onClick={() => void guardar([...series, serieNueva(series, elegidas)])}
        >
          <Plus size={14} aria-hidden /> Nueva serie con las campañas elegidas
        </PulsoButton>
      </div>
      {op.error ? <p className="rec-seg-error" role="alert">{op.error}</p> : null}
      {series.length ? (
        <PulsoTable
          ariaLabel="Series de la medición"
          columnas={columnas}
          filas={series}
          idDeFila={(s) => s.id}
          vacio="Sin series."
        />
      ) : (
        <div className="rec-seg-vacio-caja" data-qa-geometry-capacity="owned">
          <EstadoVacio
            icono={<Layers size={18} />}
            titulo="Todavía no hay series"
            descripcion="Elige campañas en Campañas enviadas y agrúpalas con uno de los botones."
          />
        </div>
      )}
    </section>
  );
}
