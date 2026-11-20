// Prueba de horarios > Campañas por recordatorio: qué campañas de Mailchimp son
// cada brazo de cada recordatorio. Una fila por recordatorio con su etiqueta
// ("R3"), dos brazos con su nombre (vacío: la hora real del envío) y sus
// campañas, y si los grupos van cruzados. "Tomar del plan" la arma con los
// borradores del plan. Todo se guarda en el estudio al cambiar.
//
// Contrato de Superficie: `.../horarios/recordatorios` (intrinsic), una fila por
// recordatorio; los dos brazos de una fila son pares (`.../horarios/brazos`, equal).

import { useState } from "react";

import { apiRecordatoriosDesdePlan, type CampanaCatalogo, type RecordatorioDeMedicion } from "../../../api/mailMedicion";
import { ChipSeleccion } from "../../../components/ChipSeleccion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { ListOrdered, Loader2, Plus, Trash2 } from "../../../vendor/lucide-react";
import { alternarCampanaEnBrazo, campanasParaRecordatorio, conRecordatorio, recordatorioNuevo } from "./modeloMedicion";
import { useMedicionStore } from "./storeMedicion";
import { useOperacion } from "./useOperacion";

/** Cuántas campañas de otras rondas se muestran antes de "Ver todas". */
const A_LA_VISTA = 6;

