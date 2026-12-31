// Control › Correo: la invitación y cada recordatorio de un público, con lo que aportó cada uno. Arriba, la base
// alcanzable partida por envío (respuestas atribuidas a cada uno y el resto sin respuesta); abajo, una fila por
// envío con cuántos lo recibieron, abrieron, hicieron clic y respondieron. Modelo: rendimientoPorEnvioModelo.ts.

import type { CSSProperties } from "react";

import type { MonitoreoMailchimpPublico } from "../../../../../../api/monitoreoMailchimp";
import { fechaCorta } from "../../avanceCorreoMatriz";
import type { TramoDeEnvio } from "../../avanceCorreoEmbudoModelo";
import { cifra, porcentaje } from "../../avanceCorreoModelo";
import { aperturaAutomatica } from "./correoModelo";
import "../../../../../../app/tokens-datos.css";
import { rendimientoPorEnvio, type FilaDeEnvio, type TramoDeAporte } from "./rendimientoPorEnvioModelo";

const ancho = (valor: number | null, base: number | null) => (valor != null && base ? Math.max(0, Math.min(100, (valor / base) * 100)) : 0);

function claseDeAporte(t: TramoDeAporte) {
  if (t.tipo === "envio") return `is-envio-${t.tono}`;
  if (t.tipo === "otro_canal") return "is-otro-canal";
  return t.tipo === "sin_envio" ? "is-sin-envio" : "is-sin-respuesta";
}

function Celda({ valor, base, escala, aviso }: { valor: number | null; base: number | null; escala: number | null; aviso?: string }) {
  return (
    <td className={`acr-re-celda${aviso ? " is-dudoso" : ""}`} title={aviso}>
      <span className="acr-re-cifra">
        <b className="acr-av-num">{cifra(valor)}</b>
        {base != null && valor != null && base > 0 ? <small className="acr-av-num">{`(${porcentaje(valor / base)})`}</small> : null}
      </span>
      <span className="acr-re-pista" aria-hidden="true"><i style={{ width: `${ancho(valor, escala)}%` }} /></span>
    </td>
  );
}

// Un sobre por envío, con el tono del envío en la secuencia de datos. Al montar la vista sale, llega y se abre
// (rendimientoPorEnvio.css); con prefers-reduced-motion queda quieto y abierto.
function Sobre({ tono }: { tono: number }) {
  return (
    <svg className={`acr-re-sobre is-envio-${tono}`} viewBox="0 0 22 16" aria-hidden="true" focusable="false">
      <rect className="acr-re-sobre-cuerpo" x="1" y="3" width="20" height="12" rx="2" />
      <path className="acr-re-sobre-pliegue" d="M1.8 14.2 8.6 8.6M20.2 14.2 13.4 8.6" />
      <path className="acr-re-sobre-solapa" d="M1.4 3.2 11 10.4 20.6 3.2Z" />
    </svg>
  );
}

