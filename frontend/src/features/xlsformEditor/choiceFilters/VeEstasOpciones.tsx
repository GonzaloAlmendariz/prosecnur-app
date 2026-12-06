// Columna "Ve estas opciones" de la zona del filtro (rediseño 2026-11-19). La lista entera de la pregunta: lo que el
// encuestado ve con las respuestas elegidas va resaltado y lo demás atenuado. Junto a cada opción se edita lo que
// decide si aparece, según la forma del filtro:
//   cascada: un interruptor la asigna a la respuesta elegida (la celda de su columna en choices);
//   comparación numérica: su número; por opción: las respuestas que la habilitan; subconjunto fijo: si se muestra;
//   y en todas las que lo admiten, "Siempre" (`or name = '…'` en la expresión).
// Una expresión escrita a mano sólo se lee. Nunca se escribe el código, la lista ni el rótulo de una opción.

import { useMemo, useState, type ReactNode } from "react";
import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { SlidersHorizontal, Plus, Search } from "../../../vendor/lucide-react";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { PulsoButton } from "../../../components/PulsoButton";
import { PiezasLectura } from "../kit/CuerpoPanelMarca";
import { alternarFijaCascada, asignarCascadaEnBloque, asignarCascadaPorCodigo, fijarNumeroOpcion, leerComparacion, marcarCascada, marcarFijo, permitirVariasRespuestas } from "./escrituraFiltros";
import type { FraseFiltro } from "./fraseFiltro";
import { opcionesVisibles, type AnalisisFiltro, type Entrada, type Respuestas } from "./modeloFiltros";
import { algunaRespuesta, controlDe, notaCascada, numeroDeOpcion, ROTULO_NUMERO } from "./modeloZona";
import { aplicarPorOpcion, asignacionesPorOpcion, type AsignacionOpcion } from "./porOpcion";

type Props = {
  a: AnalisisFiltro;
  choices: XlsformEditorSheet;
  workbook: XlsformEditorWorkbook | null;
  respuestas: Respuestas;
  /** En una cascada, la respuesta a la que asigna el interruptor de cada opción. */
  foco: string | null;
  resaltadas: ReadonlySet<string>;
  frase: FraseFiltro | undefined;
  onWorkbook: ((wb: XlsformEditorWorkbook) => void) | null;
};

const LISTA_LARGA = 12;
const TOPE = 300;

const glifo = (base: string) => (base === "select_multiple" ? "xfz-glifo is-varias" : base === "rank" ? "xfz-glifo is-orden" : "xfz-glifo");

const marcadaCon = (v: string | string[] | undefined, codigo: string) => (Array.isArray(v) ? v.includes(codigo) : v === codigo);

