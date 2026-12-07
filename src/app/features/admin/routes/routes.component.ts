import { Component, OnInit, OnDestroy, signal, computed, HostListener, CUSTOM_ELEMENTS_SCHEMA, inject, ViewChild, ElementRef } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe, KeyValuePipe } from '@angular/common';
import { GoogleMap, MapMarker, MapPolyline } from '@angular/google-maps';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import { DragDropModule, CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { SignalRService } from '../../../core/services/signalr.service';
import { PushNotificationService } from '../../../core/services/push-notification.service';
import { ToastService } from '../../../core/services/toast.service';
import { RouteOptimizerPreferenceService } from '../../../core/services/route-optimizer-preference.service';
import { RouteDto, RouteDeliveryDto, OrderSummaryDto, OrderConsolidationDto, ConsolidationOwnerSummaryDto, DriverExpenseDto, OrderPaymentDto, AiRouteSelectionResponse, AvailableTandaDto } from '../../../core/models';
import { environment } from '../../../../environments/environment';
import { RouteOptimizerComponent } from './route-optimizer/route-optimizer.component';
import { AddressEditorV2Component } from '../clients/address-editor-v2/address-editor-v2.component';

// Base del backend (sin /api) para construir URLs absolutas de imágenes
const API_BASE = environment.apiUrl.replace(/\/api\/?$/, '');

// ─── CONFIG ────────────────────────────────────────────────────
const GEO_CONFIG = {
  googleApiKey: environment.googleMapsApiKey || '',
  city: 'Nuevo Laredo',
  state: 'Tamaulipas',
  country: 'Mexico',
  defaultLat: 27.4861,
  defaultLng: -99.5069,
};

interface GeocodedOrder extends OrderSummaryDto {
  _lat?: number;
  _lng?: number;
  _geocoded: boolean;
}

interface RouteInsertionStop {
  key: string;
  afterDeliveryId: number;
  stopNumber: number;
  clientName: string;
  address: string;
  latitude?: number;
  longitude?: number;
  deliveryCount: number;
}

interface RouteInsertionTarget {
  label: string;
  detail: string;
  buttonLabel: string;
}

interface RouteAddSelection {
  kind: 'order' | 'tanda';
  id: number | string;
}

interface RouteAddOwnerTotal {
  ownerClientId: number;
  ownerName: string;
  total: number;
  balanceDue: number;
}

@Component({
  selector: 'app-routes',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    GoogleMap,
    MapMarker,
    MapPolyline,
    DragDropModule,
    RouteOptimizerComponent,
    AddressEditorV2Component
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div class="relative min-h-screen pb-20">

      <!-- ═══ PARALLAX FLOATING ELEMENTS ═══ -->
      <div class="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div class="absolute text-6xl opacity-[0.04] animate-float" [style.top.px]="80" [style.left.%]="5"
             [style.transform]="'translateY(' + (scrollY() * 0.15) + 'px)'">🚗</div>
        <div class="absolute text-5xl opacity-[0.05] animate-float" style="animation-delay:1s" [style.top.px]="200" [style.right.%]="8"
             [style.transform]="'translateY(' + (scrollY() * 0.1) + 'px)'">📦</div>
        <div class="absolute text-4xl opacity-[0.04] animate-float" style="animation-delay:2s" [style.top.px]="400" [style.left.%]="70"
             [style.transform]="'translateY(' + (scrollY() * 0.2) + 'px)'">🗺️</div>
        <div class="absolute text-5xl opacity-[0.03] animate-float" style="animation-delay:3s" [style.top.px]="600" [style.left.%]="20"
             [style.transform]="'translateY(' + (scrollY() * 0.12) + 'px)'">💎</div>
        <div class="absolute text-3xl opacity-[0.05] animate-sparkle" style="animation-delay:0.5s" [style.top.px]="150" [style.left.%]="45"
             [style.transform]="'translateY(' + (scrollY() * 0.18) + 'px)'">✨</div>
        <div class="absolute text-4xl opacity-[0.04] animate-float" style="animation-delay:4s" [style.top.px]="700" [style.right.%]="15"
             [style.transform]="'translateY(' + (scrollY() * 0.08) + 'px)'">🌸</div>
      </div>

      <!-- ═══════════════════════════════════════════════════
           MODO COMANDO: ORQUESTACIÓN AI (Command Center)
           ═══════════════════════════════════════════════════ -->
      @if (isOrchestrating()) {
        <div class="fixed inset-0 z-[6000] bg-slate-950/90 backdrop-blur-3xl flex items-center justify-center p-6 animate-fade-in">
          
          <!-- Background Cyber-Grid -->
          <div class="absolute inset-0 opacity-10 pointer-events-none" 
               style="background-image: radial-gradient(circle at 2px 2px, #ec4899 1px, transparent 0); background-size: 40px 40px;"></div>

          <div class="relative w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            
            <!-- Left: AI Core & Radar -->
            <div class="flex flex-col items-center">
              <div class="relative w-64 h-64 mb-10">
                <!-- Outer Rings -->
                <div class="absolute inset-0 border-2 border-pink-500/20 rounded-full animate-[spin_10s_linear_infinite]"></div>
                <div class="absolute inset-4 border border-indigo-500/30 rounded-full animate-[spin_6s_linear_infinite_reverse]"></div>
                
                <!-- Pulsing Core -->
                <div class="absolute inset-16 bg-gradient-to-tr from-fuchsia-600 to-indigo-600 rounded-full blur-2xl animate-pulse opacity-60"></div>
                <div class="absolute inset-[72px] bg-white/10 backdrop-blur-md border border-white/30 rounded-full flex items-center justify-center z-10 overflow-hidden shadow-[0_0_50px_rgba(236,72,153,0.5)]">
                  <div class="text-5xl animate-bounce">🛰️</div>
                </div>

                <!-- Orbiting Particles -->
                <div class="absolute inset-0 animate-[spin_4s_linear_infinite]">
                  <div class="absolute top-0 left-1/2 -translate-x-1/2 w-3 h-3 bg-pink-400 rounded-full shadow-[0_0_15px_#f472b6]"></div>
                </div>
              </div>

              <h2 class="text-2xl font-black text-white tracking-widest uppercase mb-2">Command Center</h2>
              <p class="text-indigo-300 font-mono text-xs tracking-[0.3em] uppercase opacity-80">Orquestando Ruta Mágica</p>
            </div>

            <!-- Right: Activity Feed -->
            <div class="bg-black/40 border border-white/10 rounded-3xl p-6 backdrop-blur-md min-h-[300px] flex flex-col">
              <div class="flex items-center gap-2 mb-6 pb-4 border-b border-white/10">
                <div class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                <span class="text-[10px] font-black text-emerald-400 uppercase tracking-widest font-mono">Live AI Stream</span>
              </div>

              <div class="flex-1 space-y-4">
                @for (entry of orchestrationFeed(); track entry; let i = $index) {
                  <div class="animate-fade-in-down flex gap-3" [style.animation-delay]="(i * 100) + 'ms'">
                    <span class="text-pink-500/50 font-mono text-[10px]">{{ i + 1 }}</span>
                    <p class="text-sm font-medium" [class]="i === 0 ? 'text-white' : 'text-white/40'">{{ entry }}</p>
                  </div>
                }
              </div>

              <!-- Progress Indicator -->
              <div class="mt-8 pt-4 border-t border-white/10">
                 <div class="flex justify-between text-[10px] font-mono text-indigo-300 mb-2 uppercase tracking-tighter">
                   <span>Enlazando Clientas</span>
                   <span>{{ selectedOrderIds().size }}/{{ orchestrationFeed().length }}</span>
                 </div>
                 <div class="h-1 bg-white/5 rounded-full overflow-hidden">
                    <div class="h-full bg-gradient-to-r from-pink-500 to-indigo-500 animate-[shimmer_2s_infinite_linear]" style="width: 100%"></div>
                 </div>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- ═══════════════════════════════════════════════════
           LOADING OVERLAY INMERSIVO (Gemini Pensando)
           ═══════════════════════════════════════════════════ -->
      @if (isListeningVoice() || isProcessingVoice()) {
        <div class="fixed inset-0 z-[5000] bg-slate-900/90 backdrop-blur-2xl flex flex-col items-center justify-center animate-fade-in">
           
           @if (isListeningVoice()) {
             <!-- Microfono Escuchando -->
             <div class="relative w-32 h-32 mb-12 flex items-center justify-center">
                 <div class="absolute inset-0 bg-pink-500 rounded-full blur-[40px] animate-[pulse_1.5s_ease-in-out_infinite] opacity-60"></div>
                 <div class="absolute w-24 h-24 bg-white/10 border border-white/30 rounded-full animate-[ping_1.5s_cubic-bezier(0,0,0.2,1)_infinite]"></div>
                 <div class="absolute flex items-center justify-center text-6xl drop-shadow-[0_0_15px_rgba(255,255,255,0.8)] animate-bounce">🎙️</div>
             </div>
             
             <h3 class="text-sm font-semibold text-white tracking-[0.4em] uppercase mb-4 font-sans animate-pulse">
                Te estoy escuchando...
             </h3>
             <p class="text-pink-200/80 font-light tracking-wide text-xs">Habla ahora (Ej: "Susana, Mary y Ana")</p>
           } @else {
             <!-- Glowing AI Core Procesando -->
             <div class="relative w-32 h-32 mb-12 flex items-center justify-center">
                 <div class="absolute inset-0 bg-gradient-to-tr from-fuchsia-600 to-indigo-600 rounded-full blur-[30px] animate-[pulse_3s_ease-in-out_infinite] opacity-60"></div>
                 <div class="absolute w-24 h-24 bg-white/10 border border-white/30 rounded-full animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]"></div>
                 <div class="absolute w-12 h-12 bg-gradient-to-br from-white to-pink-100 rounded-full shadow-[0_0_20px_white] z-10 overflow-hidden">
                     <div class="w-full h-full bg-gradient-to-tr from-purple-500/30 to-pink-500/30 animate-[spin_2s_linear_infinite]"></div>
                 </div>
             </div>
             
             <h3 class="text-sm font-semibold text-white/80 tracking-[0.4em] uppercase mb-8 font-sans">
                Analizando Voz
             </h3>
             <div class="h-6 relative w-full max-w-md text-center flex justify-center mt-2">
                <span class="absolute w-full text-pink-200/90 font-light tracking-wide text-sm animate-pulse">Traduciendo nombres a pedidos...</span>
             </div>
           }
        </div>
      }

      <!-- ═══ HEADER ═══ -->
      <div class="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8 animate-slide-down">
        <div>
          <h1 class="text-2xl sm:text-3xl font-black text-pink-900 tracking-tight">🚗 Centro de Entregas</h1>
          <p class="text-xs sm:text-sm text-pink-400 font-semibold mt-1">Monitorea y gestiona tus rutas en tiempo real</p>
        </div>
        <div class="flex gap-2 w-full sm:w-auto">
          <button class="flex-1 sm:flex-none group flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white/80 backdrop-blur-lg border border-pink-100 text-pink-600 font-bold text-sm shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all"
                  (click)="loadRoutes()">
            <span class="transition-transform group-active:rotate-180" [class.animate-spin]="loading()">🔄</span> Actualizar
          </button>
          <button class="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold text-sm shadow-lg shadow-pink-200 hover:shadow-xl hover:-translate-y-0.5 transition-all active:scale-95"
                  routerLink="/admin/routes/new">
            ✨ Nueva Ruta
          </button>
        </div>
      </div>

      <!-- ═══ KPI STRIP ═══ -->
      <div class="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        <div class="bg-white/70 backdrop-blur-xl rounded-2xl p-4 border border-white shadow-sm animate-slide-up">
          <p class="text-[10px] font-black uppercase tracking-widest text-pink-400 mb-1">Total Rutas</p>
          <p class="text-2xl font-black text-pink-900">{{ routes().length }}</p>
        </div>
        <div class="bg-white/70 backdrop-blur-xl rounded-2xl p-4 border border-white shadow-sm animate-slide-up" style="animation-delay:60ms">
          <p class="text-[10px] font-black uppercase tracking-widest text-amber-400 mb-1">Pendientes</p>
          <p class="text-2xl font-black text-amber-600">{{ routesByStatus('Pending') }}</p>
        </div>
        <div class="bg-white/70 backdrop-blur-xl rounded-2xl p-4 border border-white shadow-sm animate-slide-up" style="animation-delay:120ms">
          <p class="text-[10px] font-black uppercase tracking-widest text-blue-400 mb-1">En Camino</p>
          <p class="text-2xl font-black text-blue-600">{{ routesByStatus('Active') }}</p>
        </div>
        <div class="bg-white/70 backdrop-blur-xl rounded-2xl p-4 border border-white shadow-sm animate-slide-up" style="animation-delay:180ms">
          <p class="text-[10px] font-black uppercase tracking-widest text-emerald-400 mb-1">Completadas</p>
          <p class="text-2xl font-black text-emerald-600">{{ routesByStatus('Completed') }}</p>
        </div>
      </div>

      <section class="relative z-10 mb-5 rounded-3xl border border-pink-100/70 bg-white/85 p-4 shadow-[0_5px_0_#f8d2e2,0_9px_20px_rgba(217,54,125,.1)] sm:flex sm:items-center sm:justify-between sm:gap-5"
               aria-labelledby="routesEngineTitle">
        <div class="flex min-w-0 items-start gap-3">
          <span class="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-pink-100 to-violet-100 text-xl shadow-inner" aria-hidden="true">🛣️</span>
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h2 id="routesEngineTitle" class="text-sm font-black text-pink-900">Motor para ordenar rutas</h2>
              <span class="rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wide"
                    [class.bg-violet-100]="useRoadOptimizer()" [class.text-violet-700]="useRoadOptimizer()"
                    [class.bg-pink-100]="!useRoadOptimizer()" [class.text-pink-700]="!useRoadOptimizer()">
                {{ useRoadOptimizer() ? 'ORS por calles' : 'Respaldo local' }}
              </span>
            </div>
            <p class="mt-1 text-[11px] leading-relaxed text-pink-500 sm:text-xs">
              {{ useRoadOptimizer()
                ? 'Las próximas rutas y reoptimizaciones probarán el recorrido por calles; si ORS falla, se usa el modo local.'
                : 'Las próximas rutas usarán el algoritmo local de antes, sin llamadas a ORS.' }}
              Google Maps sigue mostrando el mapa y las direcciones.
            </p>
          </div>
        </div>
        <button type="button" role="switch"
                [attr.aria-checked]="useRoadOptimizer()"
                [attr.aria-label]="useRoadOptimizer() ? 'Desactivar ORS y volver al motor local' : 'Activar optimización por calles con ORS'"
                (click)="toggleRoadOptimizerPreference()"
                class="mt-3 inline-flex min-h-12 items-center gap-3 self-end rounded-2xl border border-pink-100 bg-pink-50/60 px-3 py-2 text-left shadow-inner transition active:scale-[.98] sm:mt-0 sm:self-auto">
          <span class="text-[11px] font-black" [class.text-violet-700]="useRoadOptimizer()" [class.text-pink-600]="!useRoadOptimizer()">
            {{ useRoadOptimizer() ? 'ACTIVADO' : 'APAGADO' }}
          </span>
          <span class="relative h-7 w-12 rounded-full transition-colors"
                [class.bg-violet-400]="useRoadOptimizer()" [class.bg-pink-200]="!useRoadOptimizer()">
            <span class="absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform"
                  [class.translate-x-6]="useRoadOptimizer()" [class.translate-x-1]="!useRoadOptimizer()"></span>
          </span>
        </button>
      </section>

      <!-- ═══ FILTRO DE RUTAS + AUTO-REFRESH ═══ -->
      <div class="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-5 animate-slide-up" style="animation-delay:200ms">
        <div class="flex flex-wrap gap-2">
          <button class="px-3 py-1.5 rounded-xl text-xs font-black border transition-all"
                  [class]="routeStatusFilter()==='All' ? 'bg-pink-500 text-white border-pink-500 shadow-md' : 'bg-white/70 text-gray-500 border-gray-100 hover:border-pink-200'"
                  (click)="routeStatusFilter.set('All')">Todas</button>
          <button class="px-3 py-1.5 rounded-xl text-xs font-black border transition-all"
                  [class]="routeStatusFilter()==='Active' ? 'bg-blue-500 text-white border-blue-500 shadow-md' : 'bg-white/70 text-gray-500 border-gray-100 hover:border-blue-200'"
                  (click)="routeStatusFilter.set('Active')">En Camino ({{ routesByStatus('Active') }})</button>
          <button class="px-3 py-1.5 rounded-xl text-xs font-black border transition-all"
                  [class]="routeStatusFilter()==='Pending' ? 'bg-amber-400 text-white border-amber-400 shadow-md' : 'bg-white/70 text-gray-500 border-gray-100 hover:border-amber-200'"
                  (click)="routeStatusFilter.set('Pending')">Pendientes ({{ routesByStatus('Pending') }})</button>
          <button class="px-3 py-1.5 rounded-xl text-xs font-black border transition-all"
                  [class]="routeStatusFilter()==='Completed' ? 'bg-emerald-500 text-white border-emerald-500 shadow-md' : 'bg-white/70 text-gray-500 border-gray-100 hover:border-emerald-200'"
                  (click)="routeStatusFilter.set('Completed')">Finalizadas ({{ routesByStatus('Completed') }})</button>
        </div>
        <span class="text-[10px] text-pink-300 font-mono">⟳ Actualizado {{ refreshAgo() || 'ahora' }}</span>
      </div>

      <!-- ═══ LOADING ═══ -->
      @if (loading()) {
        <div class="relative z-10 space-y-4">
          @for (i of [1,2,3]; track i) { <div class="shimmer h-44 rounded-3xl"></div> }
        </div>
      } @else {

        <!-- ═══ EMPTY STATE ═══ -->
        @if (routes().length === 0) {
          <div class="relative z-10 bg-white/60 backdrop-blur-xl rounded-3xl border-2 border-dashed border-pink-200 p-16 text-center animate-bounce-in">
            <p class="text-5xl mb-4">🛣️</p>
            <p class="text-pink-500 font-bold text-lg">No hay rutas activas</p>
            <p class="text-pink-300 text-sm mt-1">Ve a Pedidos, selecciona varios y crea una ruta mágica 💕</p>
          </div>
        }

        <!-- ═══ GOD MODE: LIVE RADAR (Phase 38) ═══ -->
        @if (routes().length > 0) {
          <div class="relative z-10 mb-8 bg-white/80 backdrop-blur-xl rounded-3xl border border-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden animate-slide-down">
             <div class="p-4 border-b border-pink-50 flex justify-between items-center bg-gradient-to-r from-pink-50 to-purple-50 cursor-pointer select-none"
                  (click)="collapsedRadar.set(!collapsedRadar())">
               <div class="flex items-center gap-3">
                 <span class="text-2xl animate-pulse">📡</span>
                 <div>
                   <h3 class="text-lg font-black text-pink-900 leading-none">Radar Global en Vivo</h3>
                   <div class="flex items-center gap-2 mt-1">
                     <p class="text-[10px] text-pink-500 font-bold uppercase tracking-tight">God Mode</p>
                     <span class="text-[10px] text-pink-300 font-bold">{{ collapsedRadar() ? '➕ Mostrar' : '➖ Ocultar' }}</span>
                   </div>
                 </div>
               </div>
               <span class="px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-blue-100/80 text-blue-700 text-[10px] sm:text-xs font-bold font-mono border border-blue-200 flex items-center gap-1.5 shadow-sm">
                 <span class="w-1.5 h-1.5 sm:w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                 {{ activeDriversCount() }} <span class="hidden sm:inline">Choferes</span> Activos
               </span>
             </div>
             
             <div class="transition-all duration-500 ease-in-out overflow-hidden" 
                  [style.max-height]="collapsedRadar() ? '0' : '500px'">
               <div class="h-[250px] sm:h-[400px] w-full relative bg-gray-100">
                 <div id="god-mode-map" class="absolute inset-0 z-0"></div>
               </div>
               <!-- Live Event Feed Preview -->
               <div class="h-10 bg-gray-900 border-t border-gray-800 flex items-center px-4 overflow-hidden">
                  <span class="text-gray-400 text-[10px] font-mono font-bold shrink-0 mr-3">📟 EVENT LOG:</span>
                  <div class="flex-1 overflow-hidden" style="white-space: nowrap; text-overflow: ellipsis;">
                     @if (latestEvent()) {
                       <span class="text-emerald-400 text-[10px] font-mono animate-fade-in-down">{{ latestEvent() }}</span>
                     } @else {
                       <span class="text-gray-600 text-[10px] font-mono italic">Escuchando la red (SignalR)...</span>
                     }
                  </div>
               </div>
             </div>
          </div>
        }

        <!-- ═══ ROUTE CARDS ═══ -->
        <div class="relative z-10 space-y-5">
          @for (route of filteredRoutes(); track route.id; let i = $index) {
            <div class="group bg-white/80 backdrop-blur-xl rounded-3xl border border-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden hover:shadow-[0_15px_40px_rgb(244,114,182,0.12)] transition-all duration-300 animate-slide-up"
                 [style.animation-delay]="(i * 70) + 'ms'">

              <!-- Card Header -->
              <div class="p-4 sm:p-5 pb-3 cursor-pointer select-none" (click)="toggleRouteExpand(route.id)">
                <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div class="flex items-center gap-3 w-full sm:w-auto">
                    <div class="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center text-lg sm:text-xl shadow-inner border border-pink-100 transition-transform duration-500"
                         [class.rotate-12]="expandedRouteIds().has(route.id)"
                         [class]="route.status === 'Active' ? 'bg-blue-50' : route.status === 'Completed' ? 'bg-emerald-50' : 'bg-pink-50'">
                      {{ route.status === 'Active' ? '🚀' : route.status === 'Completed' ? '✅' : '🏎️' }}
                    </div>
                    <div class="flex-1">
                      <div class="flex items-center gap-2">
                        <h3 class="text-base sm:text-lg font-black text-pink-900">Ruta #{{ route.id }}</h3>
                        <span class="text-pink-300 text-xs transition-transform duration-300" 
                              [class.rotate-180]="expandedRouteIds().has(route.id)">▼</span>
                      </div>
                      <p class="text-[10px] sm:text-xs text-pink-400 font-semibold">{{ route.createdAt | date:'d MMM yyyy, h:mm a' }}</p>
                    </div>
                  </div>
                  <div class="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto border-t sm:border-t-0 pt-2 sm:pt-0 border-pink-50">
                    <span class="px-3 py-1 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-widest"
                          [class]="getStatusClasses(route.status)">
                      {{ getStatusLabel(route.status) }}
                    </span>
                    <div class="text-right">
                      <p class="text-[10px] sm:text-xs text-pink-400 font-semibold">
                        {{ getOrderCount(route) }} pedidos
                        @if (getTandaCount(route) > 0) {
                          · <span class="text-fuchsia-500">{{ getTandaCount(route) }} tandas ✨</span>
                        }
                      </p>
                      <p class="text-base sm:text-lg font-black text-pink-900">{{ getRouteTotal(route) | currency:'MXN':'symbol-narrow':'1.0-0' }}</p>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Progress Bar -->
              <div class="px-5 mb-3">
                <div class="flex justify-between items-center mb-1.5">
                  <span class="text-[10px] font-black uppercase tracking-widest text-gray-400">Progreso</span>
                  <span class="text-xs font-bold text-pink-600">{{ getDelivered(route) }}/{{ route.deliveries.length }} 🎁</span>
                </div>
                <div class="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div class="h-full bg-gradient-to-r from-pink-400 via-fuchsia-500 to-violet-500 rounded-full transition-all duration-700 ease-out"
                       [style.width.%]="getProgress(route)"></div>
                </div>
              </div>

              <!-- Acciones rápidas de la ruta + menú "Más" -->
              <div class="px-4 sm:px-5 pb-3 relative">
                <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <button class="flex items-center justify-center gap-1.5 h-11 rounded-2xl bg-pink-50 text-pink-600 text-xs font-bold border border-pink-100 hover:bg-pink-100 active:scale-95 transition-all"
                          (click)="openMap(route)">
                    🗺️ Mapa
                  </button>
                  @if (route.status !== 'Completed' && route.status !== 'Canceled') {
                    <button class="flex items-center justify-center gap-1.5 h-11 rounded-2xl bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white text-xs font-bold shadow-lg shadow-pink-200 hover:shadow-xl active:scale-95 transition-all"
                            (click)="openAddSheet(route)">
                      ➕ Agregar
                    </button>
                  } @else {
                    <button class="flex items-center justify-center gap-1.5 h-11 rounded-2xl bg-green-50 text-green-600 text-xs font-bold border border-green-100 hover:bg-green-100 active:scale-95 transition-all"
                            (click)="shareWhatsApp(route)">
                      📱 WhatsApp
                    </button>
                  }
                  <button class="flex items-center justify-center gap-1.5 h-11 rounded-2xl bg-violet-50 text-violet-600 text-xs font-bold border border-violet-100 hover:bg-violet-100 active:scale-95 transition-all"
                          [attr.aria-label]="'Copiar enlace del chofer de la ruta ' + route.id"
                          (click)="copyDriverLink(route)">
                    🔗 Copiar enlace
                  </button>
                  <button class="flex items-center justify-center gap-1.5 h-11 rounded-2xl bg-white text-gray-500 text-xs font-bold border border-pink-100 hover:bg-pink-50 active:scale-95 transition-all"
                          (click)="$event.stopPropagation(); toggleMoreMenu(route.id)">
                    ⋯ Más
                  </button>
                </div>

                @if (moreMenuRouteId() === route.id) {
                  <div class="absolute right-4 sm:right-5 bottom-full mb-1 z-[901] w-60 bg-white rounded-2xl border border-pink-100 shadow-xl shadow-pink-100/60 overflow-hidden animate-scale-in"
                       (click)="$event.stopPropagation()">
                    <button class="w-full flex items-center gap-2.5 px-4 py-3 text-left text-xs font-bold text-gray-600 hover:bg-pink-50 transition-colors"
                            (click)="shareWhatsApp(route); moreMenuRouteId.set(null)">
                      📱 Compartir por WhatsApp
                    </button>
                    <button class="w-full flex items-center gap-2.5 px-4 py-3 text-left text-xs font-bold text-gray-600 hover:bg-pink-50 transition-colors"
                            (click)="optimizeRoute(route.id); moreMenuRouteId.set(null)">
                      🧩 Optimizar ruta
                    </button>
                    @if (route.status !== 'Completed') {
                      <button class="w-full flex items-center gap-2.5 px-4 py-3 text-left text-xs font-bold text-gray-600 hover:bg-pink-50 transition-colors"
                              (click)="moreMenuRouteId.set(null); router.navigate(['/admin/routes', route.id, 'edit'])">
                        🔄 Rearmar ruta
                      </button>
                      <button class="w-full flex items-center gap-2.5 px-4 py-3 text-left text-xs font-bold text-gray-600 hover:bg-pink-50 transition-colors"
                              (click)="openCorteModal(route); moreMenuRouteId.set(null)">
                        💰 Liquidar
                      </button>
                    }
                    <button class="w-full flex items-center gap-2.5 px-4 py-3 text-left text-xs font-bold text-gray-600 hover:bg-pink-50 transition-colors"
                            (click)="loadRouteBriefing(route.id); moreMenuRouteId.set(null)"
                            [disabled]="loadingBriefing() === route.id">
                      ✦ Briefing C.A.M.I.
                    </button>
                    <button class="w-full flex items-center gap-2.5 px-4 py-3 text-left text-xs font-bold text-red-500 hover:bg-red-50 border-t border-pink-50 transition-colors"
                            (click)="moreMenuRouteId.set(null); deleteRoute(route.id)">
                      🗑️ Eliminar ruta
                    </button>
                  </div>
                }
              </div>

              <!-- Briefing Panel -->
              @if (routeBriefing() && loadingBriefing() !== route.id) {
                <div class="mx-4 mb-3 p-4 rounded-2xl bg-indigo-50 border border-indigo-100 animate-fade-in-down">
                  <div class="flex items-center gap-2 mb-2">
                    <span class="text-sm font-black text-indigo-700">✦ Briefing C.A.M.I.</span>
                    <button class="ml-auto text-indigo-300 hover:text-indigo-500 text-xs" (click)="routeBriefing.set(null)">✕</button>
                  </div>
                  <p class="text-xs text-indigo-800 leading-relaxed italic">{{ routeBriefing()!.text }}</p>
                </div>
              }

              <!-- Deliveries List (Collapsible) -->
              @if (expandedRouteIds().has(route.id)) {
                <div class="border-t border-pink-50 animate-fade-in-down overflow-hidden">
                  <div class="divide-y divide-pink-50/80" cdkDropList (cdkDropListDropped)="onDeliveryDrop(route, $event)">
                    @for (d of route.deliveries; track d.deliveryId; let di = $index) {
                      <div class="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-3 bg-white hover:bg-pink-50/30 transition-colors stagger-item"
                           cdkDrag cdkDragLockAxis="y" [cdkDragDisabled]="route.status === 'Completed'"
                           [style.animation-delay]="(di * 30) + 'ms'">
                        @if (route.status !== 'Completed') {
                          <span cdkDragHandle class="shrink-0 px-0.5 py-2 text-pink-200 cursor-grab active:cursor-grabbing touch-none select-none" title="Arrastra para reordenar">
                            <svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor"><circle cx="2.5" cy="2.5" r="1.5"/><circle cx="7.5" cy="2.5" r="1.5"/><circle cx="2.5" cy="8" r="1.5"/><circle cx="7.5" cy="8" r="1.5"/><circle cx="2.5" cy="13.5" r="1.5"/><circle cx="7.5" cy="13.5" r="1.5"/></svg>
                          </span>
                        }
                        <div class="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 border-2 border-white shadow-sm"
                             [class]="d.status === 'Delivered' ? 'bg-emerald-100 text-emerald-700' : d.status === 'NotDelivered' ? 'bg-red-100 text-red-600' : d.status === 'InTransit' ? 'bg-blue-100 text-blue-600' : 'bg-pink-100 text-pink-700'">
                          {{ getPhysicalStopNumber(route, d) }}
                        </div>
                        <div class="flex-1 min-w-0">
                          <p class="text-sm font-bold text-gray-800 truncate flex items-center gap-2">
                            {{ d.clientName }}
                            @if (d.consolidationId) {
                              <span class="text-[9px] px-1.5 py-0.5 bg-violet-100 text-violet-700 rounded-md font-black uppercase tracking-wider">🛍️ Bolsa #{{ d.consolidationId }} · pedido de {{ d.consolidationOwnerName }}</span>
                            }
                            @if (d.kind === 'Tanda') {
                              <span class="text-[9px] px-1.5 py-0.5 bg-fuchsia-100 text-fuchsia-700 rounded-md font-black uppercase tracking-wider">✨ Tanda</span>
                            }
                          </p>
                          @if (d.consolidationId) {
                            <p class="text-[10px] text-violet-600 truncate">Destino de la bolsa: {{ d.consolidationPrimaryClientName }}</p>
                          }
                          @if (d.kind === 'Tanda') {
                            <p class="text-[10px] text-fuchsia-500 truncate">
                              {{ d.tandaName }}@if (d.tandaWeek != null) { · Semana {{ d.tandaWeek }}@if (d.tandaTotalWeeks) {/{{ d.tandaTotalWeeks }}} }@if (d.tandaVariant) { · {{ d.tandaVariant }} }
                            </p>
                          }
                          @if (d.alternativeAddress || d.clientAddress) {
                            <p class="text-[11px] text-gray-400 truncate">📍 {{ d.alternativeAddress || d.clientAddress }}</p>
                          }
                          @if (d.arrivedAt && d.status === 'InTransit') {
                            <p class="text-[10px] text-blue-500 font-bold animate-pulse">🚪 En puerta: {{ getDoorTimeMinutes(d) }} min</p>
                          }
                          @if (d.arrivedAt && d.status === 'Delivered' && d.deliveredAt) {
                            <p class="text-[10px] text-emerald-500 font-bold">🚪 {{ getDoorTimeMinutes(d) }} min en puerta</p>
                          }
                          @if (d.notes) {
                            <button class="inline-flex items-center gap-1 mt-1 max-w-full px-2 py-0.5 rounded-lg bg-violet-50 border border-violet-100 text-[10px] font-semibold text-violet-600 text-left"
                                    (click)="$event.stopPropagation(); openNoteSheet(route, d)">
                              📝 <span class="truncate">{{ d.notes }}</span>
                            </button>
                          }
                          @if (d.evidenceUrls && d.evidenceUrls.length > 0) {
                            <div class="flex gap-1 mt-1 flex-wrap">
                              @for (url of d.evidenceUrls; track url) {
                                <img [src]="resolveImageUrl(url)" alt="Evidencia"
                                     class="w-10 h-10 rounded-lg object-cover border border-emerald-200 cursor-pointer hover:scale-110 transition-transform shadow-sm"
                                     (click)="$event.stopPropagation(); lightboxUrl.set(resolveImageUrl(url))"
                                     title="Ver foto de evidencia" />
                              }
                            </div>
                          }
                        </div>
                        <div class="text-right shrink-0 flex items-center gap-1.5 sm:gap-2">
                          <div class="flex flex-col items-end mr-0.5">
                            <p class="text-sm font-black text-pink-600">{{ d.total | currency:'MXN':'symbol-narrow':'1.0-0' }}</p>
                            <span class="text-xs">{{ d.status === 'Delivered' ? '✅' : d.status === 'NotDelivered' ? '❌' : d.status === 'InTransit' ? '🏃' : '⏳' }}</span>
                          </div>
                          @if (route.status !== 'Completed' && d.status !== 'Delivered') {
                            <button class="w-10 h-10 rounded-xl bg-violet-50 text-violet-500 hover:bg-violet-100 flex items-center justify-center text-sm border border-violet-100 active:scale-90 transition-all shrink-0"
                                    (click)="$event.stopPropagation(); openNoteSheet(route, d)"
                                    [title]="d.notes ? 'Editar nota del chofer' : 'Agregar nota para el chofer'">
                              📝
                            </button>
                          }
                          <button class="w-10 h-10 rounded-xl bg-pink-50 text-pink-500 hover:bg-pink-100 flex items-center justify-center text-sm transition-all relative border border-pink-100 active:scale-90 shrink-0"
                                  (click)="$event.stopPropagation(); openAdminChat(route.id, d.deliveryId, d.clientName)"
                                  title="Chat con la Clienta">
                             💬
                             @if (unreadChatsIds().has(d.deliveryId)) {
                               <span class="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white animate-ping"></span>
                             }
                          </button>
                          @if (d.status !== 'Delivered' && (route.status !== 'Completed' || d.status === 'NotDelivered')) {
                            <button class="w-10 h-10 rounded-xl bg-red-50 text-red-400 hover:bg-red-100 flex items-center justify-center text-sm border border-red-100 active:scale-90 transition-all shrink-0"
                                    (click)="$event.stopPropagation(); openRemoveConfirm(route, d)"
                                    [title]="d.status === 'NotDelivered' ? 'Quitar entrega fallida y liberar pedido para otra ruta' : 'Quitar de la ruta'">
                              🗑️
                            </button>
                          }
                        </div>
                      </div>
                    }
                  </div>

                  <!-- Failed Deliveries -->
                  @if (getFailedDeliveries(route).length > 0) {
                    <div class="mx-5 mb-4 mt-2 rounded-2xl bg-red-50 border border-red-100 p-3">
                      <p class="text-xs font-black text-red-500 mb-2">😿 No entregados (puedes quitarlos de esta ruta o reintentarlos en otra):</p>
                      <div class="space-y-1.5">
                        @for (d of getFailedDeliveries(route); track d.deliveryId) {
                          <div class="flex items-center justify-between gap-2 text-xs text-red-600">
                            <p class="min-w-0 truncate"><strong>{{ d.clientName }}:</strong> {{ d.failureReason || 'Sin motivo registrado' }}</p>
                            @if (d.orderId != null) {
                              <button class="shrink-0 px-2.5 py-1 rounded-xl bg-white text-red-500 border border-red-200 text-[10px] font-black hover:bg-red-100 active:scale-95 transition-all"
                                      (click)="$event.stopPropagation(); openRemoveConfirm(route, d)">
                                🗑️ Quitar de ruta
                              </button>
                            }
                          </div>
                        }
                      </div>
                    </div>
                  }

                  <!-- ═══ RESUMEN POST-RUTA (solo cuando Completed) ═══ -->
                  @if (route.status === 'Completed') {
                    <div class="mx-4 mb-4 mt-2 rounded-2xl bg-gradient-to-br from-slate-50 to-pink-50 border border-pink-100 overflow-hidden animate-fade-in-down">
                      <div class="px-4 pt-4 pb-2 border-b border-pink-100/60">
                        <div class="flex items-center justify-between">
                          <div class="flex items-center gap-2">
                            <span class="text-lg">📋</span>
                            <span class="text-sm font-black text-pink-900">Resumen de Ruta</span>
                          </div>
                          <div class="flex gap-3 text-[10px] font-mono text-pink-400">
                            <span>⏱ {{ getRouteDuration(route) }}</span>
                            <span>✅ {{ getDelivered(route) }}/{{ route.deliveries.length }}</span>
                          </div>
                        </div>
                      </div>

                      <!-- Timeline de eventos -->
                      <div class="px-4 py-3 space-y-2.5 max-h-64 overflow-y-auto">
                        @for (ev of getRouteSummaryEvents(route); track $index) {
                          <div class="flex gap-2.5 items-start">
                            <span class="text-sm shrink-0 mt-0.5">{{ ev.emoji }}</span>
                            <div class="flex-1 min-w-0">
                              <p class="text-[11px] font-semibold text-gray-700 leading-tight">{{ ev.text }}</p>
                              @if (ev.time) {
                                <p class="text-[9px] text-gray-400 font-mono mt-0.5">{{ ev.time | date:'h:mm a' }}</p>
                              }
                            </div>
                          </div>
                        }
                        @if (getRouteSummaryEvents(route).length === 0) {
                          <p class="text-xs text-pink-300 italic text-center py-2">Sin eventos registrados</p>
                        }
                      </div>

                      <!-- Totales -->
                      <div class="px-4 pb-4 pt-2 border-t border-pink-100/60 flex gap-3 flex-wrap">
                        <div class="flex-1 bg-white rounded-xl p-2.5 border border-emerald-100 text-center">
                          <p class="text-[9px] font-black uppercase tracking-wider text-emerald-400">Cobrado</p>
                          <p class="text-base font-black text-emerald-600">{{ getRouteTotals(route).cobrado | currency:'MXN':'symbol-narrow':'1.0-0' }}</p>
                        </div>
                        <div class="flex-1 bg-white rounded-xl p-2.5 border border-amber-100 text-center">
                          <p class="text-[9px] font-black uppercase tracking-wider text-amber-400">Gastos</p>
                          <p class="text-base font-black text-amber-600">{{ getRouteTotals(route).gastos | currency:'MXN':'symbol-narrow':'1.0-0' }}</p>
                        </div>
                        <div class="flex-1 bg-white rounded-xl p-2.5 border border-pink-100 text-center">
                          <p class="text-[9px] font-black uppercase tracking-wider text-pink-400">Neto</p>
                          <p class="text-base font-black text-pink-600">{{ getRouteTotals(route).neto | currency:'MXN':'symbol-narrow':'1.0-0' }}</p>
                        </div>
                      </div>
                    </div>
                  }
                </div>
              }
            </div>
          }
        </div>
      }

      <!-- ═══════════════════════════════════════════════════
           BOTTOM-SHEET: AGREGAR PEDIDOS / TANDAS A RUTA
           ═══════════════════════════════════════════════════ -->
      @if (addSheetRoute(); as asr) {
        <div class="fixed inset-0 z-[3200] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center animate-fade-in" (click)="closeAddSheet()">
          <div class="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[94svh] sm:max-h-[90vh] flex flex-col overflow-hidden animate-scale-in shadow-2xl transition-[max-width]" [class.max-w-4xl]="routeInsertionStep() === 'position'" (click)="$event.stopPropagation()">
            <div class="pt-3 sm:hidden"><div class="w-10 h-1.5 bg-pink-100 rounded-full mx-auto"></div></div>

            <div class="px-5 pt-4 pb-3 border-b border-pink-50">
              <div class="flex items-center justify-between">
                <h2 class="text-lg font-black text-pink-900">➕ Agregar a la Ruta #{{ asr.id }}</h2>
                <button class="w-9 h-9 rounded-full bg-pink-50 flex items-center justify-center text-pink-400 hover:bg-pink-100 text-lg" (click)="closeAddSheet()">×</button>
              </div>
              <p class="text-[11px] text-pink-400 font-semibold mt-0.5">
                @if (routeInsertionStep() === 'select') {
                  Paso 1 de 2 · selecciona pedidos, bolsas o tandas 💕
                } @else {
                  Paso 2 de 2 · elige después de qué parada insertar 🚚
                }
              </p>
            </div>

            @if (routeInsertionStep() === 'select') {
            <div class="px-5 pt-3">
              <input type="text" placeholder="🔍 Buscar por nombre o dirección…"
                     class="w-full px-4 py-3 rounded-2xl bg-pink-50/60 border border-pink-100 text-sm font-semibold text-pink-900 placeholder:text-pink-300 focus:outline-none focus:border-pink-300 transition-colors"
                     [ngModel]="addSearchQuery()" (ngModelChange)="addSearchQuery.set($event)" />
              <div class="flex gap-2 mt-2.5">
                <button class="flex-1 py-2 rounded-xl text-xs font-black border transition-all"
                        [class]="addSheetTab() === 'orders' && !addOnlyFailed() ? 'bg-pink-100 text-pink-600 border-transparent' : 'bg-white text-gray-400 border-pink-100'"
                        (click)="addSheetTab.set('orders'); addOnlyFailed.set(false)">
                  Pedidos · {{ totalAddableOrdersCount() }}
                </button>
                @if (failedAddableOrdersCount() > 0) {
                  <button class="flex-1 py-2 rounded-xl text-xs font-black border transition-all"
                          [class]="addSheetTab() === 'orders' && addOnlyFailed() ? 'bg-rose-500 text-white border-transparent shadow-sm' : 'bg-rose-50 text-rose-600 border-rose-200'"
                          (click)="addSheetTab.set('orders'); addOnlyFailed.set(true)">
                    🔁 Fallados · {{ failedAddableOrdersCount() }}
                  </button>
                }
                <button class="flex-1 py-2 rounded-xl text-xs font-black border transition-all"
                        [class]="addSheetTab() === 'tandas' ? 'bg-fuchsia-100 text-fuchsia-600 border-transparent' : 'bg-white text-gray-400 border-pink-100'"
                        (click)="addSheetTab.set('tandas'); addOnlyFailed.set(false)">
                  Tandas ✨ · {{ filteredAddableTandas().length }}
                </button>
              </div>
            </div>

            <div class="flex-1 overflow-y-auto px-5 py-3 space-y-2 min-h-[180px]">
              @if (addSheetTab() === 'orders') {
                @for (o of filteredAddableOrders(); track o.id) {
                  <button class="w-full flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition-all active:scale-[0.99]"
                          [class]="addSelectedOrderIds().has(o.id) ? 'border-pink-400 bg-pink-50' : 'border-pink-50 bg-white hover:border-pink-200'"
                          (click)="toggleAddOrder(o.id)">
                    <span class="w-6 h-6 rounded-lg border-2 flex items-center justify-center text-[11px] font-black shrink-0 transition-colors"
                          [class]="addSelectedOrderIds().has(o.id) ? 'bg-pink-500 border-pink-500 text-white' : 'border-pink-200 text-transparent'">✓</span>
                    <div class="flex-1 min-w-0">
                      @if (o.orderConsolidationId) {
                        <p class="text-sm font-bold text-gray-800 truncate">🛍️ Bolsa #{{ o.orderConsolidationId }} · entrega a {{ o.clientName }}</p>
                        @for (owner of o.consolidationOwners ?? []; track owner.ownerClientId) {
                          <p class="text-[10px] font-bold text-violet-700 truncate">{{ owner.ownerName }} · {{ owner.total | currency:'MXN':'symbol-narrow':'1.2-2' }} (debe {{ owner.balanceDue | currency:'MXN':'symbol-narrow':'1.2-2' }})</p>
                        }
                        <p class="text-[10px] font-black text-rose-500">Total {{ o.total | currency:'MXN':'symbol-narrow':'1.2-2' }} · Deben {{ o.balanceDue | currency:'MXN':'symbol-narrow':'1.2-2' }}</p>
                      } @else {
                        <p class="text-sm font-bold text-gray-800 truncate flex items-center gap-1.5 flex-wrap">
                          <span class="truncate">{{ o.clientName }} <span class="text-pink-300 font-semibold">#{{ o.id }}</span></span>
                          @if (isFailedRetryOrder(o)) {
                            <span class="px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[9px] font-black uppercase tracking-wider shrink-0">
                              🔁 Reintento{{ (o.failedAttemptsCount ?? 0) > 1 ? ' ×' + o.failedAttemptsCount : '' }}
                            </span>
                          }
                        </p>
                      }
                      @if (isFailedRetryOrder(o) && (o.lastFailureReason || o.failureReason)) {
                        <p class="text-[10px] font-semibold text-rose-500 truncate">⚠️ Intento anterior: {{ o.lastFailureReason || o.failureReason }}</p>
                      }
                      @if (o.alternativeAddress || o.clientAddress) {
                        <p class="text-[11px] text-gray-400 truncate">📍 {{ o.alternativeAddress || o.clientAddress }}</p>
                      } @else {
                        <span class="inline-block mt-0.5 text-[10px] font-black text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-2 py-0.5">⚠️ Sin dirección</span>
                      }
                    </div>
                    <span class="text-sm font-black text-pink-600 shrink-0">{{ o.total | currency:'MXN':'symbol-narrow':'1.0-0' }}</span>
                  </button>
                } @empty {
                  <p class="text-center text-sm text-pink-300 font-semibold py-8">No hay pedidos pendientes que coincidan 🌸</p>
                }
              } @else {
                @for (t of filteredAddableTandas(); track t.tandaParticipantId) {
                  <button class="w-full flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition-all active:scale-[0.99]"
                          [class]="addSelectedTandaIds().has(t.tandaParticipantId) ? 'border-fuchsia-400 bg-fuchsia-50' : 'border-pink-50 bg-white hover:border-fuchsia-200'"
                          (click)="toggleAddTanda(t.tandaParticipantId)">
                    <span class="w-6 h-6 rounded-lg border-2 flex items-center justify-center text-[11px] font-black shrink-0 transition-colors"
                          [class]="addSelectedTandaIds().has(t.tandaParticipantId) ? 'bg-fuchsia-500 border-fuchsia-500 text-white' : 'border-fuchsia-200 text-transparent'">✓</span>
                    <div class="flex-1 min-w-0">
                      <p class="text-sm font-bold text-gray-800 truncate">{{ t.clientName }} <span class="text-[9px] px-1.5 py-0.5 bg-fuchsia-100 text-fuchsia-700 rounded-md font-black uppercase tracking-wider">✨ Tanda</span></p>
                      <p class="text-[11px] text-fuchsia-500 truncate">{{ t.tandaName }} · Semana {{ t.week }}/{{ t.totalWeeks }}@if (t.variant) { · {{ t.variant }} }</p>
                      @if (t.clientAddress) {
                        <p class="text-[11px] text-gray-400 truncate">📍 {{ t.clientAddress }}</p>
                      } @else {
                        <span class="inline-block mt-0.5 text-[10px] font-black text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-2 py-0.5">⚠️ Sin dirección</span>
                      }
                    </div>
                  </button>
                } @empty {
                  <p class="text-center text-sm text-fuchsia-300 font-semibold py-8">No hay tandas disponibles que coincidan ✨</p>
                }
              }
            </div>

            } @else {
              <div class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
                <div class="flex items-center justify-between gap-3 mb-3">
                  <div class="min-w-0">
                    <p class="text-sm font-black text-pink-900">¿Después de quién?</p>
                    <p class="text-[10px] text-pink-400 font-semibold">La ruta conserva el orden de sus paradas actuales.</p>
                    <p class="mt-1 text-[10px] font-bold text-violet-600 truncate">Vas a agregar: {{ routeAddSelectionSummary() }}</p>
                    @if (routeAddSelectedOwners().length > 0) {
                      <div class="mt-1 flex flex-wrap gap-1">
                        @for (owner of routeAddSelectedOwners(); track owner.ownerClientId) {
                          <span class="rounded-lg bg-violet-50 px-2 py-1 text-[9px] font-bold text-violet-700">{{ owner.ownerName }} · {{ owner.total | currency:'MXN':'symbol-narrow':'1.0-0' }} / debe {{ owner.balanceDue | currency:'MXN':'symbol-narrow':'1.0-0' }}</span>
                        }
                      </div>
                    }
                  </div>
                  <span class="shrink-0 px-3 py-1.5 rounded-full bg-pink-50 border border-pink-100 text-[10px] font-black text-pink-600">
                    {{ addSelectionCount() }} seleccionadas@if (addSelectionTotal() > 0) { · {{ addSelectionTotal() | currency:'MXN':'symbol-narrow':'1.0-0' }} }
                  </span>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,.85fr)] gap-4 lg:gap-5">
                  <section class="min-w-0">
                    <div class="flex items-center justify-between mb-2 px-1">
                      <h3 class="text-xs font-black text-pink-900">🗺️ Mapa de la ruta</h3>
                      <span class="text-[9px] text-gray-400">Toca un pin o elige una dirección</span>
                    </div>
                    <div class="h-56 sm:h-72 lg:h-[min(54vh,480px)] min-h-[220px] overflow-hidden rounded-2xl border border-pink-100 bg-pink-50/30 shadow-inner">
                      <google-map height="100%" width="100%" [center]="routeInsertionMapCenter()" [zoom]="routeInsertionMapZoom()" [options]="mapOptions">
                        @for (stop of routeInsertionMapStops(); track stop.key) {
                          <map-marker [position]="{ lat: stop.latitude, lng: stop.longitude }"
                                      [options]="getRouteInsertionMarkerOptions(stop)"
                                      (mapClick)="selectRouteInsertionStop(stop)"></map-marker>
                        }
                      </google-map>
                    </div>
                    @if (routeInsertionStops().length > routeInsertionMapStops().length) {
                      <p class="mt-2 px-1 text-[9px] text-amber-600">Algunas paradas no tienen coordenadas; siguen disponibles en la lista.</p>
                    }
                  </section>

                  <section class="min-w-0 lg:max-h-[min(64vh,590px)] lg:overflow-y-auto lg:pr-1">
                    <h3 class="text-xs font-black text-pink-900 mb-2 px-1">📍 Direcciones actuales · {{ routeInsertionStops().length }} paradas</h3>
                    <div class="space-y-2">
                      <button class="w-full flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition-all active:scale-[0.99]"
                              [class]="selectedAfterDeliveryId() === 0 ? 'border-violet-300 bg-violet-50 shadow-sm' : 'border-violet-100 bg-white hover:border-violet-200'"
                              (click)="selectRouteInsertionStart()">
                        <span class="w-7 h-7 rounded-xl bg-violet-100 text-violet-600 flex items-center justify-center text-xs font-black shrink-0">♡</span>
                        <span class="flex-1 min-w-0"><span class="block text-xs font-black text-violet-800">Al inicio de la ruta</span><span class="block text-[10px] text-gray-400">Esta entrega será la primera parada</span></span>
                        <span class="w-5 h-5 rounded-full border-2 flex items-center justify-center text-[10px] font-black"
                              [class]="selectedAfterDeliveryId() === 0 ? 'border-violet-500 bg-violet-500 text-white' : 'border-violet-200 text-transparent'">✓</span>
                      </button>

                      @for (stop of routeInsertionStops(); track stop.key) {
                        <button class="w-full flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition-all active:scale-[0.99]"
                                [class]="selectedAfterDeliveryId() === stop.afterDeliveryId ? 'border-pink-400 bg-pink-50 shadow-sm' : 'border-pink-50 bg-white hover:border-pink-200'"
                                (click)="selectRouteInsertionStop(stop)">
                          <span class="w-7 h-7 rounded-xl bg-pink-100 text-pink-600 flex items-center justify-center text-[11px] font-black shrink-0">{{ stop.stopNumber }}</span>
                          <span class="flex-1 min-w-0">
                            <span class="block text-xs font-black text-gray-800 truncate">Después de {{ stop.clientName }}</span>
                            <span class="block text-[10px] text-gray-400 truncate">📍 {{ stop.address }}</span>
                            @if (stop.deliveryCount > 1) {
                              <span class="inline-block mt-1 px-1.5 py-0.5 rounded-md bg-violet-50 text-violet-600 text-[9px] font-black">{{ stop.deliveryCount }} pedidos · parada agrupada</span>
                            }
                          </span>
                          <span class="w-5 h-5 rounded-full border-2 flex items-center justify-center text-[10px] font-black shrink-0"
                                [class]="selectedAfterDeliveryId() === stop.afterDeliveryId ? 'border-pink-500 bg-pink-500 text-white' : 'border-pink-200 text-transparent'">✓</span>
                        </button>
                      } @empty {
                        <p class="rounded-2xl border border-dashed border-pink-200 bg-pink-50/40 p-4 text-center text-xs font-semibold text-pink-400">La ruta está vacía. Puedes iniciar con la primera parada ♡</p>
                      }
                    </div>
                  </section>
                </div>

                @if (selectedInsertionTarget(); as target) {
                  <div class="mt-4 rounded-2xl border border-pink-100 bg-gradient-to-r from-pink-50 to-violet-50 px-4 py-3">
                    <p class="text-xs font-black text-pink-800">✨ {{ target.label }}</p>
                    <p class="mt-0.5 text-[10px] text-gray-500">{{ target.detail }} La ruta seguirá en su orden actual.</p>
                  </div>
                } @else {
                  <div class="mt-4 rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-[10px] font-bold text-amber-700">Elige una parada o el inicio para continuar.</div>
                }
              </div>
            }

            <div class="p-4 border-t border-pink-50 bg-white">
              @if (routeInsertionStep() === 'select') {
                <button class="w-full h-12 rounded-2xl bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white font-bold text-sm shadow-lg shadow-pink-200 active:scale-[0.98] transition-all disabled:opacity-40 disabled:shadow-none flex items-center justify-center gap-2"
                        [disabled]="addSelectionCount() === 0"
                        (click)="continueToRoutePosition()">
                  @if (addSelectionCount() === 0) {
                    Selecciona pedidos o tandas
                  } @else {
                    Elegir dónde insertar · {{ addSelectionCount() }} {{ addSelectionCount() === 1 ? 'entrega' : 'entregas' }}
                    @if (addSelectionTotal() > 0) { · {{ addSelectionTotal() | currency:'MXN':'symbol-narrow':'1.0-0' }} }
                  }
                </button>
              } @else {
                <div class="flex gap-2 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-0">
                  <button class="px-4 h-12 rounded-2xl bg-pink-50 text-pink-600 font-bold text-xs border border-pink-100 active:scale-95 transition-all disabled:opacity-40"
                          [disabled]="addingToRoute()" (click)="backToRouteSelection()">← Cambiar pedidos</button>
                  <button class="flex-1 h-12 rounded-2xl bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white font-bold text-sm shadow-lg shadow-pink-200 active:scale-[0.98] transition-all disabled:opacity-40 disabled:shadow-none flex items-center justify-center gap-2"
                          [disabled]="selectedAfterDeliveryId() === null || addingToRoute()"
                          (click)="confirmAddToRoute()">
                    @if (addingToRoute()) {
                      <span class="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></span> Insertando…
                    } @else if (selectedInsertionTarget(); as target) {
                      ♡ {{ target.buttonLabel }}
                    } @else {
                      Elige dónde insertar
                    }
                  </button>
                </div>
              }
            </div>
          </div>
        </div>
      }

      <!-- ═══════════════════════════════════════════════════
           BOTTOM-SHEET: NOTA PARA EL CHOFER
           ═══════════════════════════════════════════════════ -->
      @if (noteSheet(); as ns) {
        <div class="fixed inset-0 z-[3250] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center animate-fade-in" (click)="noteSheet.set(null)">
          <div class="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden animate-scale-in shadow-2xl" (click)="$event.stopPropagation()">
            <div class="pt-3 sm:hidden"><div class="w-10 h-1.5 bg-pink-100 rounded-full mx-auto"></div></div>

            <div class="px-5 pt-4 pb-3">
              <div class="flex items-center justify-between">
                <h2 class="text-lg font-black text-pink-900">📝 Nota para el chofer</h2>
                <button class="w-9 h-9 rounded-full bg-pink-50 flex items-center justify-center text-pink-400 hover:bg-pink-100 text-lg" (click)="noteSheet.set(null)">×</button>
              </div>
              <p class="text-[11px] text-pink-400 font-semibold mt-0.5">{{ ns.clientName }} · la verá en su ruta 🚚</p>
            </div>

            <div class="px-5 pb-2">
              <textarea rows="4" maxlength="500"
                        placeholder="Ej. Cobrar $200 de saldo, dejar con la vecina si no está…"
                        class="w-full px-4 py-3 rounded-2xl bg-pink-50/60 border border-pink-100 text-sm text-pink-900 placeholder:text-pink-300 focus:outline-none focus:border-violet-300 transition-colors resize-none"
                        [ngModel]="noteDraft()" (ngModelChange)="noteDraft.set($event)"></textarea>
              <p class="text-right text-[10px] text-pink-300 font-semibold mt-1">{{ noteDraft().length }}/500</p>
              <div class="flex flex-wrap gap-1.5 mt-1">
                @for (q of quickNotes; track q) {
                  <button class="px-3 py-1.5 rounded-full bg-violet-50 border border-violet-100 text-[11px] font-semibold text-violet-600 hover:bg-violet-100 active:scale-95 transition-all"
                          (click)="appendQuickNote(q)">{{ q }}</button>
                }
              </div>
            </div>

            <div class="p-4 flex gap-2">
              @if (ns.existing) {
                <button class="px-4 h-12 rounded-2xl bg-red-50 text-red-500 font-bold text-sm border border-red-100 active:scale-95 transition-all disabled:opacity-40"
                        [disabled]="savingNote()"
                        (click)="noteDraft.set(''); saveNote()">
                  Borrar
                </button>
              }
              <button class="flex-1 h-12 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white font-bold text-sm shadow-lg shadow-violet-200 active:scale-[0.98] transition-all disabled:opacity-40 flex items-center justify-center gap-2"
                      [disabled]="savingNote()"
                      (click)="saveNote()">
                @if (savingNote()) {
                  <span class="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></span> Guardando…
                } @else {
                  Guardar nota
                }
              </button>
            </div>
          </div>
        </div>
      }

      <!-- ═══════════════════════════════════════════════════
           DIÁLOGO: CONFIRMAR QUITAR ENTREGA
           ═══════════════════════════════════════════════════ -->
      @if (removeConfirm(); as rc) {
        <div class="fixed inset-0 z-[3300] bg-black/50 backdrop-blur-sm flex items-center justify-center p-6 animate-fade-in" (click)="removeConfirm.set(null)">
          <div class="bg-white w-full max-w-sm rounded-3xl p-6 text-center animate-scale-in shadow-2xl" (click)="$event.stopPropagation()">
            <div class="w-14 h-14 mx-auto rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center text-2xl mb-3">🗑️</div>
            <h3 class="text-base font-black text-pink-900 mb-1.5">¿Quitar a {{ rc.delivery.clientName }} de la ruta?</h3>
            @if (rc.delivery.kind === 'Tanda') {
              <p class="text-xs text-gray-400 mb-5">La tanda <strong>{{ rc.delivery.tandaName }}</strong> volverá a estar disponible para otra ruta. Las demás entregas se renumeran solas.</p>
            } @else if (rc.delivery.consolidationId) {
              <p class="text-xs text-gray-400 mb-5">Se quitará la <strong>bolsa #{{ rc.delivery.consolidationId }}</strong> completa de la ruta. Los pedidos, las dueñas y los saldos volverán a Pendientes.</p>
            } @else if (rc.delivery.status === 'NotDelivered') {
              <p class="text-xs text-gray-400 mb-5">Se quitará el intento fallido del pedido <strong>#{{ rc.delivery.orderId }} · {{ rc.delivery.total | currency:'MXN':'symbol-narrow':'1.0-0' }}</strong> y quedará libre en Pendientes (con sus bolsas listas) para agregarlo a otra ruta.</p>
            } @else {
              <p class="text-xs text-gray-400 mb-5">El pedido <strong>#{{ rc.delivery.orderId }} · {{ rc.delivery.total | currency:'MXN':'symbol-narrow':'1.0-0' }}</strong> vuelve a Pendientes; podrás agregarlo a otra ruta cuando quieras.</p>
            }
            <div class="flex gap-2">
              <button class="flex-1 h-11 rounded-2xl bg-pink-50 text-pink-500 font-bold text-sm border border-pink-100 active:scale-95 transition-all"
                      (click)="removeConfirm.set(null)">Cancelar</button>
              <button class="flex-1 h-11 rounded-2xl bg-gradient-to-r from-rose-500 to-red-500 text-white font-bold text-sm shadow-lg shadow-rose-200 active:scale-95 transition-all disabled:opacity-40 flex items-center justify-center gap-2"
                      [disabled]="removingDelivery()"
                      (click)="confirmRemoveDelivery()">
                @if (removingDelivery()) {
                  <span class="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></span>
                } @else {
                  Sí, quitar
                }
              </button>
            </div>
          </div>
        </div>
      }

      <!-- ═══════════════════════════════════════════════════
           MODAL: MAGIC ADDRESS PICKER (UX Overdose)
           ═══════════════════════════════════════════════════ -->
      @if (showAddressPicker()) {
        <app-address-editor-v2
          [clientName]="pickerOrder()?.clientName"
          [initialAddress]="pickerOrder()?.clientAddress ?? ''"
          [initialLat]="pickerOrder()?.clientLatitude"
          [initialLng]="pickerOrder()?.clientLongitude"
          [initialInstructions]="pickerOrder()?.deliveryInstructions ?? ''"
          (confirm)="onAddressPickerConfirm($event)"
          (cancel)="closeAddressPicker()">
        </app-address-editor-v2>
      }

      <!-- ═══════════════════════════════════════════════════
           MODAL: NUEVA RUTA (Enhanced)
           ═══════════════════════════════════════════════════ -->
      @if (showCreateModal()) {
        <div class="fixed inset-0 z-[3000] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center animate-fade-in" (click)="showCreateModal.set(false)">
          <div class="bg-white w-full max-w-xl rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col overflow-hidden animate-scale-in shadow-2xl" (click)="$event.stopPropagation()">

            <div class="px-6 pt-6 pb-4 border-b border-pink-50">
              <div class="flex items-center justify-between">
                <h2 class="text-xl font-black text-pink-900">🗺️ Nueva Ruta</h2>
                
                <div class="flex items-center gap-3">
                  <!-- AI Voice Button -->
                  <button class="flex items-center gap-2 px-4 py-2 rounded-2xl bg-gradient-to-r from-purple-500 to-indigo-500 text-white font-bold text-sm shadow-md shadow-purple-200 hover:shadow-lg hover:scale-105 active:scale-95 transition-all"
                          (click)="startVoiceSelection()">
                    🎙️ <span class="hidden sm:inline">Armar por Voz</span>
                  </button>

                  <button class="w-8 h-8 rounded-full bg-pink-50 flex items-center justify-center text-pink-400 hover:bg-pink-100 text-lg" (click)="showCreateModal.set(false)">×</button>
                </div>
              </div>
              <p class="text-xs text-pink-400 font-semibold mt-1">Selecciona los pedidos para esta ruta</p>

              <!-- Search and Filters Bar -->
              <div class="mt-4 flex flex-wrap gap-2">
                <div class="relative flex-1">
                  <span class="absolute left-3 top-1/2 -translate-y-1/2 text-pink-300">🔍</span>
                  <input type="text" 
                         [ngModel]="searchQuery()" 
                         (ngModelChange)="searchQuery.set($event)"
                         placeholder="Buscar por nombre o teléfono..." 
                   class="min-w-0 flex-1 basis-full pl-9 pr-4 py-2.5 rounded-2xl bg-pink-50/50 border border-pink-100 text-sm focus:ring-2 focus:ring-pink-500 outline-none transition-all sm:basis-auto" />
                </div>
                   <button class="min-h-11 flex-1 px-4 py-2.5 rounded-2xl bg-white border border-pink-100 text-pink-600 font-bold text-xs hover:bg-pink-50 transition-all sm:flex-none"
                        (click)="selectAllFiltered()">
                  Todo
                </button>
                   <button class="min-h-11 px-3 py-2.5 rounded-2xl bg-white border border-pink-100 text-gray-400 font-bold text-xs hover:bg-gray-50 transition-all"
                        (click)="deselectAll()" title="Deseleccionar todos">
                  ✕
                </button>
              </div>

              <!-- Address Coverage Stats -->
              @if (pendingOrders().length > 0) {
                <div class="flex gap-2 mt-3">
                  <div class="flex-1 bg-emerald-50 rounded-xl p-2.5 text-center border border-emerald-100">
                    <p class="text-lg font-black text-emerald-600">{{ ordersWithAddress() }}</p>
                    <p class="text-[9px] font-bold uppercase tracking-wide text-emerald-400">Con dirección</p>
                  </div>
                  <div class="flex-1 bg-amber-50 rounded-xl p-2.5 text-center border border-amber-100">
                    <p class="text-lg font-black text-amber-600">{{ ordersWithoutAddress() }}</p>
                    <p class="text-[9px] font-bold uppercase tracking-wide text-amber-400">Sin dirección</p>
                  </div>
                  <div class="flex-1 bg-pink-50 rounded-xl p-2.5 text-center border border-pink-100">
                    <p class="text-lg font-black text-pink-600">{{ selectedOrderIds().size }}</p>
                    <p class="text-[9px] font-bold uppercase tracking-wide text-pink-400">Seleccionados</p>
                  </div>
                </div>
              }
            </div>

            <div class="flex-1 overflow-y-auto px-6 py-4">
              @if (pendingOrders().length === 0) {
                <div class="text-center py-12">
                  <p class="text-4xl mb-3">📦</p>
                  <p class="text-pink-400 font-semibold">No hay pedidos pendientes para asignar</p>
                </div>
              } @else {
                <div class="space-y-2">
                  @for (order of filteredPendingOrders(); track order.id) {
                    <div class="group/order relative flex flex-col p-3 rounded-2xl border transition-all"
                           [class]="selectedOrderIds().has(order.id)
                              ? 'border-pink-300 bg-pink-50/80 shadow-md translate-x-1'
                              : order.clientAddress ? 'border-gray-100 bg-white/50 hover:bg-white hover:shadow-sm' : 'border-amber-200 bg-amber-50/30 hover:bg-amber-50/60'">
                      
                      <div class="flex items-center gap-3">
                        <input type="checkbox" class="w-5 h-5 accent-pink-500 shrink-0 rounded-lg cursor-pointer" [checked]="selectedOrderIds().has(order.id)"
                               (change)="toggleOrder(order.id)" />
                        
                        <div class="flex-1 min-w-0">
                          <div class="flex items-center gap-1.5 flex-wrap">
                            @if (order.orderConsolidationId) {
                              <p class="text-sm font-bold text-pink-900 truncate">🛍️ Bolsa #{{ order.orderConsolidationId }} · entrega a {{ order.clientName }}</p>
                              @for (owner of order.consolidationOwners ?? []; track owner.ownerClientId) {
                                <p class="text-[10px] font-bold text-violet-700 truncate">{{ owner.ownerName }} · {{ owner.total | currency:'MXN':'symbol-narrow':'1.2-2' }} (debe {{ owner.balanceDue | currency:'MXN':'symbol-narrow':'1.2-2' }})</p>
                              }
                            } @else {
                              <p class="text-sm font-bold text-pink-900 truncate">#{{ order.id }} · {{ order.clientName }}</p>
                            }
                            @if (!order.clientAddress) {
                              <span class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-100 text-amber-700 uppercase animate-pulse">⚠️ Sin dir.</span>
                            }
                          </div>

                          @if (order.clientAddress) {
                              <p class="text-[11px] text-gray-500 font-medium truncate mt-0.5 flex items-center justify-between group/addr">
                                <span class="truncate">📍 {{ order.alternativeAddress || order.clientAddress }}</span>
                                <button (click)="openMagicPicker(order)" class="shrink-0 ml-2 px-3 py-1.5 rounded-xl bg-pink-50 text-pink-500 text-[10px] font-bold hover:bg-pink-100 transition-all flex items-center gap-1 border border-pink-100 shadow-sm active:scale-95">
                                  ✨ Magic Edit
                                </button>
                              </p>
                            } @else {
                              <div class="flex items-center justify-between mt-0.5">
                                <p class="text-[10px] text-amber-500 italic">Requiere dirección para optimizar</p>
                                <button (click)="openMagicPicker(order)" class="text-[10px] bg-gradient-to-r from-amber-400 to-orange-400 px-3 py-1.5 rounded-xl text-white font-black hover:shadow-lg transition-all active:scale-95">📍 Ubicar con Magia</button>
                              </div>
                            }
                          @if (order.orderConsolidationId) {
                            <p class="text-[10px] font-black text-rose-500 mt-1">Total bolsa {{ order.total | currency:'MXN':'symbol-narrow':'1.2-2' }} · Deben {{ order.balanceDue | currency:'MXN':'symbol-narrow':'1.2-2' }}</p>
                          }
                        </div>
                        <span class="text-sm font-black text-pink-700 shrink-0">{{ order.total | currency:'MXN':'symbol-narrow':'1.0-0' }}</span>
                      </div>
                    </div>
                  }
                </div>
              }
            </div>

            @if (pendingOrders().length > 0) {
              <div class="px-6 py-4 border-t border-pink-50 flex gap-3">
                <button class="flex-1 py-3 rounded-2xl border border-pink-200 text-pink-600 font-bold text-sm hover:bg-pink-50 transition-colors"
                        (click)="showCreateModal.set(false)">Cancelar</button>
                <button class="flex-[2] py-3 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold text-sm shadow-lg shadow-pink-200 disabled:opacity-40 disabled:shadow-none transition-all active:scale-[0.98]"
                        [disabled]="selectedOrderIds().size === 0" (click)="openOptimizer()">
                  Siguiente: Optimizar ({{ selectedOrderIds().size }}) → 
                </button>
              </div>
            }
          </div>
        </div>
      }

      <!-- ═══════════════════════════════════════════════════
           MODAL: ROUTE OPTIMIZER (V2 Steroids)
           ═══════════════════════════════════════════════════ -->
      @if (showOptimizerModal()) {
        <app-route-optimizer
          [orders]="getSelectedOrdersForOptimization()"
          (cancel)="showOptimizerModal.set(false)"
          (confirmRoute)="createOptimizedRoute($event)">
        </app-route-optimizer>
      }

      <!-- ═══════════════════════════════════════════════════
           MODAL: MAPA (Google Maps)
           ═══════════════════════════════════════════════════ -->
      @if (showMapModal()) {
        <div class="fixed inset-0 z-[3000] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center animate-fade-in" (click)="closeMap()">
          <div class="bg-white w-full max-w-2xl rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col animate-scale-in shadow-2xl"
               style="height: 85vh; max-height: 85vh;" (click)="$event.stopPropagation()">

            <div class="px-5 py-3 border-b border-gray-100 flex items-center justify-between shrink-0">
              <div>
                <p class="font-black text-pink-900">🗺️ Seguimiento</p>
                <p class="text-xs text-gray-400">Ruta #{{ mapRoute()?.id }}</p>
              </div>
              <button class="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500" (click)="closeMap()">✕</button>
            </div>

            <div class="flex-1 relative bg-gray-100 min-h-0">
              <google-map height="100%" width="100%" [center]="mapCenter" [zoom]="mapZoom" [options]="mapOptions">
                <!-- Base marker -->
                <map-marker [position]="mapCenter" [options]="baseMarkerOpts"></map-marker>
                <!-- Delivery markers -->
                @for (d of mapDeliveries; track d.deliveryId) {
                  @if (d.latitude && d.longitude) {
                    <map-marker [position]="{ lat: d.latitude, lng: d.longitude }" [options]="getDeliveryMarkerOpts(d)"></map-marker>
                  }
                }
                
                <!-- Live Driver markers -->
                @for (entry of driverMarkers() | keyvalue; track entry.key) {
                  <map-marker [position]="entry.value" [options]="driverMarkerOptions"></map-marker>
                }

                @if (mapPolylinePath().length > 0) {
                  <map-polyline [path]="mapPolylinePath()" [options]="mapPolylineOptions"></map-polyline>
                }
              </google-map>

              @if (plottingMap()) {
                <div class="absolute top-3 left-1/2 -translate-x-1/2 bg-white px-4 py-2 rounded-full shadow-lg text-xs font-bold text-gray-500 flex items-center gap-2 z-10">
                  <div class="w-4 h-4 border-2 border-gray-200 border-t-pink-500 rounded-full animate-spin"></div> Trazando ruta...
                </div>
              }
            </div>

            <div class="px-5 py-3 bg-gray-900 text-white text-xs font-semibold flex items-center justify-center gap-2 shrink-0">
              📍 Ruta planificada · {{ mapDeliveries.length }} paradas
            </div>
          </div>
        </div>
      }

      <!-- ═══════════════════════════════════════════════════
           MODAL: CHAT DE SOPORTE ADMIN
           ═══════════════════════════════════════════════════ -->
      @if (showAdminChatModal() && currentChatDelivery()) {
        <div class="fixed inset-0 z-[4000] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center animate-fade-in" (click)="closeAdminChat()">
           <div class="bg-white w-full max-w-md sm:rounded-3xl rounded-t-3xl overflow-hidden flex flex-col shadow-2xl animate-scale-in" style="height: 75vh;" (click)="$event.stopPropagation()">
               <div class="p-4 bg-gradient-to-r from-pink-500 to-rose-500 relative flex items-center justify-center border-b border-pink-200">
                  <div class="absolute left-4">
                     <button class="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors" (click)="closeAdminChat()">✕</button>
                  </div>
                  <div class="text-center">
                     <h3 class="text-white font-black leading-none drop-shadow-sm font-display tracking-wide text-lg">Chat Soporte</h3>
                     <p class="text-pink-100 text-[10px] font-bold uppercase tracking-widest leading-tight">{{ currentChatClientName() }} 🎀</p>
                  </div>
               </div>
               
               <div id="admin-chat-box" class="flex-1 overflow-y-auto p-4 space-y-4 bg-pink-50/30 scroll-smooth">
                 @if (loadingChat()) {
                    <div class="h-full flex flex-col justify-center items-center">
                       <span class="w-10 h-10 rounded-full border-4 border-pink-200 border-t-pink-500 animate-spin"></span>
                    </div>
                 } @else if (adminChatMessages().length === 0) {
                    <div class="h-full flex flex-col justify-center items-center opacity-60">
                       <span class="text-5xl mb-3 animate-float">💬</span>
                       <p class="text-pink-800 font-bold text-center text-sm">Aún no hay mensajes.<br/>¡Escribe para comenzar! 💕</p>
                    </div>
                 }
                 @for (m of adminChatMessages(); track m.id) {
                    <div class="flex flex-col max-w-[85%]" [ngClass]="m.sender === 'Admin' ? 'self-end items-end' : 'self-start items-start'">
                       @if (m.sender !== 'Admin') {
                          <span class="text-[9px] font-black uppercase text-pink-400 ml-2 mb-1 tracking-widest drop-shadow-sm">
                             {{ m.sender === 'Client' ? 'Clienta 💁🏻‍♀️' : 'Repartidor 🚗' }}
                          </span>
                       }
                       <div class="p-3 shadow-sm border"
                            [ngClass]="m.sender === 'Admin' ? 
                               'bg-pink-500 text-white rounded-2xl rounded-tr-sm border-pink-400' : 
                               (m.sender === 'Client' ? 'bg-white text-pink-900 rounded-2xl rounded-tl-sm border-pink-200' : 'bg-blue-50 text-blue-900 rounded-2xl rounded-tl-sm border-blue-200')">
                          <p class="text-sm font-medium break-words whitespace-pre-wrap leading-relaxed">{{ m.text }}</p>
                       </div>
                       <span class="text-[9px] text-gray-400 mt-1.5 font-bold px-2">{{ m.timestamp | date:'h:mm a' }}</span>
                    </div>
                 }
               </div>

               <div class="p-3 bg-white border-t border-pink-100 shrink-0">
                  <div class="flex gap-2">
                     <input type="text" [(ngModel)]="newAdminChatMessage" (keyup.enter)="sendAdminChatMessage()"
                            class="flex-1 bg-pink-50 border-2 border-pink-100 rounded-full px-5 text-sm focus:outline-none focus:border-pink-300 focus:ring-4 focus:ring-pink-100 transition-all font-medium placeholder-pink-300"
                            placeholder="Mensaje... ✍🏻" />
                     <button (click)="sendAdminChatMessage()" [disabled]="!newAdminChatMessage.trim() || sendingAdminChat()"
                             class="w-12 h-12 shrink-0 bg-gradient-to-br from-pink-500 to-rose-500 text-white rounded-full flex justify-center items-center shadow-lg hover:shadow-pink-300 disabled:opacity-50 transition-all hover:scale-105 active:scale-95">
                        <span class="text-xl translate-y-[1px]">✨</span>
                     </button>
                  </div>
               </div>
           </div>
        </div>
      }

      <!-- ═══════════════════════════════════════════════════
           MODAL: CORTE / LIQUIDACIÓN (Ticket Style)
           ═══════════════════════════════════════════════════ -->
      @if (showCorteModal() && corteRoute()) {
        <div class="fixed inset-0 z-[3000] bg-black/50 backdrop-blur-sm flex items-center justify-center animate-fade-in" (click)="closeCorte()">
          <div class="w-[90%] max-w-[420px] rounded-2xl overflow-visible shadow-2xl animate-scale-in" (click)="$event.stopPropagation()"
               style="background:#fdfbf7;">

            <!-- Ticket Header -->
            <div class="bg-gradient-to-r from-pink-500 to-rose-500 text-white text-center px-6 pt-6 pb-5 rounded-t-2xl relative border-b border-dashed border-pink-200">
              <h3 class="text-xl font-black tracking-wide">💰 Liquidación de Chofer</h3>
              <p class="text-sm opacity-90 mt-1">Ruta #{{ corteRoute()!.id }}</p>
              
              <!-- Zigzag bottom -->
              <div class="absolute -bottom-[10px] left-0 right-0 h-[10px]"
                   style="background: linear-gradient(-45deg, #fdfbf7 5px, transparent 0), linear-gradient(45deg, #fdfbf7 5px, transparent 0); background-size: 10px 10px; background-repeat: repeat-x;"></div>
            </div>

            <!-- Ticket Body -->
            <div class="px-5 pt-8 pb-4 font-mono text-sm space-y-4">
              <!-- Cash -->
              <div class="flex justify-between">
                <span>Efectivo Cobrado 💵</span>
                <span class="font-bold text-emerald-600">{{ corteData().totalCash | currency:'MXN':'symbol-narrow':'1.2-2' }}</span>
              </div>
              <div class="flex justify-between text-xs text-gray-400">
                <span>Transferencias / Otros</span>
                <span>{{ corteData().totalTransfer | currency:'MXN':'symbol-narrow':'1.2-2' }}</span>
              </div>

              <div class="border-b border-dashed border-gray-300"></div>

              <!-- Expenses -->
              <div>
                <p class="text-xs text-gray-400 font-black uppercase tracking-widest mb-2">Gastos 📉</p>
                @if (corteRoute()!.expenses?.length) {
                  @for (exp of corteRoute()!.expenses!; track exp.id) {
                    <div class="flex justify-between mb-1 text-xs">
                      <span>{{ exp.expenseType }} {{ exp.notes ? '(' + exp.notes + ')' : '' }}</span>
                      <span class="font-bold text-red-500">-{{ exp.amount | currency:'MXN':'symbol-narrow':'1.2-2' }}</span>
                    </div>
                  }
                } @else {
                  <p class="text-xs text-gray-300 italic">Sin gastos registrados.</p>
                }
                <div class="flex justify-between mt-2 pt-2 border-t border-dashed border-gray-200 font-bold text-xs">
                  <span>Total Gastos</span>
                  <span class="text-red-500">-{{ corteData().totalExpenses | currency:'MXN':'symbol-narrow':'1.2-2' }}</span>
                </div>
              </div>

              <div class="border-b-2 border-dashed border-gray-400"></div>

              <!-- Total -->
              <div class="text-center pt-2">
                <p class="text-[10px] font-bold uppercase tracking-widest text-gray-400">Total a Entregar</p>
                <p class="text-4xl font-black text-pink-500 mt-1" style="font-family:'Outfit',sans-serif">
                  {{ corteData().totalToDeliver | currency:'MXN':'symbol-narrow':'1.2-2' }}
                </p>
              </div>
            </div>

            <!-- Ticket Footer -->
            <div class="flex gap-3 px-5 pb-5">
              <button class="flex-1 py-3 rounded-xl bg-gray-100 text-gray-500 font-bold text-sm" (click)="closeCorte()">Cancelar</button>
              <button class="flex-[2] py-3 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold text-sm shadow-lg shadow-pink-200 disabled:opacity-40 transition-all"
                      [disabled]="liquidating()" (click)="confirmLiquidate()">
                {{ liquidating() ? '⏳ Procesando...' : '✅ Confirmar' }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- ═══════════════════════════════════════════════════
           MODAL: PEDIDOS NO INCLUIDOS (Informativo post-creación)
           ═══════════════════════════════════════════════════ -->
      @if (skippedOrdersModal(); as modal) {
        <div class="fixed inset-0 z-[10000] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div class="bg-white w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl border border-amber-100 animate-scale-in relative overflow-hidden">
            <div class="absolute -top-24 -right-24 w-48 h-48 bg-amber-50 rounded-full blur-3xl opacity-50"></div>

            <div class="relative z-10">
              <div class="w-16 h-16 bg-amber-100 rounded-3xl flex items-center justify-center text-3xl mb-6 shadow-inner">
                ⚠️
              </div>

              <h3 class="text-xl font-black text-amber-900 mb-2">
                {{ modal.orders.length }} {{ modal.orders.length === 1 ? 'pedido no se incluyó' : 'pedidos no se incluyeron' }}
              </h3>
              <p class="text-sm text-gray-500 mb-6 leading-relaxed">
                La ruta se creó con los pedidos válidos. Estos quedaron fuera con su motivo específico:
              </p>

              <div class="max-h-60 overflow-y-auto mb-8 pr-2 space-y-2">
                @for (o of modal.orders; track o.id) {
                  <div class="flex items-center justify-between p-3 rounded-2xl bg-amber-50/50 border border-amber-100/50">
                    <div class="min-w-0 flex-1">
                      <p class="text-xs font-black text-amber-900 truncate">#{{ o.id }} · {{ o.name }}</p>
                      <p class="text-[10px] text-amber-500 font-bold uppercase tracking-wider">{{ o.reason }}</p>
                    </div>
                  </div>
                }
              </div>

              <button (click)="skippedOrdersModal.set(null)"
                      class="w-full py-4 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 text-white font-black text-sm shadow-lg shadow-pink-200 hover:shadow-xl active:scale-95 transition-all">
                Entendido ✨
              </button>
            </div>
          </div>
        </div>
      }

      <!-- ═══ LIGHTBOX DE EVIDENCIA ═══ -->
      @if (lightboxUrl()) {
        <div class="fixed inset-0 z-[9000] bg-black/90 flex items-center justify-center p-4 animate-fade-in"
             (click)="lightboxUrl.set(null)">
          <img [src]="lightboxUrl()!" alt="Evidencia de entrega"
               class="max-w-full max-h-full rounded-2xl shadow-2xl border-2 border-white/20 object-contain animate-scale-in" />
          <button class="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 text-white text-xl flex items-center justify-center hover:bg-white/20 transition-all"
                  (click)="lightboxUrl.set(null)">✕</button>
          <p class="absolute bottom-4 text-white/50 text-xs font-mono">Toca en cualquier lugar para cerrar</p>
        </div>
      }
    </div>
  `,
  styles: [`
    .animate-float { animation: float 6s ease-in-out infinite; }
    .animate-sparkle { animation: sparkle 4s ease-in-out infinite; }
    .animate-slide-down { animation: slideDown 0.5s ease-out forwards; }
    .animate-slide-up { animation: slideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    .animate-bounce-in { animation: bounceIn 0.8s cubic-bezier(0.68, -0.55, 0.265, 1.55) forwards; }
    .animate-scale-in { animation: scaleIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }
    .animate-fade-in { animation: fadeIn 0.3s ease-out forwards; }
    .animate-fade-in-down { animation: fadeInDown 0.4s ease-out both; }
    .animate-pulse-subtle { animation: pulseSubtle 2s ease-in-out infinite; }

    @keyframes fadeInDown {
      from { opacity: 0; transform: translateY(-10px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .stagger-item {
      opacity: 0;
      animation: slideInRight 0.4s ease-out forwards;
    }

    @keyframes slideInRight {
      from { opacity: 0; transform: translateX(20px); }
      to { opacity: 1; transform: translateX(0); }
    }

    @keyframes pulseSubtle {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.85; transform: scale(0.99); }
    }

    @keyframes float {
      0%, 100% { transform: translateY(0) rotate(0); }
      50% { transform: translateY(-20px) rotate(5deg); }
    }

    @keyframes sparkle {
      0%, 100% { opacity: 0.3; transform: scale(1) rotate(0); }
      50% { opacity: 0.8; transform: scale(1.2) rotate(180deg); }
    }

    @keyframes slideDown {
      from { opacity: 0; transform: translateY(-30px); }
      to { opacity: 1; transform: translateY(0); }
    }

    @keyframes slideUp {
      from { opacity: 0; transform: translateY(40px); }
      to { opacity: 1; transform: translateY(0); }
    }

    @keyframes bounceIn {
      0% { opacity: 0; transform: scale(0.3); }
      50% { opacity: 0.9; transform: scale(1.1); }
      80% { opacity: 1; transform: scale(0.89); }
      100% { opacity: 1; transform: scale(1); }
    }

    @keyframes scaleIn {
      from { opacity: 0; transform: scale(0.9) translateY(20px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }

    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    .shimmer {
      background: linear-gradient(90deg, #fce7f3 25%, #fbcfe8 50%, #fce7f3 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite linear;
    }
    @keyframes shimmer {
      from { background-position: 200% 0; }
      to { background-position: -200% 0; }
    }

    .orchestration-highlight {
      border-color: #ec4899 !important;
      background-color: rgba(236, 72, 153, 0.1) !important;
      box-shadow: 0 0 20px rgba(236, 72, 153, 0.3);
      transform: scale(1.02) translateX(10px);
    }
  `]
})
export class RoutesComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private optimizerPreference = inject(RouteOptimizerPreferenceService);
  private signalr = inject(SignalRService);
  private push = inject(PushNotificationService);
  private activatedRoute = inject(ActivatedRoute);
  router = inject(Router);
  private pendingTandaRouteSelection: { routeId: number; tandaId: string } | null = null;

  routes = signal<RouteDto[]>([]);
  useRoadOptimizer = this.optimizerPreference.useRoadOptimizer;
  loading = signal(true);
  scrollY = signal(0);
  latestEvent = signal<string>('');
  collapsedRadar = signal(true);

  // ─── FILTRO DE RUTAS ───
  routeStatusFilter = signal<string>('All');
  filteredRoutes = computed(() => {
    const f = this.routeStatusFilter();
    if (f === 'All') return this.routes();
    return this.routes().filter(r => r.status === f);
  });

  // ─── AUTO-REFRESH ───
  private refreshInterval: any = null;
  private counterInterval: any = null;
  private routesRequestSeq = 0;
  lastRefreshedAt = signal<Date>(new Date());
  refreshAgo = signal<string>('');

  // ─── LIGHTBOX DE FOTOS ───
  lightboxUrl = signal<string | null>(null);

  // ─── GOD MODE MAP STATE ───
  private godModeMapInitialized = false;
  private godModeMap: any = null;
  private godModeMarkers = new Map<string, any>(); // driverToken -> google.maps.Marker

  activeDriversCount = computed(() => {
    return this.routes().filter((r: RouteDto) => r.status === 'Active').length;
  });

  // Se crea al primer uso (solo dentro del modal del mapa) y se memoiza para mantener la referencia estable.
  // NO tocar `google` al construir el componente: el script de Maps carga con async defer y, si llega
  // después que esta página, `new google.maps.Point` lanza "google is not defined" y la página queda en blanco.
  private _driverMarkerOptions?: google.maps.MarkerOptions;
  get driverMarkerOptions(): google.maps.MarkerOptions {
    return this._driverMarkerOptions ??= {
      icon: {
        path: 'M29.395,0H17.636c-3.117,0-5.643,2.527-5.643,5.643v23.752c0,3.116,2.526,5.644,5.643,5.644h11.759' +
          'c3.116,0,5.644-2.527,5.644-5.644V5.643C35.039,2.527,32.511,0,29.395,0z M34.039,29.395c0,2.56-2.084,4.644-4.644,4.644' +
          'H17.636c-2.56,0-4.643-2.084-4.643-4.644V5.643c0-2.56,2.083-4.643,4.643-4.643h11.759c2.56,0,4.644,2.083,4.644,4.643V29.395z',
        fillColor: '#3b82f6', fillOpacity: 1, strokeColor: 'white', strokeWeight: 2, scale: 0.8, anchor: new google.maps.Point(25, 25)
      }
    };
  }

  // Live Tracking
  driverMarkers = signal<Map<string, { lat: number, lng: number }>>(new Map());

  // Create Route
  showCreateModal = signal(false);
  pendingOrders = signal<OrderSummaryDto[]>([]);
  selectedOrderIds = signal<Set<number>>(new Set());
  creating = signal(false);
  expandedRouteIds = signal<Set<number>>(new Set());
  skippedOrdersModal = signal<{ ids: (number | string)[], orders: { id: number | string, name: string, reason: string }[], isOptimized: boolean } | null>(null);

  // Inline Address Editing
  editingOrderId = signal<number | null>(null);
  tempAddress = '';
  isSavingAddress = signal(false);
  addrPreviewMap: google.maps.Map | null = null;
  addrPreviewMarker: google.maps.Marker | null = null;

  // AI Voice Selection
  isListeningVoice = signal(false);
  isProcessingVoice = signal(false);
  isOrchestrating = signal(false);
  orchestrationFeed = signal<string[]>([]);
  activeOrchestrationId = signal<number | null>(null);

  // Magic Address Picker
  showAddressPicker = signal(false);
  pickerOrder = signal<OrderSummaryDto | null>(null);
  showOptimizerModal = signal(false);

  // Search & Filtering
  searchQuery = signal('');
  filteredPendingOrders = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    if (!query) return this.pendingOrders();
    return this.pendingOrders().filter(o =>
      o.clientName.toLowerCase().includes(query) ||
      (o.id.toString() === query) ||
      (o.clientPhone && o.clientPhone.includes(query)) ||
      (o.consolidationOwners ?? []).some(owner => owner.ownerName.toLowerCase().includes(query))
    );
  });

  // Map Modal
  showMapModal = signal(false);
  mapRoute = signal<RouteDto | null>(null);
  mapDeliveries: RouteDeliveryDto[] = [];
  mapPolylinePath = signal<google.maps.LatLngLiteral[]>([]);
  plottingMap = signal(false);
  @ViewChild(GoogleMap) googleMap!: GoogleMap;

  mapCenter: google.maps.LatLngLiteral = { lat: GEO_CONFIG.defaultLat, lng: GEO_CONFIG.defaultLng };
  mapZoom = 13;
  mapOptions: google.maps.MapOptions = {
    disableDefaultUI: false,
    zoomControl: true,
    mapTypeControl: false,
    streetViewControl: false,
    gestureHandling: 'greedy',
    styles: [
      { "elementType": "geometry", "stylers": [{ "color": "#f5f5f5" }] },
      { "elementType": "labels.icon", "stylers": [{ "visibility": "off" }] },
      { "elementType": "labels.text.fill", "stylers": [{ "color": "#616161" }] },
      { "elementType": "labels.text.stroke", "stylers": [{ "color": "#f5f5f5" }] },
      { "featureType": "administrative.land_parcel", "elementType": "labels.text.fill", "stylers": [{ "color": "#bdbdbd" }] },
      { "featureType": "poi", "elementType": "geometry", "stylers": [{ "color": "#eeeeee" }] },
      { "featureType": "poi", "elementType": "labels.text.fill", "stylers": [{ "color": "#757575" }] },
      { "featureType": "poi.park", "elementType": "geometry", "stylers": [{ "color": "#e5e5e5" }] },
      { "featureType": "poi.park", "elementType": "labels.text.fill", "stylers": [{ "color": "#9e9e9e" }] },
      { "featureType": "road", "elementType": "geometry", "stylers": [{ "color": "#ffffff" }] },
      { "featureType": "road.arterial", "elementType": "labels.text.fill", "stylers": [{ "color": "#757575" }] },
      { "featureType": "road.highway", "elementType": "geometry", "stylers": [{ "color": "#dadada" }] },
      { "featureType": "road.highway", "elementType": "labels.text.fill", "stylers": [{ "color": "#616161" }] },
      { "featureType": "road.local", "elementType": "labels.text.fill", "stylers": [{ "color": "#9e9e9e" }] },
      { "featureType": "transit.line", "elementType": "geometry", "stylers": [{ "color": "#e5e5e5" }] },
      { "featureType": "transit.station", "elementType": "geometry", "stylers": [{ "color": "#eeeeee" }] },
      { "featureType": "water", "elementType": "geometry", "stylers": [{ "color": "#c9c9c9" }] },
      { "featureType": "water", "elementType": "labels.text.fill", "stylers": [{ "color": "#9e9e9e" }] }
    ]
  };
  baseMarkerOpts: google.maps.MarkerOptions = { title: 'Base' };
  mapPolylineOptions: google.maps.PolylineOptions = {
    strokeColor: '#ec4899',
    strokeWeight: 5,
    strokeOpacity: 0.75,
    clickable: false
  };

  // Corte Modal
  showCorteModal = signal(false);
  corteRoute = signal<RouteDto | null>(null);
  liquidating = signal(false);

  // Admin Chat Modal
  showAdminChatModal = signal(false);
  currentChatDelivery = signal<{ routeId: number, deliveryId: number } | null>(null);
  currentChatClientName = signal<string>('');
  adminChatMessages = signal<any[]>([]);
  newAdminChatMessage = '';
  sendingAdminChat = signal(false);
  loadingChat = signal(false);
  unreadChatsIds = signal<Set<number>>(new Set());

  // Route Briefing (C.A.M.I.)
  routeBriefing = signal<{ text: string, audioBase64?: string } | null>(null);
  loadingBriefing = signal<number | null>(null);

  // ═══ REDISEÑO: MENÚ "MÁS" / AGREGAR / NOTAS / QUITAR ═══
  moreMenuRouteId = signal<number | null>(null);

  addSheetRoute = signal<RouteDto | null>(null);
  addSheetTab = signal<'orders' | 'tandas'>('orders');
  addOnlyFailed = signal(false);
  routeInsertionStep = signal<'select' | 'position'>('select');
  addSearchQuery = signal('');
  addSelectedOrderIds = signal<Set<number>>(new Set());
  addSelectedTandaIds = signal<Set<string>>(new Set());
  addSelectionOrder = signal<RouteAddSelection[]>([]);
  selectedAfterDeliveryId = signal<number | null>(null);
  availableTandas = signal<AvailableTandaDto[]>([]);
  addingToRoute = signal(false);

  routeInsertionStops = computed<RouteInsertionStop[]>(() => {
    const route = this.addSheetRoute();
    if (!route) return [];

    const grouped = new Map<string, RouteDeliveryDto[]>();
    const ordered = [...route.deliveries].sort((first, second) =>
      first.sortOrder - second.sortOrder || first.deliveryId - second.deliveryId);

    for (const delivery of ordered) {
      const key = delivery.kind === 'Tanda'
        ? `tanda:${delivery.tandaParticipantId ?? delivery.deliveryId}`
        : delivery.consolidationId != null
          ? `bag:${delivery.consolidationId}`
          : `order:${delivery.orderId ?? delivery.deliveryId}`;
      const group = grouped.get(key) ?? [];
      group.push(delivery);
      grouped.set(key, group);
    }

    return [...grouped.entries()].map(([key, deliveries], index) => {
      const first = deliveries[0];
      const last = deliveries[deliveries.length - 1];
      const ownerNames = [...new Set(deliveries
        .map(delivery => delivery.consolidationOwnerName || delivery.clientName)
        .filter(name => name.trim().length > 0))];
      const clientName = first.consolidationId != null
        ? `Bolsa #${first.consolidationId} · ${ownerNames.join(' + ')}`
        : first.kind === 'Tanda'
          ? `${first.tandaName || 'Tanda'} · ${first.clientName}`
          : first.clientName;
      const address = (first.alternativeAddress || first.clientAddress || '').trim();
      const coordinates = deliveries.find(delivery => delivery.latitude != null && delivery.longitude != null);

      return {
        key,
        afterDeliveryId: last.deliveryId,
        stopNumber: index + 1,
        clientName,
        address: address || 'Dirección no registrada',
        latitude: coordinates?.latitude,
        longitude: coordinates?.longitude,
        deliveryCount: deliveries.length
      };
    });
  });

  routeInsertionMapStops = computed(() => this.routeInsertionStops().filter(
    (stop): stop is RouteInsertionStop & { latitude: number; longitude: number } =>
      typeof stop.latitude === 'number' && typeof stop.longitude === 'number'
  ));

  routeInsertionMapCenter = computed<google.maps.LatLngLiteral>(() => {
    const stops = this.routeInsertionMapStops();
    if (stops.length === 0) return { lat: GEO_CONFIG.defaultLat, lng: GEO_CONFIG.defaultLng };
    const lat = stops.reduce((sum, stop) => sum + stop.latitude, 0) / stops.length;
    const lng = stops.reduce((sum, stop) => sum + stop.longitude, 0) / stops.length;
    return { lat, lng };
  });

  routeInsertionMapZoom = computed(() => this.routeInsertionMapStops().length > 1 ? 12 : 14);

  selectedInsertionTarget = computed<RouteInsertionTarget | null>(() => {
    const selectedId = this.selectedAfterDeliveryId();
    if (selectedId === null) return null;
    if (selectedId === 0) {
      return {
        label: 'Insertar al inicio de la ruta',
        detail: 'La nueva selección será la primera parada.',
        buttonLabel: 'Insertar al inicio'
      };
    }

    const stops = this.routeInsertionStops();
    const stopIndex = stops.findIndex(stop => stop.afterDeliveryId === selectedId);
    const stop = stops[stopIndex];
    if (!stop) return null;
    const nextStop = stops[stopIndex + 1];
    const detail = nextStop
      ? `Quedará después de ${stop.clientName} y antes de ${nextStop.clientName}.`
      : `Quedará al final, después de ${stop.clientName}.`;
    return { label: `Insertar después de ${stop.clientName}`, detail, buttonLabel: 'Insertar aquí' };
  });

  isFailedRetryOrder(order: OrderSummaryDto): boolean {
    return (order.failedAttemptsCount ?? 0) > 0 || order.status === 'NotDelivered';
  }

  private addableOrdersForRoute = computed(() => {
    const route = this.addSheetRoute();
    const existingOrderIds = new Set(
      (route?.deliveries ?? [])
        .map(d => d.orderId)
        .filter((id): id is number => id != null)
    );
    return this.pendingOrders().filter(o => {
      if (o.consolidationMemberOrderIds?.length) {
        return !o.consolidationMemberOrderIds.some(memberId => existingOrderIds.has(memberId));
      }
      return !existingOrderIds.has(o.id);
    });
  });

  totalAddableOrdersCount = computed(() => this.addableOrdersForRoute().length);
  failedAddableOrdersCount = computed(() => this.addableOrdersForRoute().filter(o => this.isFailedRetryOrder(o)).length);

  filteredAddableOrders = computed(() => {
    const q = this.addSearchQuery().toLowerCase().trim();
    const onlyFailed = this.addOnlyFailed();
    let list = this.addableOrdersForRoute();
    if (onlyFailed) list = list.filter(o => this.isFailedRetryOrder(o));
    if (!q) return list;
    return list.filter(o =>
      o.clientName.toLowerCase().includes(q) ||
      (o.alternativeAddress || o.clientAddress || '').toLowerCase().includes(q) ||
      (o.lastFailureReason || o.failureReason || '').toLowerCase().includes(q) ||
      String(o.id).includes(q) ||
      (o.consolidationOwners ?? []).some(owner => owner.ownerName.toLowerCase().includes(q)));
  });

  filteredAddableTandas = computed(() => {
    const q = this.addSearchQuery().toLowerCase().trim();
    const list = this.availableTandas();
    if (!q) return list;
    return list.filter(t =>
      t.clientName.toLowerCase().includes(q) ||
      t.tandaName.toLowerCase().includes(q) ||
      (t.clientAddress || '').toLowerCase().includes(q));
  });

  addSelectionCount = computed(() => this.addSelectedOrderIds().size + this.addSelectedTandaIds().size);
  routeAddSelectionSummary = computed(() => this.addSelectionOrder().map(selection => {
    if (selection.kind === 'order') {
      const order = this.pendingOrders().find(candidate => candidate.id === Number(selection.id));
      if (!order) return `Pedido #${selection.id}`;
      return order.orderConsolidationId != null
        ? `Bolsa #${order.orderConsolidationId} · ${order.clientName}`
        : `${order.clientName} · #${order.id}`;
    }

    const tanda = this.availableTandas().find(candidate => candidate.tandaParticipantId === selection.id);
    return tanda ? `${tanda.clientName} · ${tanda.tandaName}` : 'Tanda seleccionada';
  }).join(' · '));

  routeAddSelectedOwners = computed<RouteAddOwnerTotal[]>(() => {
    const selectedIds = this.addSelectedOrderIds();
    const totals = new Map<number, RouteAddOwnerTotal>();
    for (const order of this.pendingOrders().filter(candidate => selectedIds.has(candidate.id))) {
      for (const owner of order.consolidationOwners ?? []) {
        const total = totals.get(owner.ownerClientId) ?? {
          ownerClientId: owner.ownerClientId,
          ownerName: owner.ownerName,
          total: 0,
          balanceDue: 0
        };
        total.total += owner.total;
        total.balanceDue += owner.balanceDue;
        totals.set(owner.ownerClientId, total);
      }
    }
    return [...totals.values()];
  });

  addSelectionTotal = computed(() => {
    const ids = this.addSelectedOrderIds();
    return this.pendingOrders().filter(o => ids.has(o.id)).reduce((sum, o) => sum + o.total, 0);
  });

  noteSheet = signal<{ routeId: number; deliveryId: number; clientName: string; existing: string | null } | null>(null);
  noteDraft = signal('');
  savingNote = signal(false);
  readonly quickNotes = ['💵 Cobrar saldo pendiente', '📞 Llamar al llegar', '🏠 Dejar con la vecina', '⏰ Entregar después de las 5'];

  removeConfirm = signal<{ route: RouteDto; delivery: RouteDeliveryDto } | null>(null);
  removingDelivery = signal(false);
  private briefingAudio = new Audio();

  // Geocode Cache
  private geocodeCache = new Map<string, { lat: number; lng: number } | null>();

  @HostListener('window:scroll')
  onScroll() { this.scrollY.set(window.scrollY); }

  @HostListener('document:click')
  onDocumentClick() { if (this.moreMenuRouteId() !== null) this.moreMenuRouteId.set(null); }

  ngOnInit(): void {
    const routeId = Number(this.activatedRoute.snapshot.queryParamMap.get('routeId'));
    const tandaId = this.activatedRoute.snapshot.queryParamMap.get('addTandaId');
    if (Number.isInteger(routeId) && routeId > 0 && tandaId) {
      this.pendingTandaRouteSelection = { routeId, tandaId };
      void this.router.navigate([], {
        relativeTo: this.activatedRoute,
        queryParams: { routeId: null, addTandaId: null },
        queryParamsHandling: 'merge',
        replaceUrl: true
      });
    }
    this.loadRoutes();
    this.initSignalR();
    this.initPush();
    this.startAutoRefresh();
  }

  ngOnDestroy(): void {
    if (this.refreshInterval) clearInterval(this.refreshInterval);
    if (this.counterInterval) clearInterval(this.counterInterval);
  }

  private startAutoRefresh(): void {
    // Refresca cada 45s solo si hay rutas activas, en silencio (sin esqueletos ni perder el scroll)
    this.refreshInterval = setInterval(() => {
      if (this.routes().some(r => r.status === 'Active')) {
        this.loadRoutes(true);
      }
    }, 45_000);

    // Contador visual "hace X seg/min"
    this.counterInterval = setInterval(() => {
      const diff = Math.floor((Date.now() - this.lastRefreshedAt().getTime()) / 1000);
      if (diff < 60) {
        this.refreshAgo.set(`hace ${diff}s`);
      } else {
        this.refreshAgo.set(`hace ${Math.floor(diff / 60)}min`);
      }
    }, 5_000);
  }

  // ─── ZONE-BASED VOICE COMMAND ───
  // Colonias de Nuevo Laredo por zona. Editar según las zonas reales del negocio.
  private readonly ZONES: Record<string, string[]> = {

    // ─────────────────────────────────────────────────────────────────
    // PONIENTE — Al oeste del Blvd. Josefa Ortiz de Domínguez
    // Zona de crecimiento urbano moderno, fraccionamientos nuevos,
    // industria y colonias populares del suroeste.
    // ─────────────────────────────────────────────────────────────────
    poniente: [
      'el campanario', 'campanario',
      'los toboganes', 'toboganes',
      'los fresnos', 'ciruelos',
      'francisco villa', 'villa gonzalez', 'francisco villa gonzalez',
      '1ro de mayo', '1° de mayo', 'primero de mayo',
      'blanca navidad',
      // Las Torres / Blvd. Las Torres
      'las torres', 'torres',
      'longoria', 'hacienda longoria', 'hacienda j. longoria', 'hacienda j longoria',
      'los virreyes', 'virreyes', 'fracc los virreyes',
      'altavista',
      'c.n.o.p', 'c.n.o.p.',
      'buenavista', 'buena vista',
      'nueva era',
      'unión del recuerdo', 'union del recuerdo',
      'los álamos', 'los alamos',
      'las torres',
      'la fe',
      // Colonias clásicas poniente
      'azteca',
      'del maestro',
      'los pinos', 'pinos',
      'morelos',
      'moctezuma',
      'popular',
      'bugambilias',
      'campestre',
      'bellavista', 'bella vista',
      'primavera',
      'pedregal',

      // Voluntad y Trabajo / Arturo Cortez
      'voluntad y trabajo', 'voluntad',
      'arturo cortez villada', 'arturo cortes villada',
      'nuevo amanecer', 'amanecer',

      // Cuauhtémoc y Satélite
      'cuauhtémoc', 'cuauhtemoc',
      'satélite', 'satelite',
      'ampliación cuauhtémoc', 'ampliacion cuauhtemoc',

      // Zona industrial / FINSA
      'industrial', 'ciudad industrial', 'cd industrial',
      'finsa',
      'central de carga',
      'santiago m beldén', 'santiago m. belden', 'santiago belden',
      'vicente mendoza',

      // Jardines
      'jardines del sur', 'jardines',
      'jardín juvencia', 'jardin juvencia',

      // Miguel Alemán
      'miguel alemán', 'miguel aleman',

      // Lomas (poniente)
      'lomas del popo',
      'lomas del pte', 'lomas del poniente',
      'lomas del rey',
      'lomas del río', 'lomas del rio',
      'lomas del rosario',
      'fracc las lomas', 'las lomas',

      // Solidaridad / Maclovio / Daniel Hernández
      'solidaridad', 'solidaridad 1', 'solidaridad 2',
      'maclovio herrera', 'maclovio',
      'daniel hernández isais', 'daniel hernandez isais',
      'lic. daniel hernández', 'lic daniel hernandez',

      // Las Alazanas (poniente, no confundir con arroyo Las Alazanas al oriente)
      'fovissste las alazanas', 'las alazanas', 'alazanas',
      'fracc las alazanas',

      // Colosio / Américo Villarreal
      'luis donaldo colosio', 'colosio',
      'américo villarreal guerra', 'americo villarreal',
      'unidad nacional',
      '20 de noviembre',

      // Fraccionamientos nuevos poniente (sureste/suroeste Blvd. Colosio)
      'las cumbres', 'cumbres',
      'guerreros del sol',
      'los arcos', 'arcos',
      'pavorreales',
      'villas de san francisco',
      'villas del progreso',
      'villas de la fe',
      'nueva españa', 'nueva espana',
      'colinas del sur',
      'los presidentes', 'presidentes',
      'valles del paraíso', 'valles del paraiso',
      'villas de san miguel',
      'villas del sol',
      'vista hermosa',

      // Otros poniente
      'la joya',
      'sistema merlín', 'sistema merlin',
      'colorines', 'los colorines',
      'el caracol', 'caracol',
      'peña benavides', 'pena benavides',
      'san andrés', 'san andres',
      'los garza',
      'granjas treviño', 'granjas trevino',
      'granjas económicas', 'granjas economicas',
      'ampl granjas', 'ampliación granjas', 'ampliacion granjas',
      'alianza para la producción', 'alianza para la produccion',
      'loma bonita',
      'el capulin', 'capulín',
      'los encinos', 'encinos',
      'claudette',
      'ayuntamiento 77',
    ],

    // ─────────────────────────────────────────────────────────────────
    // ORIENTE — Al este del Blvd. Josefa Ortiz de Domínguez
    // Centro histórico, colonias junto al Río Bravo, zona norte
    // y colonias tradicionales de la ciudad.
    // ─────────────────────────────────────────────────────────────────
    oriente: [
      // Centro
      'centro', 'nuevo laredo centro',
      'postal',

      // Colonias históricas oriente
      'independencia',
      'victoria', 'la victoria',
      'guerrero',
      'obrera',
      'hidalgo',
      'mirador',              // ← divisoria, se clasifica como oriente
      'zaragoza',
      'ojo caliente',
      'matamoros',
      'mier y terán', 'mier y teran',
      'madero',
      'reforma', 'reforma urbana',

      // Zona norte (junto al Río Bravo)
      'viveros', 'viveros ii',
      'ribera de bravo', 'ribera del bravo', 'ribera',
      'río bravo', 'rio bravo',
      'el remolino', 'remolino',
      'el caporal', 'caporal',
      'el nogal', 'nogal',
      'buenos aires',
      'bertha de avellano', 'bertha del avellano',

      // Jardín / Doctores / Niños Héroes
      'jardín', 'jardin',
      'doctores',
      'niños héroes', 'niños heroes', 'ninos heroes',
      'apolo',

      // Benito Juárez
      'benito juárez', 'benito juarez',
      'benito juarez fovissste',
      'juárez', 'juarez',

      // Del Valle / Longoria / Virreyes
      'del valle',
      'moderna',
      'balcones',
      'tamaulipas',

      // Ferrocarrilera / Patios
      'ferrocarrilera', 'ferrocarrilera i', 'ferrocarrilera ii',
      'ferrocarril',
      'patios del ffcc', 'patios ffcc',
      'electricistas suterm', 'suterm ii',

      // Anáhuac
      'anáhuac', 'anahuac',
      'anáhuac sur', 'anahuac sur',
      // Lázaro Cárdenas / Alianza
      'lázaro cárdenas', 'lazaro cardenas',
      'alianza',

      // Roma / Naciones / Concordia
      'roma', 'roma ii',
      'naciones unidas',
      'concordia', 'ampl concordia', 'ampliación concordia', 'ampliacion concordia',
      'la concordia', 'ejido la concordia',
      'villas de la concordia',
      'constitucional', 'constitucionalista',

      // Otros oriente
      'lucio blanco',
      'emiliano zapata',
      'san rafael',
      'san josé', 'san jose',
      'herreras',
      'burócratas', 'burocrata',
      'la paz',
      'rosita',
      'palacios',
      'militar', 'cuartel militar',
      'junta federal', 'junta federal de mejoras',
      'enrique cárdenas', 'enrique cardenas gonzalez',
      'fracc america', 'america', 'america 11',
    ],
  };

  detectZoneFromCommand(command: string): string | null {
    const lower = command.toLowerCase();
    if (lower.includes('poniente') || lower.includes('oeste') || lower.includes('occidente')) return 'poniente';
    if (lower.includes('oriente') || lower.includes('este') || lower.includes('centro')) return 'oriente';
    return null;
  }

  filterOrdersByZone(orders: OrderSummaryDto[], zone: string): OrderSummaryDto[] {
    const keywords = this.ZONES[zone] || [];
    return orders.filter(o => {
      const addr = ((o.clientAddress || '') + ' ' + (o.alternativeAddress || '')).toLowerCase();
      return keywords.some(kw => addr.includes(kw));
    });
  }

  loadRouteBriefing(routeId: number): void {
    if (this.loadingBriefing() === routeId) return;
    this.loadingBriefing.set(routeId);
    this.routeBriefing.set(null);
    this.api.getRouteBriefing(routeId).subscribe({
      next: (res) => {
        this.routeBriefing.set(res);
        this.loadingBriefing.set(null);
        if (res.audioBase64) {
          this.briefingAudio.src = `data:audio/mp3;base64,${res.audioBase64}`;
          this.briefingAudio.play().catch(() => { });
        }
      },
      error: () => { this.loadingBriefing.set(null); }
    });
  }

  private initPush(): void {
    this.push.requestPermission().then(granted => {
      if (granted) this.push.subscribeToNotifications('admin');
    });
  }

  private initSignalR(): void {
    this.signalr.connect().then(() => {
      this.signalr.joinAdminGroup();
    });

    this.signalr.locationUpdate$.subscribe((upd: { driverToken?: string, latitude: number, longitude: number }) => {
      if (upd.driverToken) {
        this.driverMarkers.update(map => {
          const next = new Map(map);
          next.set(upd.driverToken!, { lat: upd.latitude, lng: upd.longitude });
          return next;
        });
        this.updateGodModeDriver(upd.driverToken, upd.latitude, upd.longitude);
      }
    });

    this.signalr.deliveryUpdate$.subscribe((data: any) => {
      const time = new Date().toLocaleTimeString('es-MX', { hour12: false });
      if (data && data.status === 'Delivered') {
        this.playSuccessChime();
        this.latestEvent.set(`[${time}] Entrega exitosa. Chofer marcó pedido como Entregado ✅`);
      } else if (data && data.status === 'NotDelivered') {
        this.latestEvent.set(`[${time}] ALERTA: Entrega fallida reportada por el chofer ❌`);
      } else if (data && data.amountReceived !== undefined) {
        this.playCashSound();
        this.latestEvent.set(`[${time}] PAGO RECIBIDO: $${data.amountReceived} ingresado 💵`);
      } else {
        this.latestEvent.set(`[${time}] Actualización de ruta detectada 🔄`);
      }
      this.loadRoutes(true);
    });

    this.signalr.expenseAdded$.subscribe((data: any) => {
      const time = new Date().toLocaleTimeString('es-MX', { hour12: false });
      this.latestEvent.set(`[${time}] GASTO REGISTRADO: $${data.amount} (${data.type}) 💸`);
      this.loadRoutes(true);
    });

    this.signalr.clientChatUpdate$.subscribe((msg: any) => {
       // Mensaje nuevo en general de algun chat client/driver/admin
       if (this.currentChatDelivery() && msg.deliveryId === this.currentChatDelivery()?.deliveryId) {
          this.adminChatMessages.update(msgs => {
             if (msgs.find(m => m.id === msg.id)) return msgs;
             return [...msgs, msg];
          });
          this.scrollToBottomChat();
       } else {
          // Si no está abierto este chat, notificar visualmente (punto rojo) y toast
          if (msg.sender !== 'Admin') {
             this.unreadChatsIds.update(set => {
                const next = new Set(set);
                next.add(msg.deliveryId);
                return next;
             });
             this.toast.info(`💬 Nuevo mensaje de ruta en la entrega #${msg.deliveryId}`);
             this.playCashSound(); // Using cash sound for simplicity for now
          }
       }
    });

    this.signalr.adminChatUpdate$.subscribe((msg: any) => {
       // Tambien puede venir por adminChatUpdate
       if (this.currentChatDelivery() && msg.deliveryId === this.currentChatDelivery()?.deliveryId) {
          this.adminChatMessages.update(msgs => {
             if (msgs.find(m => m.id === msg.id)) return msgs;
             return [...msgs, msg];
          });
          this.scrollToBottomChat();
       } else {
          if (msg.sender !== 'Admin') {
             this.unreadChatsIds.update(set => {
                const next = new Set(set);
                next.add(msg.deliveryId);
                return next;
             });
             this.toast.info(`💬 Nuevo mensaje en la ruta #${msg.deliveryRouteId}`);
          }
       }
    });
  }

  // ─── ADMIN CHAT METHODS ───
  openAdminChat(routeId: number, deliveryId: number, clientName: string) {
     this.currentChatDelivery.set({ routeId, deliveryId });
     this.currentChatClientName.set(clientName);
     this.showAdminChatModal.set(true);
     // Limpiar marca de no leido
     this.unreadChatsIds.update(set => {
        const next = new Set(set);
        next.delete(deliveryId);
        return next;
     });
     this.loadAdminChat(routeId, deliveryId);
  }

  closeAdminChat() {
     this.showAdminChatModal.set(false);
     this.currentChatDelivery.set(null);
     this.adminChatMessages.set([]);
  }

  loadAdminChat(routeId: number, deliveryId: number) {
     this.loadingChat.set(true);
     this.api.getDeliveryChat(routeId, deliveryId).subscribe({
        next: (msgs) => {
           this.adminChatMessages.set(msgs);
           this.loadingChat.set(false);
           this.scrollToBottomChat();
        },
        error: () => {
           this.loadingChat.set(false);
           this.toast.error('Error al cargar chat.');
        }
     });
  }

  sendAdminChatMessage() {
     const req = this.currentChatDelivery();
     if (!req || !this.newAdminChatMessage.trim() || this.sendingAdminChat()) return;
     this.sendingAdminChat.set(true);
     this.api.sendAdminDeliveryMessage(req.routeId, req.deliveryId, this.newAdminChatMessage).subscribe({
        next: (msg) => {
           this.adminChatMessages.update(msgs => {
              if (msgs.find(m => m.id === msg.id)) return msgs;
              return [...msgs, msg];
           });
           this.newAdminChatMessage = '';
           this.sendingAdminChat.set(false);
           this.scrollToBottomChat();
        },
        error: () => {
           this.sendingAdminChat.set(false);
           this.toast.error('Error al enviar el mensaje.');
        }
     });
  }

  scrollToBottomChat() {
     setTimeout(() => {
        const box = document.getElementById('admin-chat-box');
        if (box) {
           box.scrollTop = box.scrollHeight;
        }
     }, 100);
  }

  toggleRouteExpand(id: number): void {
    this.expandedRouteIds.update(set => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  // ─── INLINE ADDRESS EDITING ───
  startEditAddress(order: any): void {
    this.editingOrderId.set(order.id);
    this.tempAddress = order.alternativeAddress || order.clientAddress || '';

    setTimeout(() => {
      const input = document.getElementById(`addr-input-${order.id}`) as HTMLInputElement;
      const mapContainer = document.getElementById(`addr-map-${order.id}`) as HTMLElement;

      if (!input || !mapContainer || typeof google === 'undefined') return;

      this.addrPreviewMap = new google.maps.Map(mapContainer, {
        center: { lat: GEO_CONFIG.defaultLat, lng: GEO_CONFIG.defaultLng },
        zoom: 14,
        disableDefaultUI: true,
        zoomControl: true,
        gestureHandling: 'greedy'
      });

      this.addrPreviewMarker = new google.maps.Marker({
        map: this.addrPreviewMap,
        draggable: true,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 10,
          fillColor: '#ec4899', 
          fillOpacity: 1,
          strokeWeight: 2,
          strokeColor: '#ffffff'
        }
      });

      if (this.tempAddress) {
        const geocoder = new google.maps.Geocoder();
        geocoder.geocode({ address: this.tempAddress + `, ${GEO_CONFIG.city}, ${GEO_CONFIG.state}` }, (results, status) => {
          if (status === 'OK' && results && results[0]) {
            const loc = results[0].geometry.location;
            this.addrPreviewMap?.setCenter(loc);
            this.addrPreviewMap?.setZoom(16);
            this.addrPreviewMarker?.setPosition(loc);
          }
        });
      }

      const autocomplete = new google.maps.places.Autocomplete(input, {
        componentRestrictions: { country: 'mx' },
        fields: ['formatted_address', 'geometry', 'name'],
        types: ['address']
      });

      autocomplete.addListener('place_changed', () => {
        const place = autocomplete.getPlace();
        if (place.formatted_address) {
          this.tempAddress = place.formatted_address;
        } else if (place.name) {
          this.tempAddress = place.name;
        }

        if (place.geometry && place.geometry.location) {
          this.addrPreviewMap?.panTo(place.geometry.location);
          this.addrPreviewMap?.setZoom(17);
          this.addrPreviewMarker?.setPosition(place.geometry.location);
        }
      });

      const geocoder = new google.maps.Geocoder();
      this.addrPreviewMap.addListener('click', (event: google.maps.MapMouseEvent) => {
        if (!event.latLng) return;
        this.addrPreviewMarker?.setPosition(event.latLng);
        this.addrPreviewMap?.panTo(event.latLng);
        geocoder.geocode({ location: event.latLng }, (results, status) => {
          if (status === 'OK' && results && results[0]) {
            this.tempAddress = results[0].formatted_address;
            input.value = this.tempAddress;
            input.dispatchEvent(new Event('input'));
          }
        });
      });

      this.addrPreviewMarker.addListener('dragend', (event: google.maps.MapMouseEvent) => {
        if (!event.latLng) return;
        geocoder.geocode({ location: event.latLng }, (results, status) => {
          if (status === 'OK' && results && results[0]) {
            this.tempAddress = results[0].formatted_address;
            input.value = this.tempAddress;
            input.dispatchEvent(new Event('input'));
          }
        });
      });
    }, 150);
  }

  cancelEditAddress(): void {
    this.editingOrderId.set(null);
    this.tempAddress = '';
    this.addrPreviewMap = null;
    this.addrPreviewMarker = null;
  }

  saveAddress(order: any): void {
    if (!this.tempAddress.trim() || !order.clientId) return;
    this.isSavingAddress.set(true);
    this.api.updateClient(order.clientId, {
      name: order.clientName,
      address: this.tempAddress,
      tag: order.tags?.[0] || 'None',
      type: order.type || 'Nueva'
    }).subscribe({
      next: () => {
        this.toast.success('Dirección actualizada ✨');
        order.clientAddress = this.tempAddress;
        this.editingOrderId.set(null);
        this.isSavingAddress.set(false);
        this.pendingOrders.update(list => list.map(o => o.id === order.id ? { ...o, clientAddress: this.tempAddress } : o));
      },
      error: () => {
        this.toast.error('Error al actualizar dirección');
        this.isSavingAddress.set(false);
      }
    });
  }

  // ─── MAGIC ADDRESS PICKER ───
  openMagicPicker(order: OrderSummaryDto): void {
    this.pickerOrder.set(order);
    this.showAddressPicker.set(true);
  }

  closeAddressPicker(): void {
    this.showAddressPicker.set(false);
    this.pickerOrder.set(null);
  }

  onAddressPickerConfirm(res: { address: string; lat: number; lng: number; deliveryInstructions: string }): void {
    const order = this.pickerOrder();
    if (!order?.clientId || this.isSavingAddress()) return;
    this.isSavingAddress.set(true);
    this.api.setClientCoordinates(
      order.clientId,
      res.lat,
      res.lng,
      res.address,
      res.deliveryInstructions
    ).subscribe({
      next: () => {
        this.toast.success('Ubicación guardada con magia ✨');
        this.isSavingAddress.set(false);
        this.pendingOrders.update(list => list.map(o => o.id === order.id ? {
          ...o,
          clientAddress: res.address,
          clientLatitude: res.lat,
          clientLongitude: res.lng,
          deliveryInstructions: res.deliveryInstructions
        } : o));
        this.closeAddressPicker();
      },
      error: () => {
        this.toast.error('Error al guardar ubicación');
        this.isSavingAddress.set(false);
      }
    });
  }

  async optimizeRoute(routeId: number): Promise<void> {
    this.toast.info(this.useRoadOptimizer()
      ? 'Optimizando por calles... 🧩'
      : 'Optimizando con el motor local... 🧩');
    const pos = await this.getCurrentLocation();
    
    this.api.optimizeRoute(routeId, pos?.lat, pos?.lng, this.useRoadOptimizer()).subscribe({
      next: (result) => {
        if (result.optimizerSource === 'haversine-fallback') {
          this.toast.info(result.message || 'ORS no respondió; se usó el motor local.');
        } else {
          this.toast.success('Ruta optimizada con éxito 🚀');
        }
        this.loadRoutes();
      },
      error: () => this.toast.error('Error al optimizar')
    });
  }

  toggleRoadOptimizerPreference(): void {
    const enabled = !this.useRoadOptimizer();
    this.optimizerPreference.setUseRoadOptimizer(enabled);
    this.toast.info(enabled
      ? 'Las próximas rutas intentarán optimizarse por calles.'
      : 'Las próximas rutas usarán el motor local de respaldo.');
  }

  // ═══ COMPUTED HELPERS ═══
  ordersWithAddress = computed(() => this.pendingOrders().filter(o => !!o.clientAddress && o.clientAddress.length > 5).length);
  ordersWithoutAddress = computed(() => this.pendingOrders().length - this.ordersWithAddress());

  routesByStatus(status: string): number {
    return this.routes().filter(r => r.status === status).length;
  }

  getRouteTotal(route: RouteDto): number {
    return route.deliveries?.reduce((sum, d) => sum + d.total, 0) || 0;
  }

  getDelivered(r: RouteDto): number {
    return r.deliveries.filter(d => d.status === 'Delivered').length;
  }

  getOrderCount(r: RouteDto): number {
    return r.deliveries.filter(d => d.kind !== 'Tanda').length;
  }

  getPhysicalStopNumber(route: RouteDto, target: RouteDeliveryDto): number {
    const orderedDeliveries = [...route.deliveries].sort((first, second) => first.sortOrder - second.sortOrder);
    const seenStops = new Set<string>();
    let stopNumber = 0;
    for (const delivery of orderedDeliveries) {
      const key = delivery.kind === 'Tanda'
        ? `tanda:${delivery.tandaParticipantId ?? delivery.deliveryId}`
        : delivery.consolidationId != null
          ? `bag:${delivery.consolidationId}`
          : `order:${delivery.orderId ?? delivery.deliveryId}`;
      if (seenStops.has(key)) {
        if (delivery.deliveryId === target.deliveryId) return stopNumber;
        continue;
      }
      seenStops.add(key);
      stopNumber++;
      if (delivery.deliveryId === target.deliveryId) return stopNumber;
    }
    return target.sortOrder;
  }

  getTandaCount(r: RouteDto): number {
    return r.deliveries.filter(d => d.kind === 'Tanda').length;
  }

  getProgress(r: RouteDto): number {
    return r.deliveries.length ? (this.getDelivered(r) / r.deliveries.length) * 100 : 0;
  }

  getFailedDeliveries(r: RouteDto): RouteDeliveryDto[] {
    return r.deliveries.filter(d => d.status === 'NotDelivered');
  }

  getStatusLabel(s: string): string {
    const m: Record<string, string> = { 'Pending': '⏳ Pendiente', 'Active': '🚀 En camino', 'Completed': '✅ Finalizada', 'Canceled': '🚫 Cancelada' };
    return m[s] || s;
  }

  getStatusClasses(s: string): string {
    const m: Record<string, string> = {
      'Pending': 'bg-amber-50 text-amber-700 border border-amber-200',
      'Active': 'bg-blue-50 text-blue-700 border border-blue-200',
      'Completed': 'bg-emerald-50 text-emerald-700 border border-emerald-200',
      'Canceled': 'bg-red-50 text-red-700 border border-red-200'
    };
    return m[s] || 'bg-gray-50 text-gray-700';
  }

  // ─── DATA LOADING ───
  /**
   * Carga las rutas. Con `silent = true` (refrescos automáticos: timer y eventos SignalR) NO activa
   * `loading`, así que la lista no se reemplaza por esqueletos: se conservan el scroll, las tarjetas
   * abiertas y el mapa del radar. Tampoco recarga los pedidos pendientes (openAddSheet ya lo hace) ni
   * muestra toast si falla. El botón «Actualizar» y las acciones del admin siguen usando la carga normal.
   */
  loadRoutes(silent = false): void {
    // Si hay varias cargas en vuelo (ráfaga de eventos SignalR), solo vale la más reciente
    const requestId = ++this.routesRequestSeq;
    if (!silent) this.loading.set(true);
    this.api.getRoutes().subscribe({
      next: (r) => {
        if (requestId !== this.routesRequestSeq) return;
        r.sort((a, b) => b.id - a.id);
        this.routes.set(r);
        this.loading.set(false);
        this.lastRefreshedAt.set(new Date());
        this.refreshAgo.set('ahora');
        this.openPendingTandaRouteSelection(r);
        // Phase 38: Initialize God Mode Map after DOM is rendered
        if (r.length > 0) {
          setTimeout(() => this.initGodModeMap(), 300);
        }
      },
      error: () => {
        if (requestId !== this.routesRequestSeq) return;
        this.loading.set(false);
        if (!silent) this.toast.error('Error al cargar rutas');
      }
    });
    if (!silent) this.loadPendingOrders(); // Also load pending orders for quick-add feature
  }

  loadPendingOrders(): void {
    this.api.getOrders().subscribe({
      next: (orders) => {
        this.api.getOrderConsolidations().subscribe({
          next: consolidations => this.pendingOrders.set(this.buildPendingRouteRows(orders, consolidations)),
          error: () => this.pendingOrders.set(orders
            .filter(order => order.status !== 'Canceled' && order.status !== 'Delivered'
              && order.orderType !== 'PickUp' && (!order.deliveryRouteId || order.status === 'NotDelivered'))
            .sort((first, second) => (first.clientAddress ? 0 : 1) - (second.clientAddress ? 0 : 1)))
        });
      }
    });
  }

  private buildPendingRouteRows(
    orders: OrderSummaryDto[],
    consolidations: OrderConsolidationDto[]
  ): OrderSummaryDto[] {
    const eligible = (order: OrderSummaryDto): boolean => order.status !== 'Canceled'
      && order.status !== 'Delivered'
      && order.orderType !== 'PickUp'
      && (!order.deliveryRouteId || order.status === 'NotDelivered');
    const groupedOrderIds = new Set<number>();
    const bagRows: OrderSummaryDto[] = [];

    for (const consolidation of consolidations) {
      const members = consolidation.orders.map(member => member.order);
      if (members.length !== consolidation.orders.length || members.some(order => !eligible(order))) continue;

      const primary = members.find(order => order.id === consolidation.primaryOrderId);
      if (!primary) continue;
      const owners = this.summarizeConsolidationOwners(consolidation);
      for (const member of members) groupedOrderIds.add(member.id);
      bagRows.push({
        ...primary,
        clientName: consolidation.primaryClientName,
        clientAddress: consolidation.primaryAddress,
        alternativeAddress: undefined,
        clientLatitude: consolidation.primaryLatitude ?? primary.clientLatitude ?? null,
        clientLongitude: consolidation.primaryLongitude ?? primary.clientLongitude ?? null,
        deliveryInstructions: consolidation.deliveryInstructions ?? primary.deliveryInstructions,
        total: consolidation.total,
        amountPaid: consolidation.amountPaid,
        balanceDue: consolidation.balanceDue,
        orderConsolidationId: consolidation.id,
        consolidationMemberOrderIds: members.map(order => order.id),
        consolidationOwners: owners
      });
    }

    const individualRows = orders.filter(order => eligible(order)
      && order.orderConsolidationId == null
      && !groupedOrderIds.has(order.id));
    return [...individualRows, ...bagRows]
      .sort((first, second) => (first.clientAddress ? 0 : 1) - (second.clientAddress ? 0 : 1));
  }

  private summarizeConsolidationOwners(
    consolidation: OrderConsolidationDto
  ): ConsolidationOwnerSummaryDto[] {
    const grouped = new Map<number, ConsolidationOwnerSummaryDto>();
    for (const member of consolidation.orders) {
      const current = grouped.get(member.ownerClientId);
      if (current) {
        current.orderIds.push(member.orderId);
        current.total += member.order.total;
        current.balanceDue += member.order.balanceDue;
      } else {
        grouped.set(member.ownerClientId, {
          ownerClientId: member.ownerClientId,
          ownerName: member.ownerNameSnapshot,
          orderIds: [member.orderId],
          total: member.order.total,
          balanceDue: member.order.balanceDue
        });
      }
    }
    return [...grouped.values()].sort((first, second) => first.ownerName.localeCompare(second.ownerName));
  }

  // ─── ROUTE MUTATION ───
  toggleMoreMenu(routeId: number): void {
    this.moreMenuRouteId.update(id => id === routeId ? null : routeId);
  }

  // ── Quitar entrega (con confirmación propia, no confirm() nativo) ──
  openRemoveConfirm(route: RouteDto, d: RouteDeliveryDto): void {
    this.removeConfirm.set({ route, delivery: d });
  }

  confirmRemoveDelivery(): void {
    const rc = this.removeConfirm();
    if (!rc) return;
    this.removingDelivery.set(true);

    const done = (msg: string) => {
      this.removingDelivery.set(false);
      this.removeConfirm.set(null);
      this.toast.success(msg);
      this.loadRoutes();
    };
    const fail = (msg: string) => {
      this.removingDelivery.set(false);
      this.toast.error(msg);
    };

    if (rc.delivery.kind === 'Tanda' && rc.delivery.tandaParticipantId) {
      this.api.removeTandaFromRoute(rc.route.id, rc.delivery.tandaParticipantId).subscribe({
        next: () => done('Tanda removida de la ruta ✨'),
        error: (err) => fail(this.extractHttpError(err, 'Error al remover tanda'))
      });
    } else if (rc.delivery.orderId != null) {
      this.api.removeOrderFromRoute(rc.route.id, rc.delivery.orderId).subscribe({
        next: () => done(rc.delivery.consolidationId != null
          ? `Bolsa #${rc.delivery.consolidationId} removida y devuelta a Pendientes ✨`
          : rc.delivery.status === 'NotDelivered'
            ? 'Intento fallido removido · pedido listo para otra ruta ✨'
            : 'Pedido removido, volvió a Pendientes ✨'),
        error: (err) => fail(this.extractHttpError(err, 'Error al remover pedido'))
      });
    }
  }

  private extractHttpError(err: any, fallback: string): string {
    if (typeof err?.error === 'string' && err.error.trim().length > 0) return err.error.trim();
    if (typeof err?.error?.message === 'string' && err.error.message.trim().length > 0) return err.error.message.trim();
    return fallback;
  }

  // ── Agregar pedidos/tandas (bottom-sheet con buscador) ──
  private openPendingTandaRouteSelection(routes: RouteDto[]): void {
    const requested = this.pendingTandaRouteSelection;
    if (!requested) return;
    this.pendingTandaRouteSelection = null;

    const route = routes.find(candidate => candidate.id === requested.routeId);
    if (!route || route.status === 'Completed' || route.status === 'Canceled') {
      this.toast.error('La ruta solicitada ya no está disponible para agregar la tanda.');
      return;
    }

    this.openAddSheet(route, requested.tandaId);
  }

  openAddSheet(route: RouteDto, preselectedTandaId?: string): void {
    this.addSheetRoute.set(route);
    this.addSheetTab.set('orders');
    this.addOnlyFailed.set(false);
    this.routeInsertionStep.set('select');
    this.addSearchQuery.set('');
    this.addSelectedOrderIds.set(new Set());
    this.addSelectedTandaIds.set(new Set());
    this.addSelectionOrder.set([]);
    this.selectedAfterDeliveryId.set(null);
    this.loadPendingOrders();
    this.api.getAvailableTandas().subscribe({
      next: (tandas) => {
        this.availableTandas.set(tandas);
        if (preselectedTandaId) {
          if (tandas.some(tanda => tanda.tandaParticipantId === preselectedTandaId)) {
            this.addSheetTab.set('tandas');
            this.toggleAddTanda(preselectedTandaId);
            this.toast.info('Tanda seleccionada. Elige en el mapa dónde insertarla 📍');
          } else {
            this.toast.error('La tanda ya no está disponible para agregar a esa ruta.');
          }
        }
      },
      error: () => this.availableTandas.set([])
    });
  }

  closeAddSheet(): void {
    if (this.addingToRoute()) return;
    this.addSheetRoute.set(null);
    this.routeInsertionStep.set('select');
  }

  toggleAddOrder(id: number): void {
    const wasSelected = this.addSelectedOrderIds().has(id);
    this.addSelectedOrderIds.update(s => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
    this.addSelectionOrder.update(items => wasSelected
      ? items.filter(item => item.kind !== 'order' || item.id !== id)
      : [...items, { kind: 'order', id }]);
  }

  toggleAddTanda(id: string): void {
    const wasSelected = this.addSelectedTandaIds().has(id);
    this.addSelectedTandaIds.update(s => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
    this.addSelectionOrder.update(items => wasSelected
      ? items.filter(item => item.kind !== 'tanda' || item.id !== id)
      : [...items, { kind: 'tanda', id }]);
  }

  continueToRoutePosition(): void {
    if (this.addSelectionCount() === 0) return;
    this.routeInsertionStep.set('position');
    this.selectedAfterDeliveryId.set(this.routeInsertionStops().length === 0 ? 0 : null);
  }

  backToRouteSelection(): void {
    if (this.addingToRoute()) return;
    this.routeInsertionStep.set('select');
  }

  selectRouteInsertionStart(): void {
    this.selectedAfterDeliveryId.set(0);
  }

  selectRouteInsertionStop(stop: RouteInsertionStop): void {
    this.selectedAfterDeliveryId.set(stop.afterDeliveryId);
  }

  getRouteInsertionMarkerOptions(stop: RouteInsertionStop): google.maps.MarkerOptions {
    const selected = this.selectedAfterDeliveryId() === stop.afterDeliveryId;
    return {
      label: { text: stop.stopNumber.toString(), color: '#ffffff', fontWeight: 'bold', fontSize: '12px' },
      title: `Después de ${stop.clientName}\n${stop.address}`,
      clickable: true,
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        fillColor: selected ? '#c43f7a' : '#e989ad',
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: selected ? 4 : 2,
        scale: selected ? 15 : 12
      }
    };
  }

  async confirmAddToRoute(): Promise<void> {
    const route = this.addSheetRoute();
    const initialAnchorId = this.selectedAfterDeliveryId();
    if (!route || this.addSelectionCount() === 0 || initialAnchorId === null) return;

    this.addingToRoute.set(true);
    let ok = 0, failed = 0;
    let lastErrorMessage = '';
    let afterDeliveryId = initialAnchorId;

    // Se insertan secuencialmente para mantener juntas las selecciones y respetar su orden.
    for (const selection of this.addSelectionOrder()) {
      try {
        const result = selection.kind === 'order'
          ? await firstValueFrom(this.api.addOrderToRoute(route.id, Number(selection.id), afterDeliveryId))
          : await firstValueFrom(this.api.addTandaToRoute(route.id, String(selection.id), afterDeliveryId));
        afterDeliveryId = result.lastDeliveryId;
        ok++;
      } catch (err) {
        failed++;
        lastErrorMessage = this.extractHttpError(err, lastErrorMessage);
      }
    }

    this.addingToRoute.set(false);
    this.addSheetRoute.set(null);
    this.routeInsertionStep.set('select');
    this.selectedAfterDeliveryId.set(null);
    if (ok > 0) this.toast.success(`${ok} ${ok === 1 ? 'entrega agregada' : 'entregas agregadas'} a la ruta 🚀`);
    if (failed > 0) {
      this.toast.error(lastErrorMessage
        ? `${failed} no se ${failed === 1 ? 'pudo' : 'pudieron'} agregar: ${lastErrorMessage}`
        : `${failed} no se ${failed === 1 ? 'pudo' : 'pudieron'} agregar`);
    }
    this.loadRoutes();
  }

  // ── Nota para el chofer ──
  openNoteSheet(route: RouteDto, d: RouteDeliveryDto): void {
    this.noteSheet.set({ routeId: route.id, deliveryId: d.deliveryId, clientName: d.clientName, existing: d.notes ?? null });
    this.noteDraft.set(d.notes ?? '');
  }

  appendQuickNote(text: string): void {
    this.noteDraft.update(v => {
      const base = v.trim();
      return base ? `${base}\n${text}` : text;
    });
  }

  saveNote(): void {
    const ns = this.noteSheet();
    if (!ns) return;
    const notes = this.noteDraft().trim() || null;
    this.savingNote.set(true);
    this.api.updateDeliveryNotes(ns.routeId, ns.deliveryId, notes).subscribe({
      next: () => {
        this.savingNote.set(false);
        this.noteSheet.set(null);
        this.toast.success(notes ? 'Nota guardada, el chofer ya la ve 📝' : 'Nota eliminada 🧹');
        // Actualización optimista local (sin recargar todo)
        this.routes.update(rs => rs.map(r => r.id !== ns.routeId ? r : {
          ...r,
          deliveries: r.deliveries.map(d => d.deliveryId === ns.deliveryId ? { ...d, notes: notes ?? undefined } : d)
        }));
      },
      error: () => {
        this.savingNote.set(false);
        this.toast.error('Error al guardar la nota');
      }
    });
  }

  // ═══ CREATE ROUTE ═══
  openCreateModal(): void {
    this.searchQuery.set('');
    this.showCreateModal.set(true);
    this.selectedOrderIds.set(new Set());
    this.loadPendingOrders();
  }

  toggleOrder(id: number): void {
    this.selectedOrderIds.update(s => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  selectAllFiltered(): void {
    const filtered = this.filteredPendingOrders();
    this.selectedOrderIds.update(s => {
      const next = new Set(s);
      filtered.forEach(o => next.add(o.id));
      return next;
    });
    this.toast.info(`Seleccionados ${filtered.length} pedidos ✨`);
  }

  deselectAll(): void {
    this.selectedOrderIds.set(new Set());
  }

  // ─── AI VOICE ROUTE SELECTION ───
  startVoiceSelection(): void {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      this.toast.error('Tu navegador no soporta el reconocimiento de voz. Usa Chrome o Safari.');
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();

    recognition.lang = 'es-MX';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      this.isListeningVoice.set(true);
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      this.isListeningVoice.set(false);
      this.toast.info(`Escuché: "${transcript}"... Procesando 🧠`);
      this.processVoiceCommandWithGemini(transcript);
    };

    recognition.onerror = (event: any) => {
      this.isListeningVoice.set(false);
      console.error('Speech recognition error', event.error);
      if (event.error === 'no-speech') {
        this.toast.warning('No escuché nada. Intenta hablar más fuerte o revisa tu micrófono.');
      } else if (event.error === 'not-allowed') {
        this.toast.error('Permiso de micrófono denegado.');
      } else {
        this.toast.error('Ocurrió un error al escuchar. Intenta de nuevo.');
      }
    };

    recognition.onend = () => {
      this.isListeningVoice.set(false);
    };

    recognition.start();
  }

  private processVoiceCommandWithGemini(command: string): void {
    const orders = this.pendingOrders();
    if (orders.length === 0) {
      this.toast.error('No hay pedidos pendientes para seleccionar.');
      return;
    }

    // Detección de zona antes de enviar a C.A.M.I.
    const zone = this.detectZoneFromCommand(command);
    if (zone) {
      const zoneOrders = this.filterOrdersByZone(orders, zone);
      if (zoneOrders.length === 0) {
        this.toast.warning(`No encontré pedidos en zona ${zone}. Revisa que las direcciones estén capturadas.`);
        return;
      }
      const response = {
        selectedOrderIds: zoneOrders.map(o => o.id),
        aiConfirmationMessage: `Encontré ${zoneOrders.length} pedidos en la zona ${zone} ✨`
      } as any;
      this.runOrchestrationSequence(response);
      return;
    }

    this.isProcessingVoice.set(true);

    this.api.getAiRouteSelection(command, orders).subscribe({
      next: (response) => {
        this.isProcessingVoice.set(false);

        if (response && response.selectedOrderIds && response.selectedOrderIds.length > 0) {
          this.toast.success(response.aiConfirmationMessage || '¡Ruta armada con éxito!');
          this.runOrchestrationSequence(response);
        } else {
          this.toast.info(response?.aiConfirmationMessage || '🤖 Gemini no encontró pedidos que coincidan con lo que dijiste.');
        }
      },
      error: (err) => {
        this.isProcessingVoice.set(false);
        console.error('Gemini error', err);
        this.toast.error('Error al comunicarse con Gemini. Intenta de nuevo.');
      }
    });
  }

  private async runOrchestrationSequence(response: AiRouteSelectionResponse) {
    this.isOrchestrating.set(true);
    this.orchestrationFeed.set(["🛰️ Iniciando sistema de orquestación...", "🧠 CAMI analizando coincidencias..."]);

    // 1. Reproducir audio si existe
    if (response.audioBase64) {
      const audio = new Audio(`data:audio/mp3;base64,${response.audioBase64}`);
      audio.play().catch(e => console.error("Error playing orchestration audio", e));
    }

    // 2. Procesar cada ID de forma secuencial con delay para el efecto WOW
    for (const id of response.selectedOrderIds) {
      const order = this.pendingOrders().find(o => o.id === id);
      if (!order) continue;

      this.activeOrchestrationId.set(id);
      this.orchestrationFeed.update(f => [`📍 Localizando a ${order.clientName}...`, ...f.slice(0, 4)]);

      // Simular tiempo de "búsqueda" y animación
      await new Promise(r => setTimeout(r, 1200));

      // Marcar checkbox
      this.selectedOrderIds.update(s => {
        const next = new Set(s);
        next.add(id);
        return next;
      });

      // Si tiene dirección, mover el mapa (o simular impacto)
      if (order.clientAddress) {
        this.orchestrationFeed.update(f => [`✨ ${order.clientName} fijada en el radar`, ...f.slice(0, 4)]);
      }
    }

    // 3. Finalizar
    await new Promise(r => setTimeout(r, 1000));
    this.orchestrationFeed.update(f => ["✅ Orquestación completada con éxito", ...f]);
    this.toast.success(`🤖 ${response.aiConfirmationMessage}`);

    setTimeout(() => {
      this.isOrchestrating.set(false);
      this.activeOrchestrationId.set(null);
      this.orchestrationFeed.set([]);
    }, 2000);
  }

  // ─── LIVE RE-ORDERING (Drag & Drop) ───
  dropDelivery(event: CdkDragDrop<RouteDeliveryDto[]>, route: RouteDto) {
    if (event.previousIndex === event.currentIndex) return;
    moveItemInArray(route.deliveries, event.previousIndex, event.currentIndex);
    route.deliveries.forEach((d, index) => d.sortOrder = index + 1);
    const newOrderIds = route.deliveries.map(d => d.deliveryId);
    this.api.reorderRouteDeliveries(route.id, newOrderIds).subscribe({
      next: () => this.toast.success('Ruta reordenada ✨🚗'),
      error: () => { this.toast.error('Error al guardar el nuevo orden'); this.loadRoutes(); }
    });
  }

  onDeliveryDrop(route: RouteDto, event: CdkDragDrop<RouteDeliveryDto[]>): void {
    if (event.previousIndex === event.currentIndex) return;
    moveItemInArray(route.deliveries, event.previousIndex, event.currentIndex);
    route.deliveries.forEach((d, i) => d.sortOrder = i + 1);
    // Optimistic update — signal Angular that the array changed
    this.routes.update(rs => [...rs]);
    const newOrderIds = route.deliveries.map(d => d.deliveryId);
    this.api.reorderRouteDeliveries(route.id, newOrderIds).subscribe({
      next: () => {
        this.toast.success('Ruta reordenada ✨');
        this.loadRoutes();
      },
      error: () => { this.toast.error('Error al guardar'); this.loadRoutes(); }
    });
  }

  // ─── ROUTE OPTIMIZER INTEGRATION ───
  openOptimizer(): void {
    if (this.selectedOrderIds().size === 0) return;
    this.showCreateModal.set(false); // Hide the basic list modal
    this.showOptimizerModal.set(true); // Show the magic map
  }

  getSelectedOrdersForOptimization(): OrderSummaryDto[] {
    const ids = this.selectedOrderIds();
    return this.pendingOrders().filter(o => ids.has(o.id));
  }

  createOptimizedRoute(orderedIds: number[]): void {
    this.showOptimizerModal.set(false);
    this.toast.info('Creando ruta mágica... ✨🚗');

    // Como ya vienen optimizadas del modal, marcamos preOptimized=true.
    this.api.createRoute(orderedIds, false, undefined, true).subscribe({
      next: (res) => {
        this.toast.success('¡Ruta creada y optimizada con éxito! 🎉');
        this.selectedOrderIds.set(new Set());
        this.loadRoutes();
        if (res.skipped && res.skipped.length > 0) {
          this.skippedOrdersModal.set({
            ids: orderedIds,
            orders: res.skipped.map(s => ({ id: s.id, name: s.name, reason: s.reason })),
            isOptimized: true
          });
        }
      },
      error: (err) => {
        console.error('SERVER ERROR:', err.error);
        this.toast.error(err.error?.message || 'Error al crear la ruta mágica');
      }
    });
  }

  // El backend ya no requiere force: siempre crea con los válidos y devuelve los skipped
  // como información. Este botón ahora solo cierra el modal informativo.
  confirmForceCreate(): void {
    this.skippedOrdersModal.set(null);
  }

  // ═══ DEPRECATED (Kept for reference, replaced by Optimization flow) ═══
  createRoute(): void {
    this.creating.set(true);
    const ids = [...this.selectedOrderIds()];
    this.api.createRoute(ids).subscribe({
      next: (res) => {
        this.toast.success('¡Ruta creada! 🚗✨');
        this.showCreateModal.set(false);
        this.selectedOrderIds.set(new Set());
        this.loadRoutes();
        this.creating.set(false);
        if (res.skipped && res.skipped.length > 0) {
          this.skippedOrdersModal.set({
            ids,
            orders: res.skipped.map(s => ({ id: s.id, name: s.name, reason: s.reason })),
            isOptimized: false
          });
        }
      },
      error: (err) => {
        this.toast.error(err.error?.message || 'Error al crear ruta');
        this.creating.set(false);
      }
    });
  }

  // ═══ DRIVER LINK ═══
  copyDriverLink(route: RouteDto): void {
    const link = route.driverLink || `${window.location.origin}/repartidor/${route.driverToken}`;
    if (!navigator.clipboard?.writeText) {
      this.toast.error('Este navegador no permite copiar el enlace. Compártelo por WhatsApp.');
      return;
    }

    navigator.clipboard.writeText(link).then(
      () => this.toast.success('¡Enlace del chofer copiado! 📋✅'),
      () => this.toast.error('No se pudo copiar el enlace. Compártelo por WhatsApp.')
    );
  }

  shareWhatsApp(route: RouteDto): void {
    const link = route.driverLink || `${window.location.origin}/repartidor/${route.driverToken}`;
    const text = `🚗 Ruta #${route.id}\n📦 ${route.deliveries.length} entregas\n\n🔗 ${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  }

  // ═══ DELETE ═══
  deleteRoute(id: number): void {
    if (!confirm('¿Eliminar esta ruta? Los pedidos volverán a estar pendientes.')) return;
    this.api.deleteRoute(id).subscribe({
      next: () => { this.toast.success('Ruta eliminada 🗑️'); this.loadRoutes(); },
      error: (err) => this.toast.error(err.error?.message || 'Error al eliminar')
    });
  }

  // ═══ GOOGLE MAPS MODAL ═══
  openMap(route: RouteDto): void {
    this.mapRoute.set(route);
    this.mapDeliveries = route.deliveries;
    this.mapPolylinePath.set([]);
    this.showMapModal.set(true);

    // Try to center on device GPS first
    this.getCurrentLocation().then(pos => {
      this.mapCenter = pos || { lat: GEO_CONFIG.defaultLat, lng: GEO_CONFIG.defaultLng };
      setTimeout(() => this.plotMapRoute(route), 300);
    });
  }

  closeMap(): void {
    this.showMapModal.set(false);
    this.mapRoute.set(null);
    this.mapPolylinePath.set([]);
  }

  getDeliveryMarkerOpts(d: RouteDeliveryDto): google.maps.MarkerOptions {
    let color = '#f472b6';
    if (d.status === 'Delivered') color = '#22c55e';
    else if (d.status === 'InTransit') color = '#3b82f6';
    else if (d.status === 'NotDelivered') color = '#ef4444';

    return {
      label: { text: d.sortOrder.toString(), color: 'white', fontWeight: 'bold' },
      icon: { path: google.maps.SymbolPath.CIRCLE, fillColor: color, fillOpacity: 1, strokeColor: 'white', strokeWeight: 2, scale: 12 },
      title: `${d.sortOrder}. ${d.clientName} (${d.status})`
    };
  }

  private async plotMapRoute(route: RouteDto): Promise<void> {
    this.plottingMap.set(true);
    const sorted = [...route.deliveries].sort((a, b) => a.sortOrder - b.sortOrder);
    const path: google.maps.LatLngLiteral[] = [this.mapCenter];

    for (const d of sorted) {
      const lat = d.latitude;
      const lng = d.longitude;
      if (lat && lng) {
        path.push({ lat, lng });
      }
    }

    this.mapPolylinePath.set(path.length > 1 ? path : []);

    this.plottingMap.set(false);
    setTimeout(() => {
      if (this.googleMap) {
        const bounds = new google.maps.LatLngBounds();
        path.forEach(p => bounds.extend(p));
        this.googleMap.fitBounds(bounds, 50);
      }
    }, 400);
  }

  // ═══ CORTE / LIQUIDACIÓN ═══
  openCorteModal(route: RouteDto): void {
    this.corteRoute.set(route);
    this.showCorteModal.set(true);
  }

  closeCorte(): void {
    this.corteRoute.set(null);
    this.showCorteModal.set(false);
  }

  corteData(): { totalCash: number; totalTransfer: number; totalExpenses: number; totalToDeliver: number } {
    const route = this.corteRoute();
    if (!route) return { totalCash: 0, totalTransfer: 0, totalExpenses: 0, totalToDeliver: 0 };

    let totalCash = 0, totalTransfer = 0;
    route.deliveries.forEach(d => {
      if (d.payments?.length) {
        d.payments.forEach(p => {
          if (p.method === 'Efectivo') totalCash += p.amount;
          else totalTransfer += p.amount;
        });
      }
    });

    const totalExpenses = route.expenses?.reduce((sum, e) => sum + e.amount, 0) || 0;
    return { totalCash, totalTransfer, totalExpenses, totalToDeliver: totalCash - totalExpenses };
  }

  confirmLiquidate(): void {
    const route = this.corteRoute();
    if (!route) return;
    this.liquidating.set(true);
    this.api.liquidateRoute(route.id).subscribe({
      next: () => {
        this.liquidating.set(false);
        this.toast.success('✅ Ruta liquidada correctamente');
        this.closeCorte();
        this.loadRoutes();
      },
      error: () => {
        this.liquidating.set(false);
        this.toast.error('Error al liquidar la ruta');
      }
    });
  }

  // ═══ GEOCODING ═══
  private async geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
    if (!address) return null;
    const key = address.toLowerCase().trim();
    if (this.geocodeCache.has(key)) return this.geocodeCache.get(key) ?? null;

    return new Promise(resolve => {
      const geocoder = new google.maps.Geocoder();
      const lower = address.toLowerCase();
      const hasCity = lower.includes('nuevo laredo') || lower.includes('nvo laredo');
      const full = hasCity ? `${address}, ${GEO_CONFIG.state}, ${GEO_CONFIG.country}` : `${address}, ${GEO_CONFIG.city}, ${GEO_CONFIG.state}, ${GEO_CONFIG.country}`;

      geocoder.geocode({ address: full, region: 'mx' }, (results, status) => {
        if (status === google.maps.GeocoderStatus.OK && results?.[0]) {
          const loc = { lat: results[0].geometry.location.lat(), lng: results[0].geometry.location.lng() };
          this.geocodeCache.set(key, loc);
          resolve(loc);
        } else {
          this.geocodeCache.set(key, null);
          resolve(null);
        }
      });
    });
  }

  // ═══ GEOLOCATION ═══
  private getCurrentLocation(): Promise<google.maps.LatLngLiteral | null> {
    return new Promise(resolve => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });
  }

  // ─── GOD MODE LOGIC (Phase 38) ───
  private async initGodModeMap() {
    if (this.godModeMapInitialized) return;
    const el = document.getElementById('god-mode-map');
    if (!el || typeof (window as any).google === 'undefined') return;

    this.godModeMap = new (window as any).google.maps.Map(el, {
      center: { lat: GEO_CONFIG.defaultLat, lng: GEO_CONFIG.defaultLng }, // Center
      zoom: 13,
      disableDefaultUI: true,
      zoomControl: true,
      styles: [
        { featureType: 'poi', stylers: [{ visibility: 'off' }] },
        { featureType: 'transit', stylers: [{ visibility: 'off' }] }
      ]
    });
    this.godModeMapInitialized = true;
  }

  private updateGodModeDriver(token: string, lat: number, lng: number) {
    if (!this.godModeMap) return;

    let markerData = this.godModeMarkers.get(token);
    const newPos = new (window as any).google.maps.LatLng(lat, lng);

    // Info Window lazy instantiation
    if (!this.godModeMap._globalInfoWindow) {
      this.godModeMap._globalInfoWindow = new (window as any).google.maps.InfoWindow();
    }

    if (!markerData) {
      const marker = new (window as any).google.maps.Marker({
        position: newPos,
        map: this.godModeMap,
        icon: {
          path: (window as any).google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
          scale: 6,
          fillColor: '#ec4899', // Pink-500
          fillOpacity: 1,
          strokeColor: '#be185d',
          strokeWeight: 2,
          rotation: 0
        },
        zIndex: 100,
        title: `Chofer ${localStorage.getItem('token_' + token) || token.substring(0, 4)}`
      });

      marker.addListener('click', () => {
        const lastSeen = new Date().toLocaleTimeString('es-MX', { hour12: false });
        const content = `
           <div style="padding: 10px; font-family: sans-serif;">
             <strong style="color: #ec4899; font-size: 14px;">Chofer Activo</strong><br>
             <span style="font-size: 11px; color: #666;">ID: ${token.substring(0, 8)}...</span><br>
             <span style="font-size: 11px; color: #666;">Última vez visto: ${lastSeen}</span>
           </div>
         `;
        this.godModeMap._globalInfoWindow.setContent(content);
        this.godModeMap._globalInfoWindow.open({
          anchor: marker,
          map: this.godModeMap,
        });
      });

      this.godModeMarkers.set(token, { marker, lastLat: lat, lastLng: lng });
      return;
    }

    const marker = markerData.marker;

    // Animate to new position
    const startPos = marker.getPosition();
    const startTime = performance.now();
    const duration = 1500;

    // Calculate Bearing for Rotation
    const startLat = startPos.lat() * (Math.PI / 180);
    const startLng = startPos.lng() * (Math.PI / 180);
    const endLat = lat * (Math.PI / 180);
    const endLng = lng * (Math.PI / 180);
    const dLng = endLng - startLng;
    const y = Math.sin(dLng) * Math.cos(endLat);
    const x = Math.cos(startLat) * Math.sin(endLat) - Math.sin(startLat) * Math.cos(endLat) * Math.cos(dLng);
    let brng = Math.atan2(y, x);
    brng = brng * (180 / Math.PI);
    const rotation = (brng + 360) % 360;

    // Optional: Calculate pseudo-velocity
    const distMeters = this.getHaversineDistance(startPos.lat(), startPos.lng(), lat, lng);
    // Rough velocity (m/s) if assuming 5 seconds tick rate
    const velocityKmh = Math.round((distMeters / 5) * 3.6);

    const icon = marker.getIcon();
    icon.rotation = rotation;
    marker.setIcon(icon);

    markerData.lastLat = lat;
    markerData.lastLng = lng;

    const animate = (time: number) => {
      let progress = (time - startTime) / duration;
      if (progress > 1) progress = 1;
      // Easing out cubic
      const ease = 1 - Math.pow(1 - progress, 3);

      const currentLat = startPos.lat() + (lat - startPos.lat()) * ease;
      const currentLng = startPos.lng() + (lng - startPos.lng()) * ease;

      marker.setPosition(new (window as any).google.maps.LatLng(currentLat, currentLng));

      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);

    // Auto fit-bounds gently? Only if it's way out? We'll leave it as is so user can drag map around freely.
  }

  private getHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const p = 0.017453292519943295; // Math.PI / 180
    const c = Math.cos;
    const a = 0.5 - c((lat2 - lat1) * p) / 2 +
      c(lat1 * p) * c(lat2 * p) *
      (1 - c((lon2 - lon1) * p)) / 2;
    return 12742 * Math.asin(Math.sqrt(a)) * 1000; // 2 * R; R = 6371 km returns meters
  }

  private playSuccessChime() {
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(880, ctx.currentTime); // A5
      osc2.frequency.setValueAtTime(1108.73, ctx.currentTime); // C#6

      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + 1.5);
      osc2.stop(ctx.currentTime + 1.5);
    } catch (e) { }
  }

  private playCashSound() {
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();

      // A quick cha-ching sound synthesis
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(1200, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.1);

      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.4, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.3);

      setTimeout(() => {
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'square';
        osc2.frequency.setValueAtTime(2000, ctx.currentTime);
        osc2.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.15);
        gain2.gain.setValueAtTime(0, ctx.currentTime);
        gain2.gain.linearRampToValueAtTime(0.4, ctx.currentTime + 0.02);
        gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start();
        osc2.stop(ctx.currentTime + 0.4);
      }, 100);

    } catch (e) { }
  }

  // ─── IMAGEN URL HELPER ───
  // Si el backend devuelve una ruta relativa (/uploads/...) la convierte a absoluta
  resolveImageUrl(url: string): string {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  // ─── ROUTE TOTALS (para resumen post-ruta) ───
  getRouteTotals(route: RouteDto): { cobrado: number; gastos: number; neto: number } {
    let cobrado = 0;
    route.deliveries.forEach(d => {
      if (d.payments?.length) d.payments.forEach(p => cobrado += p.amount);
      else if (d.status === 'Delivered') cobrado += d.amountPaid || 0;
    });
    const gastos = route.expenses?.reduce((s, e) => s + e.amount, 0) || 0;
    return { cobrado, gastos, neto: cobrado - gastos };
  }

  // ─── ROUTE SUMMARY (post-completada) ───
  getRouteDuration(route: RouteDto): string {
    if (!route.startedAt) return '—';
    const last = [...route.deliveries].filter(d => d.deliveredAt || d.status === 'NotDelivered').sort((a, b) =>
      new Date(b.deliveredAt || '').getTime() - new Date(a.deliveredAt || '').getTime()
    )[0];
    const end = last?.deliveredAt ? new Date(last.deliveredAt) : new Date();
    const diffMin = Math.round((end.getTime() - new Date(route.startedAt).getTime()) / 60_000);
    if (diffMin < 60) return `${diffMin} min`;
    return `${Math.floor(diffMin / 60)}h ${diffMin % 60}min`;
  }

  getRouteSummaryEvents(route: RouteDto): { emoji: string; text: string; time?: string; color: string }[] {
    const events: { emoji: string; text: string; time?: string; color: string }[] = [];
    const sorted = [...route.deliveries].sort((a, b) => a.sortOrder - b.sortOrder);
    for (const d of sorted) {
      if (d.status === 'Delivered') {
        const method = d.payments?.length ? d.payments.map(p => `${p.method} $${p.amount}`).join(', ') : d.paymentMethod || '—';
        events.push({ emoji: '✅', text: `${d.clientName} — $${d.total.toLocaleString('es-MX')} (${method})${d.notes ? ' · ' + d.notes : ''}`, time: d.deliveredAt, color: 'emerald' });
      } else if (d.status === 'NotDelivered') {
        events.push({ emoji: '❌', text: `${d.clientName} — No entregado: ${d.failureReason || 'Sin motivo'}`, time: d.deliveredAt, color: 'red' });
      }
    }
    if (route.expenses?.length) {
      for (const e of route.expenses) {
        events.push({ emoji: '💸', text: `Gasto ${e.expenseType}: $${e.amount}${e.notes ? ' · ' + e.notes : ''}`, time: e.date, color: 'amber' });
      }
    }
    return events;
  }

  getDoorTimeMinutes(d: RouteDeliveryDto): number {
    if (!d.arrivedAt) return 0;
    const arrived = new Date(d.arrivedAt).getTime();
    const end = d.deliveredAt ? new Date(d.deliveredAt).getTime() : Date.now();
    return Math.max(0, Math.round((end - arrived) / 60000));
  }
}
