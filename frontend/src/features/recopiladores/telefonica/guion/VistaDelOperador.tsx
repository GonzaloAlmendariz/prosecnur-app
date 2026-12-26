// La vista del operador del guion de llamada: la llamada como la lee quien llama, con un caso de ejemplo (los campos
// con su valor), las respuestas a las objeciones y el catálogo de estados con el que registra el resultado. Se dibuja
// con el borrador, así que lo que se escribe a la izquierda se ve aquí al instante. El paso que se edita se resalta.

import { useEffect, useState } from "react";

import type { CasoRevisado } from "../../../../api/materialTelefonicaCasos";
import type { ConfigTelefonica } from "../../../../api/materialTelefonica";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { Phone } from "../../../../vendor/lucide-react";
import { ROTULO_DE_CLASE, statusPorClase, trozosDe, type BorradorDelGuion, type Trozo } from "./modeloGuion";

/** El texto con sus campos resaltados; un campo sin valor de ejemplo muestra su nombre entre corchetes. */
export function TextoConCampos({ texto, valores }: { texto: string; valores: Readonly<Record<string, string>> }) {
  return (
    <>
      {trozosDe(texto, valores).map((t: Trozo, i) =>
        t.tipo === "texto"
          ? <span key={i}>{t.valor}</span>
          : <mark key={i} className={`rec-guion-dato${t.valor ? "" : " is-hueco"}`}>{t.valor ?? `[${t.campo}]`}</mark>,
      )}
    </>
  );
}

type Props = {
  borrador: BorradorDelGuion;
  config: ConfigTelefonica;
  estudio: string;
  activo: string | null;
  onElegirPaso: (id: string) => void;
  /** Un caso de la base de la campaña; sin él, un nombre de ejemplo. */
  caso?: CasoRevisado | null;
};

const SIN_OPERADOR = "";

export function VistaDelOperador({ borrador, config, estudio, activo, onElegirPaso, caso = null }: Props) {
  const operadores = config.responsables;
  const [operador, setOperador] = useState(operadores[0] ?? SIN_OPERADOR);
  const [nombre, setNombre] = useState("Ana");
  // El caso llega después que el guion: entra si todavía no se escribió otro nombre.
  useEffect(() => {
    if (!caso?.nombre) return;
    setNombre((n) => (n === "Ana" ? caso.nombre : n));
    if (caso.responsable) setOperador((o) => (o === (operadores[0] ?? SIN_OPERADOR) ? caso.responsable : o));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caso]);
  const valores = { ...caso?.datos, Nombre: nombre, Operador: operador, Estudio: estudio };
  const grupos = statusPorClase(config.status);

  return (
    <aside className="rec-guion-vista" aria-label="Vista del operador" data-qa-geometry-member>
      <div className="rec-guion-vista-cabeza">
        <div>
          <p className="rec-guion-eyebrow">Vista del operador</p>
          <p className="rec-guion-vista-sub">{caso?.nombre && nombre === caso.nombre ? `Con el caso ${caso.caso} de la base` : "Con un caso de ejemplo"}</p>
        </div>
      </div>
      <div className="rec-guion-ejemplo">
        <label className="rec-guion-ejemplo-campo">
          <span className="rec-guion-rotulo">Nombre</span>
          <PulsoInput size="sm" value={nombre} onChange={(e) => setNombre(e.target.value)} aria-label="Nombre de ejemplo" />
        </label>
        <label className="rec-guion-ejemplo-campo">
          <span className="rec-guion-rotulo">Operador</span>
          {operadores.length ? (
            <PulsoSelect
              size="sm"
              ariaLabel="Operador de ejemplo"
              value={operador}
              onValueChange={setOperador}
              options={operadores.map((o) => ({ value: o, label: o }))}
            />
          ) : (
            <PulsoInput size="sm" value={operador} onChange={(e) => setOperador(e.target.value)} aria-label="Operador de ejemplo" placeholder="Sin operadores" />
          )}
        </label>
      </div>

      <div className="rec-guion-llamada">
        <div className="rec-guion-llamada-cabeza">
          <span className="rec-guion-llamada-icono" aria-hidden><Phone size={16} /></span>
          <div>
            <p className="rec-guion-llamada-titulo">Llamada a {nombre.trim() || "[Nombre]"}</p>
            <p className="rec-guion-llamada-sub">{estudio || "Estudio sin nombre"}</p>
          </div>
        </div>
        <ol className="rec-guion-linea">
          {borrador.pasos.map((p, i) => (
            <li key={p.id} className={`rec-guion-linea-paso${activo === p.id ? " is-activo" : ""}`}>
              <button type="button" className="rec-guion-linea-boton" onClick={() => onElegirPaso(p.id)} aria-label={`Editar el paso ${i + 1}`}>
                <span className="rec-guion-linea-num" aria-hidden>{i + 1}</span>
                <span className="rec-guion-linea-cuerpo">
                  <span className="rec-guion-linea-titulo">{p.titulo || "Paso sin título"}{p.indicacion ? ", no se lee" : ""}</span>
                  <span className={`rec-guion-linea-texto${p.indicacion ? " is-indicacion" : ""}`}>
                    {p.texto.trim() ? <TextoConCampos texto={p.texto} valores={valores} /> : <em>Sin texto</em>}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      {borrador.objeciones.length ? (
        <section className="rec-guion-vista-bloque" aria-label="Si la persona dice">
          <h4 className="rec-guion-eyebrow">Si la persona dice</h4>
          <dl className="rec-guion-vista-objeciones">
            {borrador.objeciones.map((o) => (
              <div key={o.id}>
                <dt>"{o.objecion || "Objeción sin texto"}"</dt>
                <dd><TextoConCampos texto={o.respuesta} valores={valores} /></dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {config.speech_whatsapp.trim() ? (
        <section className="rec-guion-vista-bloque" aria-label="Mensaje de WhatsApp">
          <h4 className="rec-guion-eyebrow">Si no contesta: mensaje de WhatsApp</h4>
          <p className="rec-guion-whatsapp">{config.speech_whatsapp}</p>
        </section>
      ) : null}

      <section className="rec-guion-vista-bloque" aria-label="Catálogo de estados">
        <h4 className="rec-guion-eyebrow">Catálogo de estados</h4>
        {grupos.length ? (
          <div className="rec-guion-status">
            {grupos.map((g) => (
              <div key={g.clase} className={`rec-guion-status-grupo is-${g.clase}`}>
                <span className="rec-guion-status-clase">{ROTULO_DE_CLASE[g.clase]}</span>
                <span className="rec-guion-status-lista">
                  {g.status.map((s) => (
                    <span key={s.codigo} className="rec-guion-status-item"><b>{s.orden}</b> {s.status}</span>
                  ))}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="rec-guion-vacio">El catálogo de estados está vacío: se declara en Preparación › Estados del barrido.</p>
        )}
      </section>
    </aside>
  );
}
