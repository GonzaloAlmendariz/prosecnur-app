/**
 * Capa de edición sobre la escena dibujada (prototipo aprobado, `escenario.js`, modo editable): un botón encima de
 * cada pieza que se puede elegir o escribir. Elegir un bloque muestra sus opciones en Encuadre; elegir un elemento
 * lo marca en Elementos; una imagen o una forma elegida se mueve y se agranda en sitio (`CajaMovible`); el titular y
 * el texto de apoyo se escriben sobre la escena (`EdicionEnSitio`). Todos los botones tienen nombre accesible y se
 * recorren con Tab: elegir y escribir también funcionan con el teclado.
 *
 * Las piezas se miden en reposo (`medirEscenario`): de nuevo al terminar el viaje, al cambiar la escena o sus cifras
 * y al cambiar el tamaño del marco.
 */

import { useEffect, useLayoutEffect, useState, type RefObject } from "react";

import { useRecorridosStore } from "../estado/useRecorridosStore";
import { rotulosDelBloque } from "../modelo/bases";
import { cambiarElemento, ponerTexto } from "../modelo/operacionesDeEscenas";
import type { CajaDeElemento, ElementoDeEscena } from "../modelo/tipos";
import { editarLaEscenaAlArrastrar } from "./accionesDeEscenas";
import { useArmado } from "./armado";
import { CajaMovible } from "./CajaMovible";
import { EdicionEnSitio, letraDe, type LetraDelTexto } from "./EdicionEnSitio";
import { NOMBRES_DE_ELEMENTO } from "./ElementoDelPanel";
import { tituloCortoDelBloque } from "./laminasDePartida";
import { medirEscenario, SIN_PIEZAS, type PiezasMedidas, type Rectangulo } from "./medirEscenario";

/** Lo que tarda en asentarse un viaje entre escenas antes de volver a medir. */
const TRAS_EL_VIAJE_MS = 700;

type Edicion = { campo: "titular" | "apoyo"; letra: LetraDelTexto; rect: Rectangulo };

const cajaLibre = (el: ElementoDeEscena): CajaDeElemento | null => (el.tipo === "forma" ? el.caja : el.tipo === "imagen" ? el.caja : null);

