import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { RaffleService } from '../../../core/services/raffle.service';
import { ToastService } from '../../../core/services/toast.service';
import { RafflePreviewResponseDto, RaffleSummaryDto } from '../../../core/models';

type RaffleTypeFilter = 'all' | 'purchases' | 'tandas';

interface EcosystemPresetCard {
    key: 'compras-1' | 'compras-2' | 'compras-3';
    badge: string;
    icon: string;
    title: string;
    subtitle: string;
    defaultMinPurchases: number;
    defaultWinners: number;
}

@Component({
    selector: 'app-raffles',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    styleUrl: './raffles.component.css',
    template: `
        <div class="rf-shell">
            <div class="rf-container">
                <!-- Header -->
                <header class="rf-panel flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <p class="text-[11px] font-black uppercase tracking-[0.2em] text-pink-600">Ecosistema de Rifas y Ruletas</p>
                        <h1 class="text-3xl sm:text-4xl font-black text-pink-950 font-display flex items-center gap-3 mt-1">
                            <span>✨</span>
                            <span>Centro de Sorteos</span>
                        </h1>
                        <p class="text-sm text-pink-800/80 font-semibold mt-1">
                            Gestiona las 3 ruletas de clientas con más pedidos y la ruleta especial de clientas en tandas en un solo lugar.
                        </p>
                    </div>
                    <div class="flex flex-wrap gap-2.5">
                        <a routerLink="/admin/muro-ganadoras" class="rf-btn-soft">
                            <span>🏆</span>
                            <span>Muro ganadoras</span>
                        </a>
                        <button type="button" routerLink="/admin/raffles/new" class="rf-btn-primary">
                            <span>💖</span>
                            <span>Crear Nuevo Sorteo</span>
                        </button>
                    </div>
                </header>

                <!-- Quick Stats -->
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div class="rf-stat-card">
                        <div class="rf-stat-icon bg-pink-100">🎰</div>
                        <div>
                            <p class="text-[11px] font-black text-pink-600 uppercase tracking-widest">Activos</p>
                            <p class="text-2xl font-black text-pink-950">{{ activeCount() }} Sorteos</p>
                        </div>
                    </div>
                    <div class="rf-stat-card">
                        <div class="rf-stat-icon bg-purple-100">👥</div>
                        <div>
                            <p class="text-[11px] font-black text-purple-700 uppercase tracking-widest">Participantes</p>
                            <p class="text-2xl font-black text-pink-950">{{ totalParticipants() }} Totales</p>
                        </div>
                    </div>
                    <div class="rf-stat-card">
                        <div class="rf-stat-icon bg-rose-100">🏆</div>
                        <div>
                            <p class="text-[11px] font-black text-rose-700 uppercase tracking-widest">Completados</p>
                            <p class="text-2xl font-black text-pink-950">{{ completedCount() }} Exitosos</p>
                        </div>
                    </div>
                </div>

                <!-- Ecosistema de Ruletas: 3 de Compras + 1 de Tandas -->
                <section class="rf-panel space-y-5">
                    <div>
                        <span class="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-fuchsia-700 bg-fuchsia-100 border border-fuchsia-300 px-3 py-1 rounded-full">
                            🎡 Ecosistema de 4 Ruletas
                        </span>
                        <h2 class="text-xl sm:text-2xl font-black text-pink-950 mt-2">
                            Rifas de Pedidos + Ruleta de Clientas en Tandas
                        </h2>
                        <p class="text-xs sm:text-sm text-pink-800/80 font-semibold mt-0.5">
                            Todas las ruletas comparten el mismo motor en vivo, cantidad libre de ganadoras y probabilidad configurable (ponderada o 1:1).
                        </p>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                        <!-- 3 Ruletas de Clientas con más pedidos -->
                        @for (preset of purchasePresets; track preset.key) {
                            <article class="rf-preset-card">
                                <div class="space-y-2.5">
                                    <div class="flex items-center justify-between gap-2">
                                        <span class="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-pink-100 text-pink-800 border border-pink-300">
                                            {{ preset.badge }}
                                        </span>
                                        <span class="text-2xl">{{ preset.icon }}</span>
                                    </div>
                                    <h3 class="text-base font-black text-pink-950 leading-snug">{{ preset.title }}</h3>
                                    <p class="text-xs text-pink-800/80 font-semibold leading-relaxed">{{ preset.subtitle }}</p>
                                </div>
                                <button type="button" (click)="openPresetWizard(preset.key)" class="rf-btn-soft w-full">
                                    ✨ Configurar ruleta →
                                </button>
                            </article>
                        }

                        <!-- 4ª Ruleta integrada: Clientas en 2+ Tandas -->
                        <article class="rf-preset-card is-tandas">
                            <div class="space-y-2.5">
                                <div class="flex items-center justify-between gap-2">
                                    <span class="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-gradient-to-r from-pink-600 to-fuchsia-600 text-white shadow-sm">
                                        Ruleta 4 · Tandas
                                    </span>
                                    <span class="text-2xl">🎡</span>
                                </div>
                                <h3 class="text-base font-black text-pink-950 leading-snug">Clientas en 2 o más Tandas</h3>
                                <p class="text-xs text-pink-900/85 font-semibold leading-relaxed">
                                    Consulta en vivo directo de tandas reales (excluye canceladas), ganadoras libres y probabilidad ponderada o 1:1.
                                </p>

                                <div class="rounded-2xl bg-white border border-pink-300 p-3 shadow-sm">
                                    @if (loadingTandaCard()) {
                                        <p class="text-xs font-bold text-pink-700 animate-pulse">Consultando clientas en tandas...</p>
                                    } @else if (tandaSummaryPreview(); as preview) {
                                        <div class="flex items-baseline justify-between gap-2">
                                            <span class="text-xl font-black text-pink-700">{{ preview.totalQualified }} clientas</span>
                                            <span class="text-xs font-black text-purple-700">{{ preview.totalTickets }} boletos</span>
                                        </div>
                                        @if (preview.candidates.length > 0) {
                                            <p class="text-[11px] text-pink-800 font-semibold mt-1 truncate">
                                                Top: {{ preview.candidates[0].name }} ({{ preview.candidates[0].qualifyingCount }})
                                                @if (preview.candidates.length > 1) {
                                                    · {{ preview.candidates[1].name }} ({{ preview.candidates[1].qualifyingCount }})
                                                }
                                            </p>
                                        }
                                    } @else {
                                        <p class="text-[11px] font-semibold text-pink-700">
                                            Lista para consultar al abrir el configurador.
                                        </p>
                                    }
                                </div>
                            </div>

                            <div class="space-y-2">
                                <button type="button" (click)="openQuickTandaModal()" class="rf-btn-primary w-full">
                                    🎡 Abrir Ruleta de Tandas
                                </button>
                                @if (existingTandaRaffle(); as tandaRaffle) {
                                    <a [routerLink]="'/admin/raffles/' + tandaRaffle.id"
                                       class="block w-full text-center text-xs font-black text-purple-800 hover:text-pink-700 underline underline-offset-2 py-1">
                                        Ir al sorteo guardado: {{ tandaRaffle.name }} →
                                    </a>
                                }
                            </div>
                        </article>
                    </div>
                </section>

                <!-- Filtros de sorteos guardados -->
                <section class="rf-panel space-y-4">
                    <div class="flex flex-wrap gap-2">
                        <button type="button" (click)="setTypeFilter('all')"
                                class="rf-filter-pill" [class.is-active]="typeFilter() === 'all'">
                            🌈 Todas ({{ raffles().length }})
                        </button>
                        <button type="button" (click)="setTypeFilter('purchases')"
                                class="rf-filter-pill" [class.is-active]="typeFilter() === 'purchases'">
                            🛍️ Por Pedidos ({{ purchaseRafflesCount() }})
                        </button>
                        <button type="button" (click)="setTypeFilter('tandas')"
                                class="rf-filter-pill" [class.is-active-lilac]="typeFilter() === 'tandas'">
                            🔁 Por Tandas ({{ tandaRafflesCount() }})
                        </button>
                    </div>

                    <div class="flex flex-col md:flex-row gap-4 items-stretch md:items-end">
                        <div class="flex-1 min-w-0">
                            <label class="rf-label">🔍 Filtrar por nombre</label>
                            <div class="relative">
                                <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-pink-500 pointer-events-none">🔍</span>
                                <input class="rf-input rf-input-with-icon"
                                       placeholder="Buscar sorteo..."
                                       [ngModel]="searchQuery()"
                                       (ngModelChange)="searchQuery.set($event); applyFilters()" />
                            </div>
                        </div>

                        <div class="w-full md:w-64">
                            <label class="rf-label">📋 Estado Actual</label>
                            <select class="rf-input"
                                    [ngModel]="statusFilter()"
                                    (ngModelChange)="statusFilter.set($event); loadRaffles()">
                                <option value="">🌈 Todos los estados</option>
                                <option value="Draft">📝 Borradores</option>
                                <option value="Active">💖 Sorteos Activos</option>
                                <option value="Completed">🏆 Finalizados</option>
                                <option value="Cancelled">🚫 Cancelados</option>
                            </select>
                        </div>
                    </div>
                </section>

                @if (loading()) {
                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        @for (i of [1,2,3]; track i) {
                            <div class="shimmer h-72 rounded-[2rem]"></div>
                        }
                    </div>
                } @else {
                    @if (filteredRaffles().length === 0) {
                        <div class="rf-panel p-10 sm:p-14 text-center border-dashed">
                            <div class="text-6xl mb-4">🎀</div>
                            <p class="text-2xl font-black text-pink-950">¿Lista para girar la ruleta?</p>
                            <p class="text-sm text-pink-700 font-semibold mt-2 max-w-md mx-auto">
                                No encontramos sorteos con ese filtro. Puedes crear una ruleta de compras o abrir la ruleta de tandas arriba.
                            </p>
                            <div class="mt-6 flex flex-wrap justify-center gap-3">
                                <button type="button" (click)="openQuickTandaModal()" class="rf-btn-primary">
                                    🎡 Ruleta de Tandas (2+)
                                </button>
                                <button type="button" routerLink="/admin/raffles/new" class="rf-btn-soft">
                                    💖 Crear sorteo de pedidos
                                </button>
                            </div>
                        </div>
                    } @else {
                        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            @for (raffle of filteredRaffles(); track raffle.id) {
                                <article class="rf-raffle-card group" [routerLink]="'/admin/raffles/' + raffle.id">
                                    <button type="button" (click)="deleteRaffle(raffle.id, $event)"
                                            aria-label="Eliminar sorteo"
                                            class="absolute top-3 left-3 z-20 w-9 h-9 rounded-full bg-white border border-rose-300 text-rose-600 flex items-center justify-center shadow hover:bg-rose-600 hover:text-white transition-all">
                                        <span class="text-sm">🗑️</span>
                                    </button>

                                    <div class="h-44 overflow-hidden relative shrink-0">
                                        @if (raffle.imageUrl) {
                                            <img [src]="raffle.imageUrl" [alt]="raffle.name"
                                                 class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                        } @else {
                                            <div class="w-full h-full flex items-center justify-center"
                                                 [class]="isTandaRaffle(raffle) ? 'bg-gradient-to-br from-fuchsia-300 via-pink-200 to-purple-300' : 'bg-gradient-to-br from-pink-300 via-rose-200 to-purple-200'">
                                                <span class="text-6xl drop-shadow">{{ isTandaRaffle(raffle) ? '🎡' : '🎁' }}</span>
                                            </div>
                                        }
                                        <div class="absolute inset-0 bg-gradient-to-t from-pink-950/80 via-pink-950/20 to-transparent"></div>
                                        <div class="absolute top-3 right-3 flex flex-col items-end gap-1.5">
                                            <span class="text-[10px] font-black uppercase tracking-tight px-3 py-1 rounded-full shadow"
                                                  [class]="getStatusBadgeClass(raffle.status)">
                                                {{ getStatusLabel(raffle.status) }}
                                            </span>
                                            <span class="text-[10px] font-black px-2.5 py-0.5 rounded-full shadow"
                                                  [class]="isTandaRaffle(raffle) ? 'bg-purple-700 text-white' : 'bg-pink-600 text-white'">
                                                {{ isTandaRaffle(raffle) ? '🔁 Tandas ≥ ' + (raffle.requiredPurchases || 2) : '🛍️ Pedidos ≥ ' + (raffle.requiredPurchases || 1) }}
                                            </span>
                                        </div>
                                        <div class="absolute bottom-3 left-4 right-4">
                                            <h3 class="text-white font-black text-lg drop-shadow truncate">{{ raffle.name }}</h3>
                                            <p class="text-pink-100 text-[11px] font-bold mt-0.5">{{ getRaffleDate(raffle.raffleDate) }}</p>
                                        </div>
                                    </div>

                                    <div class="p-5 space-y-4 flex-1 flex flex-col justify-between bg-white">
                                        <div class="flex flex-wrap gap-1.5">
                                            <span class="text-[11px] font-black px-2.5 py-1 rounded-full bg-pink-100 text-pink-800 border border-pink-300">
                                                🏆 {{ raffle.winnerCount || 1 }} {{ (raffle.winnerCount || 1) === 1 ? 'ganadora' : 'ganadoras' }}
                                            </span>
                                            <span class="text-[11px] font-black px-2.5 py-1 rounded-full bg-purple-100 text-purple-800 border border-purple-300">
                                                {{ raffle.useWeightedRandom === false ? '🎯 Probabilidad 1:1' : '⚖️ Ponderada' }}
                                            </span>
                                        </div>

                                        <div class="flex items-center justify-between gap-2">
                                            <div class="flex items-center gap-2.5 min-w-0">
                                                <div class="w-10 h-10 rounded-full bg-pink-100 border border-pink-300 flex items-center justify-center text-pink-700 font-bold shrink-0">
                                                    👥
                                                </div>
                                                <div class="min-w-0">
                                                    <p class="text-[10px] font-black text-pink-600 uppercase leading-none">Participantes</p>
                                                    <p class="text-sm font-black text-pink-950 leading-tight">{{ raffle.participantCount }} Clientas</p>
                                                </div>
                                            </div>
                                            @if (raffle.winnerName) {
                                                <div class="text-right min-w-0">
                                                    <p class="text-[10px] font-black text-purple-600 uppercase leading-none">Ganadora</p>
                                                    <p class="text-xs font-black text-purple-800 truncate">
                                                        🏆 {{ raffle.winnerName }}
                                                    </p>
                                                </div>
                                            }
                                        </div>

                                        <div class="pt-3 border-t border-pink-200 flex items-center justify-between text-[11px] font-black text-pink-700 uppercase tracking-wider">
                                            <div class="flex items-center gap-1.5">
                                                <span>🎬</span>
                                                <span>{{ getAnimationLabel(raffle.animationType) }}</span>
                                            </div>
                                            <span class="group-hover:translate-x-1 transition-transform text-pink-800">Administrar →</span>
                                        </div>
                                    </div>
                                </article>
                            }
                        </div>
                    }
                }
            </div>
        </div>

        <!-- Modal: Configuración rápida de Ruleta de Clientas en Tandas -->
        @if (showQuickTandaModal()) {
            <div class="rf-modal-backdrop" (click)="closeQuickTandaModal()">
                <div class="rf-modal-sheet" (click)="$event.stopPropagation()">
                    <div class="p-5 sm:p-6 bg-gradient-to-r from-pink-100 via-fuchsia-50 to-purple-100 border-b border-pink-200 flex items-start justify-between gap-4">
                        <div>
                            <span class="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-fuchsia-800 bg-white px-3 py-1 rounded-full border border-pink-300">
                                🎡 Nueva Ruleta · Tandas
                            </span>
                            <h2 class="text-2xl font-black text-pink-950 mt-2">Ruleta de Clientas en Tandas</h2>
                            <p class="text-xs text-pink-800 font-semibold mt-0.5">
                                Conectada a la consulta real de PostgreSQL (solo tandas reales, excluye canceladas).
                            </p>
                        </div>
                        <button type="button" (click)="closeQuickTandaModal()" aria-label="Cerrar" class="rf-step-btn">×</button>
                    </div>

                    <div class="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
                        <div>
                            <label class="rf-label">Nombre del sorteo</label>
                            <input type="text" class="rf-input"
                                   [ngModel]="quickTandaName()"
                                   (ngModelChange)="quickTandaName.set($event)"
                                   placeholder="Ej: Ruleta Clientas en 2+ Tandas 💖" />
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div class="rounded-2xl bg-white p-4 border border-pink-200 shadow-sm">
                                <label class="rf-label">🔁 Mínimo de tandas distintas</label>
                                <div class="flex items-center gap-2">
                                    <button type="button" (click)="adjustQuickMinTandas(-1)" class="rf-step-btn">−</button>
                                    <input type="number" min="1" max="50" inputmode="numeric"
                                           class="rf-input flex-1 text-center font-black"
                                           [ngModel]="quickMinTandas()"
                                           (ngModelChange)="onQuickMinTandasChange($event)" />
                                    <button type="button" (click)="adjustQuickMinTandas(1)" class="rf-step-btn">+</button>
                                </div>
                            </div>

                            <div class="rounded-2xl bg-white p-4 border border-pink-200 shadow-sm">
                                <label class="rf-label">🏆 Cantidad de ganadoras (libre)</label>
                                <div class="flex items-center gap-2">
                                    <button type="button" (click)="adjustQuickWinners(-1)" class="rf-step-btn">−</button>
                                    <input type="number" min="1" [max]="quickMaxWinners()" inputmode="numeric"
                                           class="rf-input flex-1 text-center font-black"
                                           [ngModel]="quickWinnerCount()"
                                           (ngModelChange)="onQuickWinnersChange($event)" />
                                    <button type="button" (click)="adjustQuickWinners(1)" class="rf-step-btn">+</button>
                                </div>
                            </div>
                        </div>

                        <div class="rounded-2xl bg-white p-4 border border-pink-200 shadow-sm space-y-2.5">
                            <p class="rf-label !mb-0">⚖️ Probabilidad en la ruleta</p>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <button type="button" (click)="setQuickWeighted(true)"
                                        class="rf-choice" [class.is-pink-active]="quickWeighted()">
                                    <p class="text-xs font-black text-pink-950">⚖️ Ponderada por # de tandas</p>
                                    <p class="text-[11px] text-pink-800/85 font-semibold mt-0.5">Ej: 6 tandas = 6 boletos · 3 tandas = 3 boletos</p>
                                </button>
                                <button type="button" (click)="setQuickWeighted(false)"
                                        class="rf-choice" [class.is-lilac-active]="!quickWeighted()">
                                    <p class="text-xs font-black text-pink-950">🎯 Probabilidad igual (1:1)</p>
                                    <p class="text-[11px] text-pink-800/85 font-semibold mt-0.5">1 boleto por persona calificada</p>
                                </button>
                            </div>
                        </div>

                        <!-- Vista previa real desde la base de datos -->
                        <div class="rounded-2xl bg-pink-50 border border-pink-300 p-4 space-y-3">
                            <div class="flex items-center justify-between gap-2">
                                <div>
                                    <p class="text-xs font-black text-pink-950">Clientas calificadas en tiempo real</p>
                                    @if (quickTandaPreview(); as prev) {
                                        <p class="text-xs font-bold text-pink-800">
                                            {{ prev.totalQualified }} personas · {{ prev.totalTickets }} boletos totales en ruleta
                                        </p>
                                    }
                                </div>
                                @if (loadingQuickPreview()) {
                                    <span class="text-xs font-black text-pink-700 animate-pulse">Consultando...</span>
                                }
                            </div>

                            @if (quickTandaPreview(); as prev) {
                                @if (prev.candidates.length === 0) {
                                    <p class="text-xs text-pink-700 font-semibold py-4 text-center">
                                        Ninguna clienta alcanza {{ quickMinTandas() }} tandas distintas.
                                    </p>
                                } @else {
                                    <div class="max-h-56 overflow-y-auto space-y-2 pr-1">
                                        @for (c of prev.candidates; track c.clientId; let idx = $index) {
                                            <div class="flex items-start justify-between gap-3 bg-white rounded-xl px-3 py-2 border border-pink-200">
                                                <div class="min-w-0">
                                                    <p class="text-xs font-black text-pink-950 truncate">
                                                        <span class="text-pink-600 mr-1">#{{ idx + 1 }}</span>{{ c.name }}
                                                    </p>
                                                    @if (c.tandaNames.length > 0) {
                                                        <p class="text-[10px] text-pink-800/85 font-semibold truncate mt-0.5">
                                                            {{ c.tandaNames.join(' · ') }}
                                                        </p>
                                                    }
                                                </div>
                                                <div class="flex items-center gap-1.5 shrink-0">
                                                    <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-pink-100 text-pink-800 border border-pink-300">
                                                        {{ c.qualifyingCount }} {{ c.qualifyingCount === 1 ? 'tanda' : 'tandas' }}
                                                    </span>
                                                    <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-300">
                                                        {{ c.tickets }} {{ c.tickets === 1 ? 'boleto' : 'boletos' }}
                                                    </span>
                                                </div>
                                            </div>
                                        }
                                    </div>
                                }
                            }
                        </div>
                    </div>

                    <div class="p-4 sm:p-5 bg-white border-t border-pink-200 flex flex-col sm:flex-row gap-2.5">
                        <button type="button" (click)="openTandaInFullWizard()" class="rf-btn-soft">
                            📝 Personalizar más opciones
                        </button>
                        <button type="button"
                                [disabled]="creatingQuickTanda() || (quickTandaPreview()?.totalQualified ?? 0) === 0"
                                (click)="createAndOpenTandaRaffle()"
                                class="rf-btn-primary flex-1">
                            @if (creatingQuickTanda()) {
                                <span>⏳ Preparando ruleta...</span>
                            } @else {
                                <span>🎡 Crear y Abrir Ruleta ({{ quickWinnerCount() }} {{ quickWinnerCount() === 1 ? 'ganadora' : 'ganadoras' }})</span>
                            }
                        </button>
                    </div>
                </div>
            </div>
        }
    `
})
export class RafflesComponent implements OnInit {
    private readonly raffleService = inject(RaffleService);
    private readonly toast = inject(ToastService);
    private readonly router = inject(Router);

