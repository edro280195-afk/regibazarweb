// ── Enums ──

export enum OrderStatus {
    Pending = 0,
    InRoute = 1,
    Delivered = 2,
    NotDelivered = 3,
    Canceled = 4,
    Postponed = 5,
    Confirmed = 6,
    Shipped = 7
}

export enum OrderType {
    Delivery = 0,
    PickUp = 1
}

export enum ClientTag {
    None = 0,
    RisingStar = 1,
    Vip = 2,
    Blacklist = 3
}

export enum RouteStatus {
    Pending = 0,
    Active = 1,
    Completed = 2,
    Canceled = 3
}

export enum DeliveryStatus {
    Pending = 0,
    Delivered = 1,
    NotDelivered = 2,
    InTransit = 3
}

export enum RaffleStatus {
    Draft = 'Draft',
    Active = 'Active',
    Completed = 'Completed',
    Cancelled = 'Cancelled'
}

export enum RaffleAnimationType {
    Roulette = 'roulette',
    Slot = 'slot',
    Confetti = 'confetti'
}

// ── Helpers ──

export const ORDER_STATUS_LABELS: Record<number, string> = {
    0: '⏳ Pendiente',
    1: '🚗 En Camino',
    2: '✅ Entregada',
    3: '❌ No Entregada',
    4: '🚫 Cancelada',
    5: '📅 Pospuesta',
    6: '💖 Confirmada',
    7: '📦 Enviada'
};

export const ORDER_STATUS_EMOJI: Record<number, string> = {
    0: '⏳',
    1: '🚗',
    2: '✅',
    3: '❌',
    4: '🚫',
    5: '📅',
    6: '💖',
    7: '📦'
};

export const ORDER_STATUS_CSS: Record<string, string> = {
    'Pending': 'badge-pending',
    'InRoute': 'badge-inroute',
    'Delivered': 'badge-delivered',
    'NotDelivered': 'badge-notdelivered',
    'Canceled': 'badge-canceled',
    'Postponed': 'badge-postponed',
    'Confirmed': 'badge-confirmed',
    'Shipped': 'badge-shipped'
};

export const CLIENT_TAG_LABELS: Record<string, string> = {
    'None': 'Normal',
    'RisingStar': 'En Ascenso 🚀',
    'Vip': 'Consentida 👑',
    'Blacklist': 'Lista Negra 🚫'
};

export const ROUTE_STATUS_LABELS: Record<number, string> = {
    0: 'Pendiente',
    1: 'Activa',
    2: 'Completada',
    3: 'Cancelada'
};

// ── Interfaces ──

export interface OrderItemDto {
    id: number;
    productName: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
}

export interface OrderPaymentDto {
    id: number;
    orderId: number;
    amount: number;
    method: string;
    date: string;
    registeredBy: string;
    notes?: string;
}

export interface OrderPaymentReportDto {
    id: number;
    orderId: number;
    amount: number;
    method: string;
    reference?: string;
    notes?: string;
    proofImageUrl?: string;
    status: 'Pending' | 'Confirmed' | 'Rejected' | string;
    createdAt: string;
    reviewedAt?: string;
    rejectionReason?: string;
    clientName?: string;
    clientPhone?: string;
    orderTotal?: number;
    orderBalanceDue?: number;
}

export type PublicOrderViewMode =
    | 'Payment'
    | 'Tracking'
    | 'DeliveredWithBalance'
    | 'Delivered'
    | 'NotDelivered'
    | 'Postponed'
    | 'Canceled';

export interface ClientOrderViewDto {
    clientId: number;
    clientName: string;
    items: OrderItemDto[];
    subtotal: number;
    shippingCost: number;
    total: number;
    status: string;
    estimatedArrival?: string | null;
    driverLocation?: { latitude: number; longitude: number; lastUpdate: string } | null;
    queuePosition?: number | null;
    totalDeliveries?: number | null;
    isCurrentDelivery: boolean;
    deliveriesAhead?: number | null;
    clientLatitude?: number | null;
    clientLongitude?: number | null;
    createdAt?: string | null;
    type?: string | null;
    clientAddress?: string | null;
    advancePayment: number;
    payments?: OrderPaymentDto[];
    amountPaid: number;
    balanceDue: number;
    clientPoints: number;
    deliveryInstructions?: string | null;
    expiresAt?: string | null;
    scheduledDeliveryDate?: string | null;
    deliveryTime?: string | null;
    evidenceUrls?: string[] | null;
    signatureSvg?: string | null;
    signedByName?: string | null;
    signedAt?: string | null;
    failureReason?: string | null;
    deliveredAt?: string | null;
    nonDeliveryEvidenceUrls?: string[] | null;
    publicViewMode?: PublicOrderViewMode | string | null;
    publicAccessUntil?: string | null;
    paymentVisible: boolean;
}

export interface OrderSummaryDto {
    id: number;
    clientName: string;
    status: string;
    total: number;
    link: string;
    itemsCount: number;
    orderType: string;
    createdAt: string;
    type: string;
    clientPhone?: string;
    clientAddress?: string;
    postponedAt?: string;
    postponedNote?: string;
    subtotal: number;
    shippingCost: number;
    accessToken: string;
    expiresAt: string;
    items: OrderItemDto[];
    payments: OrderPaymentDto[];
    amountPaid: number;
    balanceDue: number;
    advancePayment: number;
    paymentMethod?: string;
    salesPeriodId?: number;
    salesPeriodName?: string;
    clientId?: number;
    tags?: string[];
    deliveryInstructions?: string;
    discountAmount?: number;
    alternativeAddress?: string;
    deliveryRouteId?: number;
    scheduledDeliveryDate?: string;
    clientFacebookProfileUrl?: string;
    notifiedAt?: string;
    clientPoints?: number;
    clientLatitude?: number | null;
    clientLongitude?: number | null;
    /** Número de bolsas del pedido. null = aún no capturado. */
    totalPackages?: number | null;
    /** True cuando ya se resolvió el tema de bolsas (número puesto o "va sin bolsas"). */
    packagesConfirmed?: boolean;
    isOpenDate?: boolean;
    deliveredWithoutPayment?: boolean;
    unpaidDeliveryReason?: string;
    deliveredWithoutPaymentAt?: string;




