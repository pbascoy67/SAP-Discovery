# Decisiones Técnicas y Hallazgos — FDE SAP Discovery Intelligence 1.0

## 1. Investigación de Referencia con REA Motion MCP
- **URL analizada**: `https://sap-hcm-triage.vestalabsdev.workers.dev/`
- **Evidencia**: `fde-delivery/state/evidence/ref_mvp_home.png`, `ref_mvp_demo_flow.png`, `ref_mvp_a11y.json`, `ref_mvp_demo_a11y.json`.
- **VERIFIED (observado en navegador)**:
  - Flujo visual de 6 pasos numerados: 1. Entender la necesidad, 2. Preguntar inteligente, 3. Analizar contexto, 4. SAP Fit-to-Standard, 5. Explorar alternativas, 6. Recomendar y validar.
  - Auditoría en 3 capas: Objetivo Operativo, Restricciones Legales / Convenio, Configuración Actual en SAP.
  - Modo Demo Interactiva (Sin API Key) claramente identificado en el encabezado, junto a botón para configurar API Key opcional (BYOK).
  - Tarjetas de disparadores rápidos demo en español (ej. reporte Z de vacaciones IT2006/PT60, nuevo CC-nómina IT0015/T512W, regla PCR T510S/SCAL).
  - Preguntas cerradas con opciones contextuales + opción "Otro (especificar)" y panel desplegable de trazabilidad ("Rayos X").
- **INFERRED**:
  - La referencia opera como SPA estática en edge sin persistencia en servidor ("Zero Server State").
- **UNKNOWN**:
  - Implementación interna de prompts y reglas de negocio del servidor/worker externo (no accedido ni copiado).
- **Diferenciación de FDE SAP Discovery Intelligence 1.0**:
  - A diferencia del MVP estático de referencia, nuestra versión 1.0 implementa workspace multi-caso con persistencia real en SQLite, trazabilidad completa por IDs (`REQ-`, `Q-`, `FND-`, `ALT-`, `EVD-`, `UAT-`), motor determinístico de readiness con bloqueos críticos, catálogo Fit-to-Standard versionado, revisión humana auditable con invalidación automática por cambios materiales, generación de Especificación Funcional y UAT bloqueada hasta aprobación humana, exportaciones MD/JSON/CSV/Imprimible y backup/restauración de datos demo.

## 2. Arquitectura y Stack Elegido
- **Backend**: Node.js + TypeScript + Express + SQLite nativo (`node:sqlite` disponible en Node 24.11.1, cero compilación nativa C++ en Windows, máxima portabilidad y arranque limpio).
- **Validación de esquemas**: `zod` tanto en API como en salidas del adaptador IA y payloads de importación/restauración.
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 (o CSS modular limpio + Lucide React para iconografía), con `lang="es"` y diseño accesible/responsive (escritorio + móvil, navegación por teclado, alto contraste).
- **Pruebas**:
  - Lint: `eslint` (con reglas TypeScript y React).
  - Typecheck: `tsc --noEmit` en backend y frontend.
  - Unitarias e Integración: `vitest` (motor determinístico XY, entrevista adaptativa, contradicciones, readiness, impacto, invalidación, adaptador IA con mock, API HTTP + SQLite).
  - E2E en navegador real: `playwright` contra el servidor local levantado (flujo completo desde creación de caso, entrevista, Fit-to-Standard, alternativas, readiness, revisión/aprobación, desbloqueo de especificación y UAT, exportaciones, modo móvil, errores).
- **Adaptador IA Híbrido**:
  - Interfaz `AIProviderAdapter` desacoplada del motor determinístico.
  - Implementación `DemoDeterministicProvider` (activo por defecto sin credenciales, explícitamente etiquetado `MODO DEMO`).
  - Implementación `OpenAICompatibleProvider` / `GeminiProvider` opcional activada solo mediante variables de entorno (`LLM_API_KEY`, `LLM_PROVIDER`, `LLM_MODEL`, `LLM_TIMEOUT_MS`), con validación Zod estricta, `AbortController` timeout, manejo de respuestas inválidas y fallback automático y visible al motor determinístico. Nunca se simula una llamada LIVE.
- **Integraciones FDE Opcionales**:
  - `FDE Knowledge Engine`, `Release Explorer`, `HR Intelligence`, `AgentFlow`, `UAT Factory`: modeladas con adaptadores de contrato e interfaz explícita en estado `NOT CONNECTED` en UI y API (`/api/integrations`), más exportación JSON interoperable.

## 3. Modelo de Datos (SQLite)
Tablas principales:
1. `cases`: `id`, `code` (ej. `CASE-001`), `title`, `status` (`draft` | `in_discovery` | `in_review` | `approved` | `rejected` | `archived`), `is_demo` (0/1), `requirement_raw`, `business_goal`, `xy_x_problem`, `xy_y_proposed_solution`, `xy_evidence_json`, `xy_hypotheses_json`, `xy_open_questions_json`, `context_json` (module, product, release, country, process, known_config, scope, stakeholders, constraints, unknowns), `material_hash`, `created_at`, `updated_at`, `archived_at`.
2. `interview_answers`: `id`, `case_id`, `question_id`, `question_text`, `layer`, `answer_type` (`option` | `custom` | `unknown` | `not_applicable`), `answer_value`, `clarification`, `is_fact`, `updated_at`.
3. `findings`: `id`, `case_id`, `code` (`FND-001`), `kind` (`fact` | `hypothesis` | `contradiction` | `assumption` | `risk`), `title`, `description`, `source_ref`, `severity` (`low` | `medium` | `high` | `critical`), `created_at`.
4. `knowledge_catalog`: `id`, `code` (`KB-001`), `module`, `product`, `release_range`, `country`, `topic`, `title`, `standard_capability`, `img_tables_or_objects`, `verification_status` (`verified` | `inferred` | `unverified`), `source_title`, `source_url`, `catalog_version`, `reviewed_at`.
5. `alternatives`: `id`, `case_id`, `code` (`ALT-001`), `category` (`standard_config` | `extension_z` | `process_redesign`), `title`, `summary`, `pros_json`, `cons_json`, `risks_json`, `impact_level`, `effort_qualitative`, `prerequisites_json`, `assumptions_json`, `rationale`, `is_recommended`, `exception_justification`.
6. `reviews`: `id`, `case_id`, `reviewer_name`, `decision` (`approved` | `rejected` | `changes_requested`), `comments`, `material_hash_at_review`, `is_invalidated`, `invalidation_reason`, `created_at`.
7. `audit_events`: `id`, `case_id`, `event_type`, `actor`, `details_json`, `created_at`.
8. `uat_scenarios`: `id`, `case_id`, `code` (`UAT-001`), `trace_req_id`, `trace_alt_id`, `trace_finding_id`, `title`, `scenario_type` (`positive` | `negative` | `exception`), `preconditions`, `steps_json`, `expected_result`, `generated_at`.
