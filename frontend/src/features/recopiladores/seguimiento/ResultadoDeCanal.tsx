// Correo personal > Resultado (medición de envíos): la prueba de canal, 80
// contra 20, con el porcentaje que completó en cada grupo, la diferencia, la
// razón de odds y el valor p, por público; y por dónde entraron las completas
// del grupo con correo personal. Arriba, el primer envío al correo personal y
// las campañas cuyos clics cuentan, que se guardan en el estudio.
//
// Contrato de Superficie: tarjeta a ancho completo (`.../correo-personal/resultado`,
// intrinsic); la barra apilada no reserva alto vacío.

import { useState } from "react";
import { CampoFechaHora } from "../../../components/CampoFechaHora";

import type { CampanaCatalogo, PruebaDeCanal, ViaDeEntrada } from "../../../api/mailMedicion";
import { apiGuardarCorreoPersonal } from "../../../api/mailSeguimiento";
import { ChipSeleccion } from "../../../components/ChipSeleccion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { LoadingBlock } from "../../../components/States";
import { formatoConteo, formatoDecimal } from "../../../lib/formatoNumero";
import { BarChart3, Loader2, RefreshCw } from "../../../vendor/lucide-react";
import { campanasDesde, kDeN, textoIntervalo, textoP, tramosDeVia } from "./modeloMedicion";
import { aProgramado, fechaHoraLegible, formatoPct, formatoPuntos, corteLegible } from "./modeloSeguimiento";
import { aFilaDeComparacion } from "./ResultadosPorRecordatorio";
import { TablaDeComparacion } from "./TablaDeComparacion";
import { useSeguimientoStore } from "./store";
import { useMedicionStore } from "./storeMedicion";
import { useOperacion } from "./useOperacion";

const A_LA_VISTA = 8;

