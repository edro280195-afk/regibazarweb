export type MercadoPagoPaymentCategory =
  | 'aprobado'
  | 'en_proceso'
  | 'pendiente'
  | 'rechazado'
  | 'cancelado'
  | 'devuelto'
  | 'contracargo'
  | 'mediacion'
  | 'desconocido';

export interface MercadoPagoPaymentInterpretation {
  code: string | null;
  status: string;
  category: MercadoPagoPaymentCategory;
  clientDescription: string;
  technicalDescription: string;
  clientAction: string;
  merchantAction: string;
  isFinal: boolean;
  requiresWait: boolean;
  canRetryCard: boolean;
  canChangePaymentMethod: boolean;
}

type GuidanceDetails = Omit<MercadoPagoPaymentInterpretation, 'code' | 'status'>;

function createGuidance(
  category: MercadoPagoPaymentCategory,
  clientDescription: string,
  technicalDescription: string,
  clientAction: string,
  merchantAction: string,
  isFinal: boolean,
  requiresWait: boolean,
  canRetryCard = false,
  canChangePaymentMethod = false
): GuidanceDetails {
  return {
    category,
    clientDescription,
    technicalDescription,
    clientAction,
    merchantAction,
    isFinal,
    requiresWait,
    canRetryCard,
    canChangePaymentMethod
  };
}

const rejected = (
  clientDescription: string,
  technicalDescription: string,
  clientAction: string,
  merchantAction: string,
  canRetryCard = false,
  canChangePaymentMethod = true
): GuidanceDetails =>
  createGuidance(
    'rechazado',
    clientDescription,
    technicalDescription,
    clientAction,
    merchantAction,
    true,
    false,
    canRetryCard,
    canChangePaymentMethod
  );

const waiting = (
  category: 'en_proceso' | 'pendiente' | 'contracargo' | 'mediacion',
  clientDescription: string,
  technicalDescription: string,
  clientAction: string,
  merchantAction: string
): GuidanceDetails =>
  createGuidance(
    category,
    clientDescription,
    technicalDescription,
    clientAction,
    merchantAction,
    false,
    true
  );

const final = (
  category: 'aprobado' | 'cancelado' | 'devuelto' | 'contracargo',
  clientDescription: string,
  technicalDescription: string,
  clientAction: string,
  merchantAction: string,
  canRetryCard = false,
  canChangePaymentMethod = false
): GuidanceDetails =>
  createGuidance(
    category,
    clientDescription,
    technicalDescription,
    clientAction,
    merchantAction,
    true,
    false,
    canRetryCard,
    canChangePaymentMethod
  );

const STATUS_GUIDANCE: Readonly<Record<string, GuidanceDetails>> = {
  approved: final(
    'aprobado',
    'Tu pago fue aprobado.',
    'El pago aparece aprobado.',
    'No necesitas hacer nada más.',
    'Confirmar el pago con el estado final de Mercado Pago.'
  ),
  authorized: waiting(
    'en_proceso',
    'Tu pago fue autorizado y está pendiente de confirmación final.',
    'Pago autorizado, todavía pendiente de captura.',
    'Espera la confirmación final antes de volver a intentarlo.',
    'No marcar la orden como pagada hasta confirmar la captura.'
  ),
  in_process: waiting(
    'en_proceso',
    'Mercado Pago está procesando tu pago.',
    'Pago en proceso, todavía sin resultado final.',
    'Espera la confirmación final antes de volver a intentarlo.',
    'Mantener la orden pendiente hasta recibir un estado final.'
  ),
  pending: waiting(
    'pendiente',
    'Tu pago está pendiente de completarse.',
    'Pago pendiente de una acción o confirmación.',
    'Sigue las instrucciones del medio de pago y espera la confirmación.',
    'Mantener la orden pendiente hasta confirmar la acreditación.'
  ),
  cancelled: final(
    'cancelado',
    'El pago fue cancelado.',
    'El intento de pago terminó cancelado.',
    'Si todavía deseas pagar, elige un medio disponible e inicia un nuevo intento.',
    'Cerrar el intento cancelado y permitir un nuevo pago.',
    false,
    true
  ),
  canceled: final(
    'cancelado',
    'El pago fue cancelado.',
    'El intento de pago terminó cancelado.',
    'Si todavía deseas pagar, elige un medio disponible e inicia un nuevo intento.',
    'Cerrar el intento cancelado y permitir un nuevo pago.',
    false,
    true
  ),
  refunded: final(
    'devuelto',
    'El pago fue reembolsado.',
    'El pago figura como reembolsado.',
    'Revisa el movimiento y el plazo de acreditación de la devolución.',
    'Conciliar el reembolso.'
  ),
  charged_back: waiting(
    'contracargo',
    'El pago está relacionado con un contracargo o desconocimiento.',
    'Pago bajo un proceso de contracargo.',
    'Consulta el estado del caso con tu entidad o con el comercio.',
    'Seguir el proceso de contracargo y conciliar su resolución.'
  ),
  in_mediation: waiting(
    'mediacion',
    'El pago se encuentra en mediación o disputa.',
    'Pago bajo un proceso de mediación.',
    'Espera la resolución del caso.',
    'Seguir el proceso de disputa y mantener la orden sin cerrar.'
  ),
  rejected: rejected(
    'No fue posible completar el pago.',
    'Mercado Pago devolvió un rechazo sin un detalle reconocido.',
    'Revisa la información del pago o elige otro medio. Si el problema continúa, contacta a Regi Bazar.',
    'Registrar el rechazo y ofrecer una alternativa de pago.'
  )
};

