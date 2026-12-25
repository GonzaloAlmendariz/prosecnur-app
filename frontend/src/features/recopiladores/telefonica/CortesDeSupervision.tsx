// Supervisión › Cortes de supervisión (prototipo v42, `telefonica.supervision.cortes`): el panel de los
// cortes con su cronograma y el formulario de un corte nuevo, y debajo el detalle del corte elegido.
//
// Un corte nuevo se valida antes de mandarse (fechas inclusivas, sin cruces); si pasa, se manda la lista
// entera con la revisión leída. Un aviso de fechas no manda nada.
//
// Contrato de Superficie: los dos paneles son miembros del grupo de la pestaña (intrinsic, lo declara el
// shell); el vacío del cronograma vive dentro de su caja (C3).

import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { CampoFecha } from "../../../components/CampoFecha";

import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { CalendarDays, Plus } from "../../../vendor/lucide-react";
import { CronogramaDeCortes } from "./CronogramaDeCortes";
import { DetalleDelCorte } from "./DetalleDelCorte";
import {
  diasDelCronograma,
  estadoDelCorte,
  fechasPorDefecto,
  nombrarCortes,
  sePuedeEditar,
  validarCorteNuevo,
} from "./modeloCortes";
import type { CorteDeSupervision } from "../../../api/materialTelefonicaSupervision";
import type { DatosDeLaSupervision } from "./SupervisionTelefonica";
import "../campanas/panelAccionEnFila.css";

type Props = {
  campaignId: string;
  sup: DatosDeLaSupervision;
  hoy: string;
  /**
   * El corte que pide la dirección: su id, o `lote-<lote_id>` del lote de Monitoreo (así lo nombran Monitoreo y las
   * supervisiones de antes). Si no está entre los cortes, se abre el de siempre.
   */
  foco?: string | null;
  /** Multiactor: el público de la campaña telefónica. */
  publico?: string | null;
};

/** El corte que se abre primero: el que espera la base, el que corre hoy o el último. */
function corteInicial(cortes: readonly { id: string; estadoVigente: string }[]): string | null {
  return (
    cortes.find((c) => c.estadoVigente === "lista")?.id
    ?? cortes.find((c) => c.estadoVigente === "en_curso")?.id
    ?? cortes[cortes.length - 1]?.id
    ?? null
  );
}

