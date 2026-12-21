import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
    DashboardDto, OrderSummaryDto, ClientOrderViewDto, PagedResult, ReportDto, ClientDto, CreateClientRequest, ColoniaReportDto,
    RouteDto, SupplierDto, InvestmentDto, SalesPeriodDto, PeriodReportDto,
    FinancialReportDto, DriverExpenseDto, ManualOrderRequest, OrderStatsDto,
    AddPaymentRequest, CreateSupplierRequest, CreateInvestmentRequest,
    CreateSalesPeriodRequest, UpdateOrderDetailsRequest, CreateAdminExpenseRequest,
    CommonProductDto, GlowUpReportDto, OrderPaymentDto, OrderPackageDto, GeneratePackagesRequest,
    AiParsedOrder, AiInsight, OrderReminderDto, SaveOrderReminderRequest,
    CamiMessage, CamiChatRequest, CamiChatResponse, CamiProactiveSuggestionDto,
    AiRouteSelectionRequest, AiRouteSelectionResponse,
    AvailableTandaDto, CreateRouteResponse, PreviewRouteResponse, BulkGeocodeResultDto,
    RecomposeRouteResponse,
    ResolveClientRequest, ResolveClientResponse,
    ClientAliasDto, AddAliasRequest, MergeClientsRequest, DuplicateSuggestionDto,
    ClientMergeAuditDto,
    FacebookImportRow, FacebookImportPreviewResponse, FacebookImportApplyRow, FacebookImportApplyResponse,
    LoyaltyRewardDto, LoyaltySummaryDto, LoyaltyTransactionDto,
    InventoryBoxSummaryDto, InventoryBoxDto, CreateInventoryBoxDto,
    CreateInventoryItemDto, AdjustInventoryItemDto, TransferInventoryItemsDto,
    InventoryBarcodeMatchDto, CompleteInventoryCountDto,
    LabelTemplateSummaryDto, LabelTemplateDetailDto, CreateLabelTemplateDto,
    UpdateLabelTemplateDto, SaveLabelTemplateDraftDto, SaveLabelTemplateDraftResultDto,
    PublishLabelTemplateResultDto, LabelAssetDto, LabelPrintContextDto,
    CreateLabelPrintEventDto, OrderConsolidationDto, CreateOrderConsolidationRequest, CashDenominations, StartRouteRequest, DriverTandaPaymentRequest, RouteSettlementRequest, RouteSettlementDto, DailyExchangeRateDto
} from '../models';

@Injectable({ providedIn: 'root' })
export class ApiService {
    private readonly base = environment.apiUrl;

    constructor(private http: HttpClient) { }

    getApiUrl(): string {
        return this.base;
    }

    // ── Inventario físico / cajas NFC ──
    getInventoryBoxes(search?: string): Observable<InventoryBoxSummaryDto[]> {
        let params = new HttpParams();
        if (search?.trim()) params = params.set('search', search.trim());
        return this.http.get<InventoryBoxSummaryDto[]>(`${this.base}/inventory/boxes`, { params });
    }

    getInventoryBox(id: string): Observable<InventoryBoxDto> {
        return this.http.get<InventoryBoxDto>(`${this.base}/inventory/boxes/${id}`);
    }

    getInventoryBoxByToken(token: string): Observable<InventoryBoxDto> {
        return this.http.get<InventoryBoxDto>(`${this.base}/inventory/boxes/by-token/${encodeURIComponent(token)}`);
    }

    createInventoryBox(request: CreateInventoryBoxDto): Observable<InventoryBoxDto> {
        return this.http.post<InventoryBoxDto>(`${this.base}/inventory/boxes`, request);
    }

    updateInventoryBox(id: string, request: CreateInventoryBoxDto): Observable<InventoryBoxDto> {
        return this.http.put<InventoryBoxDto>(`${this.base}/inventory/boxes/${id}`, request);
    }

    addInventoryItem(boxId: string, request: CreateInventoryItemDto): Observable<InventoryBoxDto> {
        return this.http.post<InventoryBoxDto>(`${this.base}/inventory/boxes/${boxId}/items`, request);
    }

    adjustInventoryItem(itemId: string, request: AdjustInventoryItemDto): Observable<InventoryBoxDto> {
        return this.http.post<InventoryBoxDto>(`${this.base}/inventory/items/${itemId}/adjust`, request);
    }

    transferInventoryItems(request: TransferInventoryItemsDto): Observable<InventoryBoxDto> {
        return this.http.post<InventoryBoxDto>(`${this.base}/inventory/transfers`, request);
    }

    getInventoryItemsByBarcode(barcode: string): Observable<InventoryBarcodeMatchDto[]> {
        return this.http.get<InventoryBarcodeMatchDto[]>(`${this.base}/inventory/items/by-barcode/${encodeURIComponent(barcode)}`);
    }

    completeInventoryCount(boxId: string, request: CompleteInventoryCountDto): Observable<InventoryBoxDto> {
        return this.http.post<InventoryBoxDto>(`${this.base}/inventory/boxes/${boxId}/counts`, request);
    }