const DETAIL_GUIDANCE: Readonly<Record<string, GuidanceDetails>> = {
  accredited: final(
    'aprobado',
    'Tu pago fue aprobado.',
    'El pago fue acreditado correctamente.',
    'No necesitas hacer nada más.',
    'Confirmar el pago con el estado final de Mercado Pago.'
  ),
  partially_refunded: final(
    'aprobado',
    'El pago fue realizado y recibió un reembolso parcial.',
    'Pago acreditado con una devolución parcial.',
    'Revisa el detalle del movimiento en tu cuenta.',
    'Conciliar el pago y la devolución parcial.'
  ),
  pending_capture: waiting(
    'en_proceso',
    'Tu pago fue autorizado y está pendiente de confirmación final.',
    'Pago autorizado, todavía pendiente de captura.',
    'Espera la confirmación final antes de volver a intentarlo.',
    'Capturar el pago si corresponde; no cerrar la orden hasta confirmar.'
  ),
  offline_process: waiting(
    'en_proceso',
    'Tu pago está siendo procesado.',
    'El pago está en procesamiento offline.',
    'Espera la confirmación del resultado.',
    'No marcar la orden como pagada todavía.'
  ),
  pending_contingency: waiting(
    'en_proceso',
    'Estamos procesando tu pago. Te avisaremos cuando Mercado Pago confirme el resultado.',
    'Pago en contingencia y pendiente de resolución.',
    'Espera la resolución y evita volver a pagar mientras se procesa.',
    'Mantener la orden pendiente.'
  ),
  pending_review_manual: waiting(
    'en_proceso',
    'Tu pago está en revisión. Te avisaremos cuando Mercado Pago confirme el resultado.',
    'Pago en revisión manual.',
    'Espera el resultado final y evita volver a pagar mientras se procesa.',
    'No marcar la orden como pagada hasta recibir la resolución final.'
  ),
  deferred_retry: waiting(
    'en_proceso',
    'Tu pago será reintentado más tarde por Mercado Pago.',
    'Pago diferido para un reintento posterior.',
    'Espera la confirmación del resultado.',
    'Mantener la orden pendiente y monitorear el pago.'
  ),
  pending_provider_response: waiting(
    'en_proceso',
    'Tu pago está esperando respuesta del proveedor.',
    'Pago pendiente de respuesta del procesador.',
    'Espera la confirmación antes de volver a intentarlo.',
    'No confirmar el pago todavía.'
  ),
  pending_waiting_transfer: waiting(
    'pendiente',
    'Tu pago está pendiente porque falta completar la transferencia.',
    'Esperando que el pagador termine la transferencia bancaria.',
    'Completa el proceso en tu banco y espera la confirmación.',
    'Mantener la orden pendiente.'
  ),
  pending_waiting_payment: waiting(
    'pendiente',
    'Tu pago está pendiente de realización.',
    'Pago offline pendiente de ser efectuado.',
    'Completa el pago con el medio indicado y espera la confirmación.',
    'Esperar la acreditación.'
  ),
  pending_waiting_for_remedy: waiting(
    'pendiente',
    'Tu pago está pendiente hasta que regularices la situación.',
    'Pago pendiente de regularización por parte del pagador.',
    'Sigue las instrucciones que te muestra el medio de pago.',
    'Mantener el pago pendiente.'
  ),
  pending_challenge: waiting(
    'pendiente',
    'Tu pago necesita una validación adicional para continuar.',
    'Pago pendiente de una validación o autenticación adicional.',
    'Completa la validación que solicita tu entidad de pago.',
    'Esperar el resultado de la validación.'
  ),
  expired: final(
    'cancelado',
    'El intento de pago venció y fue cancelado.',
    'Pago cancelado por vencimiento.',
    'Puedes iniciar un nuevo pago desde la página de tu pedido.',
    'Cerrar el intento vencido y permitir un nuevo pago.',
    false,
    true
  ),
  by_collector: final(
    'cancelado',
    'El pago fue cancelado por el comercio.',
    'Pago cancelado por el comercio.',
    'Contacta a Regi Bazar si necesitas más información.',
    'Informar el motivo comercial si corresponde.'
  ),
  by_payer: final(
    'cancelado',
    'El pago fue cancelado por el comprador.',
    'Pago cancelado por el pagador.',
    'Si deseas continuar, puedes iniciar un nuevo intento.',
    'Permitir un nuevo intento de pago.',
    false,
    true
  ),
  by_admin: final(
    'cancelado',
    'El pago fue cancelado.',
    'Pago cancelado por administración.',
    'Elige otro medio disponible si deseas continuar.',
    'Tratar el intento como cancelado.',
    false,
    true
  ),
  in_process: waiting(
    'contracargo',
    'El pago está en proceso de revisión por un contracargo o desconocimiento.',
    'Pago en proceso de recuperación por contracargo.',
    'Revisa el estado del caso con tu entidad o con el comercio.',
    'Seguir el proceso de contracargo.'
  ),
  settled: final(
    'contracargo',
    'El dinero fue retenido por un proceso de contracargo.',
    'Contracargo liquidado o retenido.',
    'Consulta el detalle del caso con tu entidad o con el comercio.',
    'Conciliar el contracargo.'
  ),
  reimbursed: final(
    'contracargo',
    'El dinero fue devuelto tras un proceso de contracargo.',
    'Contracargo reembolsado.',
    'Revisa el detalle del movimiento en tu cuenta.',
    'Conciliar la devolución por contracargo.'
  ),
  refunded: final(
    'devuelto',
    'El pago fue reembolsado.',
    'Reembolso realizado por el comercio.',
    'Revisa el movimiento y el plazo de acreditación de la devolución.',
    'Cerrar el caso como reembolsado.'
  ),
  bpp_refunded: final(
    'devuelto',
    'El pago fue devuelto.',
    'Reembolso cubierto por Mercado Pago en mediación.',
    'Revisa el movimiento en tu cuenta.',
    'Conciliar la devolución.'
  ),
  bpp_covered: final(
    'devuelto',
    'El caso fue resuelto con cobertura para las partes involucradas.',
    'Se aplicó cobertura en mediación.',
    'Revisa el detalle del caso.',
    'Revisar la conciliación final.'
  ),
  bank_rejected: rejected(
    'El banco rechazó el pago.',
    'Rechazo informado por el banco.',
    'Intenta con otro medio de pago o consulta a tu banco.',
    'Permitir una alternativa de pago.'
  ),
  bank_error: rejected(
    'El pago fue rechazado por un problema con el banco.',
    'Error informado por el banco durante el procesamiento.',
    'Intenta más tarde o elige otro medio de pago.',
    'Permitir otro medio y registrar el error.'
  ),
  cc_rejected_3ds_challenge: rejected(
    'El pago fue rechazado porque no se completó la validación de seguridad.',
    'No se completó la validación 3DS.',
    'Vuelve a intentarlo y completa la validación que solicite tu banco.',
    'Permitir un nuevo intento después de completar la autenticación.',
    true
  ),
  cc_rejected_3ds_mandatory: rejected(
    'El pago fue rechazado porque faltó una validación de seguridad obligatoria.',
    'No se completó el desafío 3DS requerido.',
    'Intenta de nuevo y completa la validación de seguridad solicitada.',
    'Revisar la configuración del flujo de autenticación.',
    true
  ),
  cc_rejected_bad_filled_card_number: rejected(
    'Revisa el número de tarjeta ingresado.',
    'Número de tarjeta incorrecto.',
    'Corrige el número en el formulario e intenta de nuevo.',
    'Validar el campo de tarjeta.',
    true
  ),
  cc_rejected_bad_filled_date: rejected(
    'Revisa la fecha de vencimiento de la tarjeta.',
    'Fecha de vencimiento incorrecta.',
    'Corrige la fecha en el formulario e intenta de nuevo.',
    'Validar el campo de vencimiento.',
    true
  ),
  cc_rejected_bad_filled_other: rejected(
    'Revisa los datos de la tarjeta ingresados.',
    'Se rechazaron uno o más datos del formulario.',
    'Corrige la información e intenta de nuevo.',
    'Revisar las validaciones del formulario.',
    true
  ),
  cc_rejected_bad_filled_security_code: rejected(
    'Revisa el código de seguridad de la tarjeta.',
    'Código de seguridad incorrecto.',
    'Corrige el dato en el formulario e intenta de nuevo.',
    'Validar el formato del campo de seguridad.',
    true
  ),
  cc_rejected_blacklist: rejected(
    'No fue posible procesar el pago por motivos de seguridad.',
    'Pago rechazado por un control de seguridad.',
    'Usa otro medio de pago o consulta con tu banco.',
    'No insistir con reintentos de la misma tarjeta.'
  ),
  cc_rejected_call_for_authorize: rejected(
    'Necesitas autorizar el pago con tu banco.',
    'El emisor requiere una autorización previa.',
    'Comunícate con tu banco para autorizar la operación y luego vuelve a intentarlo.',
    'Permitir un nuevo intento después de la autorización.',
    true
  ),
  cc_rejected_card_disabled: rejected(
    'Tu tarjeta está inactiva o deshabilitada para este pago.',
    'Tarjeta deshabilitada para la operación.',
    'Activa la tarjeta con tu banco o utiliza otra tarjeta.',
    'Permitir el uso de otro medio de pago.',
    true
  ),
  cc_rejected_card_error: rejected(
    'No fue posible procesar el pago con esta tarjeta.',
    'Error general relacionado con la tarjeta.',
    'Revisa la información o elige otro medio de pago.',
    'Registrar el rechazo y ofrecer una alternativa.'
  ),
  cc_rejected_duplicated_payment: rejected(
    'Hay un intento de pago muy similar por ese importe.',
    'El pago fue identificado como posiblemente duplicado.',
    'Verifica primero si el pago anterior quedó registrado antes de volver a intentar.',
    'Consultar el estado del intento previo y evitar reintentos inmediatos.',
    false,
    false
  ),
  cc_rejected_high_risk: rejected(
    'Mercado Pago rechazó el pago por motivos de seguridad.',
    'Rechazo por evaluación de riesgo.',
    'Elige otro medio de pago. No vuelvas a intentar de inmediato con los mismos datos.',
    'No sugerir cambios para evadir controles ni reintentar automáticamente.'
  ),
  cc_rejected_insufficient_amount: rejected(
    'La tarjeta no tiene saldo o límite suficiente para completar el pago.',
    'Fondos o límite insuficientes según la respuesta del medio de pago.',
    'Usa otra tarjeta o consulta tu saldo o límite con el banco.',
    'Permitir el uso de otra tarjeta o medio de pago.',
    true
  ),
  cc_rejected_invalid_installments: rejected(
    'La cantidad de pagos seleccionada no está disponible para esta tarjeta.',
    'La tarjeta o el importe no admite el plan seleccionado.',
    'Elige otra cantidad de pagos o utiliza otro medio.',
    'Actualizar las opciones disponibles según la tarjeta y el importe.',
    true
  ),
  cc_rejected_max_attempts: rejected(
    'Se alcanzó el límite de intentos permitidos para esta tarjeta.',
    'Se excedió el máximo de intentos permitido.',
    'Usa otra tarjeta o espera antes de volver a intentarlo.',
    'Evitar reintentos consecutivos.'
  ),
  cc_rejected_other_reason: rejected(
    'No fue posible procesar el pago con esa tarjeta.',
    'Rechazo genérico del emisor sin un motivo específico.',
    'Usa otro medio de pago o consulta con tu banco.',
    'Registrar el rechazo genérico y ofrecer una alternativa.'
  ),
  cc_rejected_time_out: rejected(
    'No recibimos respuesta a tiempo para confirmar el pago.',
    'El procesamiento terminó por tiempo de espera.',
    'Verifica primero si el pago aparece registrado antes de intentarlo de nuevo.',
    'Consultar el estado del pago antes de crear otro intento.',
    false,
    false
  ),
  cc_amount_rate_limit_exceeded: rejected(
    'El pago superó el límite permitido para este medio de pago.',
    'Se excedió el límite CAP del medio de pago.',
    'Elige otro medio de pago.',
    'Ofrecer una alternativa de pago.'
  ),
  rejected_high_risk: rejected(
    'El pago fue rechazado por una evaluación de riesgo o seguridad.',
    'Rechazo por evaluación de riesgo.',
    'Elige otro medio de pago.',
    'No automatizar reintentos idénticos.'
  ),
  rejected_insufficient_data: rejected(
    'No fue posible procesar el pago porque faltan datos obligatorios.',
    'La solicitud no incluyó toda la información obligatoria.',
    'Revisa los datos ingresados. Si el problema continúa, contacta a Regi Bazar.',
    'Revisar que la integración envíe los campos requeridos.'
  ),
  rejected_by_bank: rejected(
    'El banco rechazó la operación.',
    'Rechazo informado por el banco.',
    'Consulta con tu banco o elige otro medio de pago.',
    'Ofrecer otra alternativa de pago.'
  ),
  rejected_by_regulations: rejected(
    'El pago fue rechazado por regulaciones aplicables.',
    'Rechazo por requisitos regulatorios.',
    'Elige otro medio de pago disponible.',
    'Registrar el rechazo regulatorio.'
  ),
  rejected_by_biz_rule: rejected(
    'El pago fue rechazado por una regla de operación.',
    'Rechazo por regla de negocio.',
    'Elige otro medio de pago o contacta a Regi Bazar.',
    'Revisar las reglas aplicadas si corresponde.'
  ),
  payer_unavailable: rejected(
    'No fue posible procesar el pago con esta cuenta.',
    'El pagador tiene una restricción para operar.',
    'Revisa el estado de tu cuenta o utiliza otro medio de pago.',
    'No insistir con el mismo flujo.'
  ),
  collector_unavailable: rejected(
    'No fue posible procesar el pago en este momento.',
    'La cuenta del comercio no está disponible para procesar el pago.',
    'Intenta más tarde o contacta a Regi Bazar.',
    'Revisar el estado operativo de la cuenta del comercio.'
  ),
  rejected_other_reason: rejected(
    'El pago fue rechazado por un motivo no especificado.',
    'Rechazo no clasificado.',
    'Elige otro medio de pago o intenta más tarde.',
    'Registrar el rechazo genérico.'
  ),
  cc_rejected_card_type_not_allowed: rejected(
    'La tarjeta no tiene habilitada la función necesaria para este tipo de pago.',
    'La tarjeta no tiene habilitada la modalidad de crédito requerida.',
    'Usa otra tarjeta o valida con tu banco si permite compras a crédito.',
    'Mostrar una explicación clara y ofrecer otro medio de pago.',
    true
  ),
  insufficient_amount: rejected(
    'El monto disponible es insuficiente para completar el pago.',
    'El medio de pago informó fondos o monto disponible insuficiente.',
    'Usa otro medio o verifica los fondos disponibles.',
    'Registrar el rechazo y ofrecer una alternativa.',
    true
  ),
  pending: waiting(
    'mediacion',
    'El pago se encuentra en mediación o disputa.',
    'Pago bajo proceso de mediación.',
    'Espera la resolución del caso.',
    'Seguir el proceso de disputa.'
  )
};

const UNKNOWN_GUIDANCE = createGuidance(
  'desconocido',
  'No fue posible interpretar el resultado del pago con precisión.',
  'El status_detail recibido no tiene una descripción configurada.',
  'Intenta nuevamente más tarde o elige otro medio de pago si el problema continúa.',
  'Registrar el código recibido y revisar la documentación de Mercado Pago.',
  false,
  true
);

function normalizeCode(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function interpretMercadoPagoPayment(
  rawStatus: unknown,
  rawStatusDetail: unknown
): MercadoPagoPaymentInterpretation {
  const status = normalizeCode(rawStatus) || 'desconocido';
  const code = normalizeCode(rawStatusDetail) || null;
  const statusGuidance = STATUS_GUIDANCE[status];
  const detailGuidance = code ? DETAIL_GUIDANCE[code] : undefined;
  const detailMatchesStatus =
    detailGuidance !== undefined &&
    (statusGuidance === undefined || detailGuidance.category === statusGuidance.category);
  const selectedGuidance = detailMatchesStatus && detailGuidance
    ? detailGuidance
    : statusGuidance ?? UNKNOWN_GUIDANCE;

  return {
    code,
    status,
    ...selectedGuidance
  };
}
