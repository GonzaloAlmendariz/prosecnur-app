// Material de campo > Correo > Entrega > Cronograma del estudio: calendario académico. Lista de fechas con
// nombre, inicio y fin que el cronograma pinta en gris y el Excel lleva como referencia. El analista las
// declara aquí; se guarda la lista entera con la revisión leída (409 si otra pestaña guardó antes).
//
// Contrato de Superficie: C1, grupo intrínseco declarado; C2, las filas comparten alto; C3, sin fechas el
// vacío vive en su caja; C4, el panel de la pestaña es el dueño del scroll.

import { useEffect, useState } from "react";
import { mensajeDeError } from "../../../components/errorPresentation";
import { CampoFecha } from "../../../components/CampoFecha";

import { apiMaterialCorreoCalendarioGuardar, type CalendarioAcademico as Calendario, type EventoDelCalendario } from "../../../api/materialCorreoCronograma";
import { ApiError } from "../../../api/core";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { Plus, Trash2 } from "../../../vendor/lucide-react";
import { eventoNuevo, LARGO_MAXIMO_DE_NOMBRE, problemaDelEvento, puedeGuardar } from "./modeloCalendario";

type Props = {
  calendario: Calendario;
  /** Se llama con el calendario guardado, o sin argumento si hay que volver a leer el cronograma. */
  onGuardado: (calendario?: Calendario) => void;
};

/** El backend rechaza con 409 cuando la revisión leída quedó vieja; el código lo nombra. */
function esRevisionVieja(e: unknown): boolean {
  return e instanceof ApiError && e.code === "E_MAIL_CRONOGRAMA_REVISION";
}

function causaDeLaFalla(e: unknown): string {
  if (esRevisionVieja(e)) return "Otro cambio se guardó antes. Se volvió a leer el calendario.";
  return mensajeDeError(e, "No se pudo guardar el calendario.");
}

export function CalendarioAcademico({ calendario, onGuardado }: Props) {
  const [eventos, setEventos] = useState<EventoDelCalendario[]>(calendario.eventos);
  const [guardando, setGuardando] = useState(false);
  const [falla, setFalla] = useState("");

  // Una lectura nueva del cronograma reemplaza el borrador.
  useEffect(() => { setEventos(calendario.eventos); }, [calendario]);

  const cambio = JSON.stringify(eventos) !== JSON.stringify(calendario.eventos);
  const cambiar = (id: string, parte: Partial<EventoDelCalendario>) => {
    setEventos((previos) => previos.map((e) => (e.id === id ? { ...e, ...parte } : e)));
  };

  const guardar = async () => {
    setGuardando(true);
    setFalla("");
    try {
      const guardado = await apiMaterialCorreoCalendarioGuardar({ expected_revision: calendario.revision, eventos });
      onGuardado(guardado);
    } catch (e) {
      setFalla(causaDeLaFalla(e));
      if (esRevisionVieja(e)) onGuardado();
    } finally {
      setGuardando(false);
    }
  };

  return (
    <section className="rec-cal" aria-labelledby="rec-cal-titulo" data-qa-geometry-group="material-campo/correo/entrega/calendario" data-qa-geometry-contract="intrinsic">
      <header className="rec-cal-cabecera">
        <h3 id="rec-cal-titulo">Calendario académico</h3>
        <div className="rec-cal-acciones">
          <PulsoButton variant="secondary" size="sm" onClick={() => setEventos((p) => [...p, eventoNuevo()])}>
            <Plus size={14} aria-hidden /> Agregar fecha
          </PulsoButton>
          <PulsoButton variant="primary" size="sm" disabled={!cambio || guardando || !puedeGuardar(eventos)} onClick={() => { void guardar(); }}>
            Guardar
          </PulsoButton>
        </div>
      </header>
      {eventos.length === 0 ? (
        <p className="rec-cal-vacio" data-qa-geometry-capacity="owned">Sin fechas. Las que se agreguen salen en el Excel y dan aviso si coinciden con un envío.</p>
      ) : (
        <ul className="rec-cal-lista">
          {eventos.map((e, i) => {
            const problema = cambio ? problemaDelEvento(e) : null;
            return (
              <li key={e.id} className="rec-cal-fila" data-qa-geometry-member>
                <PulsoInput size="sm" aria-label={`Nombre de la fecha ${i + 1}`} value={e.nombre} maxLength={LARGO_MAXIMO_DE_NOMBRE} placeholder="Nombre" onChange={(ev) => cambiar(e.id, { nombre: ev.target.value })} />
                <CampoFecha aria-label={`Del, fecha ${i + 1}`} value={e.desde} max={e.hasta || undefined} onChange={(v) => cambiar(e.id, { desde: v })} />
                <CampoFecha aria-label={`Al, fecha ${i + 1}`} value={e.hasta} min={e.desde || undefined} onChange={(v) => cambiar(e.id, { hasta: v })} />
                <PulsoButton variant="icon" size="sm" aria-label={`Quitar la fecha ${e.nombre.trim() || i + 1}`} onClick={() => setEventos((p) => p.filter((x) => x.id !== e.id))}>
                  <Trash2 size={14} aria-hidden />
                </PulsoButton>
                {problema ? <span className="rec-cal-problema" role="alert">{problema}</span> : null}
              </li>
            );
          })}
        </ul>
      )}
      {falla ? <p className="rec-cal-falla" role="alert">{falla}</p> : null}
    </section>
  );
}
