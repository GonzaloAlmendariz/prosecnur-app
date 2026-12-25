// Material de campo > Correo > Preparación > Envíos: donde se arma el plan de envíos de la campaña (ADR 0165).
//
// Arriba la tabla con un renglón por envío; al elegir uno, su detalle a la derecha con la fecha, el nombre, el asunto y
// lo que le falta; debajo, el calendario con los mismos envíos. "Plan de envíos" pone la fecha de todos de una vez.
//
// Los envíos son los del editor (`useCorreosStore`), que sigue montado y los guarda solo: hay una sola copia y una sola
// forma de guardar. El estado de cada uno sale de la lectura de la campaña (`leerEnvio`) y no se muestra hasta tenerla.
//
// Contrato de Superficie: C1, tabla, detalle y calendario son paneles intrínsecos; C2, el detalle tiene ancho fijo y
// crece hacia abajo; C3, sin fechas el calendario lleva su vacío; C4, el desplazamiento es del panel de la pestaña.

import { useCallback, useEffect, useMemo, useState } from "react";

import { apiMaterialCorreoCronograma, type CronogramaDeEnvios } from "../../../../api/materialCorreoCronograma";
import type { MailSend } from "../../../../api/materialMail";
import { apiEstadoDeLaRuta, type EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { Alert } from "../../../../components/Alert";
import { avisarConDeshacer } from "../../../../components/avisoConDeshacer";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { CalendarioDeEnvios } from "../CalendarioDeEnvios";
import { leerEnvio, type LecturaDelEnvio } from "../estadoDelEnvio";
import { fechaLocal } from "../modeloCalendarioDeEnvios";
import { agregarRecordatorio, asuntoDelEnvio, editarEnvio, huellaDeEnvios, quitarEnvio } from "../modeloEnvios";
import { PANEL_CORREO_PLAN } from "../panelesCorreos";
import { envioElegido, useCorreosStore } from "../store";
import { TablaDeEnvios, type HrefsDeEnvios } from "../TablaDeEnvios";
import { DetalleDeEnvio } from "./DetalleDeEnvio";
import { DialogoPlanDeEnvios } from "./DialogoPlanDeEnvios";
import { conEnviosDelEditor, enviosDeLaVista, salidasDe } from "./enviosDeLaVista";
import "./enviosDeLaCampana.css";

type Props = {
  /** `campaign_id` de la campaña (sin el prefijo `correo.`). */
  campaignId: string;
  /** Cuándo se exportó cada envío y cuándo salió, del registro de la campaña (`send_id` → ISO). */
  exportados?: Readonly<Record<string, string>>;
  enviados?: Readonly<Record<string, string>>;
  hrefs: HrefsDeEnvios;
  onListo?: (listo: boolean) => void;
};

const SIN_FECHAS: Readonly<Record<string, string>> = {};

export function EnviosDeLaCampana({ campaignId, exportados = SIN_FECHAS, enviados = SIN_FECHAS, hrefs, onListo }: Props) {
  const st = useCorreosStore();
  const plan = usePanelDireccionable(PANEL_CORREO_PLAN);
  const cargado = st.campana === campaignId && st.carga === "lista" && st.borrador !== null;
  const hoy = fechaLocal(new Date());

  const [cronograma, setCronograma] = useState<CronogramaDeEnvios | null>(null);
  const [errorDelCalendario, setErrorDelCalendario] = useState("");
  useEffect(() => {
    let vivo = true;
    apiMaterialCorreoCronograma()
      .then((c) => { if (vivo) { setCronograma(c); setErrorDelCalendario(""); } })
      .catch((e: unknown) => { if (vivo) setErrorDelCalendario(e instanceof Error && e.message ? e.message : "No se pudo leer el calendario."); });
    return () => { vivo = false; };
  }, []);

  // El estado se vuelve a leer cuando los envíos quedan guardados: un recordatorio nuevo recibe ahí su id y su revisión.
  const [ruta, setRuta] = useState<EstadoDeLaRuta | null>(null);
  const [errorDeLaRuta, setErrorDeLaRuta] = useState("");
  const leerRuta = useCallback(async () => {
    try {
      setRuta(await apiEstadoDeLaRuta(campaignId));
      setErrorDeLaRuta("");
    } catch (e) {
      setErrorDeLaRuta(e instanceof Error && e.message ? e.message : "No se pudo leer el estado de los envíos.");
    }
  }, [campaignId]);
  const guardada = cargado ? huellaDeEnvios(st.enviosGuardados) : "";
  useEffect(() => { void leerRuta(); }, [leerRuta, guardada]);

  const listo = cargado && (ruta !== null || errorDeLaRuta !== "") && (cronograma !== null || errorDelCalendario !== "");
  useEffect(() => { onListo?.(listo); }, [listo, onListo]);
  useEffect(() => () => onListo?.(false), [onListo]);

  const envios = useMemo(() => (cargado ? st.envios : []), [cargado, st.envios]);
  const filas = useMemo(() => enviosDeLaVista(envios, ruta), [envios, ruta]);
  const salidas = useMemo(() => salidasDe(ruta, enviados), [ruta, enviados]);
  const lecturas = useMemo(() => {
    const m = new Map<string, LecturaDelEnvio>();
    if (!ruta) return m;
    const ahora = new Date();
    const conocidos = new Set(ruta.envios.map((s) => s.send_id));
    for (const s of filas) {
      if (conocidos.has(s.send_id)) m.set(s.send_id, leerEnvio(ruta, s, { hoy, ahora, exportadoEn: exportados[s.send_id] ?? null, enviadoEn: enviados[s.send_id] ?? null }));
    }
    return m;
  }, [ruta, filas, hoy, exportados, enviados]);
  const delCalendario = useMemo(
    () => (cronograma && cargado ? conEnviosDelEditor(cronograma, campaignId, envios, st.plataforma, salidas) : cronograma),
    [cronograma, cargado, campaignId, envios, st.plataforma, salidas],
  );
  const eventos = cronograma?.calendario_academico.eventos ?? [];

  if (!cargado) {
    return st.carga === "error"
      ? <Alert kind="error">{st.errorCarga || "No se pudieron leer los envíos."}</Alert>
      : <p className="rec-calenv-nota" role="status">Leyendo los envíos</p>;
  }

  const activo = envioElegido(st);
  const cambiar = (mensaje: string, siguiente: MailSend[]) => {
    const antes = useCorreosStore.getState().envios;
    st.editarEnvios(() => siguiente);
    avisarConDeshacer(mensaje, async () => { useCorreosStore.getState().editarEnvios(() => antes); });
  };
  const agregar = () => {
    const out = agregarRecordatorio(envios, st.borrador ? asuntoDelEnvio(envios[0], st.borrador) : null, st.plataforma);
    if (!out.sendId) return;
    st.editarEnvios(() => out.envios);
    st.setEnvio(out.sendId);
  };

  return (
    <>
      {st.aviso?.tono === "error" ? <Alert kind="error">{st.aviso.texto}</Alert> : null}
      {errorDeLaRuta ? <Alert kind="warn">No se pudo leer el estado de los envíos: {errorDeLaRuta}</Alert> : null}
      <div className="rec-envcam" data-qa-geometry-group="material-campo/correo/preparacion/envios/paneles" data-qa-geometry-contract="intrinsic">
        <TablaDeEnvios
          estado={ruta}
          filas={filas}
          lecturas={lecturas}
          salidas={salidas}
          hoy={hoy}
          hrefs={hrefs}
          elegido={activo.send_id}
          onElegir={st.setEnvio}
          onAgregar={agregar}
          onPlan={plan.abrir}
          onReleer={() => { void leerRuta(); }}
        />
        <DetalleDeEnvio
          envio={activo}
          envios={envios}
          plantilla={st.borrador!}
          plataforma={st.plataforma}
          lectura={lecturas.get(activo.send_id) ?? null}
          salida={salidas.get(activo.send_id) ?? null}
          eventos={eventos}
          hrefEditor={hrefs.editor}
          onEditar={(cambio) => st.editarEnvios((lista) => editarEnvio(lista, activo.send_id, cambio))}
          onQuitar={() => cambiar(`${activo.label} quitado`, quitarEnvio(envios, activo.send_id))}
        />
        <CalendarioDeEnvios
          campaignId={campaignId}
          cronograma={delCalendario}
          error={errorDelCalendario}
          lecturas={lecturas}
          hoy={hoy}
          elegido={activo.send_id}
          onElegir={st.setEnvio}
        />
      </div>
      <DialogoPlanDeEnvios
        envios={envios}
        salidas={salidas}
        eventos={eventos}
        hoy={hoy}
        asunto={st.borrador ? asuntoDelEnvio(envios[0], st.borrador) : null}
        plataforma={st.plataforma}
        onAplicar={(siguiente) => { cambiar("Plan de envíos aplicado", siguiente); plan.cerrar(); }}
      />
    </>
  );
}