    /** Evidencia de entrega (fotos). Solo si status = Delivered. */
    evidenceUrls?: string[];
    /** Firma digital de quien recibió (SVG). */
    signatureSvg?: string;
    /** Nombre de quien firmó. */
    signedByName?: string;
    /** Fecha/hora de la firma. */
    signedAt?: string;
    /** Motivo de no entrega. Solo si status = NotDelivered. */
    failureReason?: string;
    /** Cantidad de intentos fallidos previos de este pedido. */
    failedAttemptsCount?: number;
    /** Último motivo de no entrega registrado en intentos previos. */
    lastFailureReason?: string | null;
    /** Fecha/hora de entrega real. */
    deliveredAt?: string;
    /** Evidencia de no-entrega (fotos del intento fallido). */
    nonDeliveryEvidenceUrls?: string[];
    /** Bolsa que reúne este pedido sin alterar sus artículos o pagos. */
    orderConsolidationId?: number | null;
    /** Clienta dueña del pedido dentro de la bolsa (foto al consolidar). */
    consolidationOwnerClientId?: number | null;
    consolidationOwnerNameSnapshot?: string | null;
    deliveryTime?: string | null;
    /** Pedidos que integran una bolsa física y resumen por dueña para armar rutas. */
    consolidationMemberOrderIds?: number[];
    consolidationOwners?: ConsolidationOwnerSummaryDto[];
}

export interface OrderConsolidationMemberDto {
    orderId: number;
    ownerClientId: number;
    ownerNameSnapshot: string;
    order: OrderSummaryDto;
}

export interface OrderConsolidationDto {
    id: number;
    primaryOrderId: number;
    primaryClientId: number;
    primaryClientName: string;
    primaryAddress: string;
    primaryLatitude: number | null;
    primaryLongitude: number | null;
    deliveryInstructions: string | null;
    createdAtUtc: string;
    orders: OrderConsolidationMemberDto[];
    total: number;
    amountPaid: number;
    balanceDue: number;
}

export interface ConsolidationOwnerSummaryDto {
    ownerClientId: number;
    ownerName: string;
    orderIds: number[];
    total: number;
    balanceDue: number;
}

export interface CreateOrderConsolidationRequest {
    orderIds: number[];
    primaryOrderId: number;
}

export interface PagedResult<T> {
    items: T[];
    totalCount: number;
    currentPage: number;
    pageSize: number;
}

export interface ExcelUploadResultDto {
    ordersCreated: number;
    clientsCreated: number;
    warnings: string[];
    // Represents a quick summary to show the links immediately
    orders: {
        id: number;
        clientName: string;
        total: number;
        orderType: string;
        link: string;
        items: { id: number; productName: string; quantity: number }[];
    }[];
}

export interface ClientDto {
    id: number;
    name: string;
    phone?: string;
    address?: string;
    tag: string;
    ordersCount: number;
    totalSpent: number;
    type?: string;
    deliveryInstructions?: string;
    latitude?: number | null;
    longitude?: number | null;
    aliases?: string[];
}

export interface CreateClientRequest {
    name: string;
    phone?: string;
    address?: string;
    tag: string;
    deliveryInstructions?: string;
}

// ── Resolver multi-señal de clientas ──

export interface ResolveClientRequest {
    name: string;
    phone?: string;
    address?: string;
}

export interface ResolveCandidateDto {
    clientId: number;
    name: string;
    phone?: string;
    address?: string;
    tag: string;
    type: string;
    ordersCount: number;
    totalSpent: number;
    aliases: string[];
    balanceDue: number;
    score: number;
    matchedBy: 'alias' | 'phone' | 'name-fuzzy' | 'alias-fuzzy' | 'address-fuzzy' | string;
}

export type ResolveSuggestedAction = 'use' | 'choose' | 'create';

export interface ResolveClientResponse {
    candidates: ResolveCandidateDto[];
    suggestedAction: ResolveSuggestedAction;
}

// ── Importación masiva de Facebook de clientas ──

export interface FacebookImportRow {
    name: string;
    facebookUrl: string;
}

export type FacebookImportStatus = 'matched' | 'review' | 'notfound';

export interface FacebookImportPreviewItem {
    rowIndex: number;
    inputName: string;
    inputUrl: string;
    urlValid: boolean;
    status: FacebookImportStatus;
    suggestedClientId?: number;
    topScore: number;
    topAlreadyHasFacebook: boolean;
    duplicateUrlInBatch: boolean;
    candidates: ResolveCandidateDto[];
}

export interface FacebookImportPreviewResponse {
    items: FacebookImportPreviewItem[];
}

export interface FacebookImportApplyRow {
    clientId: number;
    facebookUrl: string;
}

export interface FacebookImportApplyResponse {
    applied: number;
    skipped: number;
    errors: string[];
}

// ── RegiPuntos (canje) ──

export type LoyaltyRewardType = 'FixedDiscount' | 'FreeShipping' | 'Gift';

export interface LoyaltyRewardDto {
    id: number;
    name: string;
    description?: string;
    pointsCost: number;
    type: LoyaltyRewardType | string;
    value: number;
    icon?: string;
}

export interface LoyaltySummaryDto {
    clientId: number;
    clientName: string;
    currentPoints: number;
    lifetimePoints: number;
    tier: string;
    tierKey: 'diamante' | 'rosegold' | 'pink' | string;
    lastAccrual?: string | null;
}

export interface LoyaltyTransactionDto {
    id: number;
    points: number;
    reason: string;
    date: string;
}

export type ClientAliasSource =
    | 'Unknown'
    | 'ManualConfirm'
    | 'Merge'
    | 'Import'
    | 'LiveOcr'
    | 'LiveAudio';

export interface ClientAliasDto {
    id: number;
    alias: string;
    source: ClientAliasSource | string;
    timesSeen: number;
    createdAt: string;
}

export interface AddAliasRequest {
    alias: string;
    source?: ClientAliasSource;
}

export interface MergeClientsRequest {
    sourceId: number;
    targetId: number;
}

export interface DuplicateSuggestionDto {
    leftClientId: number;
    leftName: string;
    leftOrdersCount: number;
    rightClientId: number;
    rightName: string;
    rightOrdersCount: number;
    reason: 'same-phone' | 'similar-name' | 'similar-address' | string;
    confidence: number;
}

export interface ClientMergeAuditDto {
    id: number;
    sourceClientId: number;
    sourceName: string;
    targetClientId: number;
    targetName: string;
    mode: 'Manual' | 'Auto';
    reason?: string;
    confidence: number;
    ordersMoved: number;
    aliasesMoved: number;
    mergedAt: string;
}

// Captura asistida por video de lives
export type LiveSessionStatus =
    | 'Queued'
    | 'Downloading'
    | 'Transcribing'
    | 'Parsing'
    | 'Scanning'
    | 'Combining'
    | 'Ready'
    | 'Failed';

export type LiveCandidateStatus = 'Pending' | 'Confirmed' | 'Ignored';
export type LiveCandidateSource = 'Spoken' | 'CommentOnly' | 'SpokenAndComment';

export interface ImportLiveRequest {
    facebookUrl: string;
    title?: string;
}