export function CapaDeEdicion({ marco }: { marco: RefObject<HTMLDivElement | null> }) {
  const a = useArmado();
  const eleccion = useRecorridosStore((s) => (s.eleccion && s.eleccion.paso === a.paso.id ? s.eleccion : null));
  const [piezas, setPiezas] = useState<PiezasMedidas>(SIN_PIEZAS);
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const e = a.dibujada;

  useLayoutEffect(() => {
    const el = marco.current;
    if (!el) return undefined;
    const medir = () => setPiezas(medirEscenario(el));
    medir();
    const t = window.setTimeout(medir, TRAS_EL_VIAJE_MS);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(medir);
    ro?.observe(el);
    return () => {
      window.clearTimeout(t);
      ro?.disconnect();
    };
  }, [marco, e, a.cargas.porGrupo]);

  // Otra escena: lo que se escribía en sitio se cierra.
  useEffect(() => setEdicion(null), [a.paso.id]);

  const nombreDeEntrada = (clave: string): string => {
    const x = a.resuelta.entradas.find((y) => y.clave === clave);
    if (!x?.original) return "el gráfico";
    if (!x.pagina) return typeof x.original.aspecto.titulo === "string" && x.original.aspecto.titulo.trim() ? x.original.aspecto.titulo.trim() : "el gráfico propio";
    return tituloCortoDelBloque({ pagina: x.pagina, bloque: x.original }, rotulosDelBloque(a.tablero, x.pagina, x.original)) || "el gráfico";
  };
  const elegir = (tipo: "bloque" | "elemento", clave: string) => {
    const ya = eleccion?.tipo === tipo && eleccion.clave === clave;
    const s = useRecorridosStore.getState();
    s.elegirEnEscena(ya ? null : { paso: a.paso.id, tipo, clave });
    if (!ya) s.alternarGrupo(tipo === "bloque" ? "encuadre" : "elementos", true);
  };
  const escribir = (campo: Edicion["campo"]) => {
    const el = marco.current?.querySelector(`.tb-esc-capa:not(.is-saliendo) .tb-esc-${campo}`);
    const rect = campo === "titular" ? piezas.titular : piezas.apoyo;
    if (el && rect) setEdicion({ campo, letra: letraDe(el, piezas.k), rect });
  };
  const libres = e.elementos.filter((el) => cajaLibre(el) !== null);

  return (
    <div className={`tablero-arm-capa${edicion ? ` is-escribiendo-${edicion.campo}` : ""}`}>
      {eleccion ? <button type="button" className="tablero-arm-fondo" aria-label="Soltar lo elegido" onClick={() => useRecorridosStore.getState().elegirEnEscena(null)} /> : null}
      {piezas.bloques.map(({ clave, rect }) => {
        const elegido = eleccion?.tipo === "bloque" && eleccion.clave === clave;
        const nombre = nombreDeEntrada(clave);
        return (
          <button
            key={clave}
            type="button"
            className={`tablero-arm-pieza is-bloque${elegido ? " is-elegida" : ""}`}
            style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
            aria-pressed={elegido}
            aria-label={`Elegir ${nombre}`}
            onClick={() => elegir("bloque", clave)}
          />
        );
      })}
      {piezas.elementos.map(({ id, rect }) => {
        const el = e.elementos.find((x) => x.id === id);
        if (!el || (cajaLibre(el) && eleccion?.tipo === "elemento" && eleccion.clave === id)) return null;
        const elegido = eleccion?.tipo === "elemento" && eleccion.clave === id;
        return (
          <button
            key={id}
            type="button"
            className={`tablero-arm-pieza is-elemento${elegido ? " is-elegida" : ""}`}
            style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
            aria-pressed={elegido}
            aria-label={`Elegir ${NOMBRES_DE_ELEMENTO[el.tipo].toLocaleLowerCase("es")}`}
            onClick={() => elegir("elemento", id)}
          />
        );
      })}
      {libres.map((el) => {
        const caja = cajaLibre(el);
        if (!caja || eleccion?.tipo !== "elemento" || eleccion.clave !== el.id) return null;
        const otras = libres.filter((x) => x.id !== el.id).flatMap((x) => {
          const c = cajaLibre(x);
          return c ? [c] : [];
        });
        return (
          <CajaMovible
            key={el.id}
            nombre={NOMBRES_DE_ELEMENTO[el.tipo]}
            caja={caja}
            k={piezas.k}
            otras={otras}
            alCambiar={(nueva, primero) => editarLaEscenaAlArrastrar(a.recorrido.id, a.paso.id, (x) => cambiarElemento(x, el.id, { caja: nueva }), primero)}
          />
        );
      })}
      {piezas.titular && !edicion ? (
        <button type="button" className="tablero-arm-pieza is-texto" style={{ left: piezas.titular.x, top: piezas.titular.y, width: piezas.titular.w, height: piezas.titular.h }} aria-label="Escribir el titular" onClick={() => escribir("titular")} />
      ) : null}
      {piezas.apoyo && !edicion ? (
        <button type="button" className="tablero-arm-pieza is-texto" style={{ left: piezas.apoyo.x, top: piezas.apoyo.y, width: piezas.apoyo.w, height: piezas.apoyo.h }} aria-label="Escribir el texto de apoyo" onClick={() => escribir("apoyo")} />
      ) : null}
      {edicion ? (
        <EdicionEnSitio
          key={edicion.campo}
          paso={a.paso.id}
          campo={edicion.campo}
          valor={a.escena[edicion.campo]}
          largoMaximo={edicion.campo === "titular" ? 300 : 1000}
          rect={edicion.rect}
          letra={edicion.letra}
          rotulo={edicion.campo === "titular" ? "Titular" : "Texto de apoyo"}
          alGuardar={(texto) => a.editar((x) => ponerTexto(x, { [edicion.campo]: texto }))}
          alTerminar={() => setEdicion(null)}
        />
      ) : null}
    </div>
  );
}
