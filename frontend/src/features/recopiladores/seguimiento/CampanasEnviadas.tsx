// Flujo de respuesta > Campañas enviadas: el catálogo de Mailchimp (más reciente
// primero) con lo leído de cada envío, y "Leer envíos y completas", que trae
// destinatarios, clics y completas de las campañas que usa la medición (job).
// Cada fila se elige con su Switch para armar series.
//
// Contrato de Superficie: `.../flujo/campanas` (intrinsic). La tabla muestra las
// diez más recientes y "Ver todas" despliega el resto (divulgación progresiva:
// el marco no depende de cuántas campañas haya, C2).

import { useState } from "react";

import { apiLeerMedicion, normalizeResultadoDeLectura, type CampanaCatalogo, type ResultadoDeLectura } from "../../../api/mailMedicion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo } from "../../../lib/formatoNumero";
import { Inbox, Loader2, Mail, RefreshCw } from "../../../vendor/lucide-react";
import { MailchimpAvance } from "../correos/MailchimpAvance";
import { esperarTrabajo } from "../correos/mailchimpTrabajo";
import { IrA, LLEGADA_A_LA_AUDIENCIA, hrefDeAudiencia } from "./enlacesDeSeguimiento";
import { faltaParaLeer, lineaDeLectura } from "./modeloMedicion";
import { fechaHoraLegible } from "./modeloSeguimiento";
import { Resultado, useConexiones } from "./piezas";
import { useSeguimientoStore } from "./store";
import { useMedicionStore } from "./storeMedicion";
import { useOperacion } from "./useOperacion";

export const CAMPANAS_A_LA_VISTA = 10;

const plural = (n: number, a: string, b: string) => (n === 1 ? a : b);