export interface LiveSessionDto {
    id: number;
    facebookUrl: string;
    title?: string | null;
    status: LiveSessionStatus | string;
    statusDetail?: string | null;
    importedAt: string;
    processedAt?: string | null;
    durationSeconds?: number | null;
    productCount: number;
    candidateCount: number;
    pendingCount: number;
    transcript?: string | null;
}

export interface LiveProductDto {
    id: number;
    keyword: string;
    description?: string | null;
    price: number;
    announcedAtSeconds?: number | null;
    candidateCount: number;
}

export interface LiveCandidateDto {
    id: number;
    keyword: string;
    liveProductId?: number | null;
    clientNameSpoken?: string | null;
    commentDisplayName?: string | null;
    resolvedClientId?: number | null;
    resolvedClientName?: string | null;
    proposedAliasPairJson?: string | null;
    source: LiveCandidateSource | string;
    status: LiveCandidateStatus | string;
    spokenAtSeconds?: number | null;
}

export interface ConfirmLiveCandidateRequest {
    clientId?: number | null;
    clientName?: string | null;
    productOverride?: string;
    priceOverride?: number;
    acceptAlias?: boolean;
}

export interface LiveReviewDto {
    session: LiveSessionDto;
    products: LiveProductDto[];
    candidatesByProduct: Record<number, LiveCandidateDto[]>;
    unmatchedCandidates: LiveCandidateDto[];
}

export interface MonthlySalesDto {
    month: string;
    sales: number;
}

export interface ActivePeriodSummaryDto {
    id: number;
    name: string;
    totalSales: number;
    totalInvested: number;
    netProfit: number;
    collectedAmount: number;
}

export interface DashboardDto {
    totalClients: number;
    totalOrders: number;
    pendingOrders: number;
    deliveredOrders: number;
    notDeliveredOrders: number;
    activeRoutes: number;
    totalRevenue: number;
    revenueMonth: number;
    revenueToday: number;
    totalInvestment: number;
    totalCashOrders: number;
    totalCashAmount: number;
    totalTransferOrders: number;
    totalTransferAmount: number;
    totalDepositOrders: number;
    totalDepositAmount: number;
    salesByMonth: MonthlySalesDto[];
    clientsNueva: number;
    clientsFrecuente: number;
    ordersDelivery: number;
    ordersPickUp: number;
    activePeriod?: ActivePeriodSummaryDto;
    pendingAmount: number;
    recentOrders?: OrderSummaryDto[];
}

export interface TopProductDto {
    name: string;
    quantity: number;
    revenue: number;
}

export interface DailyCountDto {
    date: string;
    count: number;
    amount: number;
}

export interface TopClientDto {
    name: string;
    orders: number;
    totalSpent: number;
}

export interface SupplierSummaryDto {
    name: string;
    totalInvested: number;
    investmentCount: number;
}

export interface ReportDto {
    totalRevenue: number;      // Billed (Delivered total)
    totalCollected: number;    // Actually paid (OrderPayments)
    totalInvestment: number;
    totalExpenses: number;     // DriverExpenses
    netProfit: number;         // TotalRevenue - TotalInvestment - TotalExpenses
    cashBalance: number;       // TotalCollected - TotalInvestment - TotalExpenses
    totalOrders: number;
    pendingOrders: number;
    inRouteOrders: number;
    deliveredOrders: number;
    notDeliveredOrders: number;
    canceledOrders: number;
    deliveryOrders: number;
    pickUpOrders: number;
    avgTicket: number;
    topProducts: TopProductDto[];
    ordersByDay: DailyCountDto[];
    totalRoutes: number;
    completedRoutes: number;
    successRate: number;
    totalDriverExpenses: number;
    newClients: number;
    frequentClients: number;
    activeClients: number;
    topClients: TopClientDto[];
    cashOrders: number;
    cashAmount: number;
    transferOrders: number;
    transferAmount: number;
    depositOrders: number;
    depositAmount: number;
    unassignedPaymentOrders: number;
    unassignedPaymentAmount: number;
    supplierSummaries: SupplierSummaryDto[];
    avgDeliveryTimeMinutes: number;
    avgRouteTimeMinutes: number;
    avgDoorTimeMinutes: number;
    // Comparativa
    prevPeriodRevenue: number;
    prevPeriodOrders: number;
}

export interface RouteDeliveryDto {
    deliveryId: number;
    orderId?: number;
    sortOrder: number;
    clientName: string;
    clientAddress?: string;
    latitude?: number;
    longitude?: number;
    status: string;
    total: number;
    deliveredAt?: string;
    notes?: string;
    failureReason?: string;
    evidenceUrls: string[];
    clientPhone?: string;
    paymentMethod?: string;
    payments?: OrderPaymentDto[];
    amountPaid: number;
    balanceDue: number;
    deliveryInstructions?: string;
    items?: OrderItemDto[];
    arrivedAt?: string;
    alternativeAddress?: string;
    clientTag?: string;
    clientType?: string;
    // ── Tanda ──
    kind?: 'Order' | 'Tanda';
    tandaParticipantId?: string;
    tandaId?: string;
    tandaName?: string;
    tandaProductName?: string;
    tandaWeek?: number;
    tandaTotalWeeks?: number;
    tandaVariant?: string;
    scheduledDeliveryDate?: string;
    deliveryTime?: string;
    consolidationId?: number;
    consolidationOwnerName?: string;
    consolidationPrimaryClientName?: string;
    isConsolidationPrimaryOrder?: boolean;
    clientId?: number;
    activeTandas?: ActiveTandaInfo[];
}

export interface ActiveTandaInfo {
    participantId: string;
    tandaId: string;
    tandaName: string;
    productName?: string;
    nextPendingWeek: number;
    totalWeeks: number;
    weeklyAmount: number;
    currency: string;
    totalPaid: number;
    balanceRemaining: number;
}

export interface AvailableTandaDto {
    tandaParticipantId: string;
    tandaId: string;
    tandaName: string;
    tandaProductName?: string;
    week: number;
    totalWeeks: number;
    variant?: string;
    clientId: number;
    clientName: string;
    clientAddress?: string;
    clientPhone?: string;
    clientLatitude?: number;
    clientLongitude?: number;
    deliveryInstructions?: string;
}

export interface SkippedStopDto {
    kind: 'Order' | 'Tanda';
    id: string;
    name: string;
    reason: string;
}

export interface CreateRouteResponse {
    route: RouteDto;
    skipped: SkippedStopDto[];
}

export interface RoutePackageRequirementDto {
    id: number;
    clientName: string;
    totalPackages?: number | null;
}

export interface RoutePackagesRequiredDto {
    code: 'PACKAGES_REQUIRED';
    message: string;
    orders: RoutePackageRequirementDto[];
}

