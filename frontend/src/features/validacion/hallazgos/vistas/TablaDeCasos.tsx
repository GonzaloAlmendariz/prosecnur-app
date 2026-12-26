/**
 * Los casos del hallazgo (prototipo `selHall` y `pp-v-casos`, `vistas.js:162`):
 * "3 marcados de 7", "Marcar los 7", "Buscar un caso" y la tabla con la marca
 * de cada fila, el caso (el N.º de encuesta si el estudio lo declaró, que abre
 * el caso completo), las columnas de contexto, las preguntas que deciden la
 * regla y, al final, la que falla.
 *
 * Cada cosa se dice una vez (`compactarTabla`, ítem 37): el motivo común de lo
 * que falla va bajo su encabezado y una columna igual en todos los casos sale
 * de la tabla y se dice encima. La fila lleva solo lo que cambia, sin pastilla
 * de color: el estado del caso lo dice la marca.
 *
 * Es una rejilla con roles de tabla a ancho completo. El scroll vertical es
 * del cuerpo del contenedor; cada columna tiene un ancho mínimo legible y, si
 * no caben, la tabla se desplaza en horizontal con la marca y el caso fijos
 * (`modeloTablaDeCasos`). Con muchas preguntas (una batería) las respuestas
 * van en una fila dentro del caso, en código corto con su etiqueta en el
 * título. Marcar una fila es un botón con `aria-pressed`, no una casilla (K1
 * del kit). Una fila sin identificador en la auditoría no se puede marcar ni
 * abrir.
 *
 * Las filas van de 50 en 50 (`paginaDeCasos`, V-02 de la segunda pasada) con
 * un pie que dice qué tramo se ve. El encabezado de la tabla queda pegado
 * arriba del cuerpo al desplazarse mientras la tabla cabe a lo ancho; si se
 * desplaza en horizontal, la tabla es dueña de ese eje y el encabezado sigue
 * con ella.
 */
import { paraBuscar } from "../../../../lib/busqueda";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight, Search } from "../../../../vendor/lucide-react";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { formatoConteo } from "../../../../lib/formatoNumero";
import type { ColumnaDeCaso, FilaDeCaso } from "../modeloHallazgos";
import { rotuloDeCaso } from "../../rotuloDeCaso";
import {
  compactarTabla,
  disposicionDeTabla,
  esFrase,
  paginaDeCasos,
  rotuloDeRespuestas,
  tituloDeRespuesta,
  valorCorto,
  type CeldaDeCaso,
  type ColumnaDeTabla,
} from "./modeloTablaDeCasos";
import { useDesbordeHorizontal } from "./useDesbordeHorizontal";

