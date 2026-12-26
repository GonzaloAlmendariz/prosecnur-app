import { useMemo, useState } from "react";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { rotuloDelSegmento, rotuloEnFrase } from "../segmentoDeCuotas";
import { CalendarClock } from "../../../../../vendor/lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import type { MonitoreoAcreditacionReports, MonitoreoState } from "../../../../../api/client";
import {
  FAMILIAS_DE_LLAMADA,
  estadosDeLaHoja,
  fechaCorta,
  motivoSinSerie,
  formatosDeFecha,
  ejeHastaElCierre,
  metaDeCategoria,
  resumenDeRitmo,
  notaSinCategoria,
  serieDiariaDelCorte,
  serieHoja,
  type FamiliaDeLlamada,
} from "./ritmoModel";
import { metaDelProyecto } from "./metaDelProyecto";
import { origenDeEfectivas } from "./origenDeEfectivas";
import { useVariableDeCuotasElegida } from "./variableElegida";
import { faltanParaLasCuotas, ritmoAlCierre, ventanaDeCampo } from "./ritmoAlCierre";
import { entradaDeCuotasFaltante } from "./entradaDeCuotas";
import type { CuotaDeEntrada } from "./cuotasFaltanteModel";
import { avisosDelNumerador, filasDeBloque } from "../navegacion/bloques";
import { TrazadoDeBarras } from "./TrazadoDeBarras";
import { NotaDelModo } from "../../../core/NotaDelModo";
import { RotuloDePestana, useHayRotulo } from "../navegacion/RotuloDePestana";
import "./trazadoDeBarras.css";
import "../control/controlTelefonico.css";
import "../insumos/insumosTelefonico.css";
import "./ritmoTelefonico.css";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { Fecha } from "../../../../../components/Fecha";

const ETIQUETA_DE_FAMILIA: Record<FamiliaDeLlamada, string> = {
  efectiva: "Efectiva",
  parcial: "Parcial",
  rechazo: "Rechazo",
  reintentable: "Reintentable",
  terminal: "Terminal",
};

/** Cuántas categorías llevan color propio; el resto se suma en «Otras». */
const SERIES = 6;

function n(valor: number) {
  return formatoConteo(valor);
}