export interface PreviewStopDto {
    kind: 'Order' | 'Tanda';
    orderId?: number;
    tandaParticipantId?: string;
    sortOrder: number;
    clientName: string;
    clientAddress?: string;
    latitude?: number;
    longitude?: number;
    total: number;
    hasCoords: boolean;
    tandaName?: string;
    tandaWeek?: number;
    consolidationId?: number;
    memberOrderIds?: number[];
    owners?: ConsolidationOwnerSummaryDto[];
    aggregateTotal?: number;
    aggregateBalanceDue?: number;
}

export interface PreviewRouteResponse {
    stops: PreviewStopDto[];
    totalDistanceMeters: number;
    totalDurationSeconds: number;
    optimizerSource: string;
    skipped: SkippedStopDto[];
    stopsWithoutCoords: number;
    polylineEncoded?: string;
    depotLatitude?: number;
    depotLongitude?: number;
    optimizerMessage?: string;
}

export interface RecomposeRouteRequest {
    orderIds: number[];
    tandaParticipantIds?: string[];
    orderedStopIds?: string[];
    useRoadOptimizer?: boolean;
}

export interface RecomposeRouteResponse {
    route: RouteDto;
    skipped: SkippedStopDto[];
}

export interface BulkGeocodeResultDto {
    clientId: number;
    success: boolean;
    latitude?: number;
    longitude?: number;
    formattedAddress?: string;
    error?: string;
}

export interface DriverExpenseDto {
    id: number;
    driverRouteId?: number;
    driverName?: string;
    amount: number;
    expenseType: string;
    date: string;
    notes?: string;
    evidenceUrl?: string;
    createdAt: string;
}

export interface RouteDto {
    id: number;
    driverToken: string;
    driverLink: string;
    status: string;
    createdAt: string;
    startedAt?: string;
    completedAt?: string;
    initialCash?: number;
    initialCashBreakdownJson?: string;
    initialExchangeRate?: number;
    dailyExchangeRate?: number;
    exchangeRateUpdatedAt?: string;
    finalCashActual?: number;
    finalCashBreakdownJson?: string;
    settledAt?: string;
    settlementDifference?: number;
    settlementNotes?: string;
    deliveries: RouteDeliveryDto[];
    expenses?: DriverExpenseDto[];
}

export interface DailyExchangeRateDto {
    exchangeRate: number;
    updatedAt?: string;
}

export interface CashDenominations {
    coins: number;
    b20: number;
    b50: number;
    b100: number;
    b200: number;
    b500: number;
    b1000: number;
    usd1: number;
    usd5: number;
    usd10: number;
    usd20: number;
    usd50: number;
    usd100: number;
    exchangeRate: number;
}

export function createEmptyCashDenominations(exchangeRate = 18): CashDenominations {
    return {
        coins: 0,
        b20: 0,
        b50: 0,
        b100: 0,
        b200: 0,
        b500: 0,
        b1000: 0,
        usd1: 0,
        usd5: 0,
        usd10: 0,
        usd20: 0,
        usd50: 0,
        usd100: 0,
        exchangeRate
    };
}

export function calculateCashTotalMxn(d?: CashDenominations | null): number {
    if (!d) return 0;
    return (d.coins || 0) +
        (d.b20 || 0) * 20 +
        (d.b50 || 0) * 50 +
        (d.b100 || 0) * 100 +
        (d.b200 || 0) * 200 +
        (d.b500 || 0) * 500 +
        (d.b1000 || 0) * 1000;
}

export function calculateCashTotalUsd(d?: CashDenominations | null): number {
    if (!d) return 0;
    return (d.usd1 || 0) * 1 +
        (d.usd5 || 0) * 5 +
        (d.usd10 || 0) * 10 +
        (d.usd20 || 0) * 20 +
        (d.usd50 || 0) * 50 +
        (d.usd100 || 0) * 100;
}

export function calculateCashTotalInMxn(d?: CashDenominations | null): number {
    if (!d) return 0;
    return calculateCashTotalMxn(d) + (calculateCashTotalUsd(d) * (d.exchangeRate || 18));
}

export interface StartRouteRequest {
    initialCash?: number;
    breakdown?: CashDenominations;
    exchangeRate?: number;
}

export interface DriverTandaPaymentRequest {
    deliveryId?: number;
    tandaParticipantId?: string;
    clientName?: string;
    weekNumber?: number;
    amount: number;
    paymentMethod: string;
    notes?: string;
    cashReceived?: number;
    cashChange?: number;
}

export interface RouteSettlementRequest {
    finalCashActual: number;
    breakdown?: CashDenominations;
    notes?: string;
}

export interface RouteSettlementOrderPayment {
    orderId: number;
    clientName: string;
    address?: string;
    total: number;
    amountPaid: number;
    method: string;
    notes?: string;
    date: string;
}

export interface RouteSettlementTandaPayment {
    paymentId?: string;
    clientName: string;
    tandaName: string;
    weekNumber?: number;
    amount: number;
    method: string;
    notes?: string;
    date: string;
}

export interface RouteSettlementDto {
    routeId: number;
    routeName: string;
    driverToken: string;
    status: string;
    startedAt?: string;
    completedAt?: string;
    settledAt?: string;
    initialCash: number;
    initialBreakdown?: CashDenominations;
    expectedCash: number;
    actualCash?: number;
    finalBreakdown?: CashDenominations;
    difference?: number;
    settlementStatus: string; // 'Cuadrado' | 'Faltante' | 'Sobrante' | 'Pendiente'
    notes?: string;
    totalDeliveries: number;
    deliveredCount: number;
    failedCount: number;
    orderCashTotal: number;
    orderTransferTotal: number;
    orderDepositTotal: number;
    orderTotal: number;
    tandaCashTotal: number;
    tandaTransferTotal: number;
    tandaTotal: number;
    expensesTotal: number;
    orderPayments: RouteSettlementOrderPayment[];
    tandaPayments: RouteSettlementTandaPayment[];
    expenses: DriverExpenseDto[];
    whatsAppShareText: string;
    webReportUrl: string;
}

export interface SupplierDto {
    id: number;
    name: string;
    contactName?: string;
    phone?: string;
    notes?: string;
    createdAt: string;
    totalInvested: number;
}

export interface InvestmentDto {
    id: number;
    supplierId: number;
    amount: number;
    date: string;
    notes?: string;
    createdAt: string;
    currency: string;
    exchangeRate: number;
    totalMXN: number;
    salesPeriodId?: number;
    salesPeriodName?: string;
}

export interface SalesPeriodDto {
    id: number;
    name: string;
    startDate: string;
    endDate: string;
    isActive: boolean;
    createdAt: string;
}