    readonly purchasePresets: EcosystemPresetCard[] = [
        {
            key: 'compras-1',
            badge: 'Ruleta 1 · Pedidos',
            icon: '👑',
            title: 'Top Clientas con más Compras',
            subtitle: 'Nivel VIP para tus compradoras más constantes. Ganadoras y probabilidad configurables.',
            defaultMinPurchases: 10,
            defaultWinners: 3
        },
        {
            key: 'compras-2',
            badge: 'Ruleta 2 · Pedidos',
            icon: '💎',
            title: 'Clientas Frecuentes',
            subtitle: 'Reconoce a quienes compran seguido en tus lives con filtros por fechas y pedidos.',
            defaultMinPurchases: 5,
            defaultWinners: 3
        },
        {
            key: 'compras-3',
            badge: 'Ruleta 3 · Pedidos',
            icon: '🌸',
            title: 'Comunidad con Compras',
            subtitle: 'Premia a todas las clientas activas desde 2 compras entregadas.',
            defaultMinPurchases: 2,
            defaultWinners: 3
        }
    ];

    raffles = signal<RaffleSummaryDto[]>([]);
    loading = signal(true);
    searchQuery = signal('');
    statusFilter = signal('');
    typeFilter = signal<RaffleTypeFilter>('all');

    filteredRaffles = signal<RaffleSummaryDto[]>([]);