function decimal(valor: number) {
  return valor.toLocaleString("es-PE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** El rótulo de la pestaña como primera línea de una tarjeta (sólo si la página lo publica). */
function RotuloDeTarjeta() {
  const hay = useHayRotulo();
  return hay ? <header className="mon-tel-rotulo-de-tarjeta"><RotuloDePestana /></header> : null;
}

/**
 * Avance › Ritmo: las efectivas de Kobo por día y categoría con su acumulado
 * y la meta, los llamados que registra la hoja en el mismo eje de fechas (así
 * se ve el día en que la hoja deja de registrar), el mapa de calor categoría
 * por día y cómo vienen escritas las fechas de la hoja. Sólo lectura.
 */
export function Ritmo({
  reports,
  state,
  tarjetas,
}: {
  reports: MonitoreoAcreditacionReports;
  state: MonitoreoState | null | undefined;
  /**
   * La lectura de cuotas de la página (`phoneQuotaCardsForDashboard`), la misma
   * que recibe Avance › Cuotas: lo que falta sale de su total, no de meta
   * menos efectivas.
   */
  tarjetas?: (reports: MonitoreoAcreditacionReports, elegida?: string | null) => readonly CuotaDeEntrada[];
}) {
  const reglas = state?.config?.operational_model?.state_rules;
  // La misma serie que leen el calendario de Cuotas, la vista del PDF y los chips.
  const { elegida } = useVariableDeCuotasElegida();
  const { segmento, metaUnica, serie: kobo, sinCategoria, fueraDeCuota, sinFecha } = useMemo(() => serieDiariaDelCorte(reports, elegida), [reports, elegida]);
  const notaDeSerie = notaSinCategoria(sinCategoria, rotuloDelSegmento(segmento), fueraDeCuota, sinFecha);
  // Lo que el conteo no suma o no asigna (llaves repetidas, completas sin caso), con la causa que da el motor.
  const avisos = useMemo(() => avisosDelNumerador(reports), [reports]);
  const hoja = useMemo(() => serieHoja(reports, reglas ?? []), [reports, reglas]);
  const fechasDeLaHoja = useMemo(() => formatosDeFecha(reports), [reports]);
  const metaDelEstudio = metaDelProyecto(state);
  const resumen = resumenDeRitmo(kobo, metaDelEstudio);
  // Una cuota a la vez (19 nov 2026): el gráfico de arriba muestra sólo esa categoría, con su meta y lo que
  // necesita por día hasta el cierre. Vacío = todas.
  const [foco, setFoco] = useState("");
  const enFoco = foco && kobo.categorias.some((categoria) => categoria.nombre === foco) ? foco : "";
  const meta = enFoco ? metaDeCategoria(reports, segmento, enFoco) : metaDelEstudio;
  const efectivasDelDia = (iso: string) => (enFoco ? kobo.celdas[enFoco]?.[iso] ?? 0 : kobo.porFecha[iso] ?? 0);
  const totalVisible = enFoco ? kobo.fechas.reduce((suma, iso) => suma + (kobo.celdas[enFoco]?.[iso] ?? 0), 0) : kobo.total;

  const fechasConDatos = useMemo(
    () => [...new Set([...kobo.fechas, ...Object.keys(hoja.totalPorFecha)])].sort(),
    [kobo.fechas, hoja.totalPorFecha],
  );
  const conColor = kobo.categorias.slice(0, SERIES - 1).map((categoria) => categoria.nombre);
  const series = kobo.categorias.length > SERIES
    ? [...conColor, "Otras"]
    : kobo.categorias.map((categoria) => categoria.nombre);
  const seriesVisibles = enFoco ? [enFoco] : series;
  const claseDeSerie = (serie: string) => `is-serie-${Math.max(0, series.indexOf(serie))}`;
  const valorDe = (serie: string, iso: string) => (
    serie === "Otras"
      ? kobo.categorias.slice(SERIES - 1).reduce((suma, categoria) => suma + (kobo.celdas[categoria.nombre]?.[iso] ?? 0), 0)
      : kobo.celdas[serie]?.[iso] ?? 0
  );
  const ultimoKobo = kobo.fechas.at(-1) ?? null;
  const hojaSeDetiene = hoja.ultima && ultimoKobo && hoja.ultima < ultimoKobo ? hoja.ultima : null;
  const maximoCelda = Math.max(1, ...kobo.categorias.flatMap((categoria) => kobo.fechas.map((iso) => kobo.celdas[categoria.nombre]?.[iso] ?? 0)));
  const rotulo = rotuloDelSegmento(segmento);
  // El origen lo publica cada fila de cuota (por actor); la serie lo confirma cuando no trae una sola de Kobo.
  const origenDeCuotas = origenDeEfectivas(filasDeBloque(reports, ["cuotas_variable", "cuotas_telefonicas", "cuotas_por_variable"]));
  const deOrigen = kobo.origen === "hoja" || origenDeCuotas === "hoja" ? "de la hoja" : origenDeCuotas === "mixto" ? "de la plataforma y de la hoja" : "de la plataforma";
  // Un día sin efectivas de Kobo conserva el acumulado del día anterior (RMS
  // ficticio mostraba «—» el 15/10 y el 16/10 entre 1 y 36).
  const acumuladoAl = (iso: string) => {
    const previos = Object.keys(resumen.acumulado).filter((dia) => dia <= iso).sort();
    if (!previos.length) return null;
    if (!enFoco) return resumen.acumulado[previos[previos.length - 1]];
    return previos.reduce((suma, dia) => suma + (kobo.celdas[enFoco]?.[dia] ?? 0), 0);
  };
  const nombreDeSegmento = rotulo ? rotuloEnFrase(rotulo) : "categoría";
  // Lo que falta repartido en los días que quedan hasta el cierre del campo (el mismo cálculo de Avance › Cuotas).
  const ventana = ventanaDeCampo(state?.config?.strategy_phases ?? [], state?.synced_at);
  // El eje va del inicio al cierre del campo, sin saltar días; los días después del corte quedan atenuados.
  const eje = useMemo(() => ejeHastaElCierre(fechasConDatos, ventana), [fechasConDatos, ventana?.inicio, ventana?.cierre, ventana?.corte]);
  const fechas = eje.fechas;
  const esFuturo = (iso: string) => eje.desdeFuturo >= 0 && fechas.indexOf(iso) >= eje.desdeFuturo;
  const bandaFutura = eje.desdeFuturo >= 0 && ventana
    ? { desde: eje.desdeFuturo, rotulo: `${n(ventana.diasRestantes)} ${ventana.diasRestantes === 1 ? "día" : "días"} del corte al cierre`, rotuloCorto: "Por venir" }
    : null;
  // Lo que falta es el total de Avance › Cuotas (suma por cuota, sin compensar).
  const totalDeCuotas = useMemo(
    () => (tarjetas ? entradaDeCuotasFaltante(reports, state, tarjetas(reports, elegida), elegida).modelo.total : null),
    [reports, state, tarjetas, elegida],
  );
  const faltan = enFoco
    ? (meta != null ? Math.max(0, meta - totalVisible) : null)
    : faltanParaLasCuotas({ cuotas: totalDeCuotas, meta, efectivas: kobo.total });
  const alCierre = ritmoAlCierre({ efectivas: totalVisible, faltan, diasConEnvios: resumen.dias, ventana });
  const necesario = alCierre.estado === "alcanza" || alCierre.estado === "no-alcanza" ? alCierre.necesario : null;
  const columnasDelDia = fechas.map((iso) => ({
    fecha: iso,
    apagada: esFuturo(iso),
    total: efectivasDelDia(iso),
    titulo: `${fechaCorta(iso)}: ${n(efectivasDelDia(iso))} efectivas, ${n(acumuladoAl(iso) ?? 0)} acumuladas`,
    segmentos: seriesVisibles.map((serie) => ({ clase: claseDeSerie(serie), valor: valorDe(serie, iso) })),
  }));
  if (!kobo.total && !Object.keys(hoja.totalPorFecha).length) {
    return <RitmoSinSerie reports={reports} sinFecha={sinFecha} meta={metaDelEstudio} />;
  }

  return (
    <div className="mon-cadencia" data-qa-geometry-group="telefonico-avance-ritmo" data-qa-geometry-contract="intrinsic">
      <div className="mon-cadencia-columna">
        <section className="mon-ctl-panel mon-cadencia-grafico" aria-label={metaUnica ? `Efectivas ${deOrigen} por día` : `Efectivas ${deOrigen} por día y ${nombreDeSegmento}`}>
          {/* §2a-bis: el rótulo de la pestaña encabeza su primera tarjeta. */}
          <RotuloDeTarjeta />
          <header className="mon-cadencia-cabecera">
            <strong>Efectivas {deOrigen} por día{enFoco ? `, ${enFoco}` : segmento && !metaUnica ? ` y ${nombreDeSegmento}` : ""}</strong>
            {/* La decisión que apoya: si el ritmo de hoy alcanza para cerrar en la fecha. */}
            {necesario != null && ventana && (alCierre.estado === "alcanza" || alCierre.estado === "no-alcanza") ? (
              <span className={`mon-cadencia-bajada${alCierre.estado === "no-alcanza" ? " is-alerta" : ""}`}>
                {decimal(alCierre.actual)} por día. Para cerrar el {fechaCorta(ventana.cierre)} hacen falta {decimal(necesario)}
              </span>
            ) : null}
            {kobo.categorias.length > 1 ? (
              <span className="mon-cadencia-foco">
                <PulsoSelect
                  size="sm"
                  ariaLabel={`Ver una ${nombreDeSegmento}`}
                  value={enFoco || "__todas"}
                  onValueChange={(valor) => setFoco(valor === "__todas" ? "" : valor)}
                  options={[{ value: "__todas", label: "Todas" }, ...kobo.categorias.map((categoria) => ({ value: categoria.nombre, label: categoria.nombre }))]}
                />
              </span>
            ) : null}
          </header>
          {/* Dos paneles con las mismas columnas, cada uno con su escala: arriba
            * el acumulado contra la meta, abajo las efectivas por día contra el
            * ritmo que hace falta para cerrar en la fecha (QA 2026-11-16). */}
          <TrazadoDeBarras
            sinFechas
            tituloIzquierdo={meta ? "Acumulado contra la meta" : "Acumulado"}
            columnas={columnasDelDia}
            linea={{ valores: fechas.map((iso) => (esFuturo(iso) ? null : acumuladoAl(iso))), rotuloFinal: n(totalVisible) }}
            banda={bandaFutura}
            referencia={meta ? { valor: meta, rotulo: `Meta ${n(meta)}` } : null}
          />
          <TrazadoDeBarras
            tituloIzquierdo="Efectivas por día"
            columnas={columnasDelDia}
            banda={bandaFutura}
            referencia={necesario ? { valor: necesario, rotulo: `Necesario al cierre: ${decimal(necesario)} por día`, clase: "is-necesario" } : null}
          />
          <ul className="mon-cadencia-leyenda">
            {seriesVisibles.length > 1 ? seriesVisibles.map((serie) => <li key={serie}><i className={claseDeSerie(serie)} />{serie}</li>) : null}
            {meta ? <li><i className="is-meta" />Meta ({n(meta)})</li> : null}
            {necesario ? <li><i className="is-necesario" />Necesario al cierre ({decimal(necesario)} por día)</li> : null}
          </ul>
        </section>

        <section className="mon-ctl-panel mon-cadencia-grafico is-hoja" aria-label="Llamados por fecha del último intento">
          <header className="mon-cadencia-cabecera">
            {/* La hoja guarda un status por caso, el del último intento: cuenta casos, no cada llamada (como en Barrido). */}
            <strong>Llamados por fecha del último intento</strong>
          </header>
          <TrazadoDeBarras
            bajo
            tituloIzquierdo="Casos por día"
            banda={bandaFutura ?? (hojaSeDetiene ? { desde: fechas.findIndex((iso) => iso > hojaSeDetiene), rotulo: "Sin registro en la hoja", rotuloCorto: "Sin hoja" } : null)}
            columnas={fechas.map((iso) => {
              const familias = hoja.porFecha[iso];
              const total = hoja.totalPorFecha[iso] ?? 0;
              return {
                fecha: iso,
                total,
                apagada: esFuturo(iso) || (hojaSeDetiene != null && iso > hojaSeDetiene),
                titulo: `${fechaCorta(iso)}: ${n(total)} ${total === 1 ? "caso" : "casos"} con su último intento ese día`,
                segmentos: FAMILIAS_DE_LLAMADA.map((familia) => ({ clase: `is-${familia}`, valor: familias?.[familia] ?? 0 })),
              };
            })}
          />
          <ul className="mon-cadencia-leyenda">
            {FAMILIAS_DE_LLAMADA.map((familia) => <li key={familia}><i className={`is-${familia}`} />{ETIQUETA_DE_FAMILIA[familia]}</li>)}
          </ul>
        </section>

        {/* Con meta única la tabla por categoría sería una sola fila con las cifras del Día a día. */}
        {metaUnica ? null : (
        <section className="mon-ctl-panel mon-cadencia-calor" aria-label={`Efectivas por ${nombreDeSegmento} y día`} data-qa-geometry-capacity="owned">
          <header className="mon-cadencia-cabecera">
            <strong>Efectivas por {nombreDeSegmento} y día</strong>
          </header>
          <div className="mon-cadencia-calor-marco">
            <table className="mon-ctl-tabla mon-cadencia-calor-tabla">
              <thead>
                <tr>
                  <th scope="col">{rotulo || "Categoría"}</th>
                  {kobo.fechas.map((iso) => <th key={iso} scope="col" className="is-num"><Fecha valor={iso}>{fechaCorta(iso)}</Fecha></th>)}
                  <th scope="col" className="is-num">Total</th>
                </tr>
              </thead>
              <tbody>
                {kobo.categorias.map((categoria) => (
                  <tr key={categoria.nombre}>
                    <th scope="row">{categoria.nombre}</th>
                    {kobo.fechas.map((iso) => {
                      const valor = kobo.celdas[categoria.nombre]?.[iso] ?? 0;
                      const nivel = valor ? Math.min(5, Math.ceil((valor / maximoCelda) * 5)) : 0;
                      return <td key={iso} className={`is-num mon-cadencia-celda is-nivel-${nivel}`}>{valor ? n(valor) : ""}</td>;
                    })}
                    <td className="is-num"><b>{n(categoria.total)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        )}
      </div>

      <div className="mon-cadencia-lateral">
        <section className="mon-ctl-panel mon-insumos-tarjeta" aria-label="Promedio">
          <header className="mon-ctl-panel-cabecera"><b>Promedio</b></header>
          <p className="mon-cadencia-grande"><strong>{resumen.promedio == null ? "—" : decimal(resumen.promedio)}</strong> efectivas por día</p>
          <p
            title={[
              kobo.fechas.length ? `Del ${fechaCorta(kobo.fechas[0])} al ${fechaCorta(ultimoKobo ?? kobo.fechas[0])}` : "",
              kobo.categorias.length > 1 ? `en ${n(kobo.categorias.length)} ${nombreDeSegmento === "categoría" ? "categorías" : "valores"}` : "",
            ].filter(Boolean).join(", ") || undefined}
          >
            {n(kobo.total)} en {n(resumen.dias)} {resumen.dias === 1 ? "día" : "días"}
          </p>
          {notaDeSerie ? <NotaDelModo tono="aviso">{notaDeSerie}.</NotaDelModo> : null}
          {avisos.map((aviso) => <NotaDelModo key={aviso} tono="aviso">{aviso}</NotaDelModo>)}
        </section>

        <section className="mon-ctl-panel mon-cadencia-dia-a-dia" aria-label="Día a día" data-qa-geometry-capacity="owned">
          <header className="mon-cadencia-cabecera">
            {/* La meta cruzada ya va en la cabecera de la pestaña; aquí no se repite. */}
            <strong>Día a día</strong>
          </header>
          <div className="mon-cadencia-dia-a-dia-marco">
            <table className="mon-ctl-tabla">
              <thead>
                <tr>
                  <th scope="col">Día</th>
                  <th scope="col" className="is-num" title="Encuestas efectivas de la plataforma">Efectivas</th>
                  <th scope="col" className="is-num">Acumulado</th>
                  <th scope="col" className="is-num" title="Casos de la hoja de barrido por la fecha de su último intento">Llamados</th>
                </tr>
              </thead>
              <tbody>
                {/* Sólo los días con datos: los que faltan hasta el cierre no tienen cifras que leer. */}
                {fechasConDatos.map((iso) => (
                  <tr key={iso} className={resumen.pico?.fecha === iso ? "is-pico" : undefined}>
                    <th scope="row"><Fecha valor={iso}>{fechaCorta(iso)}</Fecha></th>
                    <td className="is-num">{n(efectivasDelDia(iso))}</td>
                    <td className="is-num">{acumuladoAl(iso) != null ? n(acumuladoAl(iso) ?? 0) : "—"}</td>
                    {/* Sin registro de la hoja ese día, la raya (como en Calendario), no un cero. */}
                    <td className="is-num">{hoja.totalPorFecha[iso] ? n(hoja.totalPorFecha[iso]) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mon-ctl-panel mon-insumos-tarjeta mon-cadencia-fechas" aria-label="Fecha de la hoja de barrido">
          <div className="mon-insumos-fila">
            <span className="mon-ctl-antetitulo">Fecha de la hoja de barrido</span>
            <span
              className="mon-insumos-estado"
              title={`La columna de fecha trae ${n(fechasDeLaHoja.columnas)} ${fechasDeLaHoja.columnas === 1 ? "valor distinto" : "valores distintos"}, que corresponden a ${n(fechasDeLaHoja.dias)} ${fechasDeLaHoja.dias === 1 ? "día" : "días"} de llamada.`}
            >
              {n(fechasDeLaHoja.columnas)} {fechasDeLaHoja.columnas === 1 ? "valor" : "valores"}
            </span>
          </div>
          <p className="mon-cadencia-secundaria">{n(fechasDeLaHoja.dias)} {fechasDeLaHoja.dias === 1 ? "día" : "días"} de llamada</p>
          <ul className="mon-cadencia-formatos">
            {fechasDeLaHoja.formatos.map((formato) => (
              <li key={formato.etiqueta}>
                <i className={`mon-cadencia-punto${formato.aviso ? " is-aviso" : ""}`} aria-hidden="true" />
                <span>{formato.etiqueta}</span>
                <strong className="is-num">{n(formato.casos)}</strong>
              </li>
            ))}
          </ul>
          <span className="mon-ctl-antetitulo">Valores en la columna</span>
          <ul className="mon-cadencia-valores">
            {fechasDeLaHoja.valores.map((item) => (
              <li key={item.valor}>
                <i className={`mon-cadencia-punto${item.aviso ? " is-aviso" : ""}`} aria-hidden="true" />
                <span>{item.valor}</span>
                <strong className="is-num">{n(item.casos)}</strong>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

/**
 * Sin efectivas ni llamados fechados (un barrido que todavía no empieza) el
 * marco se conserva en un solo panel que dice por qué está vacío y en qué
 * estado está la hoja.
 */
function RitmoSinSerie({
  reports,
  sinFecha,
  meta,
}: {
  reports: MonitoreoAcreditacionReports;
  sinFecha: number;
  meta: number | null;
}) {
  const hoja = useMemo(() => estadosDeLaHoja(reports), [reports]);
  // Un solo panel: con dos líneas de estado, una tarjeta lateral estirada al
  // alto de la columna era un vacío dentro de una tarjeta (chequeo f).
  return (
    <section className="mon-ctl-panel mon-cadencia-sin-serie" aria-label="Efectivas y llamados por día" data-qa-geometry-capacity="owned">
      <RotuloDeTarjeta />
      <div className="mon-cadencia-sin-serie-cuerpo">
        <EstadoVacio
          tamano="normal"
          icono={<CalendarClock size={22} />}
          titulo="Todavía no hay días que graficar"
          descripcion={motivoSinSerie(hoja, sinFecha)}
        />
        {hoja.estados.length ? (
          <ul className="mon-cadencia-formatos" aria-label="Estado de la hoja de barrido">
            {hoja.estados.map((item) => (
              <li key={item.estado}>
                <i className="mon-cadencia-punto" aria-hidden="true" />
                <span>{item.estado}</span>
                <strong className="is-num">{n(item.casos)}</strong>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="mon-cadencia-secundaria">{meta ? `Meta del estudio: ${n(meta)} efectivas.` : "Sin meta declarada."}</p>
      </div>
    </section>
  );
}