    getLabelTemplates(includeArchived = false): Observable<LabelTemplateSummaryDto[]> {
        const params = includeArchived ? new HttpParams().set('includeArchived', 'true') : undefined;
        return this.http.get<LabelTemplateSummaryDto[]>(`${this.base}/label-templates`, { params });
    }

    getLabelTemplate(id: string): Observable<LabelTemplateDetailDto> {
        return this.http.get<LabelTemplateDetailDto>(`${this.base}/label-templates/${id}`);
    }

    createLabelTemplate(request: CreateLabelTemplateDto): Observable<LabelTemplateDetailDto> {
        return this.http.post<LabelTemplateDetailDto>(`${this.base}/label-templates`, request);
    }

    updateLabelTemplate(id: string, request: UpdateLabelTemplateDto): Observable<LabelTemplateDetailDto> {
        return this.http.put<LabelTemplateDetailDto>(`${this.base}/label-templates/${id}`, request);
    }

    saveLabelTemplateDraft(id: string, request: SaveLabelTemplateDraftDto): Observable<SaveLabelTemplateDraftResultDto> {
        return this.http.put<SaveLabelTemplateDraftResultDto>(`${this.base}/label-templates/${id}/draft`, request);
    }

    publishLabelTemplate(id: string, expectedRevision: number): Observable<PublishLabelTemplateResultDto> {
        return this.http.post<PublishLabelTemplateResultDto>(`${this.base}/label-templates/${id}/publish`, { expectedRevision });
    }

    restoreLabelTemplateVersion(id: string, versionId: string, expectedRevision: number): Observable<SaveLabelTemplateDraftResultDto> {
        return this.http.post<SaveLabelTemplateDraftResultDto>(
            `${this.base}/label-templates/${id}/versions/${versionId}/restore`,
            { expectedRevision }
        );
    }

    duplicateLabelTemplate(id: string): Observable<LabelTemplateDetailDto> {
        return this.http.post<LabelTemplateDetailDto>(`${this.base}/label-templates/${id}/duplicate`, {});
    }

    setDefaultLabelTemplate(id: string): Observable<LabelTemplateDetailDto> {
        return this.http.post<LabelTemplateDetailDto>(`${this.base}/label-templates/${id}/default`, {});
    }

    archiveLabelTemplate(id: string): Observable<void> {
        return this.http.delete<void>(`${this.base}/label-templates/${id}`);
    }

    getLabelAssets(includeArchived = false): Observable<LabelAssetDto[]> {
        const params = includeArchived ? new HttpParams().set('includeArchived', 'true') : undefined;
        return this.http.get<LabelAssetDto[]>(`${this.base}/label-templates/assets`, { params });
    }

    uploadLabelAsset(file: File, name?: string): Observable<LabelAssetDto> {
        const formData = new FormData();
        formData.append('file', file);
        if (name?.trim()) formData.append('name', name.trim());
        return this.http.post<LabelAssetDto>(`${this.base}/label-templates/assets`, formData);
    }

    renameLabelAsset(id: string, name: string): Observable<LabelAssetDto> {
        return this.http.put<LabelAssetDto>(`${this.base}/label-templates/assets/${id}`, { name });
    }

    archiveLabelAsset(id: string): Observable<void> {
        return this.http.delete<void>(`${this.base}/label-templates/assets/${id}`);
    }

    getBoxLabelPrintContext(templateId: string, boxId: string): Observable<LabelPrintContextDto> {
        return this.http.get<LabelPrintContextDto>(`${this.base}/label-print-jobs/${templateId}/boxes/${boxId}`);
    }

    getItemLabelPrintContext(templateId: string, itemId: string): Observable<LabelPrintContextDto> {
        return this.http.get<LabelPrintContextDto>(`${this.base}/label-print-jobs/${templateId}/items/${itemId}`);
    }

    getPackageLabelPrintContext(templateId: string, packageId: string): Observable<LabelPrintContextDto> {
        return this.http.get<LabelPrintContextDto>(`${this.base}/label-print-jobs/${templateId}/packages/${packageId}`);
    }

    createLabelPrintEvent(request: CreateLabelPrintEventDto): Observable<void> {
        return this.http.post<void>(`${this.base}/label-print-jobs/events`, request);
    }

    // ── Dashboard ──
    getDashboard(): Observable<DashboardDto> {
        return this.http.get<DashboardDto>(`${this.base}/orders/dashboard`);
    }

    // ── Orders ──
    getOrders(): Observable<OrderSummaryDto[]> {
        return this.http.get<OrderSummaryDto[]>(`${this.base}/orders`);
    }

