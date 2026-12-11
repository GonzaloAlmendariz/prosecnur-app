import type { CSSProperties } from "react";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { Target } from "../../../../../vendor/lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { fmt } from "../formato";
import { pctConEspacio } from "../../../core/formatoComun";
import { FaltanteDiario } from "./FaltanteDiario";
import { FichaDeMetaUnica } from "./FichaDeMetaUnica";
import type { CadenaDeLaCifra, CuotasFaltante as Modelo, FilaDeCuota, FilaReferencial } from "./cuotasFaltanteModel";
import { fechaCorta, llevaFaltanteDiario, notaDeLoQueSobra } from "./cuotasFaltanteModel";
import { BarraAlCierre, RitmoAlCierreCelda } from "./AvanceAlCierre";
import {
  proyeccionAlCierre,
  proyeccionTotalAlCierre,
  ritmoAlCierre,
  topeComun,
  urgenciaDelRitmo,
  type RitmoAlCierre,
  type VentanaDeCampo,
} from "./ritmoAlCierre";
import { RotuloDePestana, useHayRotulo } from "../navegacion/RotuloDePestana";
import { PesasReferenciales } from "../../../core/PesasReferenciales";
import { sufijoDeOrigen } from "./origenDeEfectivas";
import { NotaDelModo } from "../../../core/NotaDelModo";
import { enumerar } from "../../../../../lib/enumerar";
import { GlidingRadioGroup } from "../../../../../components/GlidingRadioGroup";
import "../control/controlTelefonico.css";
import "./cuotasFaltante.css";
import { rotuloEnFrase } from "../segmentoDeCuotas";

const ESTADO: Record<FilaDeCuota["estado"], string> = {
  cumple: "Cumple",
  "en-curso": "En curso",
  "sin-meta": "Sin meta",
};

const TONO: Record<FilaDeCuota["estado"], "success" | "warn" | "neutral"> = {
  cumple: "success",
  "en-curso": "warn",
  "sin-meta": "neutral",
};

/**
 * El chip de la fila. Atrasada: al ritmo actual no llega a su meta al cierre (`ritmoAlCierre`).
 * Con el campo cerrado y faltante, «En curso» contradecía la celda de ritmo («Campo cerrado»):
 * la cuota ya no se cumplió.
 */
export function chipDeLaCuota(estado: FilaDeCuota["estado"], ritmo: RitmoAlCierre): { label: string; tone: "success" | "warn" | "neutral" | "danger" } {
  if (estado === "en-curso" && ritmo.estado === "no-alcanza") return { label: "Atrasada", tone: "danger" };
  if (estado === "en-curso" && ritmo.estado === "cerrado") return { label: "No cumplió", tone: "danger" };
  return { label: ESTADO[estado], tone: TONO[estado] };
}

