// La lista de contactos, paginada en el backend: correo (pegado a la izquierda),
// nombre, estado, enlace y si respondió —lo que se revisa siempre— y después
// las columnas de control, que son las que se van a la derecha en anchos
// angostos. La búsqueda, el estado,
// la respuesta y los filtros del tablero se aplican allá; aquí solo se pinta
// la página que llegó.
//
// No es dueña de scroll vertical: crece con su página (50 filas) dentro del
// panel, que es el único dueño. Las columnas que no caben se desplazan en
// horizontal dentro de la tabla, con la sombra que avisa que hay más.

import { useMemo, useRef, type ReactNode } from "react";

import type { ColumnaDeContactos, FiltroDeEstado, FiltroDeRespuesta, PaginaDeContactos } from "../../../../api/mailContactos";
import { MOTIVOS_NO_CONTACTAR, type CuentaDeDestinatarios, type MotivoNoContactar } from "../../../../api/mailDestinatarios";
import { alClicDeFilaQueReenvia } from "../../../../components/filaQueReenvia";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { AccionesDeSeleccion } from "../../../../components/seleccion/AccionesDeSeleccion";
import type { AccionDeSeleccion } from "../../../../components/seleccion/accionesModelo";
import { CasillaDeSeleccion } from "../../../../components/seleccion/CasillaDeSeleccion";
import { useSeleccionDeFilas } from "../../../../components/seleccion/useSeleccionDeFilas";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { ArrowRight, ChevronLeft, ChevronRight, Search, Users } from "../../../../vendor/lucide-react";
import { TableScroll } from "../../TableScroll";
import { ROTULO_DEL_RENGLON, motivosFuera, quedanFuera } from "../cuentaDeDestinatarios";
import { cifraDeLaLista, columnasDeLaLista, paginas, rangoDePagina, textoDeRespuesta } from "./modeloContactos";
import { useContactosStore } from "./store";
import { CargaDeBloque } from "../../../../components/CargaDeBloque";

type Props = {
  lista: PaginaDeContactos | null;
  control: readonly string[];
  respuestasLeidas: boolean;
  cargando: boolean;
  error: string;
  conFiltros: boolean;
  /** Efectivos del mismo corte (los filtros del tablero); `null` si no aplica. */
  efectivos: number | null;
  cuenta: CuentaDeDestinatarios | null;
  /** Los filtros del perfil, que también rigen aquí. */
  filtros?: ReactNode;
  /** La fila con la ficha abierta. */
  abierta: number | null;
  onAbrir: (fila: number) => void;
  onMarcar: (correos: readonly string[], motivo: MotivoNoContactar | null) => Promise<void>;
  /** Un control más junto al título de la lista. */
  accion?: ReactNode;
};

/** Solo los estados que tienen a alguien, más el elegido aunque se haya quedado sin nadie. */
export function opcionesDeEstado(cuenta: CuentaDeDestinatarios | null, elegido: FiltroDeEstado): { id: FiltroDeEstado; label: string }[] {
  const con = (label: string, n: number) => `${label} (${formatoConteo(n)})`;
  const opciones: { id: FiltroDeEstado; label: string }[] = [{ id: "todos", label: "Todos los estados" }];
  if (cuenta) {
    opciones.push({ id: "reciben", label: con("Reciben", cuenta.reciben) });
    if (quedanFuera(cuenta)) opciones.push({ id: "fuera", label: con("No reciben", quedanFuera(cuenta)) });
    for (const m of motivosFuera(cuenta)) opciones.push({ id: m.id, label: con(m.rotulo, m.personas) });
  }
  if (!opciones.some((o) => o.id === elegido)) {
    opciones.push({ id: elegido, label: elegido === "fuera" ? "No reciben" : elegido === "todos" ? "Todos los estados" : ROTULO_DEL_RENGLON[elegido] });
  }
  return opciones;
}

const MOTIVOS = Object.keys(MOTIVOS_NO_CONTACTAR) as MotivoNoContactar[];

const RESPUESTAS: { id: FiltroDeRespuesta; label: string }[] = [
  { id: "todos", label: "Respondieron o no" },
  { id: "si", label: "Respondieron" },
  { id: "no", label: "No respondieron" },
  { id: "parcial", label: "A medias" },
];