    getOrdersPaged(page: number, size: number, status?: string, search?: string, orderType?: string, startDate?: string, endDate?: string, type?: string, salesPeriodId?: number): Observable<PagedResult<OrderSummaryDto>> {
        let params = new HttpParams()
            .set('page', page.toString())
            .set('pageSize', size.toString());
        if (status) params = params.set('status', status);
        if (search) params = params.set('search', search);
        if (orderType) params = params.set('type', orderType);
        if (type) params = params.set('type', type);
        if (startDate) params = params.set('dateFrom', startDate);
        if (endDate) params = params.set('dateTo', endDate);
        if (salesPeriodId != null) params = params.set('salesPeriodId', salesPeriodId.toString());
        return this.http.get<PagedResult<OrderSummaryDto>>(`${this.base}/orders/paged`, { params });
    }

    getOrderConsolidationCandidates(page: number, pageSize: number, search = ''): Observable<PagedResult<OrderSummaryDto>> {
        let params = new HttpParams()
            .set('page', String(page))
            .set('pageSize', String(pageSize));
        if (search.trim()) params = params.set('search', search.trim());
        return this.http.get<PagedResult<OrderSummaryDto>>(`${this.base}/orders/consolidations/candidates`, { params });
    }

    getOrderConsolidations(): Observable<OrderConsolidationDto[]> {
        return this.http.get<OrderConsolidationDto[]>(`${this.base}/orders/consolidations`);
    }

    createOrderConsolidation(request: CreateOrderConsolidationRequest): Observable<OrderConsolidationDto> {
        return this.http.post<OrderConsolidationDto>(`${this.base}/orders/consolidations`, request);
    }

    markOrderNotified(id: number, notified: boolean): Observable<OrderSummaryDto> {
        return this.http.patch<OrderSummaryDto>(`${this.base}/orders/${id}/notified`, { notified });
    }

    getUnpaidOrders(salesPeriodId?: number): Observable<OrderSummaryDto[]> {
        let params = new HttpParams();
        if (salesPeriodId != null) params = params.set('salesPeriodId', salesPeriodId.toString());
        return this.http.get<OrderSummaryDto[]>(`${this.base}/orders/unpaid`, { params });
    }

    getOrderStats(): Observable<OrderStatsDto> {
        return this.http.get<OrderStatsDto>(`${this.base}/orders/stats`);
    }

    createManualOrder(order: ManualOrderRequest): Observable<OrderSummaryDto> {
        return this.http.post<OrderSummaryDto>(`${this.base}/orders/manual`, order);
    }

    /** Pedidos abiertos (cualquier estado distinto a Cancelado) de una clienta, con sus
     *  artículos. Se usa para preguntar si crear pedido nuevo o agregar a uno existente. */
    getClientOpenOrders(clientId?: number, name?: string): Observable<OrderSummaryDto[]> {
        let params = new HttpParams();
        if (clientId != null) params = params.set('clientId', String(clientId));
        if (name) params = params.set('name', name);
        return this.http.get<OrderSummaryDto[]>(`${this.base}/orders/open`, { params });
    }

    parseLiveText(text: string, currentState: AiParsedOrder[]): Observable<AiParsedOrder[]> {
        return this.http.post<AiParsedOrder[]>(`${this.base}/orders/parse-live`, { text, currentState });
    }

    applyBirthdayDiscount(id: number): Observable<OrderSummaryDto> {
        return this.http.post<OrderSummaryDto>(`${this.base}/orders/${id}/apply-birthday-discount`, {});
    }

    updateOrderDetails(id: number, data: UpdateOrderDetailsRequest): Observable<void> {
        return this.http.put<void>(`${this.base}/orders/${id}`, data);
    }

    updateOrderStatus(id: number, data: { status?: string; orderType?: string; postponedAt?: string; postponedNote?: string }): Observable<OrderSummaryDto> {
        return this.http.patch<OrderSummaryDto>(`${this.base}/orders/${id}/status`, data);
    }

    releaseOrderForRoute(id: number): Observable<OrderSummaryDto> {
        return this.http.post<OrderSummaryDto>(`${this.base}/orders/${id}/release-for-route`, {});
    }

    deleteOrder(id: number): Observable<void> {
        return this.http.delete<void>(`${this.base}/orders/${id}`);
    }

    // ── Campanita (recordatorio) de pedido ──
    getOrderReminders(): Observable<OrderReminderDto[]> {
        return this.http.get<OrderReminderDto[]>(`${this.base}/order-reminders`);
    }

    saveOrderReminder(orderId: number, data: SaveOrderReminderRequest): Observable<OrderReminderDto> {
        return this.http.put<OrderReminderDto>(`${this.base}/orders/${orderId}/reminder`, data);
    }

    deleteOrderReminder(orderId: number): Observable<void> {
        return this.http.delete<void>(`${this.base}/orders/${orderId}/reminder`);
    }

    getPackages(orderId: number): Observable<OrderPackageDto[]> {
        return this.http.get<OrderPackageDto[]>(`${this.base}/orders/${orderId}/packages`);
    }

    generatePackages(orderId: number, data: GeneratePackagesRequest): Observable<OrderPackageDto[]> {
        return this.http.post<OrderPackageDto[]>(`${this.base}/orders/${orderId}/packages/generate`, data);
    }