function decimal(valor: number) {
  return new Intl.NumberFormat("es-PE", { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(valor);
}

/** «105.8 %»: un decimal y espacio antes del signo (estándar §2a, 5c). */
function porcentaje(valor: number | null) {
  return pctConEspacio(valor);
}

type Escala = { tope: number; ventana: VentanaDeCampo | null; diasConEnvios: number | null };

type FilaConRitmo = { fila: FilaDeCuota; ritmo: RitmoAlCierre; proyeccion: number | null };

function FilaDeLaTabla({ fila, ritmo, proyeccion, conCumplio, escala }: FilaConRitmo & { conCumplio: boolean; escala: Escala }) {
  const chip = chipDeLaCuota(fila.estado, ritmo);
  return (
    <div className="mon-tel-cuotas-fila" role="row">
      <span role="rowheader" className="mon-tel-cuotas-categoria">
        <b>{fila.nombre}</b>
        <EstadoChip label={chip.label} tone={chip.tone} />
      </span>
      <span role="cell" className={`mon-tel-cuotas-faltan is-num${fila.faltan ? " is-falta" : fila.faltan === 0 ? " is-cumple" : ""}`}>
        {fila.faltan == null ? "—" : fmt(fila.faltan)}
      </span>
      <span role="cell"><BarraAlCierre pct={fila.pct} tope={escala.tope} ventana={escala.ventana} conRotulo /></span>
      <span role="cell" className="mon-tel-cuotas-sobre is-num">
        <b>{fmt(fila.efectivas)}</b>
        <span> / {fila.meta == null ? "—" : fmt(fila.meta)}</span>
      </span>
      <span role="cell" className={`mon-tel-cuotas-pct is-num${fila.estado === "cumple" ? " is-cumple" : ""}`}>{porcentaje(fila.pct)}</span>
      <span role="cell">
        <RitmoAlCierreCelda ventana={escala.ventana} ritmo={ritmo} proyeccion={proyeccion} />
      </span>
      {conCumplio ? <span role="cell" className="is-num">{fila.cumplio ?? "—"}</span> : null}
      <span role="cell" className="is-num">{fmt(fila.sinLlamar)}</span>
    </div>
  );
}

/**
 * Referenciales (ADR 0126): lo obtenido frente al listado, con su `n`. No hay
 * faltante, ni veredicto, ni color de alarma: una diferencia se enseña, no se
 * juzga. El comparador es la hoja de barrido (el marco, no la población).
 */
function BloqueReferencial({ filas, segmento }: { filas: FilaReferencial[]; segmento: string }) {
  return (
    <section className={`mon-tel-cuotas-panel mon-tel-cuotas-referenciales${filas.length ? "" : " is-vacio"}`} aria-label="Cuotas referenciales"
      data-qa-geometry-member="referenciales">
      <header className="mon-ctl-panel-cabecera">
        <b>Referenciales</b>
        <span>Se describen frente al listado; no tienen faltante ni se cumplen</span>
      </header>
      {filas.length ? (
        <div className="mon-tel-cuotas-ref-cuerpo">
          <PesasReferenciales
            titulo={`Composición por ${segmento}`}
            referencia="listado"
            grupo="telefonico-referenciales-pesas"
            filas={filas.map((fila) => ({
              clave: fila.clave,
              nombre: fila.nombre,
              n: fila.efectivas,
              obtenida: fila.obtenida,
              esperada: fila.estadoCuota === "sin_comparador" ? null : fila.esperada,
              referencia: fila.referencia,
              celdaVacia: fila.celdaVacia,
            }))}
          />
        </div>
      ) : (
        <EstadoVacio tamano="compacto" icono={<Target size={15} />} titulo={`Ninguna categoría de ${segmento} es referencial: todas se exigen como meta.`} />
      )}
    </section>
  );
}

function Indicador({ etiqueta, valor, detalle }: { etiqueta: string; valor: string; detalle: string }) {
  return (
    <span className="mon-tel-cuotas-indicador">
      <span className="mon-tel-cuotas-antetitulo">{etiqueta}</span>
      <b>{valor}</b>
      <span>{detalle}</span>
    </span>
  );
}

const TRAMOS = [
  { clave: "efectivas", etiqueta: "Efectivas" },
  { clave: "rechazo", etiqueta: "Rechazo o parcial" },
  { clave: "llamado", etiqueta: "Llamado sin efectiva" },
  { clave: "sin-llamar", etiqueta: "Sin llamar" },
] as const;

function tramosDe(fila: FilaDeCuota) {
  const valores = [fila.efectivas, fila.rechazoOParcial, fila.llamadoSinEfectiva, fila.sinLlamar];
  const suma = valores.reduce((total, valor) => total + valor, 0) || 1;
  return TRAMOS.map((tramo, i) => ({ ...tramo, valor: valores[i], ancho: (valores[i] / suma) * 100 }));
}

function detalleDelReparto(fila: FilaDeCuota) {
  const plural = (n: number, uno: string, varios: string) => `${fmt(n)} ${n === 1 ? uno : varios}`;
  return `${plural(fila.efectivas, "efectiva", "efectivas")}, ${plural(fila.rechazoOParcial, "rechazo o parcial", "rechazos o parciales")}, `
    + `${plural(fila.llamadoSinEfectiva, "llamado sin efectiva", "llamados sin efectiva")} y ${fmt(fila.sinLlamar)} sin llamar`;
}

/**
 * Avance › Cuotas: el aterrizaje del modo telefónico. Cuánto falta por cuota,
 * primero; al lado, el número grande con sus cuatro indicadores, la base por
 * categoría y de dónde sale la cifra.
 */
export function CuotasFaltante({
  modelo,
  cadena,
  onElegirVariable,
}: {
  modelo: Modelo;
  cadena: CadenaDeLaCifra;
  /** Elegir qué variable de cuota ver (R5 paso 2); `null` vuelve a la regla de siempre. */
  onElegirVariable?: (variable: string | null) => void;
}) {
  const { total, filas, segmento } = modelo;
  const hayRotulo = useHayRotulo();
  if (!modelo.todas.length) {
    return (
      <section className="mon-ctl-panel is-vacio" aria-label="Cuotas">
        <header className="mon-ctl-panel-cabecera">{hayRotulo ? <RotuloDePestana /> : <b>Avance por cuota</b>}</header>
        <EstadoVacio
          tamano="normal"
          icono={<Target size={18} />}
          titulo="Sin cuotas declaradas"
          descripcion="Declara la variable de cuota y sus metas en Modelo, Cuotas y calendario."
        />
      </section>
    );
  }
  const sinMetas = total.meta == null;
  // Meta única (`metaUnica.ts`): una ficha, sin categoría, Total ni referenciales.
  const metaUnica = Boolean(modelo.metaUnica);
  const conDiario = llevaFaltanteDiario(modelo);
  // «Cumplió» sólo cuando alguna cuota llegó a su meta: una columna entera de
  // «—» no dice nada (Gonzalo, 2026-10-27).
  const conCumplio = Boolean(total.cumplio) || filas.some((fila) => Boolean(fila.cumplio));
  const notaTotal = total.cumplio
    ? `cumplida el ${total.cumplio}`
    : total.desde && total.hasta ? `del ${total.desde} al ${total.hasta}` : "sin serie diaria";
  const loQueSobra = notaDeLoQueSobra(filas);
  const segmentoMinuscula = rotuloEnFrase(segmento);
  // Una sola escala para todas las filas y el total: la meta en el mismo punto.
  const escala: Escala = {
    tope: topeComun([...filas.map((fila) => fila.pct), total.pct]),
    ventana: modelo.ventana ?? null,
    diasConEnvios: modelo.ritmo?.dias ?? null,
  };
  const selector = modelo.selector ?? null;
  // Las cuotas más atrasadas arriba: las que más lejos están del ritmo que
  // necesitan; la cumplida, al final.
  const conRitmo: FilaConRitmo[] = filas.map((fila) => {
    const ritmo = ritmoAlCierre({ efectivas: fila.efectivas, faltan: fila.faltan, diasConEnvios: escala.diasConEnvios, ventana: escala.ventana });
    return { fila, ritmo, proyeccion: proyeccionAlCierre(fila.efectivas, ritmo, escala.ventana) };
  }).sort((a, b) => urgenciaDelRitmo(b.ritmo) - urgenciaDelRitmo(a.ritmo));
  const hayAtrasadas = conRitmo.some(({ fila, ritmo }) => fila.estado === "en-curso" && ritmo.estado === "no-alcanza");
  const ritmoTotal = ritmoAlCierre({ efectivas: total.efectivasDeMetas, faltan: total.faltan, diasConEnvios: escala.diasConEnvios, ventana: escala.ventana });
  const proyeccionTotal = proyeccionAlCierre(total.efectivasDeMetas, ritmoTotal, escala.ventana) == null
    ? null
    : proyeccionTotalAlCierre(conRitmo.map(({ fila, ritmo, proyeccion }) => ({ meta: fila.meta, efectivas: fila.efectivas, ritmo, proyeccion })));

  return (
    <div
      className={`mon-tel-cuotas${conDiario ? " has-diario" : ""}${conCumplio ? "" : " sin-cumplio"}${metaUnica ? " es-meta-unica" : ""}`}
      data-qa-geometry-group="telefonico-avance-cuotas"
      data-qa-geometry-contract="intrinsic"
      style={{ "--mon-tel-cuotas-filas": filas.length } as CSSProperties}
    >
      {/* ADR 0126: dos bloques fijos, cada uno en su tarjeta. Metas arriba
          (faltante, ritmo, veredicto); Referenciales debajo (composición). */}
      <div className="mon-tel-cuotas-principal">
      <section className="mon-tel-cuotas-tabla-panel" aria-label={metaUnica ? "Avance de la meta" : `Cuánto falta por ${segmentoMinuscula}`}>
        {/* §2a-bis: el rótulo de la pestaña encabeza su primera tarjeta. */}
        <header className="mon-tel-cuotas-tabla-cabecera">
          {hayRotulo ? <RotuloDePestana /> : null}
          <b>{metaUnica ? "Avance de la meta" : `Faltante por ${segmentoMinuscula}`}</b>
          {metaUnica && filas[0] ? (
            hayAtrasadas ? <EstadoChip label="Atrasada" tone="danger" /> : <EstadoChip label={ESTADO[filas[0].estado]} tone={TONO[filas[0].estado]} />
          ) : null}
          {hayAtrasadas && escala.ventana ? (
            <small className="mon-tel-cuotas-criterio">{`Atrasada: al ritmo actual no llega a su meta el ${fechaCorta(escala.ventana.cierre)}`}</small>
          ) : null}
          {selector && onElegirVariable ? (
            <span className="mon-tel-cuotas-variable">
              <small id="mon-tel-cuotas-variable-rotulo">Metas por</small>
              <GlidingRadioGroup
                value={selector.actual}
                options={selector.opciones}
                getOptionValue={(opcion) => opcion.clave}
                onValueChange={(variable) => onElegirVariable(variable === selector.porDefecto ? null : variable)}
                className="mon-tel-cuotas-variable-opciones"
                aria-labelledby="mon-tel-cuotas-variable-rotulo"
                getOptionProps={(opcion) => ({ title: `${opcion.metas} ${opcion.metas === 1 ? "meta" : "metas"} por ${rotuloEnFrase(opcion.rotulo)}` })}
              >
                {(opcion) => <span>{opcion.rotulo}</span>}
              </GlidingRadioGroup>
            </span>
          ) : null}
        </header>
        {/* Lo que el conteo no suma o no asigna, con su causa: nunca en silencio. */}
        {modelo.avisos?.map((aviso) => <NotaDelModo key={aviso} tono="aviso">{aviso}</NotaDelModo>)}
        {/* R5: las metas de otra variable no se muestran ni se suman aquí, pero se dicen. */}
        {modelo.otrasConMeta?.length && !(selector && onElegirVariable) ? (
          <NotaDelModo>También hay metas por {enumerar(modelo.otrasConMeta)}: no se muestran aquí.</NotaDelModo>
        ) : null}
        {metaUnica ? (
          <FichaDeMetaUnica
            total={total}
            origen={modelo.origen}
            tope={escala.tope}
            ventana={escala.ventana}
            ritmo={ritmoTotal}
            proyeccion={proyeccionTotal}
            conCumplio={conCumplio}
          />
        ) : filas.length ? (
        <div role="table" aria-label={`Cuotas por ${segmentoMinuscula}`} className="mon-tel-cuotas-tabla">
          <div role="row" className="mon-tel-cuotas-fila is-cabecera">
            <span role="columnheader">{segmento}</span>
            <span role="columnheader" className="is-num">Faltan</span>
            <span role="columnheader">Efectivas{sufijoDeOrigen(modelo.origen)} y meta</span>
            <span role="columnheader" className="is-num">Efect. / meta</span>
            <span role="columnheader" className="is-num">%</span>
            <span role="columnheader">{escala.ventana ? `Ritmo al ${fechaCorta(escala.ventana.cierre)}` : "Ritmo al cierre"}</span>
            {conCumplio ? <span role="columnheader" className="is-num">Cumplió</span> : null}
            <span role="columnheader" className="is-num">Sin llamar</span>
          </div>
          <div role="rowgroup" className="mon-tel-cuotas-cuerpo">
            {conRitmo.map((item) => <FilaDeLaTabla key={item.fila.clave} {...item} conCumplio={conCumplio} escala={escala} />)}
          </div>
          <div role="row" className="mon-tel-cuotas-fila is-total">
            <span role="rowheader"><b>Total</b></span>
            <span role="cell" className={`mon-tel-cuotas-faltan is-num${total.faltan ? " is-falta" : total.faltan === 0 ? " is-cumple" : ""}`} title={loQueSobra ?? undefined}>
              {total.faltan == null ? "—" : fmt(total.faltan)}
            </span>
            <span role="cell" className="mon-tel-cuotas-total-barra">
              <BarraAlCierre pct={total.pct} tope={escala.tope} ventana={escala.ventana} conRotulo={false} />
              {escala.ventana ? (
                <small className="mon-tel-cuotas-rango">{`Campo del ${fechaCorta(escala.ventana.inicio)} al ${fechaCorta(escala.ventana.cierre)}`}</small>
              ) : null}
            </span>
            <span role="cell" className="mon-tel-cuotas-sobre is-num">
              <b>{fmt(total.efectivasDeMetas)}</b>
              <span> / {total.meta == null ? "—" : fmt(total.meta)}</span>
            </span>
            <span role="cell" className="mon-tel-cuotas-pct is-num is-total">{porcentaje(total.pct)}</span>
            <span role="cell">
              <RitmoAlCierreCelda ventana={escala.ventana} ritmo={ritmoTotal} proyeccion={proyeccionTotal} />
            </span>
            {conCumplio ? <span role="cell" className="is-num">{total.cumplio ?? "—"}</span> : null}
            <span role="cell" className="is-num"><b>{fmt(total.sinLlamar)}</b></span>
          </div>
        </div>
        ) : (
          <EstadoVacio
            tamano="compacto"
            icono={<Target size={16} />}
            titulo={`Ninguna categoría de ${segmentoMinuscula} es meta`}
            descripcion="Todas se describen abajo, como referenciales. Se declara en Modelo, Cuotas y calendario."
          />
        )}
        {conDiario ? <FaltanteDiario modelo={modelo} /> : null}
      </section>
      {metaUnica ? null : <BloqueReferencial filas={modelo.referenciales} segmento={segmentoMinuscula} />}
      </div>

      <div className="mon-tel-cuotas-lado">
        <section className="mon-tel-cuotas-panel mon-tel-cuotas-meta" aria-label="Faltan para la meta">
          <header className="mon-ctl-panel-cabecera"><b>{sinMetas ? `Efectivas${sufijoDeOrigen(modelo.origen)}` : "Faltan para la meta"}</b></header>
          {sinMetas ? (
            <strong className="mon-tel-cuotas-grande is-num">{fmt(total.efectivas)}</strong>
          ) : (
            <strong className={`mon-tel-cuotas-grande is-num${total.faltan ? " is-falta" : " is-cumple"}`}>
              {fmt(total.faltan)}
              <span> de {fmt(total.meta)}</span>
            </strong>
          )}
          <span
            className="mon-tel-cuotas-meta-nota is-num"
            title={sinMetas ? "Avance mide cobertura del listado" : `${porcentaje(total.pct)} de la meta`}
          >
            {sinMetas ? "Sin metas declaradas" : `${fmt(total.efectivas)} efectivas${sufijoDeOrigen(modelo.origen)}, ${notaTotal}`}
          </span>
          {!sinMetas && loQueSobra ? <span className="mon-tel-cuotas-meta-nota" data-qa="lo-que-sobra">{`${loQueSobra}.`}</span> : null}
          <div className="mon-tel-cuotas-indicadores">
            <Indicador
              etiqueta="Ritmo"
              valor={modelo.ritmo ? `${decimal(modelo.ritmo.porDia)} por día` : "—"}
              detalle={modelo.ritmo ? `${fmt(total.efectivas)} en ${fmt(modelo.ritmo.dias)} ${modelo.ritmo.dias === 1 ? "día" : "días"} con envíos` : "Sin días con envíos"}
            />
            <Indicador
              etiqueta="Rendimiento"
              valor={modelo.rendimiento != null ? `${decimal(modelo.rendimiento)} registros` : "—"}
              detalle="de base por efectiva"
            />
            <Indicador etiqueta="Sin llamar" valor={fmt(total.sinLlamar)} detalle={`del listado de ${fmt(total.universo)}`} />
            <Indicador
              etiqueta="Sin asignar"
              valor={modelo.sinAsignar == null ? "—" : fmt(modelo.sinAsignar)}
              detalle={modelo.sinAsignar == null ? "la hoja no lo informa" : "sin llamar y sin responsable"}
            />
          </div>
        </section>

        <section className="mon-tel-cuotas-panel mon-tel-cuotas-reparto" aria-label={metaUnica ? "Listado" : `Listado por ${segmentoMinuscula}`}>
          <span className="mon-tel-cuotas-titulo">
            <span className="mon-tel-cuotas-antetitulo">{metaUnica ? "Listado" : `Listado por ${segmentoMinuscula}`}</span>
            <span className="is-num">{fmt(total.universo)} casos</span>
          </span>
          <div className="mon-tel-cuotas-reparto-lista">
            {modelo.todas.map((fila) => (
              <div key={fila.clave} className="mon-tel-cuotas-reparto-fila is-num">
                {/* Con meta única la barra es del listado entero: el título ya dice sus casos. */}
                {metaUnica ? null : (
                  <span className="mon-tel-cuotas-reparto-rotulo">
                    <b>{fila.nombre}</b>
                    <span>{fmt(fila.universo)} casos</span>
                    <span className="is-derecha">{fmt(fila.sinLlamar)} sin llamar</span>
                  </span>
                )}
                <span
                  className="mon-tel-cuotas-reparto-barra"
                  role="img"
                  aria-label={tramosDe(fila).map((tramo) => `${tramo.etiqueta}: ${fmt(tramo.valor)}`).join(", ")}
                >
                  {tramosDe(fila).map((tramo) => (
                    <i key={tramo.clave} className={`is-${tramo.clave}`} style={{ width: `${tramo.ancho}%` }} />
                  ))}
                </span>
                {modelo.todas.length <= 4 ? (
                  // Con hasta cuatro categorías hay alto para decir las cifras de la barra.
                  <span className="mon-tel-cuotas-reparto-detalle">{detalleDelReparto(fila)}</span>
                ) : null}
              </div>
            ))}
          </div>
          <span className="mon-tel-cuotas-leyenda">
            {TRAMOS.map((tramo) => (
              <span key={tramo.clave}><i className={`is-${tramo.clave}`} aria-hidden="true" />{tramo.etiqueta}</span>
            ))}
          </span>
        </section>

        <section className="mon-tel-cuotas-panel mon-tel-cuotas-cadena" aria-label="Origen de la cifra">
          <header className="mon-ctl-panel-cabecera"><b>Origen de la cifra</b></header>
          {cadena.map((paso) => (
            <div key={paso.nombre} className="mon-tel-cuotas-cadena-paso is-num">
              <span>
                <b>{paso.nombre}</b>
                <span>{paso.detalle}</span>
              </span>
              <strong>{fmt(paso.valor)}</strong>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
