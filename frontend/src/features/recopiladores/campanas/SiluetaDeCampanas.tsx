import { Skeleton } from "../../../components/Skeleton";

/** Mientras se lee el registro, la portada se dibuja con su silueta: el título del estudio, los pendientes y las campañas. */
export function SiluetaDeCampanas() {
  return (
    <div className="rec-lista-silueta" role="status" aria-busy="true">
      <span className="pulso-sr-only">Leyendo las campañas</span>
      <Skeleton forma="titulo" ancho="34%" />
      {[0, 1].map((i) => (
        <div key={i} className="rec-lista-silueta-bloque" aria-hidden>
          <Skeleton forma="texto" ancho="20%" />
          <Skeleton forma="fila" />
          <Skeleton forma="fila" />
        </div>
      ))}
    </div>
  );
}
