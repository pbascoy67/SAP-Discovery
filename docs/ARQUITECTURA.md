# Arquitectura — FDE SAP Discovery Intelligence 1.0

## Visión general
Aplicación cliente-servidor local desacoplada en cuatro capas:
1. **Capa de Presentación (`src/client/`)**: SPA en React 19 + TypeScript + Tailwind CSS v4 (`lang="es"`), con workspace de casos, flujo de 6 pasos, catálogo Fit-to-Standard, modales de creación/integraciones, vista imprimible (`@media print`) y diseño responsive.
2. **Capa API REST (`src/server/app.ts`)**: Express 5 con validación estricta mediante `zod`, cabeceras de seguridad (`helmet`) y endpoints de exportación (`Markdown`, `JSON`, `CSV UAT`, `Backup JSON`).
3. **Motor Determinístico (`src/server/engine/discoveryEngine.ts`)**:
   - Detección de entrada vaga/inválida.
   - Separación XY (`X` problema vs `Y` solución propuesta) sin confundir hipótesis con hechos.
   - Entrevista adaptativa por capas (`objective`, `legal_constraints`, `sap_config`, `integration_impact`) con soporte para "No sé" y "No aplica".
   - Detección de contradicciones críticas y supuestos.
   - Evaluación Fit-to-Standard contra catálogo versionado (`knowledge_catalog`) y prioridad estándar antes de desarrollos Z.
   - Motor de impacto (nómina, EC–ECP, retroactividad, revisiones especializadas y aviso normativo).
   - Readiness determinístico (`v1.0.0`) con bloqueos críticos efectivos.
   - Hash material SHA-256 (`material_hash`) que invalida aprobaciones previas ante cambios materiales.
   - Generación de Especificación Funcional y escenarios UAT (`UAT-001`..`UAT-003`) bloqueada hasta aprobación humana vigente.
4. **Persistencia (`src/server/db/database.ts`)**: SQLite local vía `node:sqlite` (`WAL` mode, claves foráneas activas) con tablas `cases`, `interview_answers`, `findings`, `knowledge_catalog`, `alternatives`, `reviews`, `audit_events`, `uat_scenarios`.
5. **Adaptador IA Híbrido (`src/server/ai/aiAdapter.ts`)**: Desacoplado del motor determinístico, con validación Zod de salida, timeout por `AbortController` y fallback automático visible a `MODO DEMO`.
6. **Integraciones FDE opcionales**: Modeladas en `/api/status` y UI en estado explícito `NOT CONNECTED` con contratos JSON/CSV interoperables.
