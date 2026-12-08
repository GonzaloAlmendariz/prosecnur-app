/**
 * Datos > Cifras y bases (sección 11 del contrato E3; antes "Mínimo de casos", captura
 * `22-v15-maq-datos-minimo`). Con la regla de partida (`proteccion: "aviso"`) el tablero
 * no oculta ninguna cifra: aquí se decide si cada opción muestra además sus casos
 * (`mostrar_casos`) y se explica el aviso de base pequeña con un ejemplo real.
 *
 * El modo estricto no se ofrece; si el documento llega con él, la pestaña lo dice y
 * conserva la tabla de reglas de la supresión. Los umbrales son los del documento
 * (`minimo_casos`); aquí no se editan.
 */

import { useEffect } from "react";

import { Alert } from "../../../../components/Alert";
import { Panel } from "../../../../components/Panel";
import { Hoja, SeccionDeHoja } from "../editor/controles/Hoja";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { Filter, Hash, ShieldCheck, Users } from "../../../../vendor/lucide-react";
import { mostrarCasos } from "../modelo/operaciones";
import type { FuenteDelTablero, Tablero } from "../modelo/tipos";
import { PanelEfecto } from "../publicacion/PanelEfecto";
import { usePublicacionStore } from "../publicacion/usePublicacionStore";
import { useTableroStore } from "../estado/useTableroStore";
import { editarDocumento } from "./editarDocumento";
import { ejemploDeBasePequena, ejemplosDelMinimo, filtrosConBasePequena, type EjemploDelMinimo } from "./modeloDatos";
import { useCapasVigentes } from "../estado/baseVigente";

type Regla = { id: string; rango: string; publicado: string; ejemplo: EjemploDelMinimo | null; tono: "chica" | "media" | "grande" };

function textoDeEjemplo(e: EjemploDelMinimo | null, suprimir: number): string {
  if (!e) return "El estudio no tiene un caso así entre las categorías de sus filtros.";
  return `${e.pregunta.replace(/[.:]\s*$/, "")}: ${e.categoria}, ${e.casos === null ? `menos de ${suprimir} casos` : formatoConteoDe(e.casos, "caso")}`;
}

const sinPunto = (t: string) => t.replace(/[.:]\s*$/, "");

/** Regla de partida: el número de casos a elección del analista y el aviso de base pequeña. */
function CifrasConAviso({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero }) {
  const capas = useCapasVigentes(tablero);
  const umbral = tablero.minimo_casos.insuficiente;
  const ejemplo = ejemploDeBasePequena(fuente, { rotulos: capas.rotulos, cortes: tablero.cortes }, umbral);
  const conBasePequena = filtrosConBasePequena(fuente, { rotulos: capas.rotulos, cortes: tablero.cortes });
  const categorias = conBasePequena.reduce((s, x) => s + x.categorias.length, 0);
  return (
    <>
      <SeccionDeHoja titulo="Número de casos" icono={Hash}>
        <PulsoSwitch
          size="sm"
          label="Mostrar el número de casos de cada opción"
          description="También en el tablero publicado."
          checked={tablero.mostrar_casos}
          onCheckedChange={(si) => editarDocumento((d) => mostrarCasos(d, si))}
        />
      </SeccionDeHoja>
      <SeccionDeHoja
        titulo="Base pequeña"
        icono={Users}
        cuenta={`menos de ${umbral} casos`}
        grupo="tablero/datos/base-pequena"
        data-qa-geometry-capacity="owned"
      >
        {ejemplo ? (
          <p className="tablero-datos-parrafo">
            {`Una cifra calculada con menos de ${umbral} casos lleva la nota de base pequeña. En este estudio pasa al filtrar por ${formatoConteoDe(categorias, "categoría", "categorías")}; por ejemplo, ${ejemplo.categoria} (${sinPunto(ejemplo.pregunta)}) tiene ${formatoConteoDe(ejemplo.casos ?? 0, "caso")}.`}
          </p>
        ) : (
          <p className="tablero-hoja-vacio">{`Ninguna categoría de las preguntas que pueden ser filtro tiene menos de ${umbral} casos.`}</p>
        )}
        {conBasePequena.length ? (
          <ul className="tablero-datos-chicas" aria-label="Categorías con base pequeña" data-qa-geometry-group="tablero/datos/chicas" data-qa-geometry-contract="intrinsic">
            {conBasePequena.map((x) => (
              <li key={x.variable}>
                <Panel variant="subtle" noPadding className="tablero-datos-chica" aria-label={x.pregunta}>
                <span className="tablero-datos-chica-pregunta">
                  <strong title={x.pregunta}>{x.pregunta}</strong>
                  {x.enLaBarra ? (
                    <span className="tablero-datos-filtro">
                      <Filter size={12} aria-hidden="true" />
                      En la barra
                    </span>
                  ) : null}
                </span>
                <ul className="tablero-datos-chica-categorias">
                  {x.categorias.map((c) => (
                    <li key={c.codigo}>
                      <span className="tablero-datos-categoria-nombre" title={c.etiqueta}>{c.etiqueta}</span>
                      {/* La barra dibuja los casos de R contra el umbral: llena, la categoría dejaría de ser base pequeña. */}
                      <span className="tablero-datos-chica-barra" aria-hidden="true">
                        <i style={{ transform: `scaleX(${Math.min(1, c.n / umbral)})` }} />
                      </span>
                      <span className="tablero-datos-categoria-casos">{formatoConteoDe(c.n, "caso")}</span>
                    </li>
                  ))}
                </ul>
                </Panel>
              </li>
            ))}
          </ul>
        ) : null}
      </SeccionDeHoja>
    </>
  );
}

