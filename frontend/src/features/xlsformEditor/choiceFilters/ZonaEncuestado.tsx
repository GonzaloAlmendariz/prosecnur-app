// Zona "Opciones que se muestran" del filtro elegido (rediseño 2026-11-19, maqueta aprobada por Gonzalo). A la izquierda
// se eligen las respuestas de las que depende; a la derecha se ven y se editan las opciones que quedan. La cascada y
// el filtro por opción conservan su matriz completa como segunda vista ("Todas a la vez"): ahí se cambia de pregunta
// o se reparten muchas opciones de una vez.

import { useMemo, useState } from "react";
import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { Segmented } from "../kit";
import type { BuilderNode } from "../types";
import { alternarFijaCascada, leerComparacion, marcarCascada } from "./escrituraFiltros";
import type { FraseFiltro } from "./fraseFiltro";
import { MatrizCascada } from "./MatrizCascada";
import { MatrizPorOpcion } from "./MatrizPorOpcion";
import type { AnalisisFiltro, Respuestas } from "./modeloFiltros";
import { atajosNumero, controlDe, cuentaPorRespuesta } from "./modeloZona";
import type { PreguntaElegible } from "./SelectorPreguntaFiltro";
import { preguntasHabilitadoras } from "./candidatasFiltro";
import { SiResponde } from "./SiResponde";
import { VeEstasOpciones } from "./VeEstasOpciones";

type Vista = "respuesta" | "todas";

type Props = {
  a: AnalisisFiltro;
  choices: XlsformEditorSheet;
  workbook: XlsformEditorWorkbook | null;
  porNombre: ReadonlyMap<string, BuilderNode>;
  candidatas: readonly PreguntaElegible[];
  respuestas: Respuestas;
  onRespuesta: (nombre: string, valor: string | string[]) => void;
  resaltadas: ReadonlySet<string>;
  destello: boolean;
  frase: FraseFiltro | undefined;
  onWorkbook: ((wb: XlsformEditorWorkbook) => void) | null;
  onAnunciar: (texto: string) => void;
};

export function ZonaEncuestado({ a, choices, workbook, porNombre, candidatas, respuestas, onRespuesta, resaltadas, destello, frase, onWorkbook, onAnunciar }: Props) {
  const control = controlDe(a);
  const conMatriz = !!workbook && (control === "cascada" || control === "opcion");
  const [vista, setVista] = useState<Vista>("respuesta");
  // En una cascada cuya pregunta anterior es de opción múltiple, el interruptor asigna a la última respuesta marcada.
  const [ultima, setUltima] = useState<string | null>(null);
  const editable = !!workbook && !!onWorkbook;
  const escribir = (wb: XlsformEditorWorkbook) => onWorkbook?.(wb);

  const madre = a.cascada ? a.entradas.find((e) => e.nombre === a.cascada!.madre) : undefined;
  const valorMadre = madre ? respuestas[madre.nombre] : undefined;
  const marcadasMadre = Array.isArray(valorMadre) ? valorMadre : valorMadre ? [valorMadre] : [];
  const foco = control === "cascada" ? (ultima && marcadasMadre.includes(ultima) ? ultima : marcadasMadre[marcadasMadre.length - 1] ?? null) : null;

  const cuentas = useMemo(() => {
    const m = new Map<string, ReadonlyMap<string, number>>();
    if (control === "cascada" && madre) {
      const c = cuentaPorRespuesta(a, choices, madre, respuestas);
      if (c) m.set(madre.nombre, c);
    }
    return m;
  }, [control, madre, a, choices, respuestas]);
  const habilitadoras = useMemo(
    () => (control === "opcion" ? preguntasHabilitadoras(candidatas, a.entradas, choices) : []),
    [control, candidatas, a.entradas, choices],
  );
  const comparacion = control === "numero" ? leerComparacion(a.expresion) : null;
  const numero = comparacion ? { pregunta: comparacion.pregunta, atajos: atajosNumero(a, choices, comparacion.columna) } : null;

  const responder = (nombre: string, valor: string | string[]) => {
    if (madre && nombre === madre.nombre && Array.isArray(valor)) {
      const nueva = valor.find((v) => !marcadasMadre.includes(v));
      if (nueva) setUltima(nueva);
    }
    onRespuesta(nombre, valor);
  };

  const cuerpo = vista === "todas" && conMatriz && workbook ? (
    control === "cascada" && a.cascada ? (
      <MatrizCascada a={a} choices={choices} actual={marcadasMadre} resaltadas={resaltadas} editable={editable}
        onMarcar={(cod, r) => escribir(marcarCascada(workbook, a.lista, a.cascada!.columna, a.cascada!.forma, cod, r))}
        onFija={(cod) => escribir(alternarFijaCascada(workbook, a.fila, a.cascada!, cod))} />
    ) : (
      <MatrizPorOpcion a={a} workbook={workbook} porNombre={porNombre} candidatas={candidatas} resaltadas={resaltadas} editable={editable}
        onWorkbook={escribir} onAnunciar={onAnunciar} />
    )
  ) : (
    <>
      <SiResponde entradas={a.entradas} respuestas={respuestas} onRespuesta={responder} cuentas={cuentas} numero={numero} destello={destello} />
      <VeEstasOpciones a={a} choices={choices} workbook={workbook} respuestas={respuestas} foco={foco} resaltadas={resaltadas} frase={frase} onWorkbook={onWorkbook}
        habilitadoras={habilitadoras} />
    </>
  );

  return (
    <section className="xfz-zona" aria-labelledby="xfz-zona-titulo">
      <div className="xfz-zona__cab">
        <h3 id="xfz-zona-titulo">Opciones que se muestran</h3>
        <span className="xcf-esp" />
        {conMatriz ? (
          <Segmented<Vista> size="sm" aria-label="Vista de las opciones" value={vista} onChange={setVista}
            options={[{ value: "respuesta", label: "Por respuesta" }, { value: "todas", label: "Todas a la vez" }]} />
        ) : null}
      </div>
      <div className={vista === "todas" && conMatriz ? "xfz-zona__cuerpo is-matriz" : "xfz-zona__cuerpo"}
        data-qa-geometry-group="xlsform/filtros-zona" data-qa-geometry-contract="intrinsic">
        {cuerpo}
      </div>
    </section>
  );
}
