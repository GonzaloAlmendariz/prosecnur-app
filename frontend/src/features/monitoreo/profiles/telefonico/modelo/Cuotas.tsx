import { useMemo, useState } from "react";
import { Termino } from "../../../../../components/Termino";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { usePanelDireccionable, type PanelDeclarado } from "../../../../../lib/navegacion/paneles";
import { AlertTriangle, CalendarClock, CheckCircle2, Plus, XCircle } from "../../../../../vendor/lucide-react";
import { GlidingRadioGroup } from "../../../../../components/GlidingRadioGroup";
import { caracterEfectivo, ROTULO_DE_CARACTER, SENTIDO_DE_CARACTER, type CaracterDeCuota } from "../../../core/caracterDeCuota";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { pctConEspacio } from "../../../core/formatoComun";
import { MetaCuotaInput } from "../MetaCuotaInput";
import { PulsoInput } from "../../../../../components/PulsoInput";
import { NotaDelModo } from "../../../core/NotaDelModo";
import { metasConProporcion, objetivoDesdeTexto, validarMetaUnica, validarMetas, type FilaDeMeta } from "./cuotasModel";
import { PanelDeMetaUnica } from "./PanelDeMetaUnica";
import type { MetaUnicaDelEditor } from "./metaUnicaDelEditor";
import { ROTULO_DE_META_UNICA } from "../metaUnica";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import "../control/controlTelefonico.css";
import "../insumos/insumosTelefonico.css";
import "./modeloTelefonico.css";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { rotuloEnFrase } from "../segmentoDeCuotas";
import { pedirConfirmacion } from "../../../../../components/ConfirmarAccion";
import * as formatoFecha from "../../../../../lib/formatoFecha";

/** La sub-vista Calendario de Modelo › Cuotas y calendario (`panel=calendario`, ver direccionTelefonica.ts). */
export const PANEL_CALENDARIO: PanelDeclarado = { id: "calendario", label: "Calendario", clase: "inspector" };

function n(valor: number) {
  return formatoConteo(valor);
}

/** Proporción de 0 a 1 como «17.4 %». */
function pct(valor: number | null) {
  return pctConEspacio(valor == null ? null : valor * 100);
}

export type CandidataDeEje = { name: string; label: string; categories: number; universe: number; meta: number; enUso: boolean };

const CARACTERES: readonly CaracterDeCuota[] = ["meta", "referencial"];

/**
 * Modelo › Cuotas y calendario: el eje de cuota y sus metas. Se edita lo
 * mismo que antes —la variable, las metas por categoría (con confirmación),
 * agregar o quitar categorías y el objetivo total—; lo nuevo es leer cada meta
 * frente al reparto proporcional al universo y la validación de lo declarado.
 * El calendario sigue en su sub-vista (`panel=calendario`).
 *
 * ADR 0126: Modelo DECLARA y nunca muestra avance. Cada categoría dice si es
 * meta (se exige) o referencial (se describe); el avance de las dos vive en
 * Avance › Cuotas.
 */
