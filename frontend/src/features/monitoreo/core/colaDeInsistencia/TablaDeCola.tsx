import type { NotaDeBaja } from "../bajasDelCorreo";
import type { CasoDeCola } from "../colaDeInsistenciaModel";
import { diasDesde, fechaDeCola, siglaDeCuota } from "../colaDeInsistenciaModel";
import { faltaEnLaCuota, type AgendaDeRellamadas, type FaltantePorCuota } from "../rellamadas/agenda";
import { ETIQUETA_DE_FRANJA } from "../rellamadas/momentoDeRellamada";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { alClicDeFilaQueReenvia } from "../../../../components/filaQueReenvia";
import { Fecha } from "../../../../components/Fecha";

export type ColumnasDeCola = {
  /** Rótulo de la columna de cuota que declara el estudio (Sede, Actor…). */
  categoria: string;
  /** Teléfono en uso y teléfonos del caso, si la hoja los trae. */
  telefono: boolean;
  /** Nombre de la plataforma si se conoce; sin él, "Plataforma": el dato puede venir de Kobo o de SurveyMonkey. */
  plataforma?: string;
};

export function telefonoDelCaso(caso: CasoDeCola): string {
  if (caso.ordenTelefono == null) return "";
  return caso.numTelefonos != null
    ? `${formatoConteo(caso.ordenTelefono)} de ${formatoConteo(caso.numTelefonos)}`
    : formatoConteo(caso.ordenTelefono);
}

/**
 * La columna del código mide lo que el código más largo: 92 px alcanzaban
 * para «PDM1698», pero un proGres («CGU268000420», RMS) se cortaba por la
 * izquierda y se montaba sobre los intentos.
 */
export function anchoDeColumnaDeCodigo(casos: readonly Pick<CasoDeCola, "codigo">[]) {
  const largo = Math.max(0, ...casos.map((caso) => caso.codigo.length));
  // El código va en negrita y con espaciado: 1.15 ch por carácter.
  const ancho = Math.round(largo * 1.15 * 10) / 10;
  return `max(92px, calc(${ancho}ch + 40px))`;
}

function tonoDeResultado(status: string) {
  const clave = status.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (clave.includes("despues") || clave.includes("whatsapp")) return "is-cita";
  if (clave.includes("contesta") || clave.includes("apagado") || clave.includes("colg")) return "is-reintento";
  return "";
}

/**
 * La cola caso por caso: intentos, último resultado y observación juntos, que
 * es lo que el supervisor mira para decidir si se sigue insistiendo.
 */
export function TablaDeCola({
  casos,
  conBaja,
  columnas,
  agenda,
  faltantes,
  elegido,
  onElegir,
  vacia = "Ningún caso de la cola cumple los filtros.",
}: {
  casos: readonly CasoDeCola[];
  /** Si la persona del caso se dio de baja del correo. */
  conBaja: NotaDeBaja;
  columnas: ColumnasDeCola;
  /** El momento de rellamada de cada caso que lo pide. */
  agenda: AgendaDeRellamadas;
  /** Lo que falta en cada cuota; solo con una franja elegida, que se ordena por eso. */
  faltantes?: FaltantePorCuota;
  elegido: string | null;
  onElegir: (codigo: string) => void;
  /** Qué decir sin filas: no es lo mismo una cola vacía que filtros sin resultado. */
  vacia?: string;
}) {
  const maximo = Math.max(1, ...casos.map((caso) => caso.intentos ?? 0));
  const anchoDelCodigo = anchoDeColumnaDeCodigo(casos);
  return (
    <div className="mon-cola-tabla-marco" data-scroll-reset="">
      <table className={faltantes ? "mon-cola-tabla is-agenda" : "mon-cola-tabla"}>
        <thead>
          <tr>
            <th scope="col" style={{ width: anchoDelCodigo }}>Código</th>
            <th scope="col">Intentos</th>
            <th scope="col">Último resultado</th>
            <th scope="col">Observación de la hoja</th>
            <th scope="col">{columnas.telefono ? "Teléfono" : columnas.categoria}</th>
            <th scope="col">Fecha</th>
            <th scope="col">{columnas.plataforma ?? "Plataforma"}</th>
          </tr>
        </thead>
        <tbody data-filas-reenvian="" data-clic-delegado="la fila entera reenvía al botón de su primera celda; el teclado entra por ese botón" onClick={alClicDeFilaQueReenvia}>
          {casos.map((caso) => {
            const activo = caso.codigo === elegido;
            const franja = agenda.get(caso.codigo)?.franja ?? "sin";
            const falta = faltantes ? faltaEnLaCuota(caso, faltantes) : null;
            return (
              <tr key={caso.codigo} className={activo ? "is-activo" : undefined} aria-current={activo ? "true" : undefined}>
                <th scope="row">
                  <button type="button" onClick={() => onElegir(caso.codigo)} aria-label={`Ver la ficha de ${caso.codigo}`}>
                    {caso.codigo}
                  </button>
                </th>
                <td className="mon-cola-intentos">
                  <b>{caso.intentos == null ? "—" : formatoConteo(caso.intentos)}</b>
                  <i aria-hidden="true" style={{ width: `${((caso.intentos ?? 0) / maximo) * 100}%` }} />
                </td>
                <td title={caso.status || undefined}>
                  <span className={`mon-cola-resultado ${tonoDeResultado(caso.status)}`}>{caso.status || "—"}</span>
                </td>
                <td title={caso.observacion || undefined}>
                  {conBaja(caso.codigo) ? <span className="mon-cola-baja">{conBaja(caso.codigo)}</span> : null}
                  {caso.observacion || !conBaja(caso.codigo) ? <span className={caso.observacion ? "mon-cola-observacion" : "mon-cola-observacion is-vacia"}>
                    {caso.observacion || "Sin observación"}
                  </span> : null}
                  {franja !== "sin" && !faltantes ? <small className="mon-cola-franja">{ETIQUETA_DE_FRANJA[franja]}</small> : null}
                </td>
                <td>
                  {columnas.telefono ? telefonoDelCaso(caso) || "—" : caso.cuota ? (
                    <span className="mon-cola-cuota" title={caso.cuota}>{siglaDeCuota(caso.cuota) ?? caso.cuota}</span>
                  ) : "—"}
                  {falta != null ? <small className="mon-cola-falta">{`${falta === 1 ? "falta" : "faltan"} ${formatoConteo(falta)}`}</small> : null}
                </td>
                {/* N46: la fecha en una línea ("09/11, hace 7 días") y la plataforma solo marca la excepción. */}
                <td className="mon-cola-fecha">
                  <span><Fecha valor={caso.fecha}>{fechaDeCola(caso.fecha) || "Sin fecha"}</Fecha></span>
                  {diasDesde(caso.diasSinRegistro) ? <small>{`, ${diasDesde(caso.diasSinRegistro)}`}</small> : null}
                </td>
                <td>
                  {caso.efectivaKobo ? (
                    <span className="mon-cola-kobo is-efectiva">Efectiva</span>
                  ) : (
                    <span className="mon-cola-kobo-vacia" title="Sin efectiva en la plataforma">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!casos.length ? <p className="mon-cola-vacia">{vacia}</p> : null}
    </div>
  );
}