export function ListaDeContactos({ lista, control, respuestasLeidas, cargando, error, conFiltros, efectivos, cuenta, filtros, abierta, onAbrir, onMarcar, accion }: Props) {
  const busqueda = useContactosStore((s) => s.busqueda);
  const estado = useContactosStore((s) => s.estado);
  const respondio = useContactosStore((s) => s.respondio);
  const pagina = useContactosStore((s) => s.pagina);
  const todas = useContactosStore((s) => s.todasLasColumnas);
  const st = useContactosStore.getState;
  const columnas: ColumnaDeContactos[] = lista ? columnasDeLaLista(lista.columnas, control, todas) : [];
  const total = lista?.total ?? 0;
  const ultima = lista ? paginas(lista.per_page, total) : 1;
  const hayCriterio = Boolean(busqueda.trim()) || estado !== "todos" || respondio !== "todos";
  const otrasColumnas = lista ? lista.columnas.length > columnas.length : false;

  // Solo se elige a quien tiene un correo propio en la lista: las demás filas no reciben de todos modos.
  const elegibles = useMemo(() => (lista?.rows ?? []).filter((f) => f.estado === "efectivo"), [lista?.rows]);
  const seleccion = useSeleccionDeFilas(useMemo(() => elegibles.map((f) => String(f.fila)), [elegibles]));
  const marco = useRef<HTMLDivElement>(null);
  const elegidas = elegibles.filter((f) => seleccion.esta(String(f.fila)));
  const marcadas = elegidas.filter((f) => f.no_contactar);
  const aplicar = (filas: typeof elegidas, motivo: MotivoNoContactar | null) => onMarcar(filas.map((f) => f.email), motivo).then(seleccion.limpiar);
  const acciones: AccionDeSeleccion[] = [
    { id: "volver", rotulo: "Volver a contactar", aplica: marcadas.length, ejecutar: () => aplicar(marcadas, null) },
    ...MOTIVOS.map((m) => {
      const suyas = elegidas.filter((f) => f.no_contactar !== m);
      return { id: m, rotulo: `No contactar: ${MOTIVOS_NO_CONTACTAR[m].charAt(0).toLocaleLowerCase("es")}${MOTIVOS_NO_CONTACTAR[m].slice(1)}`, sinonimos: ["baja", "excluir"], aplica: suyas.length, ejecutar: () => aplicar(suyas, m) };
    }),
  ];

  return (
    <section className="rec-contactos-seccion" aria-labelledby="rec-contactos-lista-titulo" data-testid="contactos-lista">
      <header className="rec-contactos-seccion-cabecera">
        <h2 id="rec-contactos-lista-titulo" className="rec-contactos-titulo">
          <Users size={16} aria-hidden />
          Lista
          <span className="rec-contactos-titulo-cifra">
            {/* El tablero cuenta efectivos y la lista todos los estados: con la
                misma búsqueda y estado, las dos cifras se leen juntas. */}
            {lista ? cifraDeLaLista(total, hayCriterio ? null : efectivos, conFiltros) : ""}
          </span>
        </h2>
        {accion}
        <div className="rec-contactos-herramientas" role="search" aria-label="Buscar en la lista">
          <label className="rec-contactos-buscar">
            <Search size={14} aria-hidden />
            <input
              type="search"
              aria-label="Buscar por correo o nombre"
              placeholder="Correo o nombre"
              value={busqueda}
              onChange={(e) => st().setBusqueda(e.target.value)}
            />
          </label>
          <select aria-label="Estado del contacto" value={estado} onChange={(e) => st().setEstado(e.target.value as FiltroDeEstado)}>
            {opcionesDeEstado(cuenta, estado).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
          <select
            aria-label="Si respondió"
            value={respondio}
            disabled={!respuestasLeidas}
            title={respuestasLeidas ? undefined : "Disponible cuando se lea quién respondió"}
            onChange={(e) => st().setRespondio(e.target.value as FiltroDeRespuesta)}
          >
            {RESPUESTAS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
          {otrasColumnas || todas ? (
            <PulsoSwitch size="sm" label="Todas las columnas" ariaLabel="Todas las columnas" checked={todas} onCheckedChange={(v) => st().setTodasLasColumnas(v)} />
          ) : null}
        </div>
      </header>
      {filtros}

      {error ? (
        <div className="rec-contactos-vacio-caja is-error" role="alert" data-qa-geometry-capacity="owned">
          <p>{error}</p>
          <PulsoButton variant="secondary" size="sm" onClick={() => st().refrescar()}>Reintentar</PulsoButton>
        </div>
      ) : lista && lista.rows.length === 0 ? (
        <div className="rec-contactos-vacio-caja" data-qa-geometry-capacity="owned">
          <p>
            {busqueda.trim()
              ? `Ningún contacto coincide con "${busqueda.trim()}".`
              : hayCriterio || conFiltros
                ? "Ningún contacto cumple esta combinación."
                : "La lista está vacía."}
          </p>
          {hayCriterio ? (
            <PulsoButton
              variant="secondary"
              size="sm"
              onClick={() => { st().setBusqueda(""); st().setEstado("todos"); st().setRespondio("todos"); }}
            >
              Quitar búsqueda y estado
            </PulsoButton>
          ) : null}
        </div>
      ) : lista ? (
        <div ref={marco} className="rec-contactos-lista-marco">
          <TableScroll className="rec-contactos-tabla-scroll rec-contactos-lista-scroll" aria-busy={cargando || undefined}>
            <table className="rec-contactos-tabla rec-contactos-lista-tabla">
              <caption className="pulso-sr-only">Contactos, {rangoDePagina(lista.page, lista.per_page, total)}</caption>
              <thead>
                <tr>
                  <th scope="col" className="is-casilla"><CasillaDeSeleccion seleccion={seleccion} nombre="Seleccionar los contactos de esta página" /></th>
                  <th scope="col">Correo</th>
                  <th scope="col">Nombre</th>
                  <th scope="col">Estado</th>
                  <th scope="col" title="Se crea al generar los enlaces y va al final del enlace de cada persona">Código personal</th>
                  {respuestasLeidas ? <th scope="col">Respondió</th> : null}
                  {columnas.map((c) => <th key={c.key} scope="col">{c.label}</th>)}
                </tr>
              </thead>
              <tbody data-filas-reenvian="" data-clic-delegado="la fila entera reenvía al botón del correo; el teclado entra por ese botón" onClick={alClicDeFilaQueReenvia}>
                {lista.rows.map((fila) => (
                  <tr
                    key={fila.fila}
                    className={seleccion.esta(String(fila.fila)) ? "is-seleccionada" : undefined}
                    aria-current={fila.fila === abierta ? "true" : undefined}
                  >
                    <td className="is-casilla">
                      {fila.estado === "efectivo" ? <CasillaDeSeleccion seleccion={seleccion} clave={String(fila.fila)} nombre={`Seleccionar ${fila.email}`} /> : null}
                    </td>
                    <th scope="row" className="rec-contactos-correo">
                      {fila.estado === "efectivo" ? (
                        <button type="button" onClick={() => onAbrir(fila.fila)}>{fila.email}</button>
                      ) : fila.email || <span className="rec-contactos-sin">sin correo</span>}
                    </th>
                    <td className="rec-contactos-nombre" title={fila.nombre || undefined}>{fila.nombre || <span className="rec-contactos-sin">Sin nombre</span>}</td>
                    <td>
                      <span
                        className={`rec-contactos-estado is-${fila.renglon ?? "desconocido"}`}
                        title={fila.no_contactar ? MOTIVOS_NO_CONTACTAR[fila.no_contactar] : undefined}
                      >
                        {fila.renglon ? ROTULO_DEL_RENGLON[fila.renglon] : "—"}
                      </span>
                    </td>
                    <td className="rec-contactos-codigo">
                      {fila.codigo ? <code>{fila.codigo}</code> : fila.tiene_enlace ? "Sí" : <span className="rec-contactos-sin">—</span>}
                    </td>
                    {respuestasLeidas ? (
                      <td className={fila.a_medias && !fila.respondio ? "rec-contactos-a-medias" : undefined}>{textoDeRespuesta(fila)}</td>
                    ) : null}
                    {columnas.map((c) => (
                      <td key={c.key}>{fila.valores[c.key] ?? <span className="rec-contactos-sin">—</span>}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
          <AccionesDeSeleccion seleccion={seleccion} acciones={acciones} unidad={["contacto", "contactos"]} marco={marco} />
          <nav className="rec-contactos-paginacion" aria-label="Páginas de la lista">
            <span className="rec-contactos-paginacion-rango">{rangoDePagina(lista.page, lista.per_page, total)}</span>
            {/* Visible solo si la tabla esconde columnas a la derecha (CSS lee
                la clase que TableScroll calcula con el ancho real). */}
            <span className="rec-contactos-mas-columnas">
              Hay más columnas a la derecha
              <ArrowRight size={13} aria-hidden />
            </span>
            <PulsoButton
              variant="ghost"
              size="sm"
              disabled={pagina <= 1 || cargando}
              onClick={() => st().setPagina(pagina - 1)}
            >
              <ChevronLeft size={14} aria-hidden />
              Anterior
            </PulsoButton>
            <span className="rec-contactos-paginacion-pagina">
              Página {pagina} de {ultima}
            </span>
            <PulsoButton
              variant="ghost"
              size="sm"
              disabled={pagina >= ultima || cargando}
              onClick={() => st().setPagina(pagina + 1)}
            >
              Siguiente
              <ChevronRight size={14} aria-hidden />
            </PulsoButton>
          </nav>
        </div>
      ) : (
        <CargaDeBloque label="Leyendo la lista" />
      )}
    </section>
  );
}
