// Los grupos de respuestas de un gráfico (modeloGruposRespuestas.ts): arriba, los grupos con su nombre; debajo, cada
// respuesta con el grupo al que va. En "Casos por público" lo que se agrupa son las bases.

import { useId, useRef, useState, type ReactNode } from "react";
import { Plus, RefreshCw, X } from "../../../vendor/lucide-react";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { filasAPartes, mismasPartes, partesAFilas, type FilaParte } from "./argsDatosGrafico";
import { asignar, avisoGrupoRespuestas, grupoDe, nombreDeGrupo, SIN_GRUPO, type OpcionDeGrupo } from "./modeloGruposRespuestas";
import { useCategoriasGrafico } from "./useCategoriasGrafico";
import "./gruposRespuestas.css";

type Comunes = {
  id: string;
  etiqueta: ReactNode;
  /** Rótulo del campo, para el lector de pantalla ("Tipos", "Grupos de públicos"). */
  rotulo: string;
  valor: unknown;
  onCambio: (v: Record<string, unknown>[] | null) => void;
};

/** Los grupos de una pregunta: sus respuestas se leen del estudio. */
export function GruposDePregunta({ variable, scope, graficador, falta, ...resto }: Comunes & {
  variable: string; scope: "active" | "consolidated"; graficador: string;
  /** Lo que se dice cuando todavía no hay de dónde leer las respuestas. */
  falta: string;
}) {
  const estado = useCategoriasGrafico(variable, scope, graficador);
  if (!variable) return <Marco {...resto}><p className="pulso-f6-dato-ayuda" role="note">{falta}</p></Marco>;
  if (estado.fase === "cargando") return <Marco {...resto}><p className="pulso-f6-dato-ayuda" role="status">Leyendo las respuestas.</p></Marco>;
  if (estado.fase === "sin_lista") return <Marco {...resto}><p className="pulso-f6-dato-ayuda" role="note">La pregunta no tiene una lista de respuestas.</p></Marco>;
  if (estado.fase === "error") {
    return (
      <Marco {...resto}>
        <p className="pulso-f6-dato-ayuda is-aviso" role="alert">{estado.mensaje}</p>
        <PulsoButton variant="secondary" size="sm" className="pulso-f6-dato-accion" onClick={estado.reintentar}><RefreshCw size={14} aria-hidden="true" /> Reintentar</PulsoButton>
      </Marco>
    );
  }
  return <GruposRespuestas {...resto} opciones={estado.datos.categorias.map((c) => ({ codigo: c.codigo, etiqueta: c.etiqueta }))} nombreOpcion="Respuesta" />;
}

function Marco({ etiqueta, children }: { etiqueta: ReactNode; children: ReactNode }) {
  return <div className="pulso-f6-dato is-apilado" data-campo="grupos" data-qa="grupos-respuestas">{etiqueta}{children}</div>;
}

export function GruposRespuestas({ id, etiqueta, rotulo, valor, onCambio, opciones, nombreOpcion }: Comunes & {
  opciones: readonly OpcionDeGrupo[]; nombreOpcion: string;
}) {
  const uid = useId();
  const [borrador, setBorrador] = useState<FilaParte[]>(() => partesAFilas(valor));
  const siguiente = useRef(0);
  const porEnfocar = useRef<string | null>(null);
  // Cambió afuera (deshacer, el plan): manda lo guardado.
  const filas = mismasPartes(valor, borrador, "grupos") ? borrador : partesAFilas(valor);
  if (filas !== borrador) setBorrador(filas);
  const aplicar = (nuevas: FilaParte[]) => {
    setBorrador(nuevas);
    if (!mismasPartes(valor, nuevas, "grupos")) onCambio(filasAPartes(nuevas, "grupos"));
  };
  const orden = opciones.map((o) => o.codigo);
  const cosa = /^tipos/i.test(rotulo) ? "tipo" : "grupo";   // como se llama el control
  const elecciones = [{ value: SIN_GRUPO, label: `Sin ${cosa}` }, ...filas.map((f, i) => ({ value: f.clave, label: nombreDeGrupo(f, i) }))];

  return (
    <Marco etiqueta={etiqueta}>
      <div id={id} className="pulso-gr" role="group" aria-label={rotulo}>
        {filas.length > 0 && (
          <ul className="pulso-gr-grupos">
            {filas.map((f, i) => {
              const aviso = avisoGrupoRespuestas(f);
              return (
                <li key={f.clave}>
                  <input className="pulso-f6-input" value={f.rotulo} placeholder={`Nombre del ${cosa}`} aria-label={`Nombre del ${cosa} ${i + 1}`}
                    aria-describedby={aviso ? `${uid}-${f.clave}` : undefined}
                    ref={(el) => { if (el && porEnfocar.current === f.clave) { porEnfocar.current = null; el.focus(); } }}
                    onChange={(e) => aplicar(filas.map((x) => (x.clave === f.clave ? { ...x, rotulo: e.target.value } : x)))} />
                  <PulsoButton variant="icon" tone="quiet" size="sm" intent="remove" aria-label={`Quitar el ${cosa} ${nombreDeGrupo(f, i)}`}
                    onClick={() => aplicar(filas.filter((x) => x.clave !== f.clave))}>
                    <X aria-hidden="true" />
                  </PulsoButton>
                  {aviso && <span id={`${uid}-${f.clave}`} className="pulso-f6-dato-ayuda is-aviso" role="note">{aviso}</span>}
                </li>
              );
            })}
          </ul>
        )}
        <PulsoButton variant="secondary" size="sm" className="pulso-f6-dato-accion" data-qa-geometry-capacity="owned"
          onClick={() => {
            siguiente.current += 1;
            const clave = `nuevo-${siguiente.current}`;
            porEnfocar.current = clave;
            aplicar([...filas, { clave, rotulo: "", codigos: [], resto: {} }]);
          }}>
          <Plus size={14} aria-hidden="true" /> Agregar {cosa}
        </PulsoButton>
        {filas.length > 0 && (
          <ul className="pulso-gr-opciones" aria-label={`${nombreOpcion} y su ${cosa}`}>
            {opciones.map((o, k) => (
              <li key={o.codigo}>
                <label htmlFor={`${uid}-o${k}`}>{o.etiqueta}</label>
                <PulsoSelect id={`${uid}-o${k}`} size="sm" value={grupoDe(filas, o.codigo)} options={elecciones}
                  onValueChange={(v) => aplicar(asignar(filas, o.codigo, v, orden))} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Marco>
  );
}