export function TablaDeCasos({
  columnas,
  filas,
  marcados,
  onMarcar,
  onMarcarTodos,
  onAbrirCaso,
  tono,
  marcable,
  causaNoMarcable,
}: {
  columnas: readonly ColumnaDeCaso[];
  filas: readonly FilaDeCaso[];
  marcados: ReadonlySet<string>;
  onMarcar: (id: string) => void;
  /** `true` marca todos los que se pueden marcar; `false` quita las marcas. */
  onMarcarTodos: (marcar: boolean) => void;
  onAbrirCaso: (id: string) => void;
  /** El tono del valor que falla: rojo en una inconsistencia, ámbar en un caso a revisar. */
  tono: "inconsistencia" | "revisar";
  /** Con "Dejar como está" la decisión cubre la regla entera: no se marcan casos. */
  marcable: boolean;
  /** Por qué no se pueden marcar casos (con `marcable` en falso): va en una línea y en cada marca. */
  causaNoMarcable?: string;
}) {
  const idCausa = useId();
  const [busqueda, setBusqueda] = useState("");
  const visibles = useMemo(() => {
    const q = paraBuscar(busqueda);
    if (!q) return filas;
    return filas.filter(
      (f) =>
        paraBuscar(f.id).includes(q) ||
        (f.id ? paraBuscar(rotuloDeCaso(f.id).texto).includes(q) : false) ||
        Object.values(f.valores).some((v) => paraBuscar(v).includes(q)),
    );
  }, [busqueda, filas]);
  const [paginaPedida, setPaginaPedida] = useState(0);
  // Una búsqueda nueva o otros casos vuelven a la primera página.
  useEffect(() => setPaginaPedida(0), [busqueda, filas]);
  const pagina = paginaDeCasos(visibles.length, paginaPedida);
  const enPagina = visibles.slice(pagina.desde, pagina.hasta);
  const casosRef = useRef<HTMLDivElement>(null);
  const irAPagina = (p: number) => {
    setPaginaPedida(p);
    window.requestAnimationFrame(() => casosRef.current?.scrollIntoView({ block: "start" }));
  };
  const marcablesN = filas.filter((f) => f.id !== null).length;
  const nMarcados = filas.filter((f) => f.id !== null && marcados.has(f.id)).length;
  const todos = marcablesN > 0 && nMarcados === marcablesN;
  const tabla = useMemo(() => compactarTabla(columnas, filas), [columnas, filas]);
  const disposicion = useMemo(() => disposicionDeTabla(tabla.columnas), [tabla.columnas]);
  const detalleDe = (c: ColumnaDeCaso) => tabla.columnas.find((x) => x.clave === c.clave)?.detalle ?? null;
  const columnaNeutra = (clave: string) => columnas.some((c) => c.clave === clave && c.neutra);
  const tablaRef = useRef<HTMLDivElement>(null);
  const desborde = useDesbordeHorizontal(tablaRef);
  const conFila = disposicion.enFila.length > 0;
  const plantilla = {
    "--pulso-hz-columnas": disposicion.plantilla,
    "--pulso-hz-ancho-minimo": disposicion.anchoMinimo,
  } as CSSProperties;

  return (
    <div className="pulso-hz-casos" ref={casosRef}>
      <div className="pulso-hz-seleccion">
        <span>
          <b>{formatoConteo(nMarcados)}</b> {nMarcados === 1 ? "marcado" : "marcados"} de {formatoConteo(filas.length)}
        </span>
        {marcable && marcablesN > 0 ? (
          <PulsoButton variant="link" size="sm" onClick={() => onMarcarTodos(!todos)}>
            {todos ? (marcablesN === 1 ? "Quitar la marca" : "Quitar las marcas") : marcablesN === 1 ? "Marcar el caso" : `Marcar los ${formatoConteo(marcablesN)}`}
          </PulsoButton>
        ) : null}
        {!marcable && causaNoMarcable ? <span id={idCausa} className="pulso-hz-seleccion-causa">{causaNoMarcable}</span> : null}
        <span className="pulso-hz-seleccion-hueco" />
        <label className="pulso-hz-busca">
          <Search size={14} aria-hidden="true" />
          <PulsoInput
            size="sm"
            type="search"
            value={busqueda}
            placeholder="Buscar un caso"
            aria-label="Buscar un caso"
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </label>
      </div>
      {tabla.comunes.length > 0 ? (
        <div className="pulso-hz-comunes">
          <span className="pulso-hz-comunes-titulo">Común a los {formatoConteo(filas.length)} casos</span>
          <dl>
            {tabla.comunes.map((c) => (
              <div key={c.clave}>
                <dt>{c.rotulo}</dt>
                <dd data-falla={c.falla && !columnaNeutra(c.clave) ? tono : undefined}><Celda celda={c.celda} /></dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
      <div
        className="pulso-hz-tabla pulso-hz-tabla--casos"
        role="table"
        aria-label="Casos del hallazgo"
        aria-rowcount={visibles.length + 1}
        style={plantilla}
        data-qa-geometry-group="validacion/hallazgos-casos"
        data-qa-geometry-contract="intrinsic"
        data-con-respuestas={conFila ? "" : undefined}
        data-desborde={desborde === "ninguno" ? undefined : desborde}
        ref={tablaRef}
        tabIndex={0}
      >
        <div className="pulso-hz-tabla-fila pulso-hz-tabla-cabecera" role="row" aria-rowindex={1}>
          <span role="columnheader"><span className="pulso-sr-only">Marca</span></span>
          <span role="columnheader" title={tabla.columnaDelCaso?.rotulo ?? "Caso"}>
            <span className="pulso-hz-cabecera-rotulo">{tabla.columnaDelCaso?.rotulo ?? "Caso"}</span>
          </span>
          {disposicion.columnas.map((c) => (
            <Encabezado key={c.clave} columna={c} detalle={detalleDe(c)} tono={tono} />
          ))}
          {conFila ? (
            <span role="columnheader" className="pulso-hz-tabla-respuestas">{rotuloDeRespuestas(disposicion.enFila)}</span>
          ) : null}
        </div>
        {visibles.length === 0 ? (
          <div className="pulso-hz-tabla-fila pulso-hz-tabla-vacia" role="row">
            <span role="cell">Ningún caso coincide con la búsqueda.</span>
          </div>
        ) : enPagina.map((f, i) => {
          const marcado = f.id !== null && marcados.has(f.id);
          const celdas = tabla.celdas.get(f.clave) ?? {};
          const numero = tabla.columnaDelCaso ? f.valores[tabla.columnaDelCaso.clave] : undefined;
          const nombre = f.id ? (numero && numero !== "Sin dato" ? numero : rotuloDeCaso(f.id).texto) : null;
          return (
            <div key={f.clave} className="pulso-hz-tabla-fila" role="row" aria-rowindex={pagina.desde + i + 2} data-marcada={marcado ? "" : undefined}>
              <span role="cell">
                <button
                  type="button"
                  className="pulso-hz-marca"
                  aria-pressed={marcado}
                  aria-label={nombre ? `Marcar el caso ${nombre}` : "Caso sin identificador"}
                  disabled={!marcable || f.id === null}
                  title={!marcable && causaNoMarcable ? causaNoMarcable : undefined}
                  aria-describedby={!marcable && causaNoMarcable ? idCausa : undefined}
                  onClick={() => f.id && onMarcar(f.id)}
                />
              </span>
              <span role="cell">
                {f.id ? (
                  <button
                    type="button"
                    className="pulso-hz-casoid"
                    title={rotuloDeCaso(f.id).texto === f.id ? "Ver el caso completo" : `Ver el caso completo. ${rotuloDeCaso(f.id).titulo}`}
                    onClick={() => onAbrirCaso(f.id as string)}
                  >
                    {nombre}
                  </button>
                ) : (
                  <span className="pulso-hz-sin-id">Sin identificador</span>
                )}
              </span>
              {disposicion.columnas.map((c) => (
                <span key={c.clave} role="cell" data-tipo={c.tipo} data-frase={esFrase(c) ? "" : undefined}>
                  <Celda celda={celdas[c.clave]} falla={c.tipo === "falla" && !c.neutra} conTitulo={c.tipo === "contexto"} />
                </span>
              ))}
              {conFila ? (
                <span role="cell" className="pulso-hz-tabla-respuestas">
                  <ul className="pulso-hz-respuestas-fila" aria-label={rotuloDeRespuestas(disposicion.enFila)}>
                    {disposicion.enFila.map((c) => {
                      const valor = f.valores[c.clave];
                      const vacia = valor === "Vacía";
                      return (
                        <li key={c.clave} title={tituloDeRespuesta(c, valor)} data-vacia={vacia ? "" : undefined}>
                          <span className="pulso-sr-only">{vacia ? `${c.clave}: Vacía` : `${c.clave}: `}</span>
                          {vacia ? null : valorCorto(valor).corto}
                        </li>
                      );
                    })}
                  </ul>
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
      {pagina.paginas > 1 ? (
        <nav className="pulso-hz-paginas" aria-label="Páginas de casos">
          <span className="pulso-hz-paginas-tramo">
            Casos <b>{formatoConteo(pagina.desde + 1)}</b> a <b>{formatoConteo(pagina.hasta)}</b> de {formatoConteo(visibles.length)}
          </span>
          <PulsoButton variant="secondary" size="sm" disabled={pagina.pagina === 0} onClick={() => irAPagina(pagina.pagina - 1)}>
            <ChevronLeft size={14} aria-hidden="true" />
            Anteriores
          </PulsoButton>
          <PulsoButton variant="secondary" size="sm" disabled={pagina.pagina >= pagina.paginas - 1} onClick={() => irAPagina(pagina.pagina + 1)}>
            Siguientes
            <ChevronRight size={14} aria-hidden="true" />
          </PulsoButton>
        </nav>
      ) : null}
    </div>
  );
}

function Encabezado({ columna, detalle, tono }: { columna: ColumnaDeTabla | ColumnaDeCaso; detalle: string | null; tono: "inconsistencia" | "revisar" }) {
  return (
    <span
      role="columnheader"
      data-tipo={columna.tipo}
      data-frase={esFrase(columna) ? "" : undefined}
      data-falla={columna.tipo === "falla" && !columna.neutra ? tono : undefined}
      title={detalle ? `${columna.rotulo}. ${detalle}` : columna.rotulo}
    >
      <span className="pulso-hz-cabecera-rotulo">{columna.rotulo}</span>
      {detalle ? <span className="pulso-hz-cabecera-detalle">{detalle}</span> : null}
    </span>
  );
}

/**
 * Una celda: el valor y, en gris en la misma línea, el original registrado y lo que cambia por fila.
 * Una celda de contexto lleva su valor en el title: con la ventana baja un nombre largo cede con
 * elipsis en vez de partir la fila (QA 5, H1).
 */
function Celda({ celda, falla = false, conTitulo = false }: { celda: CeldaDeCaso | undefined; falla?: boolean; conTitulo?: boolean }) {
  if (!celda) return null;
  // La opción se nombra y su código queda al señalarla.
  const [, etiqueta = celda.valor, codigo] = /^(.+) \((código [^()]+)\)$/.exec(celda.valor) ?? [];
  const titulo = celda.titulo ?? (celda.fueraDeLista ? `${celda.valor}: no está entre las opciones de la pregunta` : codigo ? `${etiqueta}, ${codigo}` : conTitulo ? celda.valor : undefined);
  return (
    <span className="pulso-hz-celda" title={titulo}>
      <span className="pulso-hz-celda-valor" data-falla={falla ? "" : undefined}>{etiqueta}</span>
      {celda.fueraDeLista ? <span className="pulso-hz-fuera-de-lista">Fuera de la lista</span> : null}
      {celda.original ? <span className="pulso-hz-celda-gris">{celda.original}</span> : null}
      {celda.nota ? <span className="pulso-hz-celda-gris">{celda.nota}</span> : null}
    </span>
  );
}