    activeCount = signal(0);
    totalParticipants = signal(0);
    completedCount = signal(0);

    loadingTandaCard = signal(false);
    tandaSummaryPreview = signal<RafflePreviewResponseDto | null>(null);

    showQuickTandaModal = signal(false);
    quickTandaName = signal('Ruleta Clientas en 2+ Tandas 💖');
    quickMinTandas = signal(2);
    quickWinnerCount = signal(1);
    quickWeighted = signal(true);
    loadingQuickPreview = signal(false);
    quickTandaPreview = signal<RafflePreviewResponseDto | null>(null);
    creatingQuickTanda = signal(false);

    purchaseRafflesCount = computed(() => this.raffles().filter(r => !this.isTandaRaffle(r)).length);
    tandaRafflesCount = computed(() => this.raffles().filter(r => this.isTandaRaffle(r)).length);
    existingTandaRaffle = computed(() =>
        this.raffles().find(r => this.isTandaRaffle(r) && (r.status === 'Active' || r.status === 'Draft')) ?? null
    );
    quickMaxWinners = computed(() => Math.max(1, this.quickTandaPreview()?.totalQualified ?? 50));

    ngOnInit() {
        this.loadRaffles();
        this.loadTandaCardSummary();
    }

    loadRaffles() {
        this.loading.set(true);
        const status = this.statusFilter();
        this.raffleService.getRaffles(status || undefined).subscribe({
            next: (data) => {
                this.raffles.set(data);
                this.updateStats(data);
                this.applyFilters();
                this.loading.set(false);
            },
            error: () => {
                this.toast.error('Error al cargar sorteos');
                this.loading.set(false);
            }
        });
    }

