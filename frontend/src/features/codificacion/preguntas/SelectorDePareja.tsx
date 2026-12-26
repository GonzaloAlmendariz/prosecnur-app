// Emparejar sin arrastrar: la pregunta abierta elige con cuál va. Al elegir pasa lo mismo que al
// soltarla encima (un texto con una cerrada queda emparejado de inmediato). Arriba van las sugeridas (las
// cerradas que el motor propone para ese texto y las cerradas con "Otro" de su sección); debajo, el resto
// por sección del formulario.

import { paraBuscar } from "../../../lib/busqueda";
import { rotuloSinMarcador, sinMarcadores } from "../sugerenciasModulo";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Dialog } from "../../../components/Dialog";
import type { PreguntaAbierta } from "../../../api/codificacion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { tipoEnPalabras } from "../../../components/procesamiento/BloquePregunta";
import { FichaPregunta } from "../../../components/procesamiento/FichaPregunta";
import { textoPlano } from "../../../lib/textoPlano";
import { Link2, Search } from "../../../vendor/lucide-react";
import { agruparCandidatas, tipoDeFicha } from "./modeloUnidades";

export function candidatasQueCoinciden(candidatas: readonly PreguntaAbierta[], consulta: string): PreguntaAbierta[] {
  const q = paraBuscar(consulta);
  if (!q) return [...candidatas];
  return candidatas.filter(
    (c) =>
      paraBuscar(c.parent).includes(q) ||
      paraBuscar(c.parent_label).includes(q) ||
      paraBuscar(textoPlano(c.section_label)).includes(q),
  );
}

function ficha(p: PreguntaAbierta) {
  const etiqueta = sinMarcadores(textoPlano(p.parent_label));
  return <FichaPregunta tipo={tipoDeFicha(p.tipo)} codigo={etiqueta ? p.parent : undefined} etiqueta={etiqueta || p.parent} />;
}

export function SelectorDePareja({ origen, candidatas, onElegir, onCancelar }: {
  origen: PreguntaAbierta;
  candidatas: PreguntaAbierta[];
  onElegir: (pregunta: PreguntaAbierta) => void;
  onCancelar: () => void;
}) {
  const [consulta, setConsulta] = useState("");
  const idBase = useId();
  const visibles = useMemo(() => candidatasQueCoinciden(candidatas, consulta), [candidatas, consulta]);
  const grupos = useMemo(() => {
    const { sugeridas, secciones } = agruparCandidatas(origen, visibles);
    const todos = secciones.map((seccion) => ({ id: seccion.id, rotulo: seccion.rotulo, preguntas: seccion.preguntas, sugeridas: false }));
    return sugeridas.length > 0 ? [{ id: "sugeridas", rotulo: "Sugeridas", preguntas: sugeridas, sugeridas: true }, ...todos] : todos;
  }, [origen, visibles]);

  // El foco vuelve a quien abrió el selector ("Emparejar con" o el nodo punteado de la fila). Se toma al montar,
  // por si al cerrar el diálogo no recuerda quién lo tenía.
  const [retorno] = useState(() => ({
    current: typeof document !== "undefined" && document.activeElement instanceof HTMLElement && document.activeElement !== document.body
      ? document.activeElement
      : null,
  }));

  // Al abrir, el foco va al buscador, no a la X: es el primer control con el que se elige. Se pide en el cuadro
  // siguiente, cuando el diálogo ya tomó el foco: abierto desde el lateral (ventana angosta), un foco pedido
  // antes lo devuelve el lateral, que todavía lo retiene, y el diálogo terminaba en la X.
  const buscador = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const cuadro = requestAnimationFrame(() => buscador.current?.focus());
    return () => cancelAnimationFrame(cuadro);
  }, []);

  // El Dialog del kit: se apila sobre el lateral (ventana angosta) y lleva su cabecera, Escape y foco de vuelta.
  return (
    <Dialog
      open
      onOpenChange={(abierto) => {
        if (!abierto) onCancelar();
      }}
      title="Emparejar pregunta"
      subtitle="Elige la pregunta con la que se empareja."
      icon={<Link2 size={18} />}
      size="md"
      alto="fijo"
      flush
      returnFocusTo={retorno}
      className="pulso-preg-selector"
    >
      <div className="pulso-preg-selector-marco">
        <div className="pulso-preg-selector-cabeza">
          <p className="pulso-preg-selector-origen">{ficha(origen)}</p>
          <div className="pulso-cv2-search pulso-preg-selector-buscador">
            <Search size={14} className="pulso-cv2-search-icon" aria-hidden="true" />
            <input
              ref={buscador}
              type="search"
              value={consulta}
              onChange={(evento) => setConsulta(evento.target.value)}
              className="pulso-cv2-search-input"
              placeholder="Buscar pregunta"
              aria-label="Buscar entre las preguntas para emparejar"
            />
          </div>
        </div>

        {/* C1/C4: la lista es la única que se desplaza dentro del diálogo y posee su vacío. */}
        <div
          className="pulso-preg-selector-lista"
          role="group"
          aria-label="Preguntas para emparejar"
          data-qa-geometry-group="codificacion/preguntas-selector"
          data-qa-geometry-contract="intrinsic"
          data-qa-geometry-capacity="owned"
        >
          {visibles.length === 0 ? (
            <EstadoVacio
              icono={<Search size={16} />}
              titulo={candidatas.length === 0 ? "Sin preguntas sueltas para emparejar" : "Ninguna pregunta coincide con la búsqueda"}
            />
          ) : (
            grupos.map((grupo, i) => (
              <section key={grupo.id} className="pulso-preg-selector-grupo" data-sugeridas={grupo.sugeridas ? "" : undefined} aria-labelledby={`${idBase}-${i}`}>
                <h3 id={`${idBase}-${i}`} className="pulso-preg-selector-grupo-rotulo">{grupo.rotulo}</h3>
                <ul className="pulso-preg-selector-opciones">
                  {grupo.preguntas.map((candidata) => (
                    <li key={candidata.parent}>
                      <button type="button" className="pulso-preg-selector-opcion" onClick={() => onElegir(candidata)}>
                        {ficha(candidata)}
                        <span className="pulso-preg-lado-pie">
                          <span>{tipoEnPalabras(tipoDeFicha(candidata.tipo))}</span>
                          {grupo.sugeridas ? <span>{rotuloSinMarcador(textoPlano(candidata.section_label)) || "Sin sección"}</span> : null}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </div>
    </Dialog>
  );
}