export interface PeriodReportDto {
    periodId: number;
    periodName: string;
    totalSales: number;        // Billed
    totalCollected: number;    // Actually paid
    totalInvestments: number;
    totalExpenses: number;     // Driver expenses
    netProfit: number;         // Billed - Inv - Exp
    cashBalance: number;       // Collected - Inv - Exp
    investmentsBySupplier: { supplierName: string; totalInvested: number; investmentCount: number }[];
}

export interface FinancialReportDto {
    period: string;
    startDate: string;
    endDate: string;
    totalBilled: number;    // Lo facturado
    totalCollected: number; // Lo cobrado real
    totalPending: number;   // Pendiente (Billed - Collected)
    totalInvestment: number;
    totalExpenses: number;
    netProfit: number;      // Utilidad teórica (Billed - Inv - Exp)
    cashBalance: number;    // Dinero real en mano (Collected - Inv - Exp)
    details: {
        investments: { id: number; supplierName: string; amount: number; date: string; notes?: string }[];
        incomes: { id: number; clientName: string; total: number; orderType: string; createdAt: string }[];
        expenses: { id: number; driverRouteId?: number; routeName?: string; driverName?: string; amount: number; expenseType: string; date: string; notes?: string; evidenceUrl?: string }[];
    };
}

export interface OrderStatsDto {
    total: number;
    pending: number;
    pendingAmount: number;
    collectedToday: number;
}

export interface ManualOrderRequest {
    clientName: string;
    clientPhone?: string;
    clientAddress?: string;
    type?: string;
    orderType: string;
    items: { productName: string; quantity: number; unitPrice: number }[];
    postponedAt?: string;
    postponedNote?: string;
    status?: string;
    deliveryInstructions?: string;
    alternativeAddress?: string;
    scheduledDeliveryDate?: string;
    /** ID de clienta ya resuelto vía el resolver multi-señal. Si viene, el backend
     *  salta el lookup por nombre y usa este ID, agregando el clientName tecleado
     *  como alias automáticamente si difiere del nombre canónico. */
    clientId?: number;
    /** Id del pedido abierto al que la dueña eligió agregar los artículos. Cuando
     *  viene, el backend fusiona contra ese pedido en lugar de crear uno nuevo. */
    targetOrderId?: number;
    /** Si es true, se crea siempre un pedido nuevo aunque la clienta tenga pedidos
     *  abiertos (la dueña eligió "nuevo pedido"). Desactiva el auto-merge. */
    forceNew?: boolean;
    /** Número de bolsas capturado en el alta. undefined/null = "no sé todavía"
     *  (el pedido queda como bolsas pendientes). Un número (incluido 0 = "va sin
     *  bolsas") marca packagesConfirmed = true y el backend crea las bolsas con QR
     *  que falten hasta ese total (nunca borra las que ya existen). */
    totalPackages?: number | null;
    tags?: string;
    initialPaymentAmount?: number;
    initialPaymentMethod?: string;
    /** True cuando la dueña resolvió el tema de bolsas al capturar. */
    packagesConfirmed?: boolean;
    isOpenDate?: boolean;
    deliveredWithoutPayment?: boolean;
    unpaidDeliveryReason?: string;
    deliveredWithoutPaymentAt?: string;




}

export interface LoginRequest {
    email: string;
    password: string;
}

export interface LoginResponse {
    token: string;
    name: string;
    role: string;
    expiresAt: string;
}

// ── Inventario físico / cajas NFC ──
export interface InventoryBoxSummaryDto {
    id: string;
    code: string;
    name: string;
    location: string | null;
    isNfcBound: boolean;
    articleTypesCount: number;
    totalUnits: number;
    updatedAt: string;
}

export interface InventoryItemDto {
    id: string;
    name: string;
    variant: string | null;
    barcode: string | null;
    labelCode: string;
    quantity: number;
    updatedAt: string;
}

export interface InventoryMovementDto {
    id: string;
    inventoryItemId: string | null;
    itemName: string | null;
    type: string;
    quantityDelta: number;
    quantityAfter: number;
    note: string | null;
    performedBy: string;
    occurredAt: string;
}

export interface InventoryBoxDto extends Omit<InventoryBoxSummaryDto, 'articleTypesCount' | 'totalUnits'> {
    nfcUrl: string;
    items: InventoryItemDto[];
    movements: InventoryMovementDto[];
    createdAt: string;
}

export interface CreateInventoryBoxDto {
    code: string;
    name: string;
    location?: string | null;
}

export interface CreateInventoryItemDto {
    name: string;
    variant?: string | null;
    barcode?: string | null;
    quantity: number;
    note?: string | null;
}

export interface AdjustInventoryItemDto {
    quantityDelta: number;
    note?: string | null;
}

export interface TransferInventoryItemsDto {
    sourceBoxId: string;
    destinationBoxId: string;
    itemId: string;
    quantity: number;
    note?: string | null;
}

export interface InventoryBarcodeMatchDto {
    boxId: string;
    boxCode: string;
    boxName: string;
    location: string | null;
    itemId: string;
    itemName: string;
    variant: string | null;
    barcode: string | null;
    scannableCode: string;
    quantity: number;
}

export interface InventoryCountItemDto {
    inventoryItemId: string;
    actualQuantity: number;
}

export interface CompleteInventoryCountDto {
    items: InventoryCountItemDto[];
    note?: string | null;
}

// ── Diseñador e impresión de etiquetas ──
export type LabelTemplateKind = 'InventoryBox' | 'InventoryItem' | 'OrderPackage';
export type LabelPrinterProfile = 'NiimbotB1_50x50' | 'AiyinE40_4x6';
export type LabelTemplateVersionStatus = 'Draft' | 'Published' | 'Archived';
export type LabelElementType = 'text' | 'data' | 'image' | 'qr' | 'barcode' | 'shape' | 'line';
export type LabelAlignment = 'left' | 'center' | 'right';

export interface LabelCanvasDefinition {
    widthMm: number;
    heightMm: number;
    background: string;
}

export interface LabelElementProperties {
    text?: string;
    binding?: string;
    assetId?: string;
    fontSize?: number;
    fontWeight?: number;
    align?: LabelAlignment;
    letterSpacing?: number;
    wrap?: boolean;
    prefix?: string;
    suffix?: string;
    errorCorrection?: 'L' | 'M' | 'Q' | 'H';
    format?: 'CODE128';
    displayValue?: boolean;
    fill?: string;
    stroke?: string;
    strokeWidth?: number;
    radius?: number;
}

export interface LabelElementDefinition {
    id: string;
    type: LabelElementType;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    visible: boolean;
    locked?: boolean;
    zIndex: number;
    properties: LabelElementProperties;
}

export interface LabelDesignDefinition {
    schemaVersion: 1;
    canvas: LabelCanvasDefinition;
    elements: LabelElementDefinition[];
}

