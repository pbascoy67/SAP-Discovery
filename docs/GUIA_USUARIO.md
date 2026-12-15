# Guía de Usuario — FDE SAP Discovery Intelligence 1.0

## 1. Workspace de Casos
- En el panel izquierdo podés buscar casos por código, texto o país, filtrar por estado (`En Discovery`, `Aprobados`, `Rechazados`, `Archivados`) y crear nuevos casos con **+ Nuevo Caso**.
- Los casos de ejemplo iniciales están etiquetados como `DEMO`. Podés restaurarlos en cualquier momento con **Restaurar Demo** sin perder tus casos propios.
- Podés archivar un caso (con confirmación) y reabrirlo posteriormente.

## 2. Flujo de Discovery en 6 Pasos
1. **Entender la necesidad**: Revisá la separación entre el problema real (`X`) y la solución propuesta (`Y`), diferenciando evidencias confirmadas de hipótesis y preguntas abiertas.
2. **Preguntar inteligente**: Respondé las preguntas contextuales por capa. Podés editar respuestas, ingresar texto libre ("Otro"), marcar **"No sé"** (queda como incógnita abierta) o **"No aplica"**. El sistema detecta contradicciones automáticamente.
3. **Analizar contexto**: Completá módulo, producto, release, país, proceso y configuración conocida. Los campos faltantes se listan como **Desconocidos abiertos**.
4. **SAP Fit-to-Standard**: Consultá las capacidades estándar enlazadas del catálogo versionado con su estado de verificación (`VERIFICADO`, `INFERIDO`, `NO VERIFICADO`) y fuentes.
5. **Explorar alternativas**: Compará la opción Fit-to-Standard (`ALT-001`), rediseño operativo (`ALT-002`) y ampliación Z (`ALT-003`), junto con el **Motor de Impacto** (nómina, EC–ECP, retroactividad). Si elegís desarrollo Z, debés justificar la excepción Fit-to-Standard.
6. **Recomendar y validar**: Revisá el semáforo de **Readiness**, resolvé los bloqueos críticos, registrá la **Revisión Humana** y exportá el diagnóstico (`Markdown`, `JSON`, `Imprimir`). Una vez aprobado, se desbloquean la **Especificación Funcional** y los **Escenarios UAT** exportables en **CSV**.

> **Nota importante**: Si modificás datos materiales del caso (requerimiento, contexto, respuestas o alternativa) después de una aprobación, la aprobación previa se invalida automáticamente y los artefactos UAT vuelven a bloquearse hasta nueva revisión.