    /** Borra una bolsa generada por error (solo si sigue en estado Packed).
     *  Devuelve la lista de bolsas que quedan en el pedido. */
    deletePackage(orderId: number, packageId: string): Observable<OrderPackageDto[]> {
        return this.http.delete<OrderPackageDto[]>(`${this.base}/orders/${orderId}/packages/${packageId}`);
    }

    /** Set rápido del número de bolsas. totalPackages = 0 con confirmed = true = "va sin bolsas".
     *  totalPackages = null con confirmed = false lo regresa a pendiente. */
    setPackages(orderId: number, totalPackages: number | null, confirmed: boolean = true): Observable<OrderSummaryDto> {
        return this.http.patch<OrderSummaryDto>(`${this.base}/orders/${orderId}/packages`, { totalPackages, confirmed });
    }

    addPayment(orderId: number, payment: AddPaymentRequest): Observable<OrderPaymentDto> {
        return this.http.post<OrderPaymentDto>(`${this.base}/orders/${orderId}/payments`, payment);
    }

    deletePayment(orderId: number, paymentId: number): Observable<any> {
        return this.http.delete(`${this.base}/orders/${orderId}/payments/${paymentId}`);
    }

    addOrderItem(orderId: number, item: { productName: string; quantity: number; unitPrice: number }): Observable<any> {
        return this.http.post(`${this.base}/orders/${orderId}/items`, item);
    }

    updateOrderItem(orderId: number, itemId: number, item: { productName: string; quantity: number; unitPrice: number }): Observable<any> {
        return this.http.put(`${this.base}/orders/${orderId}/items/${itemId}`, item);
    }

    removeOrderItem(orderId: number, itemId: number): Observable<any> {
        return this.http.delete(`${this.base}/orders/${orderId}/items/${itemId}`);
    }

    uploadExcel(file: File): Observable<any> {
        const fd = new FormData();
        fd.append('file', file);
        return this.http.post(`${this.base}/orders/upload-excel`, fd);
    }

    getCommonProducts(): Observable<CommonProductDto[]> {
        return this.http.get<CommonProductDto[]>(`${this.base}/orders/common-products`);
    }

    // ── Reports ──
    getReports(start: string, end: string): Observable<ReportDto> {
        return this.http.get<ReportDto>(`${this.base}/orders/reports`, {
            params: new HttpParams().set('start', start).set('end', end)
        });
    }

    getReportInsights(report: ReportDto): Observable<AiInsight[]> {
        return this.http.post<AiInsight[]>(`${this.base}/reports/ai-insights`, report);
    }

    getColoniaReport(start?: string, end?: string, salesPeriodId?: number): Observable<ColoniaReportDto> {
        let params = new HttpParams();
        if (start) params = params.set('start', start);
        if (end) params = params.set('end', end);
        if (salesPeriodId) params = params.set('salesPeriodId', salesPeriodId.toString());
        return this.http.get<ColoniaReportDto>(`${this.base}/reports/colonias`, { params });
    }

    getGlowUp(): Observable<GlowUpReportDto> {
        return this.http.get<GlowUpReportDto>(`${this.base}/reports/glow-up-current-month`);
    }

    // ── Clients ──
    getClients(): Observable<ClientDto[]> {
        return this.http.get<ClientDto[]>(`${this.base}/clients`);
    }

    createClient(req: CreateClientRequest): Observable<ClientDto> {
        return this.http.post<ClientDto>(`${this.base}/clients`, req);
    }

    getClient(id: number): Observable<ClientDto> {
        return this.http.get<ClientDto>(`${this.base}/clients/${id}`);
    }

    updateClient(id: number, data: { name: string; phone?: string; address?: string; tag: string; type: string; deliveryInstructions?: string }): Observable<any> {
        return this.http.put(`${this.base}/clients/${id}`, data);
    }

    deleteClient(id: number): Observable<any> {
        return this.http.delete(`${this.base}/clients/${id}`);
    }

    // ── Resolver multi-señal de clientas ──
    resolveClient(req: ResolveClientRequest): Observable<ResolveClientResponse> {
        return this.http.post<ResolveClientResponse>(`${this.base}/clients/resolve`, req);
    }

    // ── Importación masiva de Facebook ──
    facebookImportPreview(rows: FacebookImportRow[]): Observable<FacebookImportPreviewResponse> {
        return this.http.post<FacebookImportPreviewResponse>(`${this.base}/clients/facebook-import/preview`, { rows });
    }

    facebookImportApply(rows: FacebookImportApplyRow[]): Observable<FacebookImportApplyResponse> {
        return this.http.post<FacebookImportApplyResponse>(`${this.base}/clients/facebook-import/apply`, { rows });
    }

    getClientAliases(clientId: number): Observable<ClientAliasDto[]> {
        return this.http.get<ClientAliasDto[]>(`${this.base}/clients/${clientId}/aliases`);
    }

