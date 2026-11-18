/**
 * Hallazgos por caso: una fila por caso con hallazgos y una columna por
 * familia de reglas (Obligatorias, Saltos, Restricciones...), con el total al
 * final. Cada celda dice cuántas reglas de la familia marcan al caso; al
 * elegirla, el inspector de la derecha lista esas reglas, que abren su
 * hallazgo en la lectura por regla, y el caso completo. El caso de la fila
 * abre su panel (`panel=caso`), con los casos visibles para recorrerlos.
 *
 * Geometría de la tabla de casos de un hallazgo (`TablaDeCasos`): rejilla con
 * roles de tabla, encabezado en el tono bajo, el caso fijo a la izquierda y el
 * total a la derecha mientras las familias se desplazan en horizontal, y filas
 * de 50 en 50 con su pie de páginas. El scroll vertical es del cuerpo del
 * contenedor.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Check, ChevronLeft, ChevronRight, ExternalLink, FileSpreadsheet, Inbox, RefreshCw, Search } from "../../../../vendor/lucide-react";
import { PanelDeMesa } from "../../../../components/procesamiento/PanelDeMesa";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { CargaDeBloque } from "../../../../components/CargaDeBloque";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { ContenedorEntregable } from "../../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../../components/entregables/useGeneracion";
import { ErrorBlock } from "../../../../components/States";
import { causaDelError, identificadorDelError } from "../../../../components/errorPresentation";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { apiExportarHallazgosPorCaso, type CasoPorFamilias, type HallazgosPorCaso } from "../../../../api/validacionPorCaso";
import type { LecturaPorCaso } from "../useHallazgosPorCaso";
import { conteo } from "../modeloHallazgos";
import { paginaDeCasos } from "./modeloTablaDeCasos";
import { CASOS_POR_PAGINA_MATRIZ, columnasDeLaMatriz, filasDeLaMatriz, marcasEn, nombreDelCaso, valorDeLaCelda, type ColumnaDeLaMatriz } from "./modeloMatrizPorCaso";
import { useDesbordeHorizontal } from "./useDesbordeHorizontal";
import "./matriz-por-caso.css";

const TODAS = "__todas__";

/** La celda elegida: el caso, la familia y, con las columnas por regla, la regla. */
type Celda = { caso: string; familia: string; regla?: string };

/** La intensidad de una celda: una regla, unas pocas o muchas. */
function nivel(n: number): "1" | "2" | "3" {
  if (n >= 10) return "3";
  if (n >= 2) return "2";
  return "1";
}

