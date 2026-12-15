---
trigger: always_on
description: Contrato de autonomía y entrega verificable para el proyecto FDE Discovery Intelligence.
---
# Invariantes de entrega
- El objetivo es una aplicación funcional completa en DEV/local, no informes intermedios. Continúa los hitos internos sin pedir aprobación rutinaria.
- Lee y cumple `fde-delivery/PRODUCT_BRIEF.md` y `fde-delivery/ACCEPTANCE.json`. No elimines ni rebajes checks obligatorios.
- Nunca simules PASS, ocultes errores, presentes mocks como integración real ni uses datos productivos. Distingue alcance local de producción.
- Respeta permisos, sandbox y autorizaciones; documenta bloqueos reales. Conserva checkpoints en `fde-delivery/state/`.
- Solo declara RELEASE READY LOCAL con regresión final, evidencia real, instalación limpia y verificador aprobado. Si no, BLOCKED / NOT READY.