export function ResultadoDeCanal() {
  const estado = useMedicionStore((s) => s.estado);
  const r = useMedicionStore((s) => s.resultados);
  const leyendo = useMedicionStore((s) => s.leyendoResultados);
  const error = useMedicionStore((s) => s.errorResultados);
  const desdeAsignacion = useSeguimientoStore((s) => s.estado?.correo_personal.desde ?? "");
  const op = useOperacion<void>();
  const [desde, setDesde] = useState<string | null>(null);
  const [todas, setTodas] = useState(false);
  const carga = useMedicionStore((s) => s.carga);
  const errorCarga = useMedicionStore((s) => s.error);
  if (!estado) {
    // Mientras se lee, la tarjeta conserva su marco con la carga dentro (C2).
    return (
      <section className="rec-seg-tarjeta" aria-labelledby="rec-med-canal">
        <h3 id="rec-med-canal" className="rec-seg-titulo"><BarChart3 size={16} aria-hidden /> Resultado</h3>
        {carga === "error" ? <p className="rec-seg-error" role="alert">{errorCarga}</p> : <LoadingBlock label="Leyendo la medición de envíos" />}
      </section>
    );
  }
  const canal = estado.canal;

  // El primer envío vale para la medición y para la asignación: se guarda en las dos.
  const guardarDesde = (valor: string) => op.correr(async () => {
    const ok = await useMedicionStore.getState().guardar({ canal: { ...canal, desde: valor } });
    if (!ok) throw new Error(useMedicionStore.getState().error || "No se pudo guardar.");
    if (valor !== desdeAsignacion) useSeguimientoStore.getState().aplicar(await apiGuardarCorreoPersonal({ desde: valor }));
    setDesde(null);
  }, "No se pudo guardar.");
  const confirmarDesde = (valor: string | null = desde) => {
    if (valor === null) return;
    const v = aProgramado(valor);
    if ((valor && !v) || v === canal.desde) { setDesde(null); return; }
    void guardarDesde(v);
  };
  const alternarCampana = (id: string, on: boolean) => op.correr(async () => {
    const campanas = on ? [...new Set([...canal.campanas, id])] : canal.campanas.filter((x) => x !== id);
    const ok = await useMedicionStore.getState().guardar({ canal: { ...canal, campanas } });
    if (!ok) throw new Error(useMedicionStore.getState().error || "No se pudo guardar.");
  }, "No se pudo guardar.");

  const elegidas = new Set(canal.campanas);
  const candidatas = campanasDesde(estado.catalogo, canal.desde);
  const visibles = todas ? estado.catalogo : candidatas.filter((c, i) => elegidas.has(c.id) || i < A_LA_VISTA);
  const ocultas = estado.catalogo.length - visibles.length;

  return (
    <section className="rec-seg-tarjeta" aria-labelledby="rec-med-canal" data-qa-geometry-group="material-campo/correo/seguimiento/correo-personal/resultado" data-qa-geometry-contract="intrinsic">
      <header className="rec-seg-cabeza">
        <h3 id="rec-med-canal" className="rec-seg-titulo"><BarChart3 size={16} aria-hidden /> Resultado</h3>
        <span className="rec-seg-acciones">
          {corteLegible(r) ? <span className="rec-seg-nota">Corte: {corteLegible(r)}</span> : null}
          <PulsoButton variant="ghost" size="sm" disabled={leyendo} onClick={() => void useMedicionStore.getState().cargarResultados()}>
            {leyendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <RefreshCw size={14} aria-hidden />} Actualizar resultados
          </PulsoButton>
        </span>
      </header>
      <PulsoFieldRow geometryGroup="material-campo/correo/seguimiento/correo-personal/canal" ariaLabel="Prueba de canal" role="group">
        <PulsoField label="Primer envío al correo personal" error={!desde || aProgramado(desde) ? undefined : "Fecha y hora completas."}>
          <CampoFechaHora aria-label="Primer envío al correo personal" value={desde ?? canal.desde} disabled={op.corriendo} onChange={setDesde} onConfirmar={confirmarDesde} />
        </PulsoField>
      </PulsoFieldRow>
      {!canal.desde && desdeAsignacion ? (
        <span className="rec-seg-acciones">
          <PulsoButton variant="secondary" size="sm" disabled={op.corriendo} onClick={() => void guardarDesde(desdeAsignacion)}>
            Usar {fechaHoraLegible(desdeAsignacion)}
          </PulsoButton>
        </span>
      ) : null}
      <div className="rec-med-canal-campanas">
        <h4 className="rec-seg-subtitulo">Campañas cuyos clics cuentan</h4>
        {estado.catalogo.length ? (
          <div className="rec-med-chips" role="group" aria-label="Campañas cuyos clics cuentan" data-qa-geometry-group="material-campo/correo/seguimiento/correo-personal/campanas-del-canal" data-qa-geometry-contract="intrinsic">
            {visibles.map((c: CampanaCatalogo) => (
              <ChipSeleccion
                key={c.id}
                etiqueta={`${c.titulo}${c.hora ? `, ${c.hora}` : ""}`}
                title={`${c.titulo}${c.fecha ? `, ${c.fecha}` : ""}${c.hora ? `, ${c.hora}` : ""}`}
                envuelve
                activo={elegidas.has(c.id)}
                disabled={op.corriendo}
                onAlternar={(on) => void alternarCampana(c.id, on)}
              />
            ))}
            {ocultas > 0 || todas ? (
              <PulsoButton variant="ghost" size="sm" aria-expanded={todas} onClick={() => setTodas(!todas)}>
                {todas ? "Ver menos" : `Ver todas (${formatoConteo(ocultas)} más)`}
              </PulsoButton>
            ) : null}
          </div>
        ) : (
          <p className="rec-seg-nota">Las campañas se eligen del catálogo de Mailchimp: léelo en Flujo de respuesta.</p>
        )}
      </div>
      {op.error ? <p className="rec-seg-error" role="alert">{op.error}</p> : null}
      {error ? <p className="rec-seg-error" role="alert">{error}</p> : null}
      {r ? <PruebaDeCanalVista canal={r.canal} /> : null}
    </section>
  );
}