    loadTandaCardSummary() {
        this.loadingTandaCard.set(true);
        this.raffleService.getTandaCandidates({ minTandas: 2, useWeightedRandom: true }).subscribe({
            next: (res) => {
                this.tandaSummaryPreview.set(res);
                this.loadingTandaCard.set(false);
            },
            error: () => {
                this.loadingTandaCard.set(false);
            }
        });
    }

    updateStats(data: RaffleSummaryDto[]) {
        this.activeCount.set(data.filter(r => r.status === 'Active').length);
        this.totalParticipants.set(data.reduce((acc, curr) => acc + curr.participantCount, 0));
        this.completedCount.set(data.filter(r => r.status === 'Completed').length);
    }

    setTypeFilter(filter: RaffleTypeFilter) {
        this.typeFilter.set(filter);
        this.applyFilters();
    }

    applyFilters() {
        let result = this.raffles();
        const type = this.typeFilter();
        if (type === 'tandas') {
            result = result.filter(r => this.isTandaRaffle(r));
        } else if (type === 'purchases') {
            result = result.filter(r => !this.isTandaRaffle(r));
        }

        const search = this.searchQuery().toLowerCase().trim();
        if (search) {
            result = result.filter(r => r.name.toLowerCase().includes(search));
        }
        this.filteredRaffles.set(result);
    }