export interface LabelTemplateSummaryDto {
    id: string;
    name: string;
    description: string | null;
    kind: LabelTemplateKind;
    printerProfile: LabelPrinterProfile;
    isDefault: boolean;
    isArchived: boolean;
    publishedVersionId: string | null;
    publishedVersionNumber: number | null;
    updatedAt: string;
}

export interface LabelTemplateVersionDto {
    id: string;
    versionNumber: number;
    status: LabelTemplateVersionStatus;
    designJson: string;
    revision: number;
    createdBy: string;
    createdAt: string;
    publishedBy: string | null;
    publishedAt: string | null;
}

export interface LabelTemplateDetailDto {
    id: string;
    name: string;
    description: string | null;
    kind: LabelTemplateKind;
    printerProfile: LabelPrinterProfile;
    isDefault: boolean;
    isArchived: boolean;
    publishedVersionId: string | null;
    draftVersion: LabelTemplateVersionDto | null;
    publishedVersion: LabelTemplateVersionDto | null;
    versions: LabelTemplateVersionDto[];
    createdAt: string;
    updatedAt: string;
}

export interface CreateLabelTemplateDto {
    name: string;
    description?: string | null;
    kind: 0 | 1 | 2;
    printerProfile: 0 | 1;
    designJson?: string | null;
}

export interface UpdateLabelTemplateDto {
    name: string;
    description?: string | null;
}

export interface SaveLabelTemplateDraftDto {
    designJson: string;
    expectedRevision: number;
}

export interface SaveLabelTemplateDraftResultDto {
    draftVersion: LabelTemplateVersionDto;
    warnings: string[];
}

export interface PublishLabelTemplateResultDto {
    publishedVersion: LabelTemplateVersionDto;
    draftVersion: LabelTemplateVersionDto;
    warnings: string[];
}

export interface LabelAssetDto {
    id: string;
    name: string;
    originalFileName: string;
    contentType: string;
    url: string;
    sizeBytes: number;
    isArchived: boolean;
    uploadedBy: string;
    uploadedAt: string;
}

export interface PublishedLabelTemplateDto {
    templateId: string;
    templateName: string;
    kind: LabelTemplateKind;
    printerProfile: LabelPrinterProfile;
    versionId: string;
    versionNumber: number;
    designJson: string;
}

export interface LabelPrintContextDto {
    template: PublishedLabelTemplateDto;
    targetKind: LabelTemplateKind;
    targetId: string;
    data: Record<string, string>;
}

export interface CreateLabelPrintEventDto {
    labelTemplateVersionId: string;
    targetKind: 0 | 1 | 2;
    targetId: string;
    printerProfile: 0 | 1;
    method: 0 | 1 | 2 | 3 | 4 | 5 | 6;
    copies: number;
}

export interface CommonProductDto {
    name: string;
    count: number;
    typicalPrice: number;
}

export interface AddPaymentRequest {
    amount: number;
    method: string;
    registeredBy?: string;
    notes?: string;
    /** Fecha real del pago (ISO string). Si no se manda, la API usa la fecha actual. */
    paymentDate?: string;
}

export interface CreateSupplierRequest {
    name: string;
    contactName?: string;
    phone?: string;
    notes?: string;
}

export interface CreateInvestmentRequest {
    amount: number;
    date: string;
    notes?: string;
    currency: string;
    exchangeRate?: number;
    salesPeriodId?: number;
}

export interface CreateSalesPeriodRequest {
    name: string;
    startDate: string;
    endDate: string;
}

export interface UpdateOrderDetailsRequest {
    status?: string;
    orderType?: string;
    postponedAt?: string;
    postponedNote?: string;
    clientName?: string;
    clientAddress?: string;
    clientPhone?: string;
    type?: string;
    tags?: string[];
    deliveryTime?: string;
    pickupDate?: string;
    shippingCost?: number;
    advancePayment?: number;
    salesPeriodId?: number;
    deliveryInstructions?: string;
    alternativeAddress?: string;
    scheduledDeliveryDate?: string;
    applyDeliverySchedule?: boolean;
    clientFacebookProfileUrl?: string;
    /** Número de bolsas. Si viene, marca packagesConfirmed = true en el backend y crea las bolsas con QR que falten. */
    totalPackages?: number | null;
    /** Confirmación explícita de bolsas (permite "va sin bolsas" con totalPackages = 0). */
    packagesConfirmed?: boolean;
    isOpenDate?: boolean;
    deliveredWithoutPayment?: boolean;
    unpaidDeliveryReason?: string;
    deliveredWithoutPaymentAt?: string;




}

export interface CreateAdminExpenseRequest {
    amount: number;
    expenseType: string;
    date: string;
    notes?: string;
    deliveryRouteId?: number;
}

export interface GlowUpReportDto {
    monthName: string;
    totalDeliveries: number;
    topProduct: string;
    newClients: number;
}

export interface OrderPackageDto {
    id: string; // Guid
    packageNumber: number;
    qrCodeValue: string;
    status: string;
    createdAt: string;
    loadedAt?: string;
    deliveredAt?: string;
    returnedAt?: string;
}

export interface GeneratePackagesRequest {
    count: number;
}

export interface AiParsedOrder {
    clientName: string;
    productName: string;
    quantity: number;
    unitPrice: number;
}

export interface AiInsight {
    category: 'Finanzas' | 'Ventas' | 'Clientas' | 'Riesgo' | 'Operación';
    title: string;
    description: string;
    actionableAdvice: string;
    icon: string;
}

// ── C.A.M.I. ──
export interface CamiMessage {
    role: 'user' | 'model';
    text: string;
}

export interface CamiChatRequest {
    history: CamiMessage[];
    newMessage: string;
}

export interface CamiChatResponse {
    text: string;
    audioBase64?: string;
}

export interface AiRouteSelectionRequest {
    voiceCommand: string;
    availableOrders: OrderSummaryDto[];
}

export interface AiRouteSelectionResponse {
    selectedOrderIds: number[];
    aiConfirmationMessage: string;
    audioBase64?: string;
}

export interface CamiGreetingResponse {
    message: string;
    audioBase64?: string;
}

export interface CamiProactiveSuggestionDto {
    kind: string;
    icon: string;
    title: string;
    detail: string;
    actionLabel: string;
    actionRoute: string;
    priority: number;
}

// ── Tandas ──
export type TandaStatus = 'Draft' | 'Active' | 'Completed' | 'Cancelled';
export type TandaParticipantStatus = 'Active' | 'Delinquent' | 'Completed';

export interface TandaProductDto {
    id: string;
    name: string;
    description?: string;
    basePrice: number;
    cashPrice?: number;
    isActive: boolean;
    createdAt: string;
}

