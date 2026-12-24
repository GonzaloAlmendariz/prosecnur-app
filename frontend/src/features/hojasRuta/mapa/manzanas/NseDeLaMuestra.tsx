import { useEffect, useState } from "react";
import { getNseDeLaMuestra, type NseDeLaMuestra as DatosNse } from "../../../../api/hojasRutaNse";
import { formatoDecimal } from "../../../../lib/formatoNumero";
import { NSE } from "../territorio/TerritorioGraficos";
import { useAbrirAjustes } from "../ajustes/useAjustesDiseno";
import "./nseDeLaMuestra.css";

/**
 * NSE de las titulares frente a lo que el diseño espera (decisión de Gonzalo, 2026-12-24). Lo calcula el motor con el
 * marco elegible de la muestra y las titulares de cada distrito; antes se comparaba con todas las viviendas de los mapas
 * ya cargados y avisaba en 7 de cada 10 selecciones correctas. Un nivel fuera del rango remite al marco, no a la semilla:
 * repetir la selección hasta que se parezca deja de ser una selección aleatoria.
 */
const pct = (v: number) => `${formatoDecimal(v * 100, 1)} %`;
const TOKEN = new Map(NSE.map(([n, , t]) => [n, t]));
const lista = (xs: string[]) => new Intl.ListFormat("es", { type: "conjunction" }).format(xs);

export function notaNse(d: DatosNse): string {
  if (!d.concluye) return `Falta el NSE del ${pct(d.sinDato)} de lo que podía salir seleccionado. No alcanza para comparar.`;
  const fuera = d.niveles.filter((n) => n.fuera).map((n) => n.nivel);
  if (!fuera.length) return "";
  return `${lista(fuera)} ${fuera.length === 1 ? "queda" : "quedan"} fuera del rango habitual. Revisa los distritos y el marco elegible.`;
}

export function CuadroNse({ datos, onVerMarco }: { datos: DatosNse; onVerMarco?: () => void }) {
  const tope = Math.max(0.05, ...datos.niveles.flatMap((n) => [n.hasta, n.muestra, n.esperado])) * 1.06;
  const x = (v: number) => `${(100 * v) / tope}%`;
  const nota = notaNse(datos);
  const fuera = datos.concluye && datos.niveles.some((n) => n.fuera);
  const { titulares: t, distritos: d, titularesSinDato: s } = datos;
  return (
    <section className="hr-graf hr-nse" aria-label="NSE de la muestra">
      <h3 className="hr-graf-titulo">NSE de la muestra</h3>
      <p className="hr-graf-nota">
        {t} UMP {t === 1 ? "titular" : "titulares"} en {d} {d === 1 ? "distrito" : "distritos"}{s ? `, ${s} sin NSE` : ""}
      </p>
      <table>
        <thead><tr><th scope="col">NSE</th><th scope="col">Muestra</th><th scope="col">Esperado</th><th scope="col">Rango habitual</th></tr></thead>
        <tbody>
          {datos.niveles.map((n) => (
            <tr key={n.codigo} data-fuera={n.fuera || undefined}>
              <th scope="row">{n.nivel}</th>
              <td>{pct(n.muestra)}</td>
              <td>{pct(n.esperado)}</td>
              <td title={`${pct(n.desde)} a ${pct(n.hasta)}`}>
                <span className="hr-nse-eje" role="img" aria-label={`Entre ${pct(n.desde)} y ${pct(n.hasta)}`}>
                  <i className="hr-nse-rango" style={{ left: x(n.desde), width: x(Math.max(0, n.hasta - n.desde)) }} />
                  <i className="hr-nse-esperado" style={{ left: x(n.esperado) }} />
                  <i className="hr-nse-punto" style={{ left: x(n.muestra), background: `var(${TOKEN.get(n.codigo) ?? "--pulso-module-routes"})` }} />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="hr-nse-leyenda" aria-hidden="true">
        <li><i className="hr-nse-punto" />Muestra</li>
        <li><i className="hr-nse-esperado" />Esperado por el diseño</li>
        <li><i className="hr-nse-rango" />95 de cada 100 selecciones</li>
      </ul>
      {nota ? <p className={fuera ? "hr-mapa-aviso" : "hr-graf-nota"}>{nota}</p> : null}
      {fuera && onVerMarco ? <button type="button" className="hr-sorteo-v1-ir" onClick={onVerMarco}>Ver el marco elegible</button> : null}
    </section>
  );
}

/** Pide el NSE de la muestra vigente. `muestra` es la muestra guardada: una selección nueva vuelve a pedirlo. */
export function NseDeLaMuestra({ muestra }: { muestra: object | null }) {
  const { abrir } = useAbrirAjustes();
  const [datos, setDatos] = useState<{ de: object; valor: DatosNse | null } | null>(null);
  useEffect(() => {
    if (!muestra) return undefined;
    const control = new AbortController();
    getNseDeLaMuestra({ signal: control.signal })
      .then((valor) => { if (!control.signal.aborted) setDatos({ de: muestra, valor }); })
      .catch(() => undefined);   // sin este cuadro la muestra se revisa igual
    return () => control.abort();
  }, [muestra]);
  if (!muestra || datos?.de !== muestra || !datos.valor) return null;
  return <CuadroNse datos={datos.valor} onVerMarco={() => abrir("marco")} />;
}
