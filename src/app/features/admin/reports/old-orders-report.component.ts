import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { from, map, mergeMap, of, switchMap, toArray } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { OrderSummaryDto } from '../../../core/models';

type OldOrderStatusFilter = 'todos' | 'por-entregar' | 'entregados' | 'cancelados';

@Component({
  selector: 'app-old-orders-report',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="space-y-5" aria-labelledby="old-orders-title">
      <header class="card-coquette flex flex-col gap-4 bg-white/70 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <p class="text-xs font-black uppercase tracking-[.18em] text-pink-400">🧹 Revisión previa a depuración</p>
          <h2 id="old-orders-title" class="mt-1 text-2xl font-black tracking-tight text-pink-950 sm:text-3xl">Pedidos con más de un mes</h2>
          <p class="mt-2 max-w-2xl text-sm font-medium leading-relaxed text-pink-700/80">
            Lista de solo lectura. El corte UTC es anterior al {{ cutoffDate() | date:'d MMM y, h:mm a':'UTC' }}.
            Aquí puedes revisar qué pedidos antiguos siguen abiertos y cuáles conviene verificar por tandas.
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="btn-coquette min-h-11 flex-1 border border-pink-200 bg-white px-4 text-sm font-bold text-pink-700 sm:flex-none"
                  [disabled]="loading()" (click)="loadOrders()">
            {{ loading() ? 'Cargando…' : '↻ Actualizar' }}
          </button>
          <button type="button" class="btn-coquette min-h-11 flex-1 bg-pink-500 px-4 text-sm font-black text-white shadow-[0_4px_0_#be185d] active:translate-y-1 active:shadow-none disabled:opacity-50 sm:flex-none"
                  [disabled]="loading() || oldOrders().length === 0" (click)="downloadCsv()">
            ↓ Descargar CSV
          </button>
        </div>
      </header>

      <div class="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-sm leading-relaxed text-amber-900">
        <strong>Importante</strong> Este reporte no elimina ni cambia pedidos. “Revisar tanda / alta” solo marca pedidos sin artículos o con total de $0 como posibles registros de apoyo. Confirma cada caso antes de cualquier depuración.
      </div>

      @if (loading()) {
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          @for (item of [1, 2, 3, 4]; track item) { <div class="shimmer h-28 rounded-3xl"></div> }
        </div>
        <div class="shimmer h-72 rounded-3xl"></div>
      } @else if (error()) {
        <div class="card-coquette border border-rose-200 bg-rose-50 p-6 text-center" role="alert">
          <p class="font-black text-rose-800">No se pudo cargar el reporte</p>
          <p class="mt-1 text-sm text-rose-700">{{ error() }}</p>
          <button type="button" class="btn-coquette mt-4 min-h-11 bg-white px-5 font-bold text-rose-700" (click)="loadOrders()">Intentar de nuevo</button>
        </div>
      } @else {
        <div class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <article class="card-coquette border border-pink-100 bg-white/75 p-4 sm:p-5">
            <p class="text-[10px] font-black uppercase tracking-wider text-pink-400 sm:text-xs">Pedidos antiguos</p>
            <p class="mt-2 text-2xl font-black text-pink-900 sm:text-3xl">{{ oldOrders().length | number }}</p>
            <p class="mt-1 text-[11px] text-pink-500">Todos los estados</p>
          </article>
          <article class="card-coquette border border-fuchsia-100 bg-fuchsia-50/70 p-4 sm:p-5">
            <p class="text-[10px] font-black uppercase tracking-wider text-fuchsia-500 sm:text-xs">Suma registrada</p>
            <p class="mt-2 text-2xl font-black text-fuchsia-900 sm:text-3xl">{{ totalOldOrderValue() | currency:'MXN':'symbol-narrow':'1.0-2' }}</p>
            <p class="mt-1 text-[11px] text-fuchsia-700">Todos los estados, no es utilidad</p>
          </article>
          <article class="card-coquette border border-orange-100 bg-orange-50/70 p-4 sm:p-5">
            <p class="text-[10px] font-black uppercase tracking-wider text-orange-500 sm:text-xs">Aún por entregar</p>
            <p class="mt-2 text-2xl font-black text-orange-900 sm:text-3xl">{{ pendingDeliveryOrders().length | number }}</p>
            <p class="mt-1 text-[11px] text-orange-700">{{ pendingDeliveryTotal() | currency:'MXN':'symbol-narrow':'1.0-2' }} en total de pedidos</p>
          </article>
          <article class="card-coquette border border-rose-100 bg-rose-50/70 p-4 sm:p-5">
            <p class="text-[10px] font-black uppercase tracking-wider text-rose-500 sm:text-xs">Saldo por cobrar</p>
            <p class="mt-2 text-2xl font-black text-rose-900 sm:text-3xl">{{ balanceDueTotal() | currency:'MXN':'symbol-narrow':'1.0-2' }}</p>
            <p class="mt-1 text-[11px] text-rose-700">Saldo registrado en esos pedidos</p>
          </article>
          <article class="card-coquette border border-violet-100 bg-violet-50/70 p-4 sm:p-5">
            <p class="text-[10px] font-black uppercase tracking-wider text-violet-500 sm:text-xs">Revisar tanda / alta</p>
            <p class="mt-2 text-2xl font-black text-violet-900 sm:text-3xl">{{ reviewOrders().length | number }}</p>
            <p class="mt-1 text-[11px] text-violet-700">Sin artículos o total de $0</p>
          </article>
        </div>

        <section class="card-coquette space-y-4 bg-white/65 p-4 sm:p-5" aria-label="Filtros del reporte">
          <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
            <label class="block min-w-0">
              <span class="label-coquette mb-1 block text-[10px]">Buscar pedido o clienta</span>
              <input class="input-coquette min-h-11 w-full text-base" type="search" autocomplete="off"
                     placeholder="Nombre o número de pedido…"
                     [ngModel]="searchTerm()" (ngModelChange)="searchTerm.set($event)" />
            </label>
            <div>
              <span class="label-coquette mb-1 block text-[10px]">Estado</span>
              <div class="flex flex-wrap gap-1 rounded-2xl border border-pink-100 bg-pink-50/60 p-1">
                @for (filter of statusFilters; track filter.value) {
                  <button type="button" class="min-h-9 rounded-xl px-3 text-xs font-bold transition-colors"
                          [class.bg-white]="statusFilter() === filter.value"
                          [class.text-pink-800]="statusFilter() === filter.value"
                          [class.shadow-sm]="statusFilter() === filter.value"
                          [class.text-pink-500]="statusFilter() !== filter.value"
                          (click)="statusFilter.set(filter.value)">{{ filter.label }}</button>
                }
              </div>
            </div>
          </div>
          <p class="text-xs font-medium text-pink-500" aria-live="polite">
            Mostrando {{ filteredOrders().length | number }} de {{ oldOrders().length | number }} pedidos antiguos.
            La suma de totales es informativa y no representa ganancias.
          </p>
        </section>

        @if (filteredOrders().length === 0) {
          <div class="card-coquette bg-white/55 px-5 py-14 text-center">
            <div class="mb-3 text-5xl">🌷</div>
            <h3 class="text-xl font-black text-pink-900">No hay pedidos para mostrar</h3>
            <p class="mt-2 text-sm text-pink-500">Prueba otro filtro o actualiza el reporte.</p>
          </div>
        } @else {
          <div class="card-coquette overflow-hidden bg-white/70">
            <div class="hidden overflow-x-auto md:block">
              <table class="w-full min-w-[1050px] text-left text-sm">
                <thead class="bg-pink-50/90 text-[10px] uppercase tracking-wider text-pink-700">
                  <tr>
                    <th class="px-3 py-3">Pedido</th><th class="px-3 py-3">Clienta</th><th class="px-3 py-3">Creado</th>
                    <th class="px-3 py-3">Antigüedad</th><th class="px-3 py-3">Estado</th><th class="px-3 py-3 text-center">Artículos</th>
                    <th class="px-3 py-3 text-right">Total</th><th class="px-3 py-3 text-right">Pagado</th><th class="px-3 py-3 text-right">Saldo</th><th class="px-3 py-3">Revisión</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-pink-50">
                  @for (order of filteredOrders(); track order.id) {
                    <tr class="text-pink-950 hover:bg-pink-50/40">
                      <td class="px-3 py-3 font-black">#{{ order.id }}</td>
                      <td class="px-3 py-3 font-semibold">{{ order.clientName || 'Sin nombre' }}</td>
                      <td class="px-3 py-3 whitespace-nowrap">{{ order.createdAt | date:'d MMM y':'UTC' }}</td>
                      <td class="px-3 py-3 whitespace-nowrap font-bold">{{ getAgeDays(order) }} días</td>
                      <td class="px-3 py-3"><span class="rounded-full bg-pink-100 px-2.5 py-1 text-[11px] font-bold text-pink-800">{{ getStatusLabel(order.status) }}</span></td>
                      <td class="px-3 py-3 text-center">{{ order.itemsCount }}</td>
                      <td class="px-3 py-3 text-right font-bold">{{ order.total | currency:'MXN':'symbol-narrow':'1.0-2' }}</td>
                      <td class="px-3 py-3 text-right">{{ order.amountPaid | currency:'MXN':'symbol-narrow':'1.0-2' }}</td>
                      <td class="px-3 py-3 text-right" [class.font-black]="order.balanceDue > 0">{{ order.balanceDue | currency:'MXN':'symbol-narrow':'1.0-2' }}</td>
                      <td class="px-3 py-3"><span [class]="getReviewReason(order) ? 'text-[11px] font-bold text-violet-700' : 'text-[11px] text-slate-400'">{{ getReviewReason(order) || '—' }}</span></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <div class="space-y-3 p-3 md:hidden">
              @for (order of filteredOrders(); track order.id) {
                <article class="rounded-2xl border border-pink-100 bg-white/85 p-4 shadow-sm">
                  <div class="flex items-start justify-between gap-3">
                    <div class="min-w-0">
                      <p class="truncate font-black text-pink-950">{{ order.clientName || 'Sin nombre' }} <span class="text-pink-400">· #{{ order.id }}</span></p>
                      <p class="mt-1 text-xs text-pink-500">{{ order.createdAt | date:'d MMM y':'UTC' }} UTC · {{ getAgeDays(order) }} días</p>
                    </div>
                    <span class="shrink-0 rounded-full bg-pink-100 px-2.5 py-1 text-[10px] font-bold text-pink-800">{{ getStatusLabel(order.status) }}</span>
                  </div>
                  <div class="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-pink-50 pt-3 text-xs">
                    <p class="text-pink-500">Artículos <strong class="text-pink-900">{{ order.itemsCount }}</strong></p>
                    <p class="text-right text-pink-500">Total <strong class="text-pink-900">{{ order.total | currency:'MXN':'symbol-narrow':'1.0-2' }}</strong></p>
                    <p class="text-pink-500">Pagado <strong class="text-pink-900">{{ order.amountPaid | currency:'MXN':'symbol-narrow':'1.0-2' }}</strong></p>
                    <p class="text-right text-pink-500">Saldo <strong class="text-rose-700">{{ order.balanceDue | currency:'MXN':'symbol-narrow':'1.0-2' }}</strong></p>
                  </div>
                  @if (getReviewReason(order)) {
                    <p class="mt-3 rounded-xl bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800">🔎 {{ getReviewReason(order) }} · confirmar si es una alta relacionada con tandas</p>
                  }
                </article>
              }
            </div>
          </div>
        }
      }
    </section>
  `
})
export class OldOrdersReportComponent {
  private readonly api = inject(ApiService);
  private readonly pageSize = 100;
  private reportNow = new Date();

  orders = signal<OrderSummaryDto[]>([]);
  loading = signal(false);
  error = signal('');
  searchTerm = signal('');
  statusFilter = signal<OldOrderStatusFilter>('todos');
  cutoffDate = signal(this.subtractOneCalendarMonth(this.reportNow));

  statusFilters: ReadonlyArray<{ value: OldOrderStatusFilter; label: string }> = [
    { value: 'todos', label: 'Todos' },
    { value: 'por-entregar', label: 'Por entregar' },
    { value: 'entregados', label: 'Entregados' },
    { value: 'cancelados', label: 'Cancelados' }
  ];

  oldOrders = computed(() => {
    const cutoffTime = this.cutoffDate().getTime();
    return this.orders()
      .filter(order => {
        const createdAt = Date.parse(order.createdAt);
        return Number.isFinite(createdAt) && createdAt < cutoffTime;
      })
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  });

  pendingDeliveryOrders = computed(() => this.oldOrders().filter(order => this.isPendingDelivery(order)));
  totalOldOrderValue = computed(() => this.oldOrders().reduce((sum, order) => sum + (order.total || 0), 0));
  pendingDeliveryTotal = computed(() => this.pendingDeliveryOrders().reduce((sum, order) => sum + (order.total || 0), 0));
  balanceDueTotal = computed(() => this.oldOrders().reduce((sum, order) => sum + Math.max(0, order.balanceDue || 0), 0));
  reviewOrders = computed(() => this.oldOrders().filter(order => this.getReviewReason(order) !== ''));

  filteredOrders = computed(() => {
    const search = this.searchTerm().trim().toLocaleLowerCase('es-MX');
    const filter = this.statusFilter();

    return this.oldOrders().filter(order => {
      if (search && !String(order.id).includes(search) && !(order.clientName || '').toLocaleLowerCase('es-MX').includes(search)) return false;
      if (filter === 'por-entregar' && !this.isPendingDelivery(order)) return false;
      if (filter === 'entregados' && !this.isDelivered(order)) return false;
      if (filter === 'cancelados' && !this.isCanceled(order)) return false;
      return true;
    });
  });

  constructor() {
    this.loadOrders();
  }

  loadOrders(): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.reportNow = new Date();
    const cutoff = this.subtractOneCalendarMonth(this.reportNow);
    this.cutoffDate.set(cutoff);

    // Se pide un día extra para cubrir cualquier interpretación inclusiva del filtro dateTo.
    // La fecha exacta de corte se valida de nuevo en el navegador usando el createdAt UTC.
    const queryEnd = new Date(cutoff);
    queryEnd.setUTCDate(queryEnd.getUTCDate() + 1);
    const dateTo = queryEnd.toISOString().slice(0, 10);

    this.api.getOrdersPaged(1, this.pageSize, undefined, undefined, undefined, undefined, dateTo).pipe(
      switchMap(firstPage => {
        const effectivePageSize = firstPage.pageSize || this.pageSize;
        const pageCount = Math.ceil(firstPage.totalCount / effectivePageSize);
        const additionalPages = Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) => index + 2);

        if (additionalPages.length === 0) return of(firstPage.items);

        return from(additionalPages).pipe(
          mergeMap(page => this.api.getOrdersPaged(page, effectivePageSize, undefined, undefined, undefined, undefined, dateTo), 4),
          toArray(),
          map(pages => [...firstPage.items, ...pages.flatMap(page => page.items)])
        );
      })
    ).subscribe({
      next: orders => {
        this.orders.set(orders);
        this.loading.set(false);
      },
      error: () => {
        this.orders.set([]);
        this.error.set('Verifica la conexión con la API y vuelve a intentarlo. No se modificó ningún pedido.');
        this.loading.set(false);
      }
    });
  }

  getAgeDays(order: OrderSummaryDto): number {
    return Math.max(0, Math.floor((this.reportNow.getTime() - Date.parse(order.createdAt)) / 86_400_000));
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      Pending: 'Pendiente', Confirmed: 'Confirmado', Shipped: 'Empacado', InRoute: 'En ruta',
      Delivered: 'Entregado', NotDelivered: 'No entregado', Postponed: 'Pospuesto',
      Canceled: 'Cancelado', Cancelled: 'Cancelado'
    };
    return labels[status] || status || 'Sin estado';
  }

  getReviewReason(order: OrderSummaryDto): string {
    const noItems = (order.itemsCount || 0) === 0;
    const noTotal = (order.total || 0) <= 0;
    if (noItems && noTotal) return 'Sin artículos y $0';
    if (noItems) return 'Sin artículos';
    if (noTotal) return 'Total $0';
    return '';
  }

  downloadCsv(): void {
    const headers = ['Pedido', 'Clienta', 'Fecha de creación UTC', 'Antigüedad en días', 'Estado', 'Tipo', 'Artículos', 'Total', 'Pagado', 'Saldo', 'Clienta ID', 'Señal para revisar'];
    const rows = this.oldOrders().map(order => [
      order.id,
      order.clientName || '',
      new Date(order.createdAt).toISOString(),
      this.getAgeDays(order),
      this.getStatusLabel(order.status),
      order.orderType || order.type || '',
      order.itemsCount || 0,
      order.total || 0,
      order.amountPaid || 0,
      order.balanceDue || 0,
      order.clientId ?? '',
      this.getReviewReason(order)
    ]);
    const csv = [headers, ...rows].map(row => row.map(value => this.escapeCsv(String(value))).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pedidos-antiguos-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private isPendingDelivery(order: OrderSummaryDto): boolean {
    return !this.isDelivered(order) && !this.isCanceled(order);
  }

  private isDelivered(order: OrderSummaryDto): boolean {
    return order.status.toLocaleLowerCase() === 'delivered';
  }

  private isCanceled(order: OrderSummaryDto): boolean {
    const status = order.status.toLocaleLowerCase();
    return status === 'canceled' || status === 'cancelled';
  }

  private subtractOneCalendarMonth(date: Date): Date {
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() - 1;
    const targetYear = month < 0 ? year - 1 : year;
    const targetMonth = (month + 12) % 12;
    const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
    const day = Math.min(date.getUTCDate(), lastDayOfTargetMonth);

    return new Date(Date.UTC(
      targetYear,
      targetMonth,
      day,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds()
    ));
  }

  private escapeCsv(value: string): string {
    return `"${value.replaceAll('"', '""')}"`;
  }
}