    addClientAlias(clientId: number, req: AddAliasRequest): Observable<ClientAliasDto> {
        return this.http.post<ClientAliasDto>(`${this.base}/clients/${clientId}/aliases`, req);
    }

    deleteClientAlias(aliasId: number): Observable<any> {
        return this.http.delete(`${this.base}/clients/aliases/${aliasId}`);
    }

    mergeClients(req: MergeClientsRequest): Observable<any> {
        return this.http.post(`${this.base}/clients/merge`, req);
    }

    getDuplicateSuggestions(limit: number = 50): Observable<DuplicateSuggestionDto[]> {
        const params = new HttpParams().set('limit', limit.toString());
        return this.http.get<DuplicateSuggestionDto[]>(`${this.base}/clients/duplicate-suggestions`, { params });
    }

    getClientMergeAudits(take: number = 50): Observable<ClientMergeAuditDto[]> {
        return this.http.get<ClientMergeAuditDto[]>(`${this.base}/clients/merge-audits?take=${take}`);
    }

    // ── Routes ──
    getRoutes(): Observable<RouteDto[]> {
        return this.http.get<RouteDto[]>(`${this.base}/routes`);
    }

    getRoute(id: number): Observable<RouteDto> {
        return this.http.get<RouteDto>(`${this.base}/routes/${id}`);
    }

    createRoute(orderIds: number[], force: boolean = false, tandaParticipantIds?: string[], preOptimized: boolean = false, name?: string): Observable<CreateRouteResponse> {
        return this.http.post<CreateRouteResponse>(`${this.base}/routes`, { orderIds, force, tandaParticipantIds, preOptimized, name: name?.trim() || null });
    }

    previewRoute(
        orderIds: number[],
        tandaParticipantIds: string[],
        startLat?: number,
        startLng?: number,
        useRoadOptimizer: boolean = true
    ): Observable<PreviewRouteResponse> {
        return this.http.post<PreviewRouteResponse>(`${this.base}/routes/preview`, {
            orderIds, tandaParticipantIds, startLat, startLng, useRoadOptimizer
        });
    }

    getAvailableTandas(): Observable<AvailableTandaDto[]> {
        return this.http.get<AvailableTandaDto[]>(`${this.base}/routes/available-tandas`);
    }

    bulkGeocodeClients(clientIds: number[]): Observable<BulkGeocodeResultDto[]> {
        return this.http.post<BulkGeocodeResultDto[]>(`${this.base}/clients/bulk-geocode`, { clientIds });
    }

    setClientCoordinates(
        clientId: number,
        latitude: number,
        longitude: number,
        address?: string,
        deliveryInstructions?: string
    ): Observable<void> {
        return this.http.post<void>(`${this.base}/clients/${clientId}/set-coordinates`, {
            latitude,
            longitude,
            address,
            deliveryInstructions
        });
    }

    deleteRoute(id: number): Observable<any> {
        return this.http.delete(`${this.base}/routes/${id}`);
    }

    liquidateRoute(id: number): Observable<any> {
        return this.http.post(`${this.base}/routes/${id}/liquidate`, {});
    }

    // ── Admin Delivery Chat ──
    getDeliveryChat(routeId: number, deliveryId: number): Observable<any[]> {
        return this.http.get<any[]>(`${this.base}/routes/${routeId}/deliveries/${deliveryId}/chat`);
    }

    sendAdminDeliveryMessage(routeId: number, deliveryId: number, text: string): Observable<any> {
        return this.http.post<any>(`${this.base}/routes/${routeId}/deliveries/${deliveryId}/chat`, { text });
    }

    // ── Suppliers ──
    getSuppliers(): Observable<SupplierDto[]> {
        return this.http.get<SupplierDto[]>(`${this.base}/suppliers`);
    }

    createSupplier(data: CreateSupplierRequest): Observable<SupplierDto> {
        return this.http.post<SupplierDto>(`${this.base}/suppliers`, data);
    }

    updateSupplier(id: number, data: CreateSupplierRequest): Observable<SupplierDto> {
        return this.http.put<SupplierDto>(`${this.base}/suppliers/${id}`, data);
    }

    deleteSupplier(id: number): Observable<any> {
        return this.http.delete(`${this.base}/suppliers/${id}`);
    }

    getInvestments(supplierId: number): Observable<InvestmentDto[]> {
        return this.http.get<InvestmentDto[]>(`${this.base}/suppliers/${supplierId}/investments`);
    }

    addInvestment(supplierId: number, data: CreateInvestmentRequest): Observable<InvestmentDto> {
        return this.http.post<InvestmentDto>(`${this.base}/suppliers/${supplierId}/investments`, data);
    }

    deleteInvestment(supplierId: number, investmentId: number): Observable<any> {
        return this.http.delete(`${this.base}/suppliers/${supplierId}/investments/${investmentId}`);
    }

    // ── Financials ──
    getFinancials(startDate: string, endDate: string): Observable<FinancialReportDto> {
        return this.http.get<FinancialReportDto>(`${this.base}/admin/financials`, {
            params: new HttpParams().set('startDate', startDate).set('endDate', endDate)
        });
    }