export function CampanasEnviadas() {
  const estado = useMedicionStore((s) => s.estado);
  const elegidas = useMedicionStore((s) => s.elegidas);
  const audiencia = useSeguimientoStore((s) => s.estado?.config.list_id ?? "");
  // La audiencia se elige en Entrega > Audiencia de una campaña de correo (decisión de Gonzalo, 2026-12-08).
  const primeraCampana = useSeguimientoStore((s) => s.estado?.campanas[0]?.campaign_id ?? "");
  const conexiones = useConexiones();
  const op = useOperacion<ResultadoDeLectura>();
  const [todas, setTodas] = useState(false);
  if (!estado) return null;

  const falta = faltaParaLeer(audiencia, conexiones.mailchimp || !conexiones.leidas);
  const catalogo = estado.catalogo;
  const visibles = todas ? catalogo : catalogo.slice(0, CAMPANAS_A_LA_VISTA);
  const elegidasSet = new Set(elegidas);

  const leer = () => op.correr(async (onAvance) => {
    const { job_id } = await apiLeerMedicion();
    const r = normalizeResultadoDeLectura(await esperarTrabajo(job_id, onAvance));
    const st = useMedicionStore.getState();
    await st.cargar({ silencioso: true });
    void st.cargarResultados();
    return r;
  }, "No se pudieron leer los envíos.");

  const columnas: PulsoTableColumna<CampanaCatalogo>[] = [
    {
      // 850 px declarados: la tabla entra entera en 1024 px, sin esconder columnas.
      id: "elegida", encabezado: "Elegida", ancho: 80,
      celda: (c) => (
        <PulsoSwitch
          size="sm"
          ariaLabel={`Elegir ${c.titulo}`}
          checked={elegidasSet.has(c.id)}
          onCheckedChange={(v) => useMedicionStore.getState().alternarElegida(c.id, v)}
        />
      ),
    },
    {
      id: "fecha", encabezado: "Envío", ancho: 190,
      celda: (c) => <span className="rec-med-celda-doble">{c.fecha || fechaHoraLegible(c.enviado)}{c.hora ? <small>{c.hora}</small> : null}</span>,
      valor: (c) => c.enviado,
    },
    { id: "titulo", encabezado: "Título", ancho: 260, celda: (c) => c.titulo, valor: (c) => c.titulo },
    { id: "enviados", encabezado: "Enviados", ancho: 90, tipo: "cifra", celda: (c) => formatoConteo(c.enviados), valor: (c) => c.enviados },
    {
      id: "destinatarios", encabezado: "Destinatarios leídos", ancho: 150, tipo: "cifra",
      celda: (c) => (c.leida ? formatoConteo(c.destinatarios) : <span className="rec-seg-nota">Sin leer</span>), valor: (c) => (c.leida ? c.destinatarios : null),
    },
    { id: "clics", encabezado: "Clics", ancho: 80, tipo: "cifra", celda: (c) => (c.leida ? formatoConteo(c.clics) : ""), valor: (c) => (c.leida ? c.clics : null) },
  ];

  return (
    <section className="rec-seg-tarjeta" aria-labelledby="rec-med-campanas" data-qa-geometry-group="material-campo/correo/seguimiento/flujo/campanas" data-qa-geometry-contract="intrinsic">
      <header className="rec-seg-cabeza">
        <h3 id="rec-med-campanas" className="rec-seg-titulo"><Mail size={16} aria-hidden /> Campañas enviadas</h3>
        <span className="rec-seg-acciones">
          {catalogo.length ? (
            <>
              <PulsoButton variant="ghost" size="sm" onClick={() => useMedicionStore.getState().setElegidas(catalogo.map((c) => c.id))}>Elegir todas</PulsoButton>
              <PulsoButton variant="ghost" size="sm" disabled={!elegidas.length} onClick={() => useMedicionStore.getState().setElegidas([])}>Ninguna</PulsoButton>
            </>
          ) : null}
          <PulsoButton variant="primary" size="sm" disabled={Boolean(falta) || op.corriendo} title={falta || undefined} onClick={() => void leer()}>
            {op.corriendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <RefreshCw size={14} aria-hidden />} Leer envíos y completas
          </PulsoButton>
        </span>
      </header>
      <p className="rec-seg-nota">{lineaDeLectura(estado, fechaHoraLegible)}</p>
      {op.corriendo ? <MailchimpAvance avance={op.avance} rotulo="Leyendo envíos y completas" /> : null}
      {op.error ? <p className="rec-seg-error" role="alert">{op.error}</p> : null}
      {op.resultado ? (
        <Resultado
          titulo={`${formatoConteo(op.resultado.catalogo)} ${plural(op.resultado.catalogo, "campaña en el catálogo", "campañas en el catálogo")}.`}
          lineas={[
            { texto: `${formatoConteo(op.resultado.campanas)} ${plural(op.resultado.campanas, "campaña leída", "campañas leídas")} con sus destinatarios y clics.` },
            { texto: `${formatoConteo(op.resultado.completas)} ${plural(op.resultado.completas, "encuesta completa", "encuestas completas")}.` },
          ]}
        />
      ) : null}

      {!audiencia ? (
        <div className="rec-seg-vacio-caja" data-qa-geometry-capacity="owned">
          <EstadoVacio
            icono={<Inbox size={18} />}
            titulo="Falta la audiencia de Mailchimp"
            descripcion="Se elige en Salida a campo, Envío por Mailchimp, paso Audiencia."
            accion={primeraCampana ? <IrA href={hrefDeAudiencia(primeraCampana)} llegada={LLEGADA_A_LA_AUDIENCIA}>Elegir en Salida a campo</IrA> : undefined}
          />
        </div>
      ) : !catalogo.length ? (
        <div className="rec-seg-vacio-caja" data-qa-geometry-capacity="owned">
          <EstadoVacio
            icono={<Inbox size={18} />}
            titulo="Todavía no se leen las campañas"
            descripcion='Lee las campañas de Mailchimp con "Leer envíos y completas".'
          />
        </div>
      ) : (
        <>
          <PulsoTable
            ariaLabel="Campañas enviadas"
            columnas={columnas}
            filas={visibles}
            idDeFila={(c) => c.id}
            vacio="Sin campañas enviadas."
          />
          <span className="rec-seg-acciones">
            <span className="rec-seg-nota">
              {formatoConteo(elegidas.length)} {plural(elegidas.length, "elegida", "elegidas")} de {formatoConteo(catalogo.length)}.
            </span>
            {catalogo.length > CAMPANAS_A_LA_VISTA ? (
              <PulsoButton variant="ghost" size="sm" aria-expanded={todas} onClick={() => setTodas(!todas)}>
                {todas ? `Ver las ${formatoConteo(CAMPANAS_A_LA_VISTA)} más recientes` : `Ver todas (${formatoConteo(catalogo.length)})`}
              </PulsoButton>
            ) : null}
          </span>
        </>
      )}
    </section>
  );
}
