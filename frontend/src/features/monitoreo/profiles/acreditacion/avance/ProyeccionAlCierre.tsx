import { EstadoChip } from "../../../../../components/EstadoChip";
import { fechaCorta } from "../../../../../lib/formatoFecha";
import { formatoDecimal } from "../../../../../lib/formatoNumero";
import { fmt } from "../formato";
import { sumarDias } from "./graficosDeAvance";
import { DIAS_PROYECCION_LEJANA } from "./avanceModelo";
import { escalaDeDias, type ProyeccionAlCierre as Lectura, type ProyeccionDePublico } from "./proyeccionAlCierreModelo";
import "./proyeccionAlCierre.css";

const dias = (cantidad: number) => `${fmt(cantidad)} ${cantidad === 1 ? "día" : "días"}`;
const porDia = (valor: number) => formatoDecimal(valor, 1);

function titular({ noLlegan, publicos, cierre }: Lectura) {
  const conjunto = `${fmt(publicos.length)} ${publicos.length === 1 ? "público" : "públicos"} con meta`;
  if (!noLlegan) return { label: "Todos llegan a la meta", tone: "success" as const, detail: conjunto };
  return {
    label: `${fmt(noLlegan)} de ${fmt(publicos.length)} no ${noLlegan === 1 ? "llega" : "llegan"} al ${fechaCorta(cierre)}`,
    tone: "warn" as const,
    detail: conjunto,
  };
}

/** Cuándo llegaría y a cuánto queda del cierre: la fecha primero, que es lo que se compara. */
function Llegada({ item, lectura }: { item: ProyeccionDePublico; lectura: Lectura }) {
  if (item.llegada === "cumplida") return <><b>Meta cumplida</b><small>No falta ninguna</small></>;
  if (item.dias == null) return <><b>Sin fecha estimada</b><small>{`Sin efectivas en ${dias(lectura.diasDelRitmo)}`}</small></>;
  if (item.dias > DIAS_PROYECCION_LEJANA) return <><b>Más de 3 meses</b><small>{`Cierre el ${fechaCorta(lectura.cierre)}`}</small></>;
  const pasada = item.dias - lectura.restantes;
  return (
    <>
      <b>{fechaCorta(sumarDias(lectura.corte, item.dias))}</b>
      <small>{pasada > 0 ? `${dias(pasada)} después del cierre` : pasada === 0 ? "El día del cierre" : `${dias(-pasada)} antes del cierre`}</small>
    </>
  );
}

/**
 * Avance › Por público: la fecha en que cada público llegaría a su meta frente
 * al cierre previsto. Una sola línea de cierre cruza todas las barras, así que
 * quien la pasa se ve sin leer ninguna cifra.
 */
export function ProyeccionAlCierre({ lectura, onElegir }: { lectura: Lectura; onElegir: (publico: string) => void }) {
  const escala = escalaDeDias(lectura);
  const cierreEn = (lectura.restantes / escala) * 100;
  const resumen = titular(lectura);
  return (
    <section className="acr-av-panel acr-alc-panel" aria-label="Proyección al cierre">
      <header className="acr-av-panel-cabecera">
        <h3>
          Proyección al cierre
          <span className="acr-av-tenue">{`Ritmo de los últimos ${dias(lectura.diasDelRitmo)}, corte del ${fechaCorta(lectura.corte)}`}</span>
        </h3>
        <EstadoChip {...resumen} />
      </header>
      <div className="acr-alc-cuerpo">
        <div className="acr-alc-fila acr-alc-encabezado" aria-hidden="true">
          <span>Público</span>
          <span className="is-num">Faltan</span>
          <span className="is-num">Ritmo por día</span>
          <span className="is-num">Ritmo necesario</span>
          <span className="acr-alc-eje">
            <span className={`acr-alc-cierre-rotulo${cierreEn > 50 ? " is-izquierda" : ""}`} style={cierreEn > 50 ? { right: `${100 - cierreEn}%` } : { left: `${cierreEn}%` }}>
              {lectura.restantes > 0 ? `Cierre ${fechaCorta(lectura.cierre)}, ${lectura.restantes === 1 ? "queda" : "quedan"} ${dias(lectura.restantes)}` : `Cierre ${fechaCorta(lectura.cierre)}`}
            </span>
          </span>
          <span>Llegada a la meta</span>
        </div>
        <ul className="acr-alc-lista">
          {lectura.publicos.map((item) => {
            const largo = item.dias == null ? 100 : Math.min(100, (item.dias / escala) * 100);
            return (
              <li key={item.publico} className={`acr-alc-fila is-${item.llegada}`}>
                <button type="button" className="acr-pub-nombre" onClick={() => onElegir(item.publico)}>{item.publico}</button>
                <b className="is-num acr-av-num" aria-label={`Faltan ${fmt(item.faltan)}`}>{fmt(item.faltan)}</b>
                <span className="is-num acr-av-num" aria-label={`${porDia(item.ritmo)} por día`}>{porDia(item.ritmo)}</span>
                <span className="is-num acr-av-num" aria-label={item.faltan === 0 || item.necesario == null ? "Sin ritmo necesario" : `${porDia(item.necesario)} necesarias por día`}>{item.faltan === 0 || item.necesario == null ? null : porDia(item.necesario)}</span>
                <span className="acr-alc-eje" aria-hidden="true">
                  {item.llegada === "cumplida" ? null : <i style={{ width: `${largo}%` }} />}
                  <span className="acr-alc-cierre" style={{ left: `${cierreEn}%` }} />
                </span>
                <span className="acr-alc-llegada"><Llegada item={item} lectura={lectura} /></span>
              </li>
            );
          })}
        </ul>
        {lectura.sinMeta > 0 ? (
          <p className="acr-alc-nota">{lectura.sinMeta === 1 ? "1 público sin meta no entra en la proyección." : `${fmt(lectura.sinMeta)} públicos sin meta no entran en la proyección.`}</p>
        ) : null}
      </div>
    </section>
  );
}