function FilaDelEnvio({ fila, maxRecibieron, indice }: { fila: FilaDeEnvio; maxRecibieron: number | null; indice: number }) {
  const extras = [
    fila.grupos.length > 1 ? `grupos ${fila.grupos.join(" y ")}` : fila.grupos.length ? `grupo ${fila.grupos[0]}` : "",
    fila.rebotes ? `${cifra(fila.rebotes)} ${fila.rebotes === 1 ? "rebote" : "rebotes"}` : "",
    fila.bajas ? `${cifra(fila.bajas)} ${fila.bajas === 1 ? "baja" : "bajas"}` : "",
    fila.quejas ? `${cifra(fila.quejas)} ${fila.quejas === 1 ? "queja" : "quejas"}` : "",
  ].filter(Boolean);
  const automatica = aperturaAutomatica(fila.abrieron, fila.recibieron)
    ? "Casi todos figuran como abiertos: los filtros del correo institucional abren cada mensaje al recibirlo. El clic es la primera señal de lectura."
    : undefined;
  return (
    <tr className="acr-re-fila" style={{ "--acr-re-i": indice } as CSSProperties}>
      <th scope="row">
        <div className="acr-re-envio-celda">
          <Sobre tono={Math.min(fila.posicion - 1, 4)} />
          <span className="acr-re-envio">
            <strong>{fila.rotulo}</strong>
            <small>{[fila.fecha ? fechaCorta(fila.fecha) : "", ...extras].filter(Boolean).join(", ")}</small>
          </span>
        </div>
      </th>
      <Celda valor={fila.recibieron} base={null} escala={maxRecibieron} />
      <Celda valor={fila.abrieron} base={fila.recibieron} escala={fila.recibieron} aviso={automatica} />
      <Celda valor={fila.clic} base={fila.recibieron} escala={fila.recibieron} />
      <Celda valor={fila.respondieron} base={fila.recibieron} escala={fila.recibieron} />
    </tr>
  );
}

export function RendimientoPorEnvio({ tramos, publico }: { tramos: readonly TramoDeEnvio[]; publico: MonitoreoMailchimpPublico }) {
  const r = rendimientoPorEnvio(tramos, publico);
  const maxRecibieron = Math.max(0, ...r.filas.map((f) => f.recibieron ?? 0)) || null;
  const conApple = r.filas.some((f) => f.aperturasConApple);
  return (
    <div className="acr-re">
      {r.base != null ? (
        <figure className="acr-re-aporte">
          <figcaption>
            {`Aporte de cada envío a la base alcanzable de ${cifra(r.base)}`}
            {r.deRecordatorios && r.deRecordatorios.respuestas > 0
              ? <span className="acr-av-tenue">{`. Los recordatorios sumaron ${cifra(r.deRecordatorios.respuestas)} ${r.deRecordatorios.respuestas === 1 ? "respuesta" : "respuestas"}${r.deRecordatorios.parte != null ? ` (${porcentaje(r.deRecordatorios.parte)} de las atribuidas)` : ""}.`}</span>
              : null}
          </figcaption>
          <div className="acr-re-barra" role="img" aria-label={r.aportes.map((t) => `${t.rotulo}: ${cifra(t.valor)} (${porcentaje(t.proporcion)})`).join("; ")}>
            {r.aportes.map((t) => (
              <i key={t.clave} className={claseDeAporte(t)} style={{ width: `${t.proporcion * 100}%` }} title={`${t.rotulo}: ${cifra(t.valor)} (${porcentaje(t.proporcion)})`} />
            ))}
          </div>
          <ul className="acr-re-leyenda">
            {r.aportes.map((t) => (
              <li key={t.clave}>
                <i className={claseDeAporte(t)} aria-hidden="true" />
                <span>{t.rotulo}</span>
                <b className="acr-av-num">{cifra(t.valor)}</b>
                <small className="acr-av-num">{`(${porcentaje(t.proporcion)})`}</small>
              </li>
            ))}
          </ul>
        </figure>
      ) : null}
      <table className="acr-pub-tabla acr-re-tabla">
        <thead>
          <tr>
            <th scope="col">Envío</th>
            <th scope="col">Recibieron</th>
            <th scope="col" title={conApple ? "Incluye las aperturas automáticas de Apple" : "Sin las aperturas automáticas de Apple"}>{conApple ? "Abrieron (con Apple)" : "Abrieron"}</th>
            <th scope="col">Clic en la encuesta</th>
            <th scope="col" title="Respuestas atribuidas a este envío: donde hizo clic o, sin clic, el último envío antes de responder">Respondieron</th>
          </tr>
        </thead>
        <tbody>
          {r.filas.map((f, i) => <FilaDelEnvio key={f.clave} fila={f} maxRecibieron={maxRecibieron} indice={i} />)}
        </tbody>
      </table>
    </div>
  );
}
