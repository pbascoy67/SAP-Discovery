import type { SapContext } from '../../shared/types.js';

export interface DemoCaseSeed {
  code: string;
  title: string;
  requirementRaw: string;
  businessGoal: string;
  context: SapContext;
}

export const DEMO_CASE_SEEDS: DemoCaseSeed[] = [
  {
    code: 'REQ-001',
    title: 'Redondeo de fichadas vs tolerancia de horas extra',
    requirementRaw: 'Necesitamos desarrollar una regla para redondear las fichadas de los empleados.',
    businessGoal: 'Evitar liquidación de minutos marginales antes o después del turno sin perder trazabilidad laboral.',
    context: {
      module: 'SAP_HCM_PT',
      product: 'SAP S/4HANA HCM (H4S4)',
      release: 'S/4HANA 2023 (H4S4)',
      country: 'Argentina (AR)',
      process: 'Control de Asistencia y Evaluación de Tiempos (PT60)',
      knownConfig: 'Esquema TM04 activo con relojes cargando en IT2011',
      scope: 'Personal de planta bajo convenio',
      stakeholders: 'RRHH Operaciones, Relaciones Laborales, Consultoría PT/PY',
      constraints: 'Preservar marcaciones originales por inspección laboral y LCT',
      unknowns: []
    }
  },
  {
    code: 'REQ-002',
    title: 'Reporte Z por desfases en saldos de vacaciones',
    requirementRaw: 'Hay que desarrollar un reporte Z porque los saldos de vacaciones no coinciden.',
    businessGoal: 'Conciliar el saldo visible para empleados y RRHH frente a los contingentes reales en SAP.',
    context: {
      module: 'SAP_HCM_PT',
      product: 'SAP ECC 6.0 On-Premise',
      release: 'ECC 6.0 EhP8',
      country: 'Argentina (AR)',
      process: 'Gestión de Contingentes de Ausentismo (IT2006 / PT60)',
      knownConfig: 'Contingentes generados por PT_QTA00 / PT60',
      scope: 'Toda la nómina mensual y jornalizada',
      stakeholders: 'Administración de Personal, Líderes de Área',
      constraints: 'Sin desarrollos Z innecesarios si el estándar PT_QTA10/PT_BAL00 cubre la brecha',
      unknowns: []
    }
  },
  {
    code: 'REQ-003',
    title: 'Fallo de replicación de Centros de Costo (CECO) EC–ECP',
    requirementRaw: 'Los centros de costo modificados en Employee Central no se replican correctamente hacia ECP y fallan al contabilizar nómina.',
    businessGoal: 'Garantizar la imputación contable automática sin ajustes manuales en Finance.',
    context: {
      module: 'SF_ECP',
      product: 'SuccessFactors EC + Employee Central Payroll (ECP)',
      release: '2H 2025 / ECP Point-to-Point (BIB)',
      country: 'Argentina (AR)',
      process: 'Replicación de Datos Maestros y Asignación de Costos (IT0001/IT0027)',
      knownConfig: 'Replicación BIB activa y tabla PAOCFEC_KMAPCOSC',
      scope: 'Sociedades productivas integradas con SAP CO',
      stakeholders: 'Equipo EC, Payroll ECP, Controlling (CO)',
      constraints: 'Ventana de cierre mensual de nómina',
      unknowns: []
    }
  },
  {
    code: 'REQ-004',
    title: 'Duplicidad de marcaciones en relojes biométricos (IT2011)',
    requirementRaw: 'Los empleados apoyan dos veces el dedo en el molinete y se generan marcaciones duplicadas que bloquean PT60.',
    businessGoal: 'Reducir errores diarios de pares incompletos en evaluación de tiempos.',
    context: {
      module: 'SAP_HCM_PT',
      product: 'SAP S/4HANA HCM (H4S4)',
      release: 'S/4HANA 2022',
      country: 'Argentina (AR)',
      process: 'Interfaz de Subsistema de Tiempos (TEVEN / CC1)',
      knownConfig: 'Carga vía RPTEUP10 hacia IT2011',
      scope: 'Plantas industriales con control biométrico',
      stakeholders: 'Seguridad Patrimonial, Administración de Tiempos',
      constraints: 'Mantener registro crudo en log de interfaz',
      unknowns: []
    }
  },
  {
    code: 'REQ-005',
    title: 'Ajuste retroactivo de nómina por acuerdo paritario',
    requirementRaw: 'Necesitamos aplicar un ajuste retroactivo de haberes y adicionales desde hace 3 meses con impacto en períodos ya cerrados.',
    businessGoal: 'Liquidar diferencias salariales cumpliendo declaraciones legales y contabilización FI.',
    context: {
      module: 'SAP_HCM_PY',
      product: 'SAP ECC 6.0 On-Premise',
      release: 'ECC 6.0 EhP7',
      country: 'Argentina (AR)',
      process: 'Cálculo de Nómina y Retroactividad (IT0003 / PA03)',
      knownConfig: 'CC-nóminas en T512W y Libro de Sueldos Digital',
      scope: 'Convenio colectivo afectado',
      stakeholders: 'Payroll, Impuestos, Contabilidad',
      constraints: 'Declaraciones F931 y Libro de Sueldos Digital ya presentados',
      unknowns: []
    }
  }
];