export function CortesDeSupervision({ campaignId, sup, hoy, foco = null, publico = null }: Props) {
  const ids = useId();
  const { datos, guardando, error, guardar } = sup;
  // Los estados los calcula el backend con su fecha; el cronograma marca ese mismo día.
  const hoyVigente = datos?.hoy || hoy;
  const cortes = useMemo(
    () => nombrarCortes(datos?.cortes ?? []).map((c) => ({ ...c, estadoVigente: estadoDelCorte(c, hoyVigente) })),
    [datos?.cortes, hoyVigente],
  );
  const dias = useMemo(() => diasDelCronograma(datos?.cortes ?? [], hoyVigente), [datos?.cortes, hoyVigente]);
  const [elegido, setElegido] = useState<string | null>(null);
  const vigente = cortes.find((c) => c.id === elegido) ?? (foco ? cortes.find((c) => c.id === foco || (c.lote_id && `lote-${c.lote_id}` === foco)) : undefined) ?? cortes.find((c) => c.id === corteInicial(cortes)) ?? null;

  const [abierto, setAbierto] = useState(false);
  // null: el formulario crea un corte; con un id, cambia las fechas de ese corte.
  const [editando, setEditando] = useState<string | null>(null);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [aviso, setAviso] = useState("");

  useEffect(() => { if (!abierto) { setAviso(""); setEditando(null); } }, [abierto]);

  const abrir = () => {
    const f = fechasPorDefecto(datos?.cortes ?? [], hoyVigente);
    setDesde(f.desde);
    setHasta(f.hasta);
    setAviso("");
    setEditando(null);
    setAbierto(true);
  };

  const abrirEdicion = (id: string) => {
    const k = datos?.cortes.find((c) => c.id === id);
    if (!k) return;
    setDesde(k.desde);
    setHasta(k.hasta);
    setAviso("");
    setEditando(id);
    setAbierto(true);
  };

  // El PUT lleva solo los cortes que planea Material: los que mandó Monitoreo no se guardan aquí.
  const fechasDe = (lista: readonly CorteDeSupervision[]) =>
    lista.filter((c) => c.origen !== "monitoreo").map(({ desde: d, hasta: h }) => ({ desde: d, hasta: h }));

  const crear = async (e: FormEvent) => {
    e.preventDefault();
    if (!datos) return;
    // Al cambiar las fechas de un corte, se compara solo con los otros.
    const otros = datos.cortes.filter((c) => c.id !== editando);
    const v = validarCorteNuevo(desde, hasta, otros);
    if (!v.ok) {
      setAviso(v.aviso);
      return;
    }
    setAviso("");
    const ok = await guardar({ cortes: [...fechasDe(otros), { desde: v.corte.desde, hasta: v.corte.hasta }] });
    if (ok) {
      setElegido(v.corte.id);
      setAbierto(false);
    }
  };

  const quitar = async (id: string) => {
    if (!datos) return;
    const ok = await guardar({ cortes: fechasDe(datos.cortes.filter((c) => c.id !== id)) });
    if (ok) setElegido(null);
  };

  const sinBackend = datos?.causa ?? null;
  // Sin cortes todavía, el vacío lleva su botón y la explicación: no se repite arriba (M42).
  const vacioConAccion = Boolean(datos) && !sinBackend && !cortes.length && !abierto;

  return (
    <>
      <Panel
        className="rec-tel-tarjeta rec-sup-panel rec-accion-en-fila"
        data-entra="sube"
        data-qa-geometry-member
        aria-label="Cortes de supervisión"
        actions={abierto || vacioConAccion ? null : (
          <PulsoButton variant="secondary" size="sm" disabled={!datos || Boolean(sinBackend) || guardando} onClick={abrir}>
            <Plus size={14} aria-hidden /> Nuevo corte
          </PulsoButton>
        )}
      >
        {vacioConAccion ? null : (
          <p className="rec-terr-nota">
            Un corte es un tramo de días de encuestas. De las efectivas de esos días, Monitoreo elige los casos que el supervisor vuelve
            a llamar y aquí se genera su base. Cada corte sigue cuatro pasos: fechas, casos, base del supervisor y resultados.
          </p>
        )}

        {abierto ? (
          <form className="rec-sup-nuevo" onSubmit={(e) => { void crear(e); }} aria-labelledby={`${ids}-nuevo`} noValidate>
            <b id={`${ids}-nuevo`}>{editando ? `Fechas del ${cortes.find((c) => c.id === editando)?.nombre ?? "corte"}` : "Nuevo corte"}</b>
            <label className="rec-sup-fecha">
              <span>Encuestas del</span>
              <CampoFecha
                value={desde}
                aria-label="Fecha inicial del corte"
                aria-describedby={aviso ? `${ids}-aviso` : undefined}
                onChange={setDesde}
                disabled={guardando}
              />
            </label>
            <label className="rec-sup-fecha">
              <span>al</span>
              <CampoFecha
                value={hasta}
                aria-label="Fecha final del corte"
                aria-describedby={aviso ? `${ids}-aviso` : undefined}
                onChange={setHasta}
                disabled={guardando}
              />
            </label>
            <PulsoButton type="submit" variant="primary" size="sm" disabled={guardando}>{editando ? "Guardar fechas" : "Crear corte"}</PulsoButton>
            <PulsoButton type="button" variant="secondary" size="sm" disabled={guardando} onClick={() => setAbierto(false)}>Cancelar</PulsoButton>
            {aviso ? <p id={`${ids}-aviso`} className="rec-terr-error rec-sup-aviso" role="alert">{aviso}</p> : null}
          </form>
        ) : null}

        {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
        {datos?.avisos.length ? (
          <ul className="rec-sup-avisos" role="status">
            {datos.avisos.map((a) => <li key={a} className="rec-terr-nota">{a}</li>)}
          </ul>
        ) : null}

        {!datos ? (
          sup.cargando ? <p className="rec-terr-nota" role="status">Leyendo los cortes</p> : null
        ) : sinBackend ? (
          <div className="rec-sup-vacio">
            <EstadoVacio tamano="compacto" icono={<CalendarDays size={20} />} titulo="Sin cortes de supervisión" descripcion={sinBackend} />
          </div>
        ) : cortes.length ? (
          <CronogramaDeCortes dias={dias} cortes={cortes} seleccionado={vigente?.id ?? null} onSeleccionar={setElegido} />
        ) : (
          <div className="rec-sup-vacio">
            <EstadoVacio
              tamano="compacto"
              icono={<CalendarDays size={20} />}
              titulo="Sin cortes de supervisión"
              descripcion="Un corte es un tramo de días de encuestas: de sus efectivas se eligen los casos que el supervisor vuelve a llamar. El primero se crea con sus fechas."
              accion={abierto ? undefined : (
                <PulsoButton variant="secondary" size="sm" disabled={guardando} onClick={abrir}>
                  <Plus size={14} aria-hidden /> Nuevo corte
                </PulsoButton>
              )}
            />
          </div>
        )}
      </Panel>

      {vigente && datos ? (
        <DetalleDelCorte
          key={vigente.id}
          campaignId={campaignId}
          corte={vigente}
          estado={vigente.estadoVigente}
          libro={datos.libro}
          publico={publico}
          edicion={sePuedeEditar(vigente, vigente.estadoVigente) && !sinBackend ? {
            ocupado: guardando,
            onCambiarFechas: () => abrirEdicion(vigente.id),
            onQuitar: () => { void quitar(vigente.id); },
          } : null}
        />
      ) : null}
    </>
  );
}