    getExpenses(period?: string): Observable<DriverExpenseDto[]> {
        let params = new HttpParams();
        if (period) params = params.set('period', period);
        return this.http.get<DriverExpenseDto[]>(`${this.base}/admin/expenses`, { params });
    }

    createExpense(data: CreateAdminExpenseRequest): Observable<DriverExpenseDto> {
        return this.http.post<DriverExpenseDto>(`${this.base}/admin/expenses`, data);
    }

    deleteExpense(id: number): Observable<any> {
        return this.http.delete(`${this.base}/admin/expenses/${id}`);
    }

    // ── Sales Periods ──
    getSalesPeriods(): Observable<SalesPeriodDto[]> {
        return this.http.get<SalesPeriodDto[]>(`${this.base}/salesperiods`);
    }

    createSalesPeriod(data: CreateSalesPeriodRequest): Observable<SalesPeriodDto> {
        return this.http.post<SalesPeriodDto>(`${this.base}/salesperiods`, data);
    }

    getPeriodReport(id: number): Observable<PeriodReportDto> {
        return this.http.get<PeriodReportDto>(`${this.base}/reports/period/${id}`);
    }

    // ── Loyalty ──
    getLoyaltySummary(clientId: number): Observable<LoyaltySummaryDto> {
        return this.http.get<LoyaltySummaryDto>(`${this.base}/loyalty/${clientId}`);
    }

    getLoyaltyHistory(clientId: number): Observable<LoyaltyTransactionDto[]> {
        return this.http.get<LoyaltyTransactionDto[]>(`${this.base}/loyalty/${clientId}/history`);
    }

    adjustPoints(data: { clientId: number; points: number; reason: string }): Observable<any> {
        return this.http.post(`${this.base}/loyalty/adjust`, data);
    }

    getLoyaltyRewards(): Observable<LoyaltyRewardDto[]> {
        return this.http.get<LoyaltyRewardDto[]>(`${this.base}/loyalty/rewards`);
    }

    redeemLoyaltyReward(clientId: number, orderId: number, rewardId: number): Observable<OrderSummaryDto> {
        return this.http.post<OrderSummaryDto>(`${this.base}/loyalty/redeem`, { clientId, orderId, rewardId });
    }

    // ── Public Tracking (Client-Facing) ──
    publicGetOrder(accessToken: string): Observable<ClientOrderViewDto> {
        return this.http.get<ClientOrderViewDto>(`${this.base}/pedido/${accessToken}`);
    }

    publicConfirmOrder(accessToken: string): Observable<any> {
        return this.http.post(`${this.base}/pedido/${accessToken}/confirm`, {});
    }

    publicGetChat(accessToken: string): Observable<any[]> {
        return this.http.get<any[]>(`${this.base}/pedido/${accessToken}/chat`);
    }

    publicSendChatMessage(accessToken: string, text: string): Observable<any> {
        return this.http.post(`${this.base}/pedido/${accessToken}/chat`, { text });
    }
    
    publicUpdateInstructions(accessToken: string, instructions: string): Observable<any> {
        return this.http.patch(`${this.base}/pedido/${accessToken}/instructions`, { instructions });
    }

    publicCardPayment(accessToken: string, body: {
        cardToken: string;
        paymentMethodId: string;
        issuerId: string | null;
        installments: number;
        payerEmail?: string;
        cardholderName?: string;
        deviceSessionId?: string;
    }): Observable<{ status: string; statusDetail?: string | null; amount: number; message: string; paymentId?: number }> {
        return this.http.post<{ status: string; statusDetail?: string | null; amount: number; message: string; paymentId?: number }>(
            `${this.base}/pedido/${accessToken}/payment/card`, body);
    }

    publicReportOrderPayment(accessToken: string, formData: FormData): Observable<any> {
        return this.http.post<any>(`${this.base}/pedido/${accessToken}/payment/report`, formData);
    }

    getPendingOrderPaymentReports(): Observable<any[]> {
        return this.http.get<any[]>(`${this.base}/orders/payment-reports/pending`);
    }

    getOrderPaymentReports(orderId: number): Observable<any[]> {
        return this.http.get<any[]>(`${this.base}/orders/${orderId}/payment-reports`);
    }

    confirmOrderPaymentReport(reportId: number): Observable<any> {
        return this.http.post<any>(`${this.base}/orders/payment-reports/${reportId}/confirm`, {});
    }

    rejectOrderPaymentReport(reportId: number, reason?: string): Observable<any> {
        return this.http.post<any>(`${this.base}/orders/payment-reports/${reportId}/reject`, { reason });
    }

    // ── AI Voice Routes ──
    getAiRouteSelection(voiceCommand: string, availableOrders: OrderSummaryDto[]): Observable<AiRouteSelectionResponse> {
        return this.http.post<AiRouteSelectionResponse>(`${this.base}/routes/ai-select`, {
            voiceCommand,
            availableOrders
        });
    }