export function CampanasPorRecordatorio() {
  const estado = useMedicionStore((s) => s.estado);
  const op = useOperacion<void>();
  // Borrador de los textos (etiqueta y nombres) mientras se escriben; se guarda al salir del campo.
  const [borrador, setBorrador] = useState<RecordatorioDeMedicion[] | null>(null);
  if (!estado) return null;
  const recs = borrador ?? estado.recordatorios;

  const guardar = (nuevos: RecordatorioDeMedicion[]) => op.correr(async () => {
    const ok = await useMedicionStore.getState().guardar({ recordatorios: nuevos });
    setBorrador(null);
    if (!ok) throw new Error(useMedicionStore.getState().error || "No se pudieron guardar los recordatorios.");
  }, "No se pudieron guardar los recordatorios.");

  const desdePlan = () => op.correr(async () => {
    const st = useMedicionStore.getState();
    st.aplicar(await apiRecordatoriosDesdePlan());
    setBorrador(null);
    void st.cargarResultados();
  }, "No se pudo tomar el plan.");

  const cambiarTexto = (i: number, cambio: (r: RecordatorioDeMedicion) => RecordatorioDeMedicion) => setBorrador(conRecordatorio(recs, i, cambio));
  const confirmarTexto = () => { if (borrador) void guardar(borrador); };

  return (
    <section className="rec-med-recordatorios" aria-labelledby="rec-med-recordatorios">
      <header className="rec-seg-cabeza">
        <h4 id="rec-med-recordatorios" className="rec-seg-subtitulo">Campañas por recordatorio</h4>
        <span className="rec-seg-acciones">
          {op.corriendo ? <Loader2 size={14} className="pulso-spin" aria-label="Guardando" /> : null}
          <PulsoButton variant="secondary" size="sm" disabled={op.corriendo} onClick={() => void desdePlan()}>
            <ListOrdered size={14} aria-hidden /> Tomar del plan
          </PulsoButton>
          <PulsoButton variant="secondary" size="sm" disabled={op.corriendo} onClick={() => void guardar([...recs, recordatorioNuevo(recs)])}>
            <Plus size={14} aria-hidden /> Agregar recordatorio
          </PulsoButton>
        </span>
      </header>
      {op.error ? <p className="rec-seg-error" role="alert">{op.error}</p> : null}
      {!estado.catalogo.length ? (
        <p className="rec-seg-nota">Las campañas se eligen del catálogo de Mailchimp: léelo en Flujo de respuesta.</p>
      ) : null}
      {recs.length ? (
        <ol className="rec-med-recordatorios-lista" aria-label="Recordatorios de la prueba" data-qa-geometry-group="material-campo/correo/seguimiento/horarios/recordatorios" data-qa-geometry-contract="intrinsic">
          {recs.map((r, i) => (
            <li key={`${r.ronda ?? "x"}-${i}`} className="rec-seg-ronda-tabla rec-med-recordatorio">
              <div className="rec-seg-ronda-banda">
                <PulsoInput
                  size="sm"
                  className="rec-med-etiqueta"
                  aria-label={`Etiqueta del recordatorio ${i + 1}`}
                  value={r.etiqueta}
                  maxLength={40}
                  disabled={op.corriendo}
                  onChange={(e) => cambiarTexto(i, (x) => ({ ...x, etiqueta: e.target.value }))}
                  onBlur={confirmarTexto}
                  onKeyDown={(e) => { if (e.key === "Enter") confirmarTexto(); }}
                />
                <PulsoSwitch
                  size="sm"
                  label="Grupos cruzados"
                  checked={r.cruce}
                  disabled={op.corriendo}
                  onCheckedChange={(v) => void guardar(conRecordatorio(recs, i, (x) => ({ ...x, cruce: v })))}
                />
                <PulsoButton
                  variant="ghost"
                  size="sm"
                  className="rec-med-quitar"
                  aria-label={`Quitar ${r.etiqueta || `el recordatorio ${i + 1}`}`}
                  title="Quitar el recordatorio"
                  disabled={op.corriendo}
                  onClick={() => void guardar(recs.filter((_, j) => j !== i))}
                >
                  <Trash2 size={14} aria-hidden />
                </PulsoButton>
              </div>
              <div className="rec-med-brazos" data-qa-geometry-group="material-campo/correo/seguimiento/horarios/brazos" data-qa-geometry-contract="equal">
                {([0, 1] as const).map((b) => (
                  <Brazo
                    key={b}
                    indice={b}
                    recordatorio={r}
                    catalogo={estado.catalogo}
                    ocupado={op.corriendo}
                    onNombre={(nombre) => cambiarTexto(i, (x) => ({ ...x, brazos: x.brazos.map((y, j) => (j === b ? { ...y, nombre } : y)) as RecordatorioDeMedicion["brazos"] }))}
                    onConfirmarNombre={confirmarTexto}
                    onCampana={(id, on) => void guardar(conRecordatorio(recs, i, (x) => alternarCampanaEnBrazo(x, b, id, on)))}
                  />
                ))}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <div className="rec-seg-vacio-caja" data-qa-geometry-capacity="owned">
          <EstadoVacio
            icono={<ListOrdered size={18} />}
            titulo="Sin recordatorios que comparar"
            descripcion='Agrega uno o tómalos del plan, con los borradores ya creados.'
          />
        </div>
      )}
    </section>
  );
}

function Brazo({ indice, recordatorio, catalogo, ocupado, onNombre, onConfirmarNombre, onCampana }: {
  indice: 0 | 1;
  recordatorio: RecordatorioDeMedicion;
  catalogo: readonly CampanaCatalogo[];
  ocupado: boolean;
  onNombre: (nombre: string) => void;
  onConfirmarNombre: () => void;
  onCampana: (id: string, on: boolean) => void;
}) {
  const [todas, setTodas] = useState(false);
  const brazo = recordatorio.brazos[indice];
  const elegidas = new Set(brazo.campanas);
  const ordenadas = campanasParaRecordatorio(recordatorio, catalogo);
  const visibles = todas ? ordenadas : ordenadas.filter((c, i) => elegidas.has(c.id) || i < A_LA_VISTA);
  const ocultas = ordenadas.length - visibles.length;
  const sinCatalogo = brazo.campanas.filter((id) => !catalogo.some((c) => c.id === id));
  return (
    <div className={`rec-med-brazo is-${indice === 0 ? "a" : "b"}`}>
      <PulsoField label={`Brazo ${indice + 1}`} hint="Vacío: la hora real del envío.">
        <PulsoInput
          size="sm"
          value={brazo.nombre}
          maxLength={40}
          placeholder={indice === 0 ? "9:30 a. m." : "8:00 p. m."}
          disabled={ocupado}
          onChange={(e) => onNombre(e.target.value)}
          onBlur={onConfirmarNombre}
          onKeyDown={(e) => { if (e.key === "Enter") onConfirmarNombre(); }}
        />
      </PulsoField>
      <div className="rec-med-chips" role="group" aria-label={`Campañas del brazo ${indice + 1}`} data-qa-geometry-group="material-campo/correo/seguimiento/horarios/campanas-del-brazo" data-qa-geometry-contract="intrinsic">
        {visibles.map((c) => (
          <ChipSeleccion
            key={c.id}
            etiqueta={`${c.titulo}${c.hora ? `, ${c.hora}` : ""}`}
            title={`${c.titulo}${c.fecha ? `, ${c.fecha}` : ""}${c.hora ? `, ${c.hora}` : ""}`}
            envuelve
            activo={elegidas.has(c.id)}
            disabled={ocupado}
            onAlternar={(on) => onCampana(c.id, on)}
          />
        ))}
        {sinCatalogo.map((id) => (
          <ChipSeleccion key={id} etiqueta={id} activo envuelve disabled={ocupado} onAlternar={(on) => onCampana(id, on)} />
        ))}
        {ocultas > 0 || todas ? (
          <PulsoButton variant="ghost" size="sm" aria-expanded={todas} onClick={() => setTodas(!todas)}>
            {todas ? "Ver menos" : `Ver todas (${ocultas} más)`}
          </PulsoButton>
        ) : null}
      </div>
    </div>
  );
}