export interface TandaDto {
    id: string;
    productId: string;
    name: string;
    totalWeeks: number;
    weeklyAmount: number;
    penaltyAmount: number;
    startDate: string;
    currency?: string;
    itemCost?: number;
    exchangeRate?: number;
    status: TandaStatus;
    createdAt: string;
    accessToken?: string;
    currentWeek: number;
    participantCount: number;
    availablePlaces: number;
    paidInstallments: number;
    totalInstallments: number;
    expectedAmount: number;
    collectedAmount: number;
    balanceDue: number;
    progressPercentage: number;
    product?: TandaProductDto;
    participants?: TandaParticipantDto[];
}

export interface TandaParticipantDto {
    id: string;
    tandaId: string;
    customerId: number;
    customerName?: string;
    publicAccessToken?: string;
    assignedTurn: number;
    weeklyAmount?: number;
    currency?: string;
    itemCost?: number;
    exchangeRate?: number;
    isDelivered: boolean;
    deliveryDate?: string;
    status: TandaParticipantStatus;
    variant?: string;
    expectedAmount: number;
    collectedAmount: number;
    balanceDue: number;
    paidInstallments: number;
    payments?: TandaPaymentDto[];
    items: TandaParticipantItemDto[];
}

export interface TandaParticipantItemDto {
    id: string;
    participantId: string;
    productId?: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    weeklyAmount?: number;
    lineTotal: number;
    variant?: string;
}

export interface TandaPaymentDto {
    id: string;
    participantId: string;
    weekNumber: number;
    amountPaid: number;
    penaltyPaid: number;
    paymentDate: string;
    depositDate?: string;
    ocrAmount?: number;
    proofUrl?: string;
    ocrText?: string;
    ocrConfidence?: number;
    paymentMethod?: string;
    isVerified: boolean;
    notes?: string;
}

export interface TandaViewDto {
    id: string;
    name: string;
    productName: string;
    totalWeeks: number;
    weeklyAmount: number;
    startDate: string;
    currentWeek: number;
    participants: TandaParticipantViewDto[];
    currentParticipant?: TandaParticipantPublicViewDto | null;
}

export interface TandaPaymentProofPublicDto {
    id: string;
    weekNumber: number;
    amountClaimed: number;
    ocrAmount?: number;
    depositDate?: string;
    ocrConfidence?: number;
    status: 'Pending' | 'Approved' | 'Rejected' | string;
    submittedAt: string;
    reviewedAt?: string;
    rejectionReason?: string;
}

export interface TandaParticipantPublicViewDto {
    id: string;
    name: string;
    assignedTurn: number;
    currentWeek: number;
    totalWeeks: number;
    weeklyAmount: number;
    items: TandaParticipantItemDto[];
    expectedAmount: number;
    collectedAmount: number;
    balanceDue: number;
    hasPaidCurrentWeek: boolean;
    paidWeeks: number[];
    paymentProofs: TandaPaymentProofPublicDto[];
}

export interface TandaPaymentProofAdminDto {
    id: string;
    participantId: string;
    tandaId: string;
    participantName: string;
    tandaName: string;
    weekNumber: number;
    amountClaimed: number;
    ocrAmount?: number;
    depositDate?: string;
    ocrText?: string;
    ocrConfidence?: number;
    fileUrl: string;
    fileType: string;
    status: string;
    submittedAt: string;
    reviewedAt?: string;
    reviewedBy?: string;
    rejectionReason?: string;
}

export interface TandaPaymentProofUploadResultDto {
    proof: TandaPaymentProofPublicDto;
    tandaId: string;
    participantName: string;
    message: string;
}

export interface TandaParticipantViewDto {
    id: string;
    name: string;
    assignedTurn: number;
    weeklyAmount?: number;
    hasPaidCurrentWeek: boolean;
    paidWeeks: number[];
    isWinnerThisWeek: boolean;
    isDelivered: boolean;
    variant?: string;
    items: TandaParticipantItemDto[];
}

export interface CreateTandaDto {
    productId: string;
    name: string;
    totalWeeks: number;
    weeklyAmount: number;
    penaltyAmount: number;
    startDate: string;
    currency?: string;
    itemCost?: number;
    exchangeRate?: number;
    participants: CreateTandaParticipantDto[];
}

export interface CreateTandaParticipantDto {
    customerId: number;
    assignedTurn: number;
    variant?: string;
    weeklyAmount?: number;
    currency?: string;
    itemCost?: number;
    exchangeRate?: number;
    items?: CreateTandaParticipantItemDto[];
}

export interface CreateTandaParticipantItemDto {
    productId?: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    weeklyAmount?: number;
    variant?: string;
}

export interface AddParticipantDto {
    tandaId: string;
    customerId: number;
    assignedTurn: number;
    variant?: string;
    weeklyAmount?: number;
    currency?: string;
    itemCost?: number;
    exchangeRate?: number;
    items?: CreateTandaParticipantItemDto[];
}

export interface VerifyTandaPaymentDto {
    isVerified: boolean;
    amountPaid?: number;
    depositDate?: string;
    notes?: string;
}

export interface ReplaceTandaParticipantItemsDto {
    items: CreateTandaParticipantItemDto[];
}

export interface RegisterPaymentDto {
    participantId: string;
    weekNumber: number;
    amountPaid: number;
    penaltyPaid?: number;
    paymentDate?: string;
    isVerified?: boolean;
    notes?: string;
}

export interface UpdateTandaDto {
    productId?: string;
    name: string;
    totalWeeks: number;
    weeklyAmount: number;
    penaltyAmount: number;
    startDate: string;
    currency?: string;
    itemCost?: number;
    exchangeRate?: number;
    status?: TandaStatus;
}

export interface UpdateTandaParticipantDto {
    customerId: number;
    assignedTurn: number;
    variant?: string;
    weeklyAmount?: number;
    currency?: string;
    itemCost?: number;
    exchangeRate?: number;
    status: TandaParticipantStatus;
    isDelivered: boolean;
    deliveryDate?: string;
}

export interface UpdateTandaPaymentDto {
    weekNumber: number;
    amountPaid: number;
    penaltyPaid: number;
    paymentDate: string;
    isVerified: boolean;
    notes?: string;
}

export interface TandaPlaceAssignmentDto {
    participantId: string;
    assignedTurn: number;
}

export interface ApiMessageDto {
    message: string;
}

// ── Raffle Models ──