export function VeEstasOpciones({ a, choices, workbook, respuestas, foco, resaltadas, frase, onWorkbook }: Props) {
  const control = controlDe(a);
  const editable = !!workbook && !!onWorkbook;
  const [solo, setSolo] = useState(false);
  const [busca, setBusca] = useState("");
  const [porCodigo, setPorCodigo] = useState<string | null>(null);
  const visibles = opcionesVisibles(a, choices, respuestas);
  const ve = visibles ? new Set(visibles) : null;
  const comparacion = control === "numero" ? leerComparacion(a.expresion) : null;
  const asign = useMemo(
    () => (control === "opcion" && a.porOpcion ? asignacionesPorOpcion(choices, a.lista, a.porOpcion) : null),
    [control, a.porOpcion, a.lista, choices],
  );
  const entradaDe = (n: string): Entrada | undefined => a.entradas.find((e) => e.nombre === n);
  const madre = a.cascada ? entradaDe(a.cascada.madre) : undefined;
  const etiquetaFoco = foco ? madre?.respuestas?.find((r) => r.codigo === foco)?.etiqueta ?? foco : null;
  const conSiempre = control === "cascada" || control === "marcadas" || control === "opcion";
  const escribir = (wb: XlsformEditorWorkbook) => onWorkbook?.(wb);
  const aplicarAsign = (nuevas: Record<string, AsignacionOpcion>) => {
    if (workbook && a.porOpcion) escribir(aplicarPorOpcion(workbook, a.fila, a.lista, nuevas, a.porOpcion));
  };

  const q = busca.trim().toLowerCase();
  const filas = a.opciones.filter((o) => (!solo || !ve || ve.has(o.codigo)) && (!q || `${o.codigo} ${o.etiqueta}`.toLowerCase().includes(q)));

  const rotuloControl = control === "cascada" ? (etiquetaFoco ? `Con ${etiquetaFoco}` : "Con la respuesta")
    : control === "numero" && comparacion ? ROTULO_NUMERO[comparacion.operador]
      : control === "opcion" ? "Aparece si responde"
        : control === "fijo" ? "Se muestra" : "";
  const titulo = control === "cascada" && etiquetaFoco && !madre?.multiple ? `Con ${etiquetaFoco} ve estas opciones` : "Ve estas opciones";

  const siempreDe = (codigo: string): boolean => {
    if (control === "opcion") { const x = asign?.[codigo]; return !!x && !x.pregunta && !x.oculta; }
    return !!a.cascada?.siempre.includes(codigo);
  };
  const alternarSiempre = (codigo: string) => {
    if (!workbook) return;
    if (control === "opcion" && asign) {
      const fija = siempreDe(codigo);
      aplicarAsign({ ...asign, [codigo]: fija ? { pregunta: "", valores: [], oculta: true } : { pregunta: "", valores: [] } });
    } else if (a.cascada) {
      escribir(alternarFijaCascada(workbook, a.fila, a.cascada, codigo));
    }
  };

  /** ¿La opción de la cascada ya va con la respuesta en foco? */
  const asignadaAlFoco = (codigo: string): boolean => {
    const c = a.cascada;
    if (!c || !foco) return false;
    const i = choices.columns.indexOf(c.columna);
    const celdas = a.opciones.find((o) => o.codigo === codigo)?.filas.map((f) => (i < 0 ? "" : (choices.rows[f]?.[i] ?? "").trim())) ?? [];
    return celdas.some((v) => (c.forma === "incluye" ? v.split(/\s+/) : [v]).includes(foco));
  };

  const controlDeOpcion = (codigo: string, etiqueta: string) => {
    if (control === "cascada" && a.cascada) {
      const c = a.cascada;
      const asignada = asignadaAlFoco(codigo);
      return <PulsoSwitch size="sm" ariaLabel={`${etiqueta} aparece con ${etiquetaFoco ?? "la respuesta elegida"}`} checked={asignada} disabled={!editable || !foco}
        onCheckedChange={() => { if (workbook && foco) escribir(marcarCascada(workbook, a.lista, c.columna, c.forma, codigo, foco)); }} />;
    }
    if (control === "fijo" && a.fijo) {
      const on = !!ve?.has(codigo);
      return <PulsoSwitch size="sm" ariaLabel={`${etiqueta} se muestra`} checked={on} disabled={!editable}
        onCheckedChange={() => { if (workbook) escribir(marcarFijo(workbook, a.fila, a.lista, a.fijo!, [codigo], !on)); }} />;
    }
    if (control === "numero" && comparacion) {
      const n = numeroDeOpcion(choices, a.lista, comparacion.columna, codigo);
      return (
        <input className="xcf-input xfz-numero__op" inputMode="decimal" value={n} placeholder="Sin número" disabled={!editable}
          aria-label={`${ROTULO_NUMERO[comparacion.operador]}: ${etiqueta}`}
          onChange={(e) => { if (workbook) escribir(fijarNumeroOpcion(workbook, a.lista, comparacion.columna, codigo, e.target.value.replace(/[^\d.,-]/g, "").replace(",", "."))); }} />
      );
    }
    if (control === "opcion" && asign) {
      const x = asign[codigo];
      if (!x?.pregunta) {
        // Una opción que no aparece nunca se vuelve a habilitar con la primera respuesta de la primera pregunta.
        const p = a.porOpcion?.terminos[0]?.pregunta;
        const primera = p ? entradaDe(p)?.respuestas?.[0] : undefined;
        return (
          <span className="xfz-cuando">
            <span className="xfz-op__nota">{x?.oculta ? "no aparece nunca" : "no depende de las respuestas"}</span>
            {editable && x?.oculta && p && primera ? (
              <button type="button" className="xfz-cond is-mas" title={`Agregar ${primera.etiqueta}`} aria-label={`Agregar a ${etiqueta}: ${entradaDe(p)?.etiqueta ?? p}, ${primera.etiqueta}`}
                onClick={() => aplicarAsign({ ...asign, [codigo]: { pregunta: p, valores: [primera.codigo] } })}>
                <Plus size={11} aria-hidden="true" /> Agregar
              </button>
            ) : null}
          </span>
        );
      }
      const e = entradaDe(x.pregunta);
      const etiquetaValor = (v: string) => e?.respuestas?.find((r) => r.codigo === v)?.etiqueta ?? v;
      const siguiente = e?.respuestas?.find((r) => !x.valores.includes(r.codigo));
      return (
        <span className="xfz-cuando">
          {x.valores.map((v) => (
            <button key={v} type="button" className={`xfz-cond${marcadaCon(respuestas[x.pregunta], v) ? " is-cumple" : ""}`} disabled={!editable}
              title={`Quitar: ${e?.etiqueta ?? x.pregunta}, ${etiquetaValor(v)}`}
              aria-label={`Quitar de ${etiqueta}: ${e?.etiqueta ?? x.pregunta}, ${etiquetaValor(v)}`}
              onClick={() => aplicarAsign({ ...asign, [codigo]: { ...x, valores: x.valores.filter((y) => y !== v) } })}>
              {e?.etiqueta ?? x.pregunta}: {etiquetaValor(v)}
            </button>
          ))}
          {editable && siguiente ? (
            <button type="button" className="xfz-cond is-mas" title={`Agregar ${siguiente.etiqueta}`} aria-label={`Agregar a ${etiqueta}: ${e?.etiqueta ?? x.pregunta}, ${siguiente.etiqueta}`}
              onClick={() => aplicarAsign({ ...asign, [codigo]: { ...x, valores: [...x.valores, siguiente.codigo] } })}>
              <Plus size={11} aria-hidden="true" /> Agregar
            </button>
          ) : null}
        </span>
      );
    }
    return null;
  };

  const notaDe = (codigo: string): string => {
    if (control !== "cascada") return "";
    const o = a.opciones.find((x) => x.codigo === codigo);
    return o ? notaCascada(a, choices, o, foco, madre) : "";
  };

  // Antes de responder no hay nada que avisar, aunque la lista quede vacía o una comparación con un número aún vacío
  // no se pueda evaluar: se invita a responder.
  const sinResponder = a.evaluable && a.entradas.length > 0 && !algunaRespuesta(a, respuestas) && (!ve || ve.size === 0);
  const vacioDe = (titulo: ReactNode) => <EstadoVacio tamano="compacto" icono={<SlidersHorizontal size={16} />} titulo={titulo} />;
  const vacio = !a.opciones.length ? vacioDe(<>La lista <code>{a.lista}</code> no tiene opciones en choices.</>)
    : sinResponder ? vacioDe(a.entradas.every((e) => e.respuestas) ? "Elige una respuesta en \"Si responde\" para ver las opciones." : "Escribe un valor en \"Si responde\" para ver las opciones.")
      : !ve ? vacioDe('No se puede previsualizar esta expresión. Pruébala en "Probar".')
        // Con respuestas dadas, una lista vacía es lo que verá el encuestado: se avisa, no es un vacío de la vista.
        : ve.size === 0 ? <p className="xcf-aviso" role="status">Con estas respuestas el encuestado no ve ninguna opción.</p> : null;
  const codigosFijo = filas.map((o) => o.codigo);
  // Cascada en bloque: las opciones que deja la búsqueda van (o dejan de ir) con la respuesta en foco de una vez.
  const enBloque = control === "cascada" && editable && !!a.cascada && a.cascada.columna !== "name";
  const todasAlFoco = enBloque && !!foco && codigosFijo.length > 0 && codigosFijo.every(asignadaAlFoco);
  const codigosMadre = madre?.respuestas?.map((r) => r.codigo) ?? [];
  const asignarEnBloque = () => {
    if (!workbook || !a.cascada || !foco) return;
    escribir(asignarCascadaEnBloque(workbook, a.lista, a.cascada.columna, a.cascada.forma, codigosFijo, foco, !todasAlFoco));
  };
  const asignarPorCodigo = () => {
    if (!workbook || !a.cascada) return;
    const r = asignarCascadaPorCodigo(workbook, a.lista, a.cascada.columna, codigosMadre);
    if (r.asignadas) escribir(r.wb);
    const opc = (n: number) => (n === 1 ? "1 opción" : `${n} opciones`);
    setPorCodigo(r.asignadas
      ? `Se asignaron ${opc(r.asignadas)} por código.${r.sinMadre.length ? ` ${opc(r.sinMadre.length)} sin asignar no empiezan con un código de "${madre?.etiqueta ?? a.cascada.madre}".` : ""}`
      : r.sinMadre.length ? `Ninguna opción sin asignar empieza con un código de "${madre?.etiqueta ?? a.cascada.madre}".` : "Todas las opciones ya están asignadas.");
  };
  const todasFijo = control === "fijo" && codigosFijo.length > 0 && codigosFijo.every((c) => ve?.has(c));

  return (
    <section className="xfz-col xfz-ve" aria-labelledby="xfz-ve-titulo" data-qa-geometry-member="">
      <div className="xfz-col__cab">
        <h4 id="xfz-ve-titulo" className="xfz-col__tit">{titulo}</h4>
        <span className="xfz-cuenta" aria-live="polite">{ve || sinResponder ? <><b>{ve?.size ?? 0}</b> de {a.opciones.length}</> : "Sin vista previa"}</span>
        <span className="xcf-esp" />
        {ve ? <PulsoSwitch size="sm" label="Solo lo que ve" checked={solo} onCheckedChange={setSolo} /> : null}
      </div>
      {control === "ninguno" ? (
        <div className="xfz-col__sub">
          {frase?.piezas ? <p className="xfz-frase"><PiezasLectura piezas={frase.piezas} /></p> : frase?.texto ? <p className="xfz-frase">{frase.texto}</p> : null}
          <code className="xfz-expr">{a.expresion}</code>
        </div>
      ) : null}
      {a.opciones.length > LISTA_LARGA || (control === "fijo" && editable) || enBloque ? (
        <div className="xfz-herr">
          {a.opciones.length > LISTA_LARGA ? (
            <label className="xcf-busca">
              <Search size={13} aria-hidden="true" />
              <input value={busca} placeholder="Buscar opción" aria-label="Buscar opción" onChange={(e) => setBusca(e.target.value)} />
            </label>
          ) : <span className="xcf-esp" />}
          {control === "fijo" && editable && workbook && a.fijo && codigosFijo.length ? (
            <PulsoButton variant="ghost" size="sm" onClick={() => escribir(marcarFijo(workbook, a.fila, a.lista, a.fijo!, codigosFijo, !todasFijo))}>
              {!q ? (todasFijo ? "Ocultar todas" : "Mostrar todas")
                : codigosFijo.length === 1 ? (todasFijo ? "Ocultar la opción" : "Mostrar la opción")
                  : (todasFijo ? `Ocultar las ${codigosFijo.length}` : `Mostrar las ${codigosFijo.length}`)}
            </PulsoButton>
          ) : null}
          {enBloque && codigosFijo.length ? (
            <PulsoButton variant="ghost" size="sm" disabled={!foco} onClick={asignarEnBloque}
              title={foco ? undefined : "Elige primero una respuesta en \"Si responde\""}>
              {codigosFijo.length === 1
                ? (todasAlFoco ? "Quitar la opción" : "Asignar la opción")
                : (todasAlFoco ? `Quitar las ${codigosFijo.length}` : `Asignar las ${codigosFijo.length}`)}
              {etiquetaFoco ? (todasAlFoco ? ` de ${etiquetaFoco}` : ` a ${etiquetaFoco}`) : ""}
            </PulsoButton>
          ) : null}
          {enBloque && codigosMadre.length ? (
            <PulsoButton variant="ghost" size="sm" onClick={asignarPorCodigo}
              title="Asigna cada opción sin asignar a la respuesta cuyo código es el comienzo del suyo (0401 con 04)">
              Asignar por código
            </PulsoButton>
          ) : null}
          {enBloque && workbook && a.cascada?.forma === "igual" ? (
            <PulsoButton variant="ghost" size="sm" onClick={() => escribir(permitirVariasRespuestas(workbook, a.fila, a.cascada!))}
              title="Cambia el filtro para que una opción pueda ir con más de una respuesta">
              Varias respuestas por opción
            </PulsoButton>
          ) : null}
        </div>
      ) : null}
      {porCodigo ? <p className="xcf-nota" role="status">{porCodigo}</p> : null}
      {vacio}
      {a.opciones.length ? (
        <>
          <div className={`xfz-ops__cab is-${control}`} aria-hidden="true">
            <span /><span>Opción</span><span /><span>{rotuloControl}</span>{conSiempre ? <span>Siempre</span> : null}
          </div>
          <ul className={`xfz-ops is-${control}`} aria-label={`Opciones de ${a.etiqueta}`}
            data-qa-geometry-group="xlsform/filtros-opciones" data-qa-geometry-contract="intrinsic">
            {filas.slice(0, TOPE).map((o) => {
              const estado = ve ? (ve.has(o.codigo) ? " is-ve" : " is-nove") : "";
              return (
                <li key={o.codigo} data-opcion={o.codigo} data-qa-geometry-member="" className={`xfz-op${estado}${resaltadas.has(o.codigo) ? " is-resaltada" : ""}`}>
                  <span className="xfz-op__ve" aria-hidden="true"><span className={glifo(a.baseType)} /></span>
                  <span className="xfz-op__t">
                    {o.etiqueta} <code>{o.codigo}</code>
                    {ve ? <span className="xcf-oculto">{ve.has(o.codigo) ? ", la ve" : ", no la ve"}</span> : null}
                  </span>
                  <span className="xfz-op__nota">{notaDe(o.codigo)}</span>
                  <span className="xfz-op__ctl">{controlDeOpcion(o.codigo, o.etiqueta)}</span>
                  {conSiempre ? (
                    <span className="xfz-op__siempre">
                      <PulsoSwitch size="sm" ariaLabel={`${o.etiqueta} se muestra siempre`} checked={siempreDe(o.codigo)} disabled={!editable} onCheckedChange={() => alternarSiempre(o.codigo)} />
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {!filas.length ? <p className="xcf-nota">{solo ? "El encuestado no ve ninguna opción con estas respuestas." : "Ninguna opción coincide."}</p> : null}
          {filas.length > TOPE ? <p className="xcf-nota">Se ven {TOPE} de {filas.length}. Busca para acotar.</p> : null}
          {control === "numero" && comparacion && a.opciones.some((o) => numeroDeOpcion(choices, a.lista, comparacion.columna, o.codigo) === "")
            ? <p className="xcf-nota">Una opción sin número no aparece nunca.</p> : null}
        </>
      ) : null}
    </section>
  );
}