    // ── C.A.M.I. ──
    camiChat(history: CamiMessage[], newMessage: string): Observable<CamiChatResponse> {
        const body: CamiChatRequest = { history, newMessage };
        return this.http.post<CamiChatResponse>(`${this.base}/cami/chat`, body);
    }

    getAICamiMessage(prompt: string): Observable<CamiChatResponse> {
        return this.camiChat([], prompt);
    }

    getDashboardInsight(data: { revenueToday: number; revenueMonth: number; pendingOrders: number; deliveredOrders: number; activeRoutes: number; pendingAmount: number; totalClients: number }): Observable<CamiChatResponse> {
        return this.http.post<CamiChatResponse>(`${this.base}/cami/dashboard-insight`, data);
    }

    getClientInsight(clientId: number): Observable<CamiChatResponse> {
        return this.http.get<CamiChatResponse>(`${this.base}/cami/client-insight/${clientId}`);
    }

    getRouteBriefing(routeId: number): Observable<{ text: string; audioBase64?: string }> {
        return this.http.get<{ text: string; audioBase64?: string }>(`${this.base}/cami/route-briefing/${routeId}`);
    }

    getCamiAlerts(): Observable<Array<{ type: string; message: string; icon: string; relatedId?: number }>> {
        return this.http.get<Array<{ type: string; message: string; icon: string; relatedId?: number }>>(`${this.base}/cami/alerts`);
    }

    getCamiProactiveSuggestions(): Observable<CamiProactiveSuggestionDto[]> {
        return this.http.get<CamiProactiveSuggestionDto[]>(`${this.base}/cami/proactive-suggestions`);
    }

    // ── Driver (Repartidor) ──
    getDriverRoute(driverToken: string): Observable<any> {
        return this.http.get(`${this.base}/driver/${driverToken}`);
    }

    startRoute(driverToken: string, initialCash?: number, breakdown?: CashDenominations, exchangeRate?: number): Observable<any> {
        const body: StartRouteRequest = {
            initialCash,
            breakdown,
            exchangeRate
        };
        return this.http.post(`${this.base}/driver/${driverToken}/start`, body);
    }

    recordDriverTandaPayment(driverToken: string, req: DriverTandaPaymentRequest): Observable<any> {
        return this.http.post(`${this.base}/driver/${driverToken}/tanda-payment`, req);
    }

    settleRoute(driverToken: string, req: RouteSettlementRequest): Observable<RouteSettlementDto> {
        return this.http.post<RouteSettlementDto>(`${this.base}/driver/${driverToken}/settle`, req);
    }

    getRouteSettlement(driverToken: string): Observable<RouteSettlementDto> {
        return this.http.get<RouteSettlementDto>(`${this.base}/driver/${driverToken}/settlement`);
    }

    getAdminRouteSettlement(routeId: number): Observable<RouteSettlementDto> {
        return this.http.get<RouteSettlementDto>(`${this.base}/routes/${routeId}/settlement`);
    }

    updateLocation(driverToken: string, lat: number, lng: number): Observable<any> {
        return this.http.post(`${this.base}/driver/${driverToken}/location`, { latitude: lat, longitude: lng });
    }

    driverReorderRouteDeliveries(driverToken: string, orderedDeliveryIds: number[]): Observable<any> {
        return this.http.put(`${this.base}/driver/${driverToken}/reorder`, orderedDeliveryIds);
    }

    markInTransit(driverToken: string, deliveryId: number): Observable<any> {
        return this.http.post(`${this.base}/driver/${driverToken}/transit/${deliveryId}`, {});
    }

    markDelivered(driverToken: string, deliveryId: number, notes: string, photos: File[], payments?: { amount: number; method: string; notes?: string }[], signature?: { svg: string; signedByName?: string }, deliveredWithoutPayment?: boolean, unpaidReason?: string): Observable<any> {
        const fd = new FormData();
        fd.append('notes', notes);
        photos.forEach(p => fd.append('photos', p));
        if (payments) fd.append('payments', JSON.stringify(payments));
        if (signature?.svg) {
            fd.append('signatureSvg', signature.svg);
            if (signature.signedByName) fd.append('signedByName', signature.signedByName);
        }
        if (deliveredWithoutPayment !== undefined && deliveredWithoutPayment !== null) {
            fd.append('deliveredWithoutPayment', String(deliveredWithoutPayment));
        }
        if (unpaidReason) {
            fd.append('unpaidReason', unpaidReason);
        }
        return this.http.post(`${this.base}/driver/${driverToken}/deliver/${deliveryId}`, fd);
    }

    getDailyExchangeRate(): Observable<DailyExchangeRateDto> {
        return this.http.get<DailyExchangeRateDto>(`${this.base}/routes/exchange-rate`);
    }

    setDailyExchangeRate(exchangeRate: number): Observable<DailyExchangeRateDto> {
        return this.http.post<DailyExchangeRateDto>(`${this.base}/routes/exchange-rate`, { exchangeRate });
    }