    openPresetWizard(presetKey: 'compras-1' | 'compras-2' | 'compras-3') {
        this.router.navigate(['/admin/raffles/new'], {
            queryParams: { preset: presetKey }
        });
    }

    openQuickTandaModal() {
        this.showQuickTandaModal.set(true);
        this.refreshQuickTandaPreview();
    }

    closeQuickTandaModal() {
        if (this.creatingQuickTanda()) return;
        this.showQuickTandaModal.set(false);
    }

    adjustQuickMinTandas(delta: number) {
        const next = Math.max(1, Math.min(50, this.quickMinTandas() + delta));
        this.quickMinTandas.set(next);
        this.quickTandaName.set(`Ruleta Clientas en ${next}+ Tandas 💖`);
        this.refreshQuickTandaPreview();
    }

    onQuickMinTandasChange(value: number | string) {
        const parsed = Math.max(1, Math.min(50, Math.floor(Number(value) || 1)));
        this.quickMinTandas.set(parsed);
        this.refreshQuickTandaPreview();
    }

    adjustQuickWinners(delta: number) {
        const next = Math.max(1, Math.min(this.quickMaxWinners(), this.quickWinnerCount() + delta));
        this.quickWinnerCount.set(next);
    }

    onQuickWinnersChange(value: number | string) {
        const parsed = Math.max(1, Math.min(this.quickMaxWinners(), Math.floor(Number(value) || 1)));
        this.quickWinnerCount.set(parsed);
    }