export function PestanaMinimo({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero }) {
  return (
    <Hoja className="tablero-datos-minimo" grupo="tablero/datos/cifras">
      {tablero.proteccion === "aviso" ? <CifrasConAviso tablero={tablero} fuente={fuente} /> : <CifrasEstrictas tablero={tablero} fuente={fuente} />}
      <EfectoDelResumen />
    </Hoja>
  );
}

/**
 * "Efecto en el estudio" (etapa E8): sale del resumen previo del tablero publicado, el mismo de Publicación. Se
 * vuelve a pedir cada vez que se guarda una revisión nueva, porque el resumen lee el documento guardado.
 */
function EfectoDelResumen() {
  const carga = usePublicacionStore((s) => s.cargaDelResumen);
  const resumen = usePublicacionStore((s) => s.resumen);
  const error = usePublicacionStore((s) => s.errorDelResumen);
  const revision = useTableroStore((s) => s.guardado?.revision ?? null);
  useEffect(() => {
    if (revision !== null) void usePublicacionStore.getState().cargarResumen();
  }, [revision]);
  return <PanelEfecto efecto={resumen?.efecto ?? null} cargando={carga === "cargando" || carga === "inicial"} error={carga === "error" ? error : null} />;
}

/** Modo estricto (no se ofrece en la interfaz): la tabla de reglas de la supresión. */
function CifrasEstrictas({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero }) {
  const capas = useCapasVigentes(tablero);
  const { suprimir, insuficiente } = tablero.minimo_casos;
  const ej = ejemplosDelMinimo(fuente, { rotulos: capas.rotulos, cortes: tablero.cortes }, tablero.minimo_casos);
  const reglas: Regla[] = [
    { id: "chica", rango: `Menos de ${suprimir}`, publicado: "Sin cifra", ejemplo: ej.chica, tono: "chica" },
    { id: "media", rango: `De ${suprimir} a ${insuficiente - 1}`, publicado: "Se muestran los casos, sin porcentaje", ejemplo: ej.media, tono: "media" },
    { id: "grande", rango: `${insuficiente} o más`, publicado: "Casos y porcentaje", ejemplo: ej.grande, tono: "grande" },
  ];
  const columnas: PulsoTableColumna<Regla>[] = [
    { id: "rango", encabezado: "Casos en la tabla o el filtro", ancho: 200, celda: (r) => <span className="tablero-datos-rango" data-tono={r.tono}>{r.rango}</span> },
    { id: "publicado", encabezado: "En el tablero publicado", ancho: 300, celda: (r) => r.publicado },
    { id: "ejemplo", encabezado: "Ejemplo en este estudio", ancho: 420, celda: (r) => <span className="tablero-datos-celda-larga">{textoDeEjemplo(r.ejemplo, suprimir)}</span> },
  ];
  const conFiltro = ej.grande ?? ej.media;

  return (
    <>
      <div className="tablero-hoja-sec">
      <Alert kind="info">
        <strong>Este tablero oculta las cifras con pocos casos.</strong>
        {` Usa la regla estricta: una opción con menos de ${suprimir} casos no se publica.`}
      </Alert>
      </div>
      <SeccionDeHoja titulo="Reglas" icono={ShieldCheck}>
        <PulsoTable columnas={columnas} filas={reglas} idDeFila={(r) => r.id} ariaLabel="Reglas del mínimo de casos" altoMaximo={100000} />
        <p className="tablero-datos-nota">
          {`Una opción con 1 a ${suprimir - 1} casos dice "Menos de ${suprimir} casos" con cualquier base; una opción con 0 casos se muestra como 0.`}
        </p>
      </SeccionDeHoja>
      <SeccionDeHoja titulo="Con un filtro activo" icono={Filter} grupo="tablero/datos/con-filtro">
        <p className="tablero-datos-parrafo">
          {"Con un filtro se ocultan algunas cifras más. Si en una pregunta quedara una sola opción sin cifra, se podría calcular restando de la base las que sí se muestran; por eso se oculta también otra opción de esa pregunta."}
        </p>
        {conFiltro ? (
          <p className="tablero-datos-parrafo">
            {`Ejemplo en este estudio: con el filtro ${conFiltro.pregunta.replace(/[.:]\s*$/, "")}: ${conFiltro.categoria} (${conFiltro.casos === null ? "pocos casos" : formatoConteoDe(conFiltro.casos, "caso")}), una pregunta en la que una sola opción tenga menos de ${suprimir} casos muestra además otra opción sin cifra.`}
          </p>
        ) : null}
        <p className="tablero-datos-parrafo">
          {"Lo mismo vale para las agrupaciones: un grupo no se muestra si con su cifra se pudiera deducir una opción oculta."}
        </p>
      </SeccionDeHoja>
    </>
  );
}