    getDriverExchangeRate(): Observable<DailyExchangeRateDto> {
        return this.http.get<DailyExchangeRateDto>(`${this.base}/driver/exchange-rate`);
    }

    getUnpaidDeliveredOrders(): Observable<OrderSummaryDto[]> {
        return this.http.get<OrderSummaryDto[]>(`${this.base}/orders/unpaid-delivered`);
    }

    markFailed(driverToken: string, deliveryId: number, reason: string, notes: string, photos: File[]): Observable<any> {
        const fd = new FormData();
        fd.append('reason', reason);
        fd.append('notes', notes);
        photos.forEach(p => fd.append('photos', p));
        return this.http.post(`${this.base}/driver/${driverToken}/fail/${deliveryId}`, fd);
    }

    // ── Driver Chat (Admin ↔ Driver) ──
    getDriverChat(driverToken: string): Observable<any[]> {
        return this.http.get<any[]>(`${this.base}/driver/${driverToken}/chat`);
    }

    sendDriverMessage(driverToken: string, text: string): Observable<any> {
        return this.http.post<any>(`${this.base}/driver/${driverToken}/chat`, { text });
    }

    // ── Driver Chat (Driver ↔ Client) ──
    getDriverClientChat(driverToken: string, deliveryId: number): Observable<any[]> {
        return this.http.get<any[]>(`${this.base}/driver/${driverToken}/deliver/${deliveryId}/chat`);
    }

    sendDriverClientMessage(driverToken: string, deliveryId: number, text: string): Observable<any> {
        return this.http.post<any>(`${this.base}/driver/${driverToken}/deliver/${deliveryId}/chat`, { text });
    }

    // ── Driver Expenses ──
    addDriverExpense(driverToken: string, data: any): Observable<any> {
        const fd = new FormData();
        fd.append('expenseType', data.type);
        fd.append('amount', data.amount.toString());
        if (data.notes) fd.append('notes', data.notes);
        if (data.photo) fd.append('photo', data.photo);
        return this.http.post(`${this.base}/driver/${driverToken}/expenses`, fd);
    }

    // ── Route Mutation ──
    addOrderToRoute(routeId: number, orderId: number, afterDeliveryId: number): Observable<{ message: string; insertedDeliveryIds: number[]; lastDeliveryId: number }> {
        const params = new HttpParams().set('afterDeliveryId', afterDeliveryId.toString());
        return this.http.post<{ message: string; insertedDeliveryIds: number[]; lastDeliveryId: number }>(`${this.base}/routes/${routeId}/add-order`, orderId, { params });
    }

    removeOrderFromRoute(routeId: number, orderId: number): Observable<any> {
        return this.http.delete(`${this.base}/routes/${routeId}/remove-order/${orderId}`);
    }

    addTandaToRoute(routeId: number, tandaParticipantId: string, afterDeliveryId: number): Observable<{ message: string; insertedDeliveryIds: number[]; lastDeliveryId: number }> {
        const params = new HttpParams().set('afterDeliveryId', afterDeliveryId.toString());
        return this.http.post<{ message: string; insertedDeliveryIds: number[]; lastDeliveryId: number }>(`${this.base}/routes/${routeId}/add-tanda`, JSON.stringify(tandaParticipantId), {
            params,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    removeTandaFromRoute(routeId: number, tandaParticipantId: string): Observable<any> {
        return this.http.delete(`${this.base}/routes/${routeId}/remove-tanda/${tandaParticipantId}`);
    }

    updateDeliveryNotes(routeId: number, deliveryId: number, notes: string | null): Observable<any> {
        return this.http.patch(`${this.base}/routes/${routeId}/deliveries/${deliveryId}/notes`, { notes });
    }

    recomposeRoute(
        routeId: number,
        orderIds: number[],
        tandaParticipantIds?: string[],
        orderedStopIds?: string[],
        useRoadOptimizer: boolean = false
    ): Observable<RecomposeRouteResponse> {
        return this.http.put<RecomposeRouteResponse>(`${this.base}/routes/${routeId}/recompose`, {
            orderIds,
            tandaParticipantIds: tandaParticipantIds ?? [],
            orderedStopIds,
            useRoadOptimizer
        });
    }

    // ── Route Reorder ──
    reorderRouteDeliveries(routeId: number, deliveryIds: number[]): Observable<any> {
        return this.http.put<any>(`${this.base}/routes/${routeId}/reorder`, deliveryIds);
    }

    optimizeRoute(routeId: number, lat?: number, lng?: number, useRoadOptimizer: boolean = false): Observable<{ message: string; optimizerSource?: string }> {
        let params = new HttpParams();
        if (lat !== undefined) params = params.set('lat', lat.toString());
        if (lng !== undefined) params = params.set('lng', lng.toString());
        params = params.set('useRoadOptimizer', String(useRoadOptimizer));
        return this.http.post<{ message: string; optimizerSource?: string }>(`${this.base}/routes/${routeId}/optimize`, {}, { params });
    }
}