export function MatrizPorCaso({
  lectura,
  baseNombre,
  ocupado,
  onReintentar,
  onAbrirCaso,
  onVerHallazgo,
}: {
  lectura: LecturaPorCaso;
  baseNombre: string | null;
  ocupado: boolean;
  onReintentar: () => void;
  /** Abre el caso completo; `lista` son los casos que se recorren desde su panel. */
  onAbrirCaso: (id: string, lista: string[]) => void;
  /** Abre el hallazgo de una regla en la lectura por regla. */
  onVerHallazgo: (idRegla: string) => void;
}) {
  const datos = lectura.fase === "lista" ? lectura.datos : null;
  const [familia, setFamilia] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [elegida, setElegida] = useState<Celda | null>(null);
  const [paginaPedida, setPaginaPedida] = useState(0);
  const excel = useGeneracion({ titulo: "Hallazgos por caso", modulo: "Procesamiento", formato: "xlsx", articulo: "los" });
  // Otra auditoría: la familia elegida puede no existir y la celda tampoco.
  useEffect(() => {
    if (familia && datos && !datos.familias.some((f) => f.familia === familia)) setFamilia(null);
  }, [datos, familia]);
  const filas = useMemo(() => (datos ? filasDeLaMatriz(datos.casos, familia, busqueda) : []), [busqueda, datos, familia]);
  useEffect(() => setPaginaPedida(0), [busqueda, familia, datos]);
  const pagina = paginaDeCasos(filas.length, paginaPedida, CASOS_POR_PAGINA_MATRIZ);
  const enPagina = filas.slice(pagina.desde, pagina.hasta);
  const idsVisibles = useMemo(() => filas.map((c) => c.id), [filas]);
  const casoElegido = elegida && datos ? datos.casos.find((c) => c.id === elegida.caso) ?? null : null;

  const arriba = useRef<HTMLDivElement>(null);
  const tablaRef = useRef<HTMLDivElement>(null);
  const desborde = useDesbordeHorizontal(tablaRef);
  const irAPagina = (p: number) => {
    setPaginaPedida(p);
    window.requestAnimationFrame(() => arriba.current?.scrollIntoView({ block: "start" }));
  };

  const familias = datos?.familias ?? [];
  // Sin familia elegida, una columna por familia; con una, una por cada regla de esa familia.
  const columnas = useMemo(() => (datos ? columnasDeLaMatriz(datos, familia) : []), [datos, familia]);
  const plantilla = {
    "--pulso-mc-familias": String(Math.max(1, columnas.length)),
  } as CSSProperties;
  const nCasos = datos ? datos.casos.length : null;

  let cuerpo;
  if (lectura.fase === "error") {
    cuerpo = (
      <div className="pulso-hz-error">
        <ErrorBlock
          label="No se pudieron leer los hallazgos por caso"
          causa={causaDelError(lectura.mensaje)}
          queda="La cola y las decisiones ya guardadas no cambiaron."
          identificador={identificadorDelError(lectura.mensaje)}
          acciones={(
            <PulsoButton variant="primary" size="lg" onClick={onReintentar}>
              <RefreshCw size={14} aria-hidden="true" />
              Reintentar
            </PulsoButton>
          )}
        />
      </div>
    );
  } else if (!datos) {
    cuerpo = <CargaDeBloque label="Leyendo los hallazgos de cada caso" />;
  } else if (!datos.casos.length) {
    cuerpo = (
      <div className="pulso-hz-vacio">
        <EstadoVacio tamano="normal" icono={<Inbox size={20} />} titulo="Ningún caso tiene hallazgos" descripcion="La última auditoría no marcó ningún caso." />
      </div>
    );
  } else {
    cuerpo = (
      <div className="pulso-hz-casos pulso-mc" ref={arriba}>
        <div className="pulso-hz-seleccion">
          <span>
            <b>{formatoConteo(filas.length)}</b> {filas.length === 1 ? "caso" : "casos"}
            {datos.nCasosEvaluados !== null ? ` de ${formatoConteo(datos.nCasosEvaluados)} evaluados` : null}
          </span>
          <span className="pulso-hz-seleccion-hueco" />
          <PulsoSelect
            size="sm"
            className="pulso-mc-familia"
            ariaLabel="Familia de reglas"
            value={familia ?? TODAS}
            onValueChange={(v) => setFamilia(v === TODAS ? null : v)}
            options={[
              { value: TODAS, label: "Todas las familias" },
              ...familias.map((f) => ({ value: f.familia, label: `${f.nombre} (${formatoConteo(f.nCasos)})`, textValue: f.nombre })),
            ]}
          />
          <label className="pulso-hz-busca">
            <Search size={14} aria-hidden="true" />
            <PulsoInput
              size="sm"
              type="search"
              value={busqueda}
              placeholder="Buscar un caso"
              aria-label="Buscar un caso por su número"
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </label>
        </div>
        <div
          className="pulso-hz-tabla pulso-mc-tabla"
          role="table"
          aria-label="Hallazgos por caso"
          aria-rowcount={filas.length + 1}
          style={plantilla}
          data-qa-geometry-group="validacion/hallazgos-por-caso"
          data-qa-geometry-contract="intrinsic"
          data-desborde={desborde === "ninguno" ? undefined : desborde}
          data-columnas={familia ? "regla" : "familia"}
          ref={tablaRef}
          tabIndex={0}
        >
          <div className="pulso-hz-tabla-fila pulso-hz-tabla-cabecera" role="row" aria-rowindex={1}>
            <span role="columnheader">
              <span className="pulso-hz-cabecera-rotulo">{datos.numeroEncuesta ? datos.numeroEncuesta.etiqueta ?? "N.º de encuesta" : "Caso"}</span>
            </span>
            {columnas.map((c) => (
              <span
                key={c.clave}
                role="columnheader"
                data-col="familia"
                title={c.tipo === "familia"
                  ? `${c.nombre}: ${conteo(c.nCasos, "caso", "casos")}, ${conteo(c.nReglas, "regla", "reglas")}`
                  : `${c.nombre}: ${conteo(c.nCasos, "caso", "casos")}`}
              >
                <span className="pulso-mc-cabecera-nombre">{c.nombre}</span>
                <span className="pulso-hz-cabecera-detalle">{conteo(c.nCasos, "caso", "casos")}</span>
              </span>
            ))}
            <span role="columnheader" className="pulso-mc-total">
              {familia ? (
                <span className="pulso-mc-cabecera-familia-total">
                  <span className="pulso-hz-cabecera-rotulo">Total</span>
                  <span className="pulso-hz-cabecera-detalle">en la familia</span>
                </span>
              ) : "Total"}
            </span>
          </div>
          {filas.length === 0 ? (
            <div className="pulso-hz-tabla-fila pulso-hz-tabla-vacia" role="row">
              <span role="cell">Ningún caso coincide con la búsqueda.</span>
            </div>
          ) : enPagina.map((c, i) => (
            <FilaDelCaso
              key={c.id}
              caso={c}
              indice={pagina.desde + i + 2}
              columnas={columnas}
              total={familia ? marcasEn(c, familia) : c.total}
              elegida={elegida?.caso === c.id ? elegida : null}
              onElegir={(f, regla) => setElegida({ caso: c.id, familia: f, regla })}
              onAbrirCaso={() => onAbrirCaso(c.id, idsVisibles)}
            />
          ))}
        </div>
        {pagina.paginas > 1 ? (
          <nav className="pulso-hz-paginas" aria-label="Páginas de casos">
            <span className="pulso-hz-paginas-tramo">
              Casos <b>{formatoConteo(pagina.desde + 1)}</b> a <b>{formatoConteo(pagina.hasta)}</b> de {formatoConteo(filas.length)}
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

  return (
    <>
      <PanelDeMesa
        zona="por-caso"
        titulo="Hallazgos por caso"
        etiquetaCuerpo="Hallazgos por caso"
        conteo={nCasos !== null ? conteo(nCasos, "caso", "casos") : undefined}
        ocupado={ocupado || lectura.fase === "cargando"}
        acciones={datos && datos.casos.length ? (
          <span className="pulso-mc-entrega">
            <PulsoButton
              variant="secondary"
              size="sm"
              disabled={excel.estado.fase === "en_curso" || ocupado}
              onClick={() => void excel.ejecutar(() => apiExportarHallazgosPorCaso(baseNombre))}
            >
              <FileSpreadsheet size={14} aria-hidden="true" />
              Exportar a Excel
            </PulsoButton>
            <ContenedorEntregable estado={excel.estado} forma="anclada" onCerrar={excel.cerrar} />
          </span>
        ) : undefined}
      >
        {/* Con la lectura publica la marca; sin casos o con su error, el vacío y su motivo; mientras lee, false. */}
        <div
          data-audit-ready={lectura.fase === "error" ? "vacio:por-caso-ilegible" : datos ? (datos.casos.length ? "validacion-hallazgos-por-caso" : "vacio:sin-casos-con-hallazgos") : "false"}
          className="pulso-mc-lectura"
        >
          {cuerpo}
        </div>
      </PanelDeMesa>
      <DetalleDeLaCelda
        datos={datos}
        caso={casoElegido}
        familia={elegida?.familia ?? null}
        regla={elegida?.regla ?? null}
        onFamilia={(f) => elegida && setElegida({ caso: elegida.caso, familia: f })}
        onVerHallazgo={onVerHallazgo}
        onAbrirCaso={() => casoElegido && onAbrirCaso(casoElegido.id, idsVisibles)}
      />
    </>
  );
}

function FilaDelCaso({
  caso,
  indice,
  columnas,
  total,
  elegida,
  onElegir,
  onAbrirCaso,
}: {
  caso: CasoPorFamilias;
  indice: number;
  columnas: readonly ColumnaDeLaMatriz[];
  /** El total de la fila: todas sus reglas o, con las columnas por regla, las de la familia. */
  total: number;
  elegida: Celda | null;
  onElegir: (familia: string, regla?: string) => void;
  onAbrirCaso: () => void;
}) {
  const nombre = nombreDelCaso(caso);
  return (
    <div className="pulso-hz-tabla-fila" role="row" aria-rowindex={indice} data-marcada={elegida ? "" : undefined}>
      <span role="cell">
        <button type="button" className="pulso-hz-casoid" title={`Ver el caso completo. ${nombre.titulo}`} onClick={onAbrirCaso}>
          {nombre.texto}
        </button>
      </span>
      {columnas.map((col) => {
        const n = valorDeLaCelda(caso, col);
        return (
          <span key={col.clave} role="cell" data-col="familia">
            {n > 0 && col.tipo === "familia" ? (
              <button
                type="button"
                className="pulso-mc-cifra"
                data-nivel={nivel(n)}
                aria-pressed={elegida?.familia === col.familia}
                aria-label={`${nombre.texto}, ${col.nombre}: ${conteo(n, "regla", "reglas")}`}
                onClick={() => onElegir(col.familia)}
              >
                {formatoConteo(n)}
              </button>
            ) : n > 0 ? (
              <button
                type="button"
                className="pulso-mc-cifra pulso-mc-cifra--marca"
                data-nivel="2"
                aria-pressed={elegida?.regla === col.clave}
                aria-label={`${nombre.texto}: lo marca ${col.nombre}`}
                title={col.nombre}
                onClick={() => onElegir(col.familia, col.clave)}
              >
                <Check size={14} aria-hidden="true" />
              </button>
            ) : null}
          </span>
        );
      })}
      <span role="cell" className="pulso-mc-total">{formatoConteo(total)}</span>
    </div>
  );
}

function DetalleDeLaCelda({
  datos,
  caso,
  familia,
  regla,
  onFamilia,
  onVerHallazgo,
  onAbrirCaso,
}: {
  datos: HallazgosPorCaso | null;
  caso: CasoPorFamilias | null;
  familia: string | null;
  /** La regla de la celda elegida, con las columnas por regla: se resalta en la lista. */
  regla: string | null;
  onFamilia: (familia: string) => void;
  onVerHallazgo: (idRegla: string) => void;
  onAbrirCaso: () => void;
}) {
  if (!datos || !caso || !familia) {
    return (
      <PanelDeMesa zona="celda-por-caso" titulo="Reglas del caso">
        <div className="pulso-hz-vacio">
          <EstadoVacio tamano="normal" icono={<Inbox size={20} />} titulo="Sin celda elegida" descripcion="Elige una cifra de la tabla para ver qué reglas marcan al caso." />
        </div>
      </PanelDeMesa>
    );
  }
  const nombre = nombreDelCaso(caso);
  const ids = caso.celdas[familia] ?? [];
  const deLaFamilia = datos.familias.find((f) => f.familia === familia);
  const otras = datos.familias.filter((f) => f.familia !== familia && marcasEn(caso, f.familia) > 0);
  return (
    <PanelDeMesa
      zona="celda-por-caso"
      titulo={<span title={nombre.titulo}>{nombre.texto}</span>}
      etiquetaCuerpo="Reglas del caso"
      conteo={conteo(caso.total, "regla", "reglas")}
      pie={(
        <PulsoButton variant="primary" size="lg" onClick={onAbrirCaso}>
          Ver el caso completo
        </PulsoButton>
      )}
    >
      <div className="pulso-mc-detalle">
        <section className="pulso-mc-bloque" aria-label={deLaFamilia?.nombre ?? familia}>
          <h3 className="pulso-mc-bloque-titulo">
            {deLaFamilia?.nombre ?? familia}
            <span className="pulso-mc-bloque-cuenta">{formatoConteo(ids.length)}</span>
          </h3>
          <ul className="pulso-mc-reglas">
            {ids.map((id) => {
              const r = datos.reglas[id];
              return (
                <li key={id} data-elegida={regla === id ? "" : undefined}>
                  <button type="button" className="pulso-mc-regla" onClick={() => onVerHallazgo(id)} title="Abrir el hallazgo de esta regla">
                    <span className="pulso-mc-regla-nombre">{r?.nombre ?? id}</span>
                    <span className="pulso-mc-regla-casos">{r ? conteo(r.nCasos, "caso", "casos") : null}</span>
                    <ExternalLink size={14} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
        {otras.length > 0 ? (
          <section className="pulso-mc-bloque" aria-label="Otras familias del caso">
            <h3 className="pulso-mc-bloque-titulo">Otras familias del caso</h3>
            <ul className="pulso-mc-otras">
              {otras.map((f) => (
                <li key={f.familia}>
                  <button type="button" className="pulso-mc-otra" onClick={() => onFamilia(f.familia)}>
                    <span>{f.nombre}</span>
                    <b>{formatoConteo(marcasEn(caso, f.familia))}</b>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </PanelDeMesa>
  );
}
