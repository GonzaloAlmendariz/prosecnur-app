// Pestaña Salida de Gráficos (GI1 y GI7, Gonzalo 2026-12-19): lo que pasa al exportar. Un menú de partes con dos grupos:
// "Antes de exportar" (Revisión previa, Exportar) y "Word" (las cinco partes del documento que antes eran la pestaña
// Word). La parte vive en el `foco`; las del Word conservan sus claves, así que un enlace viejo a la pestaña Word abre la
// misma parte aquí. Un solo dueño de desplazamiento: el cuerpo (No Scroll Jail).

import { useLocation, useNavigate } from "react-router-dom";
import { ListaPartes, type GrupoDePartes } from "../../../components/ListaPartes";
import { useOptionalSession } from "../../../lib/SessionContext";
import { conNivel } from "../../../lib/navegacion/direccion";
import { useSeccion } from "../../../lib/navegacion/useDireccion";
import { formatoConteo } from "../../../lib/formatoNumero";
import { usePlanStore } from "../store";
import { PreviaWord } from "../word/PreviaWord";
import { DetalleParteWord, PaginaDeParteWord, useWordEnSalida } from "../word/WordEnSalida";
import { PARTES_WORD, type ParteWord } from "../word/modeloPestanaWord";
import { ExportarSalida, type ExportarSalidaProps } from "./ExportarSalida";
import { RevisionPreviaSalida } from "./RevisionPrevia";
import { rotuloRevision } from "./modeloRevision";
import { useRevisionPrevia } from "./useRevisionPrevia";
import "./salida.css";

export type ParteSalida = "revision" | "exportar" | ParteWord;

const CLAVES_WORD = new Set<string>(PARTES_WORD.map((p) => p.key));
const PREFIJO = "graficos-salida-parte";
const ID_DETALLE = "graficos-salida-detalle";

/** La parte que pide el `foco`: una de Salida, una del Word (también `word`, que abre Gráficos) o, si no, la revisión. */
export function parteDeSalida(foco: string | null | undefined): ParteSalida {
  const f = (foco ?? "").trim().toLowerCase();
  if (f === "revision" || f === "exportar") return f;
  if (f === "word") return "graficos";
  if (CLAVES_WORD.has(f)) return f as ParteWord;
  return "revision";
}

type Props = Omit<ExportarSalidaProps, "laminas" | "omitiran">;

export default function PestanaSalida(props: Props) {
  const { foco } = useSeccion("procesamiento");
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const parte = parteDeSalida(foco);
  const elegir = (k: ParteSalida) => navigate({ pathname, search: conNivel(search, "foco", k) }, { replace: true });
  const sesion = useOptionalSession();
  const laminas = usePlanStore((s) => s.plan.slides.length);
  const revision = useRevisionPrevia();
  const word = useWordEnSalida();
  const esWord = CLAVES_WORD.has(parte);

  const grupos: GrupoDePartes<ParteSalida>[] = [
    {
      id: "antes",
      titulo: "Antes de exportar",
      partes: [
        {
          clave: "revision", rotulo: "Revisión previa", detalle: rotuloRevision(revision.total),
          estado: revision.total ? { tono: "aviso", texto: formatoConteo(revision.total) } : { tono: "listo", texto: "Sin pendientes" },
        },
        { clave: "exportar", rotulo: "Exportar", detalle: "PowerPoint y Word" },
      ],
    },
    {
      id: "word",
      titulo: "Word",
      partes: word.partes.map((p) => ({ clave: p.key, rotulo: p.label, detalle: p.resumen })),
    },
  ];

  const ayuda = esWord
    ? word.resumen
    : parte === "revision"
      ? `${formatoConteo(laminas)} ${laminas === 1 ? "lámina" : "láminas"}, ${rotuloRevision(revision.total).toLocaleLowerCase("es")}`
      : "Lo que no se dibuja se omite; nada detiene la exportación";

  return (
    <div className="pulso-f6-informe pulso-salida" data-audit-ready="graficos-salida" data-qa-surface="graficos/salida">
      <header className="pulso-f6-informe-barra">
        <p className="pulso-f6-informe-ayuda" role="note">{ayuda}</p>
        {esWord && !word.motivo && <span className="pulso-f6-w-previa"><PreviaWord prepOk={!!sesion?.state?.analitica_prep_ok} /></span>}
      </header>
      <div className="pulso-f6-informe-cuerpo" data-qa-scroll-owner="salida">
        <div className={`pulso-f6-w pulso-salida-rejilla${esWord ? "" : " is-sin-previa"}`}>
          <ListaPartes etiqueta="Partes de Salida" grupos={grupos} actual={parte} onElegir={elegir} idPanel={ID_DETALLE}
            prefijoId={PREFIJO} className="pulso-f6-w-partes" />
          <div key={parte} className="pulso-f6-informe-secciones pulso-f6-w-detalle pulso-parte-entra" id={ID_DETALLE} role="region" aria-labelledby={`${PREFIJO}-${parte}`}
            data-qa-geometry-group="graficos/salida-detalle" data-qa-geometry-contract="intrinsic">
            {parte === "revision" ? (
              <RevisionPreviaSalida revision={revision} />
            ) : parte === "exportar" ? (
              <ExportarSalida {...props} laminas={laminas} omitiran={props.isSharedReport ? 0 : revision.omitidas} porRevisar={revision.total} />
            ) : word.motivo ? (
              <p className="pulso-f6-informe-motivo" role="note">{word.motivo}</p>
            ) : (
              <DetalleParteWord parte={parte as ParteWord} word={word} />
            )}
          </div>
          {esWord && !word.motivo && <PaginaDeParteWord parte={parte as ParteWord} word={word} />}
        </div>
      </div>
    </div>
  );
}
