import { Skeleton } from "../../../components/Skeleton";

/**
 * Mientras se lee el registro, la lista de campañas se dibuja con su silueta: el título del estudio y una tarjeta
 * con cabeza, cifras y etapas, en la misma rejilla que la lista real. Así la portada del módulo no abre en blanco
 * ni salta al llegar los datos.
 */
export function SiluetaDeCampanas() {
  return (
    <div className="rec-lista-silueta" role="status" aria-busy="true">
      <span className="pulso-sr-only">Leyendo las campañas</span>
      <Skeleton forma="titulo" ancho="34%" />
      <ul className="rec-lista-grilla" aria-hidden>
        {[0, 1].map((i) => (
          <li key={i} className="rec-lista-silueta-tarjeta">
            <Skeleton forma="texto" ancho="30%" />
            <Skeleton forma="titulo" ancho="60%" />
            <Skeleton forma="kpi" ancho="45%" />
            <Skeleton forma="fila" />
          </li>
        ))}
      </ul>
    </div>
  );
}