    setQuickWeighted(weighted: boolean) {
        this.quickWeighted.set(weighted);
        this.refreshQuickTandaPreview();
    }

    refreshQuickTandaPreview() {
        this.loadingQuickPreview.set(true);
        this.raffleService.getTandaCandidates({
            minTandas: this.quickMinTandas(),
            useWeightedRandom: this.quickWeighted()
        }).subscribe({
            next: (res) => {
                this.quickTandaPreview.set(res);
                if (this.quickWinnerCount() > res.totalQualified && res.totalQualified > 0) {
                    this.quickWinnerCount.set(res.totalQualified);
                }
                this.loadingQuickPreview.set(false);
            },
            error: () => {
                this.loadingQuickPreview.set(false);
                this.toast.error('No se pudo consultar la lista de tandas');
            }
        });
    }

    openTandaInFullWizard() {
        this.showQuickTandaModal.set(false);
        this.router.navigate(['/admin/raffles/new'], {
            queryParams: {
                preset: 'tandas',
                minTandas: this.quickMinTandas(),
                winners: this.quickWinnerCount(),
                weighted: this.quickWeighted() ? '1' : '0'
            }
        });
    }

    createAndOpenTandaRaffle() {
        if (this.creatingQuickTanda()) return;
        const name = this.quickTandaName().trim() || `Ruleta Clientas en ${this.quickMinTandas()}+ Tandas`;
        this.creatingQuickTanda.set(true);

        const raffleDate = new Date().toISOString();
        this.raffleService.createRaffle({
            name,
            description: `Ruleta especial para clientas que han participado en ${this.quickMinTandas()} o más tandas reales.`,
            animationType: 'roulette',
            eligibilityRule: 'tandaCount',
            requiredPurchases: this.quickMinTandas(),
            clientSegmentFilter: 'all',
            newClientsOnly: false,
            frequentClientsOnly: false,
            vipOnly: false,
            useWeightedRandom: this.quickWeighted(),
            maxEntriesPerClient: this.quickWeighted() ? undefined : 1,
            winnerCount: this.quickWinnerCount(),
            raffleDate
        }).pipe(
            switchMap(created =>
                this.raffleService.updateRaffle(created.id, { status: 'Active' }).pipe(
                    switchMap(() => this.raffleService.evaluateRaffle(created.id)),
                    switchMap(() => [created.id])
                )
            )
        ).subscribe({
            next: (createdId) => {
                this.creatingQuickTanda.set(false);
                this.showQuickTandaModal.set(false);
                this.toast.success('Ruleta de tandas lista para girar ✨');
                this.router.navigate(['/admin/raffles', createdId], {
                    queryParams: { openWheel: '1' }
                });
            },
            error: (err) => {
                this.creatingQuickTanda.set(false);
                this.toast.error(err.error?.message || 'Error al crear la ruleta de tandas');
            }
        });
    }