export interface CreateRaffleDto {
    name: string;
    description?: string;
    imageUrl?: string;
    socialShareImageUrl?: string;
    animationType: string;
    prizeType?: string;
    prizeDetails?: string;
    eligibilityRule?: string;
    clientSegmentFilter?: string;
    vipOnly?: boolean;
    blacklistExcluded?: boolean;
    preselectedWinnerIds?: string;
    minOrderTotal?: number;
    maxEntriesPerClient?: number;
    dateRangeStart?: string;
    dateRangeEnd?: string;
    requiredPurchases: number;
    newClientsOnly: boolean;
    frequentClientsOnly: boolean;
    useWeightedRandom?: boolean;
    weightedRandomCriteria?: string;
    winnerCount?: number;
    raffleDate: string;
}

export interface UpdateRaffleDto {
    name?: string;
    description?: string;
    imageUrl?: string;
    socialShareImageUrl?: string;
    animationType?: string;
    prizeType?: string;
    prizeDetails?: string;
    eligibilityRule?: string;
    clientSegmentFilter?: string;
    vipOnly?: boolean;
    blacklistExcluded?: boolean;
    preselectedWinnerIds?: string;
    minOrderTotal?: number;
    maxEntriesPerClient?: number;
    dateRangeStart?: string;
    dateRangeEnd?: string;
    requiredPurchases?: number;
    newClientsOnly?: boolean;
    frequentClientsOnly?: boolean;
    useWeightedRandom?: boolean;
    weightedRandomCriteria?: string;
    winnerCount?: number;
    raffleDate?: string;
    status?: string;
}

export interface RaffleDto {
    id: string;
    name: string;
    description?: string;
    imageUrl?: string;
    socialShareImageUrl?: string;
    animationType: string;
    prizeType?: string;
    prizeDetails?: string;
    eligibilityRule?: string;
    clientSegmentFilter?: string;
    vipOnly?: boolean;
    blacklistExcluded?: boolean;
    preselectedWinnerIds?: string;
    minOrderTotal?: number;
    maxEntriesPerClient?: number;
    dateRangeStart?: string;
    dateRangeEnd?: string;
    requiredPurchases: number;
    newClientsOnly: boolean;
    frequentClientsOnly: boolean;
    useWeightedRandom?: boolean;
    weightedRandomCriteria?: string;
    winnerCount: number;
    raffleDate: string;
    status: string;
    shuffleTandaTurns?: boolean;
    tandaId?: string;
    winnerId?: number;
    winner?: ClientDto;
    announcedAt?: string;
    createdAt: string;
    updatedAt: string;
    participantCount: number;
    entryCount: number;
}

export interface RaffleDetailDto extends RaffleDto {
    participants: RaffleParticipantDto[];
    entries: RaffleEntryDto[];
    draws: RaffleDrawDto[];
}

export interface RaffleParticipantDto {
    id: string;
    raffleId: string;
    clientId: number;
    client: ClientDto;
    qualificationDate: string;
    qualifyingOrders: number;
    entryCount?: number;
    tandaNames?: string[];
    isWinner: boolean;
    notified: boolean;
    notifiedAt?: string;
}

export interface RaffleEntryDto {
    id: string;
    raffleId: string;
    clientId: number;
    client: ClientDto;
    orderId: number;
    order: OrderSummaryDto;
    enteredAt: string;
}

export interface RaffleDrawDto {
    id: string;
    raffleId: string;
    drawDate: string;
    winnerId?: number;
    winner?: ClientDto;
    selectionMethod: string;
    notes?: string;
}

export interface SelectWinnerDto {
    selectionMethod: string;
    manualWinnerClientId?: number;
    notes?: string;
    count?: number;
    useWeightedRandom?: boolean;
}

export interface RaffleEvaluationResultDto {
    raffleId: string;
    totalQualified: number;
    qualifiedParticipants: RaffleParticipantDto[];
    newEntries: RaffleEntryDto[];
}

export interface RaffleSummaryDto {
    id: string;
    name: string;
    imageUrl?: string;
    raffleDate: string;
    status: string;
    animationType: string;
    eligibilityRule?: string;
    requiredPurchases?: number;
    useWeightedRandom?: boolean;
    participantCount: number;
    winnerCount: number;
    winnerId?: number;
    winnerName?: string;
    winnerNames?: string[];
    announcedAt?: string;
}

export interface RafflePreviewRequestDto {
    eligibilityRule: string;
    requiredPurchases: number;
    minOrderTotal?: number;
    minLifetimeSpent?: number;
    dateRangeStart?: string;
    dateRangeEnd?: string;
    clientSegmentFilter?: string;
    excludeBlacklisted?: boolean;
    excludedClientIds?: string;
    useWeightedRandom: boolean;
    maxEntriesPerClient?: number;
}

export interface RaffleCandidatePreviewDto {
    clientId: number;
    name: string;
    phone?: string;
    qualifyingCount: number;
    totalSpots: number;
    totalSpent: number;
    tickets: number;
    tandaNames: string[];
}

export interface RafflePreviewResponseDto {
    eligibilityRule: string;
    totalQualified: number;
    totalTickets: number;
    useWeightedRandom: boolean;
    candidates: RaffleCandidatePreviewDto[];
}

export interface TandaTurnAssignmentDto {
    clientId: number;
    clientName: string;
    previousTurn: number;
    newTurn: number;
}

export interface TandaShuffleResultDto {
    raffleId: string;
    tandaId: string;
    tandaName: string;
    participantsShuffled: number;
    turnAssignments: TandaTurnAssignmentDto[];
    shuffleDate: string;
}


// ── Reportes de Colonias y Distribución Geográfica (Nuevo Laredo) ──

export interface ZoneSummaryDto {
    zone: string;
    displayName: string;
    zoneLabel?: string;
    emoji: string;
    ordersCount: number;
    percentage: number;
    clientsCount?: number;
    topColoniaName?: string | null;
    topColoniaPercentage?: number;
}

export interface ColoniaStatsDto {
    coloniaName: string;
    ordersCount: number;
    percentage: number;
    latitude: number;
    longitude: number;
    rank: number;
    isPickup: boolean;
    clientsCount: number;
    zone: string;
}

export interface ColoniaReportDto {
    totalOrders: number;
    totalColoniaOrders: number;
    totalPickupOrders: number;
    topColoniaName: string;
    topColoniaPercentage: number;
    colonias: ColoniaStatsDto[];
    zones?: ZoneSummaryDto[];
}

// ── Campanita (recordatorio privado) de un pedido ──
export interface OrderReminderDto {
  id: number;
  orderId: number;
  /** Hora que pidió la clienta (ISO UTC). */
  targetAt: string;
  /** Minutos de anticipación del aviso (0 = a la hora exacta). */
  leadMinutes: number;
  /** Cuándo suena el aviso (ISO UTC) = targetAt - leadMinutes. */
  remindAt: string;
  note?: string | null;
  /** Null = aún no suena. */
  sentAt?: string | null;
}

export interface SaveOrderReminderRequest {
  targetAt: string;
  leadMinutes: number;
  note?: string;
}