export function Cuotas({
  variable,
  etiquetaDeVariable,
  candidatas,
  onElegir,
  onUsar,
  variableGuardada,
  filas,
  pendientes,
  onMeta,
  cambiadas,
  etiquetaConfirmar,
  onConfirmar,
  onDescartar,
  onQuitar,
  onAgregar,
  objetivoTotal,
  onObjetivoTotal,
  filtro,
  calendario,
  estado,
  caracteres = {},
  onCaracter,
  metaUnica,
}: {
  variable: string;
  etiquetaDeVariable: string;
  candidatas: readonly CandidataDeEje[];
  onElegir: (variable: string) => void;
  onUsar: () => void;
  variableGuardada: boolean;
  filas: readonly FilaDeMeta[];
  pendientes: Record<string, number>;
  onMeta: (categoria: string, meta: number) => void;
  cambiadas: number;
  etiquetaConfirmar: string;
  /** Confirma las metas pendientes; si el objetivo total también cambió, llega aquí para guardarse junto. */
  onConfirmar: (objetivo?: number | null) => void;
  onDescartar: () => void;
  onQuitar: (categoria: string) => void;
  onAgregar: (categoria: string) => void;
  objetivoTotal: number | null;
  /** Guarda el objetivo total cuando es lo único que cambió. Se llama al confirmar, nunca al teclear. */
  onObjetivoTotal: (valor: number | null) => void;
  /** «Intro/Consent: Yes», o vacío si no hay filtro de efectiva. */
  filtro: string;
  calendario: { ventana: string; reporte: string; fases: number; dias: ReadonlyArray<{ fecha: string; casos: number }>; nota: string };
  estado: { tono: string; texto: string } | null;
  /** Lo declarado por categoría (ADR 0126); sin declarar, meta si hay número. */
  caracteres?: Record<string, CaracterDeCuota | null | undefined>;
  onCaracter?: (categoria: string, caracter: CaracterDeCuota) => void;
  /** La meta única (`metaUnica.ts`): si es lo guardado y cómo guardarla. Sin ella, la opción no se ofrece. */
  metaUnica?: MetaUnicaDelEditor;
}) {
  const [nueva, setNueva] = useState("");
  // 19 nov 2026: el objetivo total guardaba con cada tecla (600 eran tres guardados: 6, 60 y 600) y cada
  // guardado recargaba el corte; el campo no dejaba escribir y las metas parpadeaban. Ahora es un borrador
  // que se confirma o se descarta en la misma barra que las metas. `null` = sin editar.
  const [objetivoTexto, setObjetivoTexto] = useState<string | null>(null);
  const objetivoBorrador = objetivoTexto == null ? objetivoTotal : objetivoDesdeTexto(objetivoTexto);
  const objetivoCambiado = objetivoTexto != null && objetivoBorrador !== objetivoTotal;
  const guardando = estado?.tono === "info";
  // Lo que se está viendo: la meta única o un eje. Sin elegir, lo guardado.
  const [modoElegido, setModoElegido] = useState<"meta-unica" | "eje" | null>(null);
  const enMetaUnica = Boolean(metaUnica) && (modoElegido ?? (metaUnica?.guardada ? "meta-unica" : "eje")) === "meta-unica";
  // Elegida y sin guardar: se confirma aparte porque quita el eje y sus metas.
  const metaUnicaPorUsar = enMetaUnica && !metaUnica?.guardada;
  const objetivoValido = objetivoBorrador != null && objetivoBorrador > 0;
  const hayPendientes = enMetaUnica ? objetivoCambiado : cambiadas > 0 || objetivoCambiado;
  const confirmar = () => {
    if (metaUnicaPorUsar) {
      if (!objetivoValido) return;
      metaUnica?.usar(objetivoBorrador);
      onDescartar();
    } else if (enMetaUnica) {
      // Sin objetivo deja de ser meta única: la vista se queda donde estaba.
      setModoElegido("meta-unica");
      onObjetivoTotal(objetivoBorrador);
    } else if (cambiadas > 0) onConfirmar(objetivoCambiado ? objetivoBorrador : undefined);
    else if (objetivoCambiado) onObjetivoTotal(objetivoBorrador);
    setObjetivoTexto(null);
  };
  const descartar = () => {
    if (metaUnicaPorUsar) setModoElegido(null);
    else onDescartar();
    setObjetivoTexto(null);
  };
  const puedeConfirmar = metaUnicaPorUsar ? objetivoValido : hayPendientes;
  const avisoPendiente = [
    cambiadas && !enMetaUnica ? (cambiadas === 1 ? "1 meta ajustada" : `${n(cambiadas)} metas ajustadas`) : "",
    objetivoCambiado ? `objetivo total de ${objetivoTotal == null ? "sin definir" : n(objetivoTotal)} a ${objetivoBorrador == null ? "sin definir" : n(objetivoBorrador)}` : "",
  ].filter(Boolean).join(" y ");
  const campoDeObjetivo = (
    <label className="mon-metas-objetivo">
      <span>Objetivo total</span>
      <PulsoInput
        size="sm"
        numeric
        inputMode="numeric"
        value={objetivoTexto ?? (objetivoTotal ?? "")}
        onChange={(event) => setObjetivoTexto(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && puedeConfirmar && !guardando) confirmar();
          if (event.key === "Escape") setObjetivoTexto(null);
        }}
        disabled={guardando}
        aria-label="Objetivo total"
      />
    </label>
  );
  const quita = metaUnica?.metasQueSeQuitan ?? 0;
  const franja = guardando ? (
    <div className="mon-metas-confirmar is-guardando" role="status">
      <span>{estado?.texto} El corte se recalcula con las nuevas metas; puede tardar unos segundos.</span>
    </div>
  ) : metaUnicaPorUsar ? (
    <div className="mon-metas-confirmar" role="status">
      <span>
        {!objetivoValido
          ? "Falta el objetivo total"
          : quita
            ? `${ROTULO_DE_META_UNICA} sin confirmar: se ${quita === 1 ? "quita la meta" : `quitan las ${n(quita)} metas`} por categoría`
            : `${ROTULO_DE_META_UNICA} sin confirmar`}
      </span>
      <button type="button" className="mon-insumos-boton" onClick={descartar}>Descartar</button>
      <button type="button" className="mon-insumos-boton is-primario" onClick={confirmar} disabled={!objetivoValido}>Usar meta única</button>
    </div>
  ) : hayPendientes ? (
    <div className="mon-metas-confirmar" role="status">
      <span>{`${avisoPendiente.charAt(0).toLocaleUpperCase("es")}${avisoPendiente.slice(1)}, sin confirmar`}</span>
      <button type="button" className="mon-insumos-boton" onClick={descartar}>Descartar</button>
      <button type="button" className="mon-insumos-boton is-primario" onClick={confirmar}>{cambiadas && !enMetaUnica ? etiquetaConfirmar : "Confirmar objetivo"}</button>
    </div>
  ) : null;
  const notaDeEstado = estado && !guardando ? (
    <NotaDelModo className="mon-metas-estado" estado tono={estado.tono === "error" ? "error" : estado.tono === "success" ? "exito" : "info"}>
      {estado.texto}
    </NotaDelModo>
  ) : null;
  const panelCalendario = usePanelDireccionable(PANEL_CALENDARIO);
  const conPendientes = useMemo(
    () => filas.map((fila) => {
      const meta = pendientes[fila.value] ?? fila.meta;
      return { ...fila, meta, caracter: caracterEfectivo(caracteres[fila.value], meta) };
    }),
    [filas, pendientes, caracteres],
  );
  const proporcion = useMemo(() => metasConProporcion(conPendientes), [conPendientes]);
  const validaciones = enMetaUnica
    ? validarMetaUnica({ objetivoTotal: objetivoBorrador, universo: metaUnica?.universo ?? null })
    : validarMetas({ filas: proporcion, variable: etiquetaDeVariable, objetivoTotal: objetivoBorrador });
  const deMeta = conPendientes.filter((fila) => fila.caracter === "meta");
  const totalUniverso = deMeta.reduce((suma, fila) => suma + fila.universe, 0);
  const totalMeta = deMeta.reduce((suma, fila) => suma + (fila.meta ?? 0), 0);
  const maximoSobre = Math.max(0.01, ...proporcion.map((fila) => Math.max(fila.sobreUniverso ?? 0, fila.proporcional != null && fila.universe ? fila.proporcional / fila.universe : 0)));
  const nombreDeCategoria = rotuloEnFrase(etiquetaDeVariable);
  // El motor sólo publica el universo de la variable guardada: sin guardarla y
  // sin universo en ninguna categoría, el cero es «todavía no calculado».
  const universoPendiente = Boolean(variable && !variableGuardada && proporcion.length && proporcion.every((fila) => fila.universe <= 0));
  const maximoDia = Math.max(1, ...calendario.dias.map((dia) => dia.casos));

  return (
    <div className="mon-metas-modelo" data-qa-geometry-group="telefonico-modelo-cuotas" data-qa-geometry-contract="intrinsic">
      {/* Con meta única la columna no tiene tabla que la llene: es transparente y el alto que sobra es fondo, no un panel inflado. */}
      <div className="mon-metas-modelo-columna" data-qa-geometry-capacity={enMetaUnica ? "owned" : undefined}>
        <section className="mon-ctl-panel mon-metas-eje" aria-label="Eje de cuota">
          {/* §2a-bis: el rótulo de la pestaña encabeza su primera tarjeta. */}
          <header>
            <RotuloDePestana />
            <strong>Eje de cuota</strong>
            <span>{candidatas.length > 1 ? "Una variable, como máximo dos" : ""}</span>
            {variable && !variableGuardada && !enMetaUnica ? (
              <button
                type="button"
                className="mon-insumos-boton"
                onClick={() => {
                  // Cambia el modelo del estudio: se dice qué pasa antes de hacerlo (pedido de Gonzalo, 10 dic 2026).
                  void pedirConfirmacion({
                    titulo: `Usar ${etiquetaDeVariable} para cuotas`,
                    causa: `${etiquetaDeVariable} pasa a ser el eje de cuota: el avance se reparte por ${nombreDeCategoria} y las metas se declaran para cada valor. Las metas de otro eje dejan de aplicarse y el corte se recalcula. No se borra ninguna respuesta.`,
                    accion: "Usar para cuotas",
                    tono: "modulo",
                  }).then((ok) => { if (ok) onUsar(); });
                }}
              >
                <CheckCircle2 size={13} /> Usar {etiquetaDeVariable} para cuotas
              </button>
            ) : null}
          </header>
          <div className="mon-metas-candidatas" role="radiogroup" aria-label="Variable de cuota">
            {candidatas.map((candidata) => (
              <button
                key={candidata.name}
                type="button"
                role="radio"
                aria-checked={!enMetaUnica && candidata.name === variable}
                className={!enMetaUnica && candidata.name === variable ? "is-activa" : undefined}
                onClick={() => {
                  setModoElegido("eje");
                  onElegir(candidata.name);
                }}
              >
                <strong>{candidata.label}</strong>
                <em>
                  {n(candidata.categories)} {candidata.categories === 1 ? "valor" : "valores"}
                  {candidata.enUso ? ", en uso" : ""}
                </em>
              </button>
            ))}
            {metaUnica ? (
              <button
                type="button"
                role="radio"
                aria-checked={enMetaUnica}
                className={enMetaUnica ? "is-activa" : undefined}
                onClick={() => setModoElegido("meta-unica")}
              >
                <strong>{ROTULO_DE_META_UNICA}</strong>
                <em>Solo objetivo total{metaUnica.guardada ? ", en uso" : ""}</em>
              </button>
            ) : null}
          </div>
        </section>

        {enMetaUnica ? (
          <PanelDeMetaUnica
            campoDeObjetivo={campoDeObjetivo}
            franja={franja}
            estado={notaDeEstado}
            objetivo={objetivoBorrador}
            universo={metaUnica?.universo ?? null}
          />
        ) : (
        <section className="mon-ctl-panel mon-metas-metas" aria-label={`Metas por ${nombreDeCategoria}`} data-qa-geometry-capacity="owned">
          <header className="mon-insumos-cabecera">
            <strong>Metas por {nombreDeCategoria}</strong>
            <span>Meta frente al reparto proporcional al universo</span>
            {campoDeObjetivo}
          </header>
          {franja}
          {universoPendiente ? (
            <NotaDelModo tono="info" className="mon-metas-sin-categorias">
              El universo de cada {nombreDeCategoria} se calcula al usar {etiquetaDeVariable} para cuotas y actualizar el corte.
            </NotaDelModo>
          ) : null}
          {proporcion.length ? (
          <div className="mon-metas-marco">
            <table className="mon-ctl-tabla mon-metas-tabla">
              <thead>
                <tr>
                  <th scope="col">{etiquetaDeVariable}</th>
                  <th scope="col" className="is-num"><Termino>Universo</Termino></th>
                  <th scope="col" className="is-num">Meta</th>
                  <th scope="col" className="is-num">Sobre el universo</th>
                  <th scope="col">Meta frente al reparto proporcional</th>
                  <th scope="col" className="is-num">Desvío</th>
                  <th scope="col">Carácter</th>
                  <th scope="col"><span className="pulso-sr-only">Quitar</span></th>
                </tr>
              </thead>
              <tbody>
                {proporcion.map((fila) => {
                  const ancho = fila.sobreUniverso != null ? (fila.sobreUniverso / maximoSobre) * 100 : 0;
                  const marca = fila.proporcional != null && fila.universe ? ((fila.proporcional / fila.universe) / maximoSobre) * 100 : null;
                  return (
                    <tr key={fila.value}>
                      <th scope="row">{fila.value}{fila.universe <= 0 && !universoPendiente ? <EstadoChip label="sin base" tone="warn" /> : null}</th>
                      <td className="is-num">{n(fila.universe)}</td>
                      <td className="is-num mon-metas-meta">
                        <MetaCuotaInput value={fila.meta} ariaLabel={`Meta de ${fila.value}`} onCommit={(meta) => onMeta(fila.value, meta)} />
                      </td>
                      <td className="is-num">{pct(fila.sobreUniverso)}</td>
                      <td>
                        {fila.caracter === "referencial" ? (
                          // Una referencial no se reparte: su referencia es su peso en el universo.
                          <span className="mon-metas-peso">
                            <i className="mon-metas-barra" aria-hidden="true">
                              <i style={{ width: `${Math.min(100, (fila.pesoEnUniverso ?? 0) * 100)}%` }} />
                            </i>
                            <span className="is-num">{pct(fila.pesoEnUniverso)} del universo</span>
                          </span>
                        ) : (
                          <i className="mon-metas-barra" aria-hidden="true">
                            <i style={{ width: `${Math.min(100, ancho)}%` }} />
                            {marca != null ? <b style={{ left: `${Math.min(100, marca)}%` }} /> : null}
                          </i>
                        )}
                      </td>
                      <td className={`is-num mon-metas-desvio${fila.desvio != null && Math.abs(fila.desvio) >= 5 ? " is-aviso" : ""}`}>
                        {/* Signo menos tipográfico, del ancho del más: con el guion la columna se desalineaba («-4» frente a «+3»). */}
                        {fila.desvio == null ? "Sin dato" : fila.desvio > 0 ? `+${n(fila.desvio)}` : fila.desvio < 0 ? `\u2212${n(Math.abs(fila.desvio))}` : "0"}
                      </td>
                      <td>
                        <GlidingRadioGroup
                          value={fila.caracter ?? "meta"}
                          options={CARACTERES}
                          getOptionValue={(opcion) => opcion}
                          onValueChange={(caracter) => onCaracter?.(fila.value, caracter)}
                          className="pulso-segmentado is-compacto mon-metas-caracter"
                          aria-label={`Carácter de ${fila.value}`}
                          getOptionProps={(opcion) => ({ disabled: !onCaracter, title: SENTIDO_DE_CARACTER[opcion] })}
                        >
                          {(opcion) => <span>{ROTULO_DE_CARACTER[opcion]}</span>}
                        </GlidingRadioGroup>
                      </td>
                      <td>
                        <button type="button" className="mon-metas-quitar" aria-label={`Quitar ${fila.value}`} onClick={() => onQuitar(fila.value)}>
                          <XCircle size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          ) : (
            <NotaDelModo tono="neutro" className="mon-metas-sin-categorias">
              {variable
                ? `${etiquetaDeVariable} no tiene categorías en la base. Agrega una abajo o elige otro eje de cuota.`
                : "Elige un eje de cuota para repartir la meta."}
            </NotaDelModo>
          )}
          <footer className="mon-metas-pie">
            <dl className="mon-metas-total">
              <div><dt><Termino>Universo</Termino></dt><dd className="is-num">{n(totalUniverso)}</dd></div>
              <div><dt>Metas</dt><dd className="is-num">{n(totalMeta)}</dd></div>
              <div><dt>Sobre el universo</dt><dd className="is-num">{pct(totalUniverso ? totalMeta / totalUniverso : null)}</dd></div>
            </dl>
            <form
              className="mon-metas-agregar"
              onSubmit={(event) => {
                event.preventDefault();
                if (!nueva.trim()) return;
                onAgregar(nueva.trim());
                setNueva("");
              }}
            >
              <input value={nueva} onChange={(event) => setNueva(event.currentTarget.value)} placeholder={`Otra categoría de ${nombreDeCategoria}`} aria-label={`Agregar categoría de ${nombreDeCategoria}`} />
              <button type="submit" className="mon-insumos-boton" disabled={!nueva.trim()}><Plus size={13} /> Agregar</button>
            </form>
          </footer>
          {notaDeEstado}
        </section>
        )}
      </div>

      <div className="mon-metas-modelo-lateral">
        <section className="mon-ctl-panel mon-insumos-tarjeta" aria-label="Validación">
          <header className="mon-ctl-panel-cabecera"><b>Validación</b></header>
          <ul className="mon-metas-validacion">
            {validaciones.map((item) => (
              <li key={item.texto} className={`is-${item.tono}`}>
                {item.tono === "ok" ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                <span>{item.texto}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mon-ctl-panel mon-insumos-tarjeta" aria-label="Criterio de efectiva">
          <header className="mon-ctl-panel-cabecera"><b>Criterio de efectiva</b></header>
          <p>{filtro ? `Efectivas de la plataforma con ${filtro}, una por código` : "Efectivas de la plataforma, una por código"}</p>
          {filtro ? null : <p>Filtro de efectiva sin declarar</p>}
          <p title="No hay metas por enumerador">{enMetaUnica ? "Una meta para todo el listado" : `Metas por ${nombreDeCategoria}`}</p>
        </section>

        <section className="mon-ctl-panel mon-insumos-tarjeta mon-metas-calendario" aria-label="Calendario">
          <header className="mon-ctl-panel-cabecera"><b>Calendario</b></header>
          <dl>
            <div><dt>Ventana de campo</dt><dd>{calendario.ventana}</dd></div>
            <div><dt>Reporte de avance</dt><dd>{calendario.reporte}</dd></div>
            <div><dt>Fases del campo</dt><dd>{calendario.fases ? `${n(calendario.fases)} ${calendario.fases === 1 ? "declarada" : "declaradas"}` : "Sin fases declaradas"}</dd></div>
          </dl>
          {calendario.dias.length ? (
            <>
              <span className="mon-ctl-antetitulo">Días de campo con efectivas</span>
              <ul className="mon-metas-dias">
                {calendario.dias.map((dia) => (
                  <li key={dia.fecha} title={`${formatoFecha.fechaCorta(dia.fecha)}: ${n(dia.casos)} efectivas`}>
                    <div className="mon-metas-dia-columna">
                      <strong className="is-num">{n(dia.casos)}</strong>
                      <i aria-hidden="true" style={{ height: `${(dia.casos / maximoDia) * 85}%` }} />
                    </div>
                    <span>{formatoFecha.fechaCorta(dia.fecha)}</span>
                  </li>
                ))}
              </ul>
              {calendario.nota ? <NotaDelModo tono="aviso">{calendario.nota}.</NotaDelModo> : null}
            </>
          ) : (
            <EstadoVacio icono={<CalendarClock size={15} />} titulo="Ningún día con efectivas de la plataforma todavía." />
          )}
          <button
            type="button"
            className="mon-insumos-boton"
            onClick={panelCalendario.abrir}
          >
            Ver y editar el calendario
          </button>
        </section>
      </div>
    </div>
  );
}