    deleteRaffle(id: string, event: Event) {
        event.preventDefault();
        event.stopPropagation();

        if (confirm('¿Estás segura de que deseas eliminar este sorteo? Esta acción no se puede deshacer.')) {
            this.raffleService.deleteRaffle(id).subscribe({
                next: () => {
                    this.toast.success('Sorteo eliminado con éxito');
                    this.loadRaffles();
                },
                error: () => {
                    this.toast.error('Error al eliminar el sorteo');
                }
            });
        }
    }

    isTandaRaffle(raffle: RaffleSummaryDto): boolean {
        return (raffle.eligibilityRule || '').toLowerCase() === 'tandacount';
    }

    getStatusBadgeClass(status: string): string {
        switch (status) {
            case 'Draft': return 'bg-amber-100 text-amber-900 border border-amber-300';
            case 'Active': return 'bg-pink-100 text-pink-800 border border-pink-300';
            case 'Completed': return 'bg-purple-100 text-purple-900 border border-purple-300';
            case 'Cancelled': return 'bg-stone-100 text-stone-700 border border-stone-300';
            default: return 'bg-pink-100 text-pink-800 border border-pink-300';
        }
    }

    getStatusLabel(status: string): string {
        switch (status) {
            case 'Draft': return '📝 Borrador';
            case 'Active': return '💖 Activo';
            case 'Completed': return '🏆 Completado';
            case 'Cancelled': return '🚫 Cancelado';
            default: return status;
        }
    }

    getRaffleDate(dateStr: string): string {
        const date = new Date(dateStr);
        return date.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
    }

    getAnimationLabel(type: string): string {
        switch (type) {
            case 'roulette': return 'Ruleta giratoria';
            case 'slot': return 'Slot machine';
            case 'elimination': return 'Eliminación';
            case 'confetti': return 'Confetti';
            default: return type;
        }
    }
}
