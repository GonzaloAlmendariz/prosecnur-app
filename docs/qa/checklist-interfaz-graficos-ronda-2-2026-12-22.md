# Checklist: interfaz de Gráficos, ronda 2 (2026-12-22)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-22
Autoridad: propuesta aprobada por Gonzalo el 2026-12-22 ("Aplicar todo"). Sigue a la ronda 1 de la misma fecha.

Alcance: ventanas de 1280 px de ancho o menos y de 680 px de alto o menos. La cabecera de la app cambia en todos los módulos.

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| V1 | De 901 a 1320 px, los módulos y el proyecto comparten una fila; el nombre del proyecto se corta y los módulos no se recogen. Con la bandeja de entregables, un aviso de sesión o más de un estado, el proyecto sigue en una segunda fila | `app/theme.css`, `app/useCupoDelDock.ts`, `features/project/proyectos-abiertos.css` | Hecho |
| V2 | Con 680 px de alto o menos, la cabecera de Gráficos queda en una línea | `laminas/barraLaminas.css` | Hecho |
| V3 | La lista de partes de Informe no corta su detalle | `informe/PestanaInforme.tsx`, `informe/informe.css` | Hecho |
| V4 | Los dos destinos para declarar el padrón se leen como enlaces separados | `laminas/gruposPadron/` | Hecho |