export function PruebaDeCanalVista({ canal: c }: { canal: PruebaDeCanal }) {
  if (!c.hay) {
    return (
      <div className="rec-seg-vacio-caja" data-qa-geometry-capacity="owned">
        <EstadoVacio
          icono={<BarChart3 size={18} />}
          titulo="Todavía no hay prueba de canal que medir"
          descripcion={c.motivo || undefined}
        />
      </div>
    );
  }
  const t = c.total;
  // Como en el informe PDF: intervalo del 95 % y valor p, sin razón de odds ni rótulos.
  const linea = t ? [textoIntervalo(t.dif_li, t.dif_ls), textoP(c.p)].filter(Boolean).join("; ") : "";
  return (
    <>
      <p className="rec-seg-nota">
        Desde el {c.desde_txt || fechaHoraLegible(c.desde)}
        {c.dias != null ? `, ${formatoDecimal(c.dias, 1)} ${c.dias === 1 ? "día" : "días"}` : ""}.
        {c.completas_previas ? ` ${formatoConteo(c.completas_previas)} ${c.completas_previas === 1 ? "persona ya había completado y no cuenta" : "personas ya habían completado y no cuentan"}.` : ""}
      </p>
      {t ? (
        <dl className="rec-seg-ab">
          <div className="rec-seg-brazo is-a">
            <dt>Correo personal</dt>
            <dd>{formatoPct(t.pctA)}</dd>
            <small>{kDeN(t.xA, t.nA)}</small>
          </div>
          <div className="rec-seg-brazo is-b">
            <dt>Control</dt>
            <dd>{formatoPct(t.pctB)}</dd>
            <small>{kDeN(t.xB, t.nB)}</small>
          </div>
          <div>
            <dt>Diferencia</dt>
            <dd>{formatoPuntos(t.dif_pp)}</dd>
            <small>{c.p_txt}</small>
          </div>
        </dl>
      ) : null}
      {linea ? <p className="rec-seg-lectura">Correo personal menos control: {linea}.</p> : null}
      {c.publicos.length > 1 && t ? (
        <details className="rec-med-detalle">
          <summary>Por público ({formatoConteo(c.publicos.length)})</summary>
          <TablaDeComparacion
            ariaLabel="Prueba de canal por público"
            filas={c.publicos.map((f) => aFilaDeComparacion(f))}
            total={aFilaDeComparacion(t)}
            nombreA="Correo personal"
            nombreB="Control"
            rotuloDiferencia="Diferencia, personal menos control"
          />
        </details>
      ) : null}
      <BarraDeVia via={c.via_personal} />
    </>
  );
}

export function BarraDeVia({ via }: { via: ViaDeEntrada }) {
  const tramos = tramosDeVia(via);
  return (
    <figure className="rec-med-via" aria-labelledby="rec-med-via-titulo">
      <figcaption id="rec-med-via-titulo" className="rec-seg-subtitulo">
        Por dónde entraron las completas del grupo con correo personal
      </figcaption>
      {via.total > 0 ? (
        <>
          <div className="rec-med-via-barra" role="img" aria-label={tramos.map((x) => `${x.rotulo}: ${formatoPct(x.pct)}`).join(", ")}>
            {tramos.filter((x) => x.n > 0).map((x) => (
              <span key={x.id} className={`rec-med-via-tramo is-${x.id}`} style={{ width: `${x.pct}%` }} title={`${x.rotulo}: ${formatoConteo(x.n)} (${formatoPct(x.pct)})`}>
                {x.pct >= 12 ? formatoPct(x.pct) : ""}
              </span>
            ))}
          </div>
          <ul className="rec-med-leyenda">
            {tramos.map((x) => (
              <li key={x.id}>
                <span className={`rec-med-via-marca is-${x.id}`} aria-hidden />
                {x.rotulo}: {formatoConteo(x.n)} ({formatoPct(x.pct)})
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="rec-seg-nota">Nadie del grupo con correo personal completó desde el primer envío.</p>
      )}
    </figure>
  );
}
