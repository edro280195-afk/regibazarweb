import { Component, inject, signal, computed, ElementRef, ViewChild, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { switchMap, map } from 'rxjs';
import { RaffleService } from '../../../../core/services/raffle.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
    RaffleDetailDto,
    CreateRaffleDto,
    UpdateRaffleDto,
    SelectWinnerDto,
    RaffleParticipantDto,
    RaffleDrawDto,
    RaffleCandidatePreviewDto
} from '../../../../core/models';
import { RaffleAnimationComponent } from '../raffle-animation/raffle-animation.component';
import { gsap } from 'gsap';

@Component({
    selector: 'app-raffle-detail',
    standalone: true,
    imports: [CommonModule, FormsModule, RaffleAnimationComponent],
    styleUrl: './raffle-detail.component.css',
    template: `
        <div class="rf-detail-shell">
            <div class="rf-detail-container">
                <!-- Top Navigation & Actions -->
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div class="flex flex-wrap items-center gap-2.5">
                        <button type="button" (click)="goBack()" class="rf-btn-soft">
                            ← Volver
                        </button>

                        @if (!isNew() && raffle()) {
                            <a [href]="'/live/' + raffle()!.id" target="_blank" class="rf-btn-primary">
                                📺 Pantalla Live
                            </a>
                            <span class="px-3.5 py-1.5 rounded-full text-xs font-black border"
                                  [class]="isTandaRule() ? 'bg-purple-100 text-purple-900 border-purple-300' : 'bg-pink-100 text-pink-900 border-pink-300'">
                                {{ isTandaRule() ? '🔁 Clientas de Tandas' : '🛍️ Clientas por Compras' }}
                            </span>
                        }
                    </div>

                    <div class="flex flex-wrap items-center gap-2">
                        @if (!isNew() && raffle()?.status === 'Draft') {
                            <button type="button" (click)="activateRaffle()" class="rf-btn-lilac">
                                🚀 Activar Sorteo
                            </button>
                        }
                        @if (!isNew() && raffle()) {
                            <button type="button" (click)="confirmDelete()" [disabled]="deleting()" class="rf-btn-danger">
                                🗑️ Eliminar
                            </button>
                        }
                    </div>
                </div>

                <!-- Wizard Progress -->
                <div class="flex items-center justify-center">
                    <div class="rf-wizard-bar">
                        @for (step of [1, 2, 3]; track step) {
                            <button type="button" (click)="goToStep(step)"
                                    class="rf-wizard-step-btn"
                                    [class.is-active]="currentStep() === step">
                                <span class="w-6 h-6 rounded-full border-2 border-current flex items-center justify-center text-xs font-black">{{ step }}</span>
                                <span class="uppercase tracking-wider hidden sm:inline">
                                    {{ step === 1 ? 'Identidad' : step === 2 ? 'Participantes' : 'Ruleta' }}
                                </span>
                            </button>
                            @if (step < 3) {
                                <div class="w-3 sm:w-5 h-px bg-pink-300"></div>
                            }
                        }
                    </div>
                </div>

                @if (loading()) {
                    <div class="shimmer h-[460px] rounded-[2rem]"></div>
                } @else {
                    <div class="relative">
                        <!-- STEP 1: IDENTITY & PRIZE -->
                        <div id="step-1" class="wizard-step" [class.hidden]="currentStep() !== 1">
                            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                                <div class="rf-panel space-y-5">
                                    <div class="space-y-1">
                                        <h2 class="text-2xl sm:text-3xl font-black text-pink-950 font-display">Prepara tu Sorteo ✨</h2>
                                        <p class="text-pink-700 font-semibold text-sm">Define el nombre, premio y cantidad libre de ganadoras</p>
                                    </div>

                                    <div class="space-y-4">
                                        <div>
                                            <label class="rf-label">Nombre del Evento</label>
                                            <input class="rf-input"
                                                   [(ngModel)]="form.name" name="name"
                                                   placeholder="Ej: Ruleta Clientas en 2+ Tandas 💖" />
                                        </div>

                                        <div>
                                            <label class="rf-label">Descripción del Premio</label>
                                            <textarea class="rf-input rf-textarea"
                                                      [(ngModel)]="form.description" name="description"
                                                      placeholder="Cuéntales qué ganarán..."></textarea>
                                        </div>

                                        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div>
                                                <label class="rf-label">🏆 Nº Ganadoras (libre)</label>
                                                <div class="flex items-center gap-2">
                                                    <button type="button" (click)="adjustFormWinnerCount(-1)" class="rf-step-btn">−</button>
                                                    <input class="rf-input flex-1 text-center font-black"
                                                           type="number" min="1" max="500" inputmode="numeric"
                                                           [(ngModel)]="form.winnerCount" name="winnerCount"
                                                           (ngModelChange)="syncSpinCountFromForm()" />
                                                    <button type="button" (click)="adjustFormWinnerCount(1)" class="rf-step-btn">+</button>
                                                </div>
                                            </div>
                                            <div>
                                                <label class="rf-label">📅 Fecha del Evento</label>
                                                <input class="rf-input" type="datetime-local"
                                                       [(ngModel)]="form.raffleDate" name="raffleDate" />
                                            </div>
                                        </div>
                                    </div>

                                    <div class="pt-3">
                                        <button type="button" (click)="goToStep(2)" class="rf-btn-primary w-full text-base">
                                            Siguiente: Elegir Clientas (Compras o Tandas) ➔
                                        </button>
                                    </div>
                                </div>

                                <div class="rf-panel-tinted space-y-4">
                                    <h3 class="text-lg font-black text-pink-950 flex items-center gap-2">
                                        <span>📸</span> Visuales del Sorteo (Opcional)
                                    </h3>
                                    <div>
                                        <label class="rf-label">URL Imagen Principal</label>
                                        <input class="rf-input" [(ngModel)]="form.imageUrl" name="imageUrl" placeholder="https://..." />
                                    </div>
                                    <div>
                                        <label class="rf-label">URL Imagen Social Share</label>
                                        <input class="rf-input" [(ngModel)]="form.socialShareImageUrl" name="socialShareImageUrl" placeholder="https://..." />
                                    </div>
                                    <div class="aspect-video w-full rounded-2xl bg-white border-2 border-dashed border-pink-300 overflow-hidden flex items-center justify-center">
                                        @if (form.imageUrl) {
                                            <img [src]="form.imageUrl" class="w-full h-full object-cover" alt="Vista previa" />
                                        } @else {
                                            <div class="text-center p-6">
                                                <span class="text-4xl block mb-2">{{ isTandaRule() ? '🎡' : '🎁' }}</span>
                                                <p class="text-xs font-bold text-pink-600">Vista previa del sorteo</p>
                                            </div>
                                        }
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- STEP 2: ELIGIBILITY (PURCHASES OR TANDAS) & LIVE DB PREVIEW -->
                        <div id="step-2" class="wizard-step" [class.hidden]="currentStep() !== 2">
                            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                                <div class="rf-panel space-y-5">
                                    <div class="space-y-1">
                                        <h2 class="text-2xl sm:text-3xl font-black text-pink-950 font-display">Reglas de Calificación 📏</h2>
                                        <p class="text-pink-700 font-semibold text-sm">Elige si la ruleta consulta pedidos entregados o participación en tandas</p>
                                    </div>

                                    <!-- Selector de Fuente de Participantes -->
                                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <button type="button" (click)="setEligibilityMode('purchaseCount')"
                                                class="rf-choice" [class.is-pink-active]="!isTandaRule()">
                                            <p class="text-sm font-black text-pink-950">🛍️ Clientas por Compras</p>
                                            <p class="text-xs text-pink-800/85 font-semibold mt-0.5">Filtra por pedidos entregados y monto</p>
                                        </button>
                                        <button type="button" (click)="setEligibilityMode('tandaCount')"
                                                class="rf-choice" [class.is-lilac-active]="isTandaRule()">
                                            <p class="text-sm font-black text-pink-950">🔁 Clientas en Tandas</p>
                                            <p class="text-xs text-purple-900/85 font-semibold mt-0.5">Consulta tandas reales (ej. 2 o más tandas)</p>
                                        </button>
                                    </div>

                                    @if (isTandaRule()) {
                                        <div class="rf-subbox-lilac space-y-2.5">
                                            <label class="rf-label">🔁 Mínimo de tandas distintas</label>
                                            <div class="flex items-center gap-2 max-w-xs">
                                                <button type="button" (click)="adjustRequiredCount(-1)" class="rf-step-btn rf-step-btn-lilac">−</button>
                                                <input class="rf-input flex-1 text-center font-black"
                                                       type="number" min="1" max="50" inputmode="numeric"
                                                       [(ngModel)]="form.requiredPurchases" name="minTandas"
                                                       (ngModelChange)="schedulePreview()" />
                                                <button type="button" (click)="adjustRequiredCount(1)" class="rf-step-btn rf-step-btn-lilac">+</button>
                                            </div>
                                            <p class="text-xs text-purple-900/85 font-semibold">
                                                Cuenta tandas distintas completadas y activas (excluye tandas canceladas de prueba automáticamente).
                                            </p>
                                        </div>
                                    } @else {
                                        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div>
                                                <label class="rf-label">🛍️ Compras Requeridas</label>
                                                <div class="flex items-center gap-2">
                                                    <button type="button" (click)="adjustRequiredCount(-1)" class="rf-step-btn">−</button>
                                                    <input class="rf-input flex-1 text-center font-black"
                                                           type="number" min="1" inputmode="numeric"
                                                           [(ngModel)]="form.requiredPurchases" name="requiredPurchases"
                                                           (ngModelChange)="schedulePreview()" />
                                                    <button type="button" (click)="adjustRequiredCount(1)" class="rf-step-btn">+</button>
                                                </div>
                                            </div>
                                            <div>
                                                <label class="rf-label">💵 Monto Mín. por Pedido ($)</label>
                                                <input class="rf-input" type="number" min="0" step="10" inputmode="decimal"
                                                       [(ngModel)]="form.minOrderTotal" name="minOrderTotal"
                                                       (ngModelChange)="schedulePreview()" />
                                            </div>
                                        </div>
                                    }

                                    <!-- Probabilidad configurable -->
                                    <div class="rf-subbox space-y-2.5">
                                        <label class="rf-label !mb-0">⚖️ Probabilidad en la ruleta</label>
                                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                            <button type="button" (click)="setWeightedMode(true)"
                                                    class="rf-choice" [class.is-pink-active]="form.useWeightedRandom">
                                                <p class="text-xs font-black text-pink-950">
                                                    ⚖️ Ponderada ({{ isTandaRule() ? 'por # de tandas' : 'por # de compras' }})
                                                </p>
                                                <p class="text-[11px] text-pink-800/85 font-semibold mt-0.5">
                                                    {{ isTandaRule() ? '6 tandas = 6 boletos · 3 tandas = 3 boletos' : 'Más pedidos = más boletos en el sorteo' }}
                                                </p>
                                            </button>
                                            <button type="button" (click)="setWeightedMode(false)"
                                                    class="rf-choice" [class.is-lilac-active]="!form.useWeightedRandom">
                                                <p class="text-xs font-black text-pink-950">🎯 Probabilidad igual (1:1)</p>
                                                <p class="text-[11px] text-pink-800/85 font-semibold mt-0.5">Todas las calificadas tienen 1 boleto</p>
                                            </button>
                                        </div>
                                    </div>

                                    <!-- Rango de fechas opcional -->
                                    <div class="rf-subbox space-y-3">
                                        <label class="rf-label !mb-0">
                                            📅 {{ isTandaRule() ? 'Rango de fechas de tandas (opcional)' : 'Rango de fechas de compra (opcional)' }}
                                        </label>
                                        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            <div>
                                                <label class="text-[11px] font-black text-pink-700 uppercase tracking-wider mb-1 block">Desde</label>
                                                <input class="rf-input" type="datetime-local"
                                                       [(ngModel)]="form.dateRangeStart" name="dateRangeStart" (change)="schedulePreview()" />
                                            </div>
                                            <div>
                                                <label class="text-[11px] font-black text-pink-700 uppercase tracking-wider mb-1 block">Hasta</label>
                                                <input class="rf-input" type="datetime-local"
                                                       [(ngModel)]="form.dateRangeEnd" name="dateRangeEnd" (change)="schedulePreview()" />
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <label class="rf-label">Segmento de Clientas</label>
                                        <select class="rf-input"
                                                [(ngModel)]="form.clientFilter" name="clientFilter" (change)="schedulePreview()">
                                            <option value="all">💖 Todas las clientas</option>
                                            <option value="new">🌟 Solo clientas nuevas</option>
                                            <option value="frequent">🔄 Solo clientas frecuentes</option>
                                            <option value="newAndFrequent">💕 Nuevas + Frecuentes</option>
                                            <option value="vip">👑 Solo VIP</option>
                                        </select>
                                    </div>

                                    <div class="flex gap-3 pt-2">
                                        <button type="button" (click)="goToStep(1)" class="rf-btn-soft">
                                            ← Volver
                                        </button>
                                        <button type="button" (click)="goToStep(3)" class="rf-btn-primary flex-1 text-base">
                                            Siguiente: Animación ➔
                                        </button>
                                    </div>
                                </div>

                                <!-- Live DB Preview Card -->
                                <div class="rf-panel-tinted space-y-5">
                                    <div class="flex items-center justify-between gap-2">
                                        <h3 class="text-lg font-black text-pink-950 flex items-center gap-2">
                                            <span>💫</span> Vista Previa en Vivo (BD)
                                        </h3>
                                        <button type="button" (click)="runLivePreview()" [disabled]="evaluatingPreview()" class="rf-btn-soft !min-h-9 !py-1.5 !px-3.5 text-xs">
                                            ↻ Actualizar
                                        </button>
                                    </div>

                                    <div class="text-center py-3 space-y-3">
                                        @if (evaluatingPreview()) {
                                            <div class="animate-pulse flex flex-col items-center gap-3 py-6">
                                                <div class="w-24 h-24 rounded-full bg-pink-200 flex items-center justify-center text-3xl">🔄</div>
                                                <p class="font-black text-pink-700 text-base">Consultando base de datos...</p>
                                            </div>
                                        } @else {
                                            <div class="flex items-center justify-center gap-4">
                                                <div class="w-32 h-32 rounded-full bg-white shadow-lg flex flex-col items-center justify-center border-4 border-pink-300">
                                                    <span class="text-4xl font-black text-pink-700">{{ previewQualifiedCount() }}</span>
                                                    <span class="text-[10px] font-black text-pink-600 uppercase">Clientas</span>
                                                </div>
                                                <div class="w-28 h-28 rounded-full bg-white shadow-md flex flex-col items-center justify-center border-4 border-purple-300">
                                                    <span class="text-3xl font-black text-purple-700">{{ previewTicketsCount() }}</span>
                                                    <span class="text-[10px] font-black text-purple-600 uppercase">Boletos</span>
                                                </div>
                                            </div>
                                            <p class="text-xs font-bold text-pink-900">
                                                {{ form.useWeightedRandom ? 'Probabilidad ponderada activa' : 'Probabilidad igual 1:1 activa' }}
                                                · Se elegirán <strong>{{ form.winnerCount }}</strong> {{ form.winnerCount === 1 ? 'ganadora' : 'ganadoras' }}
                                            </p>
                                        }
                                    </div>

                                    @if (liveCandidates().length > 0) {
                                        <div class="rounded-2xl bg-white border border-pink-200 p-4 space-y-2.5 shadow-sm">
                                            <p class="text-[11px] font-black text-pink-700 uppercase tracking-wider">
                                                Clientas que entran a la ruleta ({{ liveCandidates().length }})
                                            </p>
                                            <div class="max-h-72 overflow-y-auto space-y-2 pr-1">
                                                @for (c of liveCandidates(); track c.clientId; let i = $index) {
                                                    <div class="flex items-start justify-between gap-2 bg-pink-50 rounded-xl px-3 py-2 border border-pink-200">
                                                        <div class="min-w-0">
                                                            <p class="text-xs font-black text-pink-950 truncate">
                                                                <span class="text-pink-600 mr-1">#{{ i + 1 }}</span>{{ c.name }}
                                                            </p>
                                                            @if (c.tandaNames.length > 0) {
                                                                <p class="text-[10px] text-pink-800/85 font-semibold truncate mt-0.5">
                                                                    {{ c.tandaNames.join(' · ') }}
                                                                </p>
                                                            }
                                                        </div>
                                                        <div class="flex items-center gap-1 shrink-0">
                                                            <span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-white border border-pink-300 text-pink-800">
                                                                {{ c.qualifyingCount }} {{ isTandaRule() ? (c.qualifyingCount === 1 ? 'tanda' : 'tandas') : (c.qualifyingCount === 1 ? 'compra' : 'compras') }}
                                                            </span>
                                                            <span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-100 text-purple-900 border border-purple-300">
                                                                {{ c.tickets }}🎟️
                                                            </span>
                                                        </div>
                                                    </div>
                                                }
                                            </div>
                                        </div>
                                    }
                                </div>
                            </div>
                        </div>

                        <!-- STEP 3: ANIMATION & FINAL REVIEW -->
                        <div id="step-3" class="wizard-step" [class.hidden]="currentStep() !== 3">
                            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                                <div class="rf-panel space-y-5">
                                    <div class="space-y-1">
                                        <h2 class="text-2xl sm:text-3xl font-black text-pink-950 font-display">Gran Final 🎬</h2>
                                        <p class="text-pink-700 font-semibold text-sm">Elige cómo se revelará cada ganadora</p>
                                    </div>

                                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        <button type="button" (click)="form.animationType = 'roulette'"
                                                class="rf-anim-tile" [class.is-active]="form.animationType === 'roulette'">
                                            <span class="text-3xl block mb-1">🎡</span>
                                            <span class="text-xs font-black uppercase">Ruleta</span>
                                        </button>
                                        <button type="button" (click)="form.animationType = 'slot'"
                                                class="rf-anim-tile" [class.is-active]="form.animationType === 'slot'">
                                            <span class="text-3xl block mb-1">🎰</span>
                                            <span class="text-xs font-black uppercase">Slot</span>
                                        </button>
                                        <button type="button" (click)="form.animationType = 'elimination'"
                                                class="rf-anim-tile" [class.is-active]="form.animationType === 'elimination'">
                                            <span class="text-3xl block mb-1">⚡</span>
                                            <span class="text-xs font-black uppercase">Elimina</span>
                                        </button>
                                        <button type="button" (click)="form.animationType = 'confetti'"
                                                class="rf-anim-tile" [class.is-active]="form.animationType === 'confetti'">
                                            <span class="text-3xl block mb-1">🎊</span>
                                            <span class="text-xs font-black uppercase">Regalo</span>
                                        </button>
                                    </div>

                                    <div class="rf-subbox space-y-1.5">
                                        <p class="text-lg font-black text-pink-950">{{ form.name || 'Sorteo sin nombre' }}</p>
                                        <p class="text-xs font-bold text-pink-800">
                                            {{ isTandaRule() ? '🔁 Clientas con ≥ ' + form.requiredPurchases + ' tandas' : '🛍️ Clientas con ≥ ' + form.requiredPurchases + ' compras' }}
                                            · {{ previewQualifiedCount() }} participantes · 🏆 {{ form.winnerCount }} {{ form.winnerCount === 1 ? 'ganadora' : 'ganadoras' }}
                                            · {{ form.useWeightedRandom ? '⚖️ Ponderada' : '🎯 Igual 1:1' }}
                                        </p>
                                    </div>

                                    <div class="flex gap-3 pt-2">
                                        <button type="button" (click)="goToStep(2)" class="rf-btn-soft">
                                            ← Volver
                                        </button>
                                        <button type="button" (click)="saveRaffle()" [disabled]="saving()" class="rf-btn-primary flex-1 text-base">
                                            @if (saving()) {
                                                <span>⏳ Guardando...</span>
                                            } @else {
                                                <span>✨ {{ isNew() ? 'Guardar y Cargar Participantes' : 'Guardar Cambios' }}</span>
                                            }
                                        </button>
                                    </div>
                                </div>

                                <div class="rf-preview-stage">
                                    <div class="flex items-center justify-between px-2 pb-2 z-10">
                                        <span class="text-[10px] font-black text-pink-300 bg-pink-500/20 px-3 py-1 rounded-full border border-pink-400/40">LIVE PREVIEW</span>
                                        <span class="text-[11px] font-bold text-pink-200">{{ previewWheelParticipants().length }} en muestra</span>
                                    </div>
                                    <div class="flex-1 flex items-center justify-center">
                                        <app-raffle-animation
                                            [participants]="previewWheelParticipants()"
                                            [animationType]="$any(form.animationType)"
                                            [isPreview]="true">
                                        </app-raffle-animation>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Management View (Only if saved) -->
                    @if (!isNew() && raffle()) {
                        <div class="mt-4 space-y-6">
                            <hr class="border-pink-300/60" />

                            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                                <!-- Participants List -->
                                <div class="rf-panel">
                                    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
                                        <div>
                                            <h2 class="text-xl sm:text-2xl font-black text-pink-950 font-display flex items-center gap-2">
                                                <span>👥</span> Participantes ({{ participants().length }})
                                            </h2>
                                            <p class="text-xs font-semibold text-pink-700">
                                                {{ isTandaRule() ? 'Clientas calificadas por tandas reales' : 'Clientas calificadas por compras' }}
                                            </p>
                                        </div>
                                        <button type="button" (click)="evaluateRaffle()" [disabled]="evaluating()" class="rf-btn-lilac !min-h-10 text-xs">
                                            @if (evaluating()) {
                                                <span>⏳ Actualizando...</span>
                                            } @else {
                                                <span>🔍 Actualizar desde BD</span>
                                            }
                                        </button>
                                    </div>

                                    <div class="relative mb-4">
                                        <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-pink-500 pointer-events-none">🔎</span>
                                        <input type="text"
                                               [value]="searchTerm()"
                                               (input)="onSearchChange($event)"
                                               placeholder="Buscar clienta por nombre..."
                                               class="rf-input !pl-10">
                                    </div>

                                    @if (participants().length === 0) {
                                        <div class="py-14 text-center space-y-3">
                                            <span class="text-5xl block">📪</span>
                                            <p class="text-pink-700 font-bold text-sm">Sin participantes evaluados aún</p>
                                            <button type="button" (click)="evaluateRaffle()" class="rf-btn-primary">
                                                🔍 Consultar ahora
                                            </button>
                                        </div>
                                    } @else {
                                        <div class="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                                            @for (p of filteredParticipants(); track p.clientId) {
                                                <div class="rf-participant-row" [class.is-winner]="p.isWinner">
                                                    <div class="flex items-start gap-3 min-w-0">
                                                        <div class="w-10 h-10 rounded-xl bg-pink-100 border border-pink-300 flex items-center justify-center text-lg shrink-0">
                                                            {{ p.isWinner ? '🏆' : (isTandaRule() ? '🔁' : '👑') }}
                                                        </div>
                                                        <div class="min-w-0">
                                                            <p class="font-black text-pink-950 text-sm truncate">
                                                                {{ p.client.name }}
                                                                @if (isPreselected(p.clientId)) {
                                                                    <span class="text-xs text-pink-500 ml-1">✨</span>
                                                                }
                                                            </p>
                                                            <p class="text-xs font-bold text-pink-800 mt-0.5">
                                                                @if (isTandaRule()) {
                                                                    {{ p.qualifyingOrders }} {{ p.qualifyingOrders === 1 ? 'tanda' : 'tandas' }}
                                                                } @else {
                                                                    {{ p.qualifyingOrders }} {{ p.qualifyingOrders === 1 ? 'compra calificada' : 'compras calificadas' }}
                                                                }
                                                                · {{ spinWeighted() ? (p.qualifyingOrders || 1) : 1 }} {{ (spinWeighted() ? (p.qualifyingOrders || 1) : 1) === 1 ? 'boleto' : 'boletos' }}
                                                            </p>
                                                            @if (p.tandaNames && p.tandaNames.length > 0) {
                                                                <p class="text-[11px] text-purple-800 font-semibold mt-0.5 break-words">
                                                                    {{ p.tandaNames.join(' · ') }}
                                                                </p>
                                                            }
                                                        </div>
                                                    </div>

                                                    <div class="flex items-center gap-2 shrink-0">
                                                        @if (p.isWinner) {
                                                            <span class="px-2.5 py-1 bg-amber-200 text-amber-950 border border-amber-400 rounded-lg text-[10px] font-black uppercase">GANADORA</span>
                                                        }

                                                        <label class="relative inline-flex items-center cursor-pointer" title="Preseleccionar (interno)">
                                                            <input type="checkbox"
                                                                   class="sr-only peer"
                                                                   [checked]="isPreselected(p.clientId)"
                                                                   (change)="togglePreselected(p.clientId)">
                                                            <div class="w-9 h-9 bg-white border-2 border-pink-300 peer-checked:bg-pink-600 peer-checked:border-pink-600 rounded-xl flex items-center justify-center transition-all">
                                                                <span class="text-white text-sm opacity-0 peer-checked:opacity-100 transition-opacity">✨</span>
                                                            </div>
                                                        </label>
                                                    </div>
                                                </div>
                                            }
                                        </div>
                                    }
                                </div>

                                <!-- Arena / Execute Raffle Panel -->
                                <div class="rf-arena-card">
                                    <div class="absolute -top-12 -right-12 text-[10rem] opacity-15 pointer-events-none select-none">🎡</div>
                                    <h2 class="text-2xl font-black font-display mb-5 flex items-center gap-2.5 relative z-10 text-white">
                                        <span>🎡</span> Ejecutar Ruleta
                                    </h2>

                                    @if (participants().length === 0) {
                                        <p class="text-pink-100 font-bold text-center py-14 bg-black/20 rounded-2xl border border-white/25 relative z-10">
                                            Primero actualiza la lista de participantes para habilitar la ruleta.
                                        </p>
                                    } @else {
                                        <div class="space-y-5 relative z-10">
                                            @if (raffle()?.status !== 'Completed' && availableParticipants().length > 0) {
                                                <div class="rf-arena-subpanel space-y-4">
                                                    <div class="flex items-center justify-between gap-2 text-xs font-bold text-pink-100">
                                                        <span>Disponibles en ruleta: <strong class="text-white">{{ availableParticipants().length }}</strong></span>
                                                        <span>Total boletos: <strong class="text-white">{{ activeTicketsTotal() }}</strong></span>
                                                    </div>

                                                    <!-- Cantidad libre de ganadoras -->
                                                    <div>
                                                        <label class="text-[11px] font-black uppercase tracking-wider text-pink-100 block mb-2">
                                                            🏆 ¿Cuántas ganadoras sacar en este giro?
                                                        </label>
                                                        <div class="flex items-center gap-2">
                                                            <button type="button" (click)="adjustSpinWinnerCount(-1)" class="rf-arena-step-btn">−</button>
                                                            <input type="number" min="1" [max]="availableParticipants().length" inputmode="numeric"
                                                                   [ngModel]="spinWinnerCount()"
                                                                   (ngModelChange)="onSpinWinnerCountChange($event)"
                                                                   class="flex-1 min-h-11 rounded-xl bg-white text-pink-950 text-center font-black text-lg px-3 border-2 border-pink-200 outline-none" />
                                                            <button type="button" (click)="adjustSpinWinnerCount(1)" class="rf-arena-step-btn">+</button>
                                                        </div>
                                                    </div>

                                                    <!-- Switch Ponderada vs Igual 1:1 -->
                                                    <div>
                                                        <label class="text-[11px] font-black uppercase tracking-wider text-pink-100 block mb-2">
                                                            ⚖️ Modo de probabilidad
                                                        </label>
                                                        <div class="grid grid-cols-2 gap-2">
                                                            <button type="button" (click)="onSpinWeightedToggle(true)"
                                                                    class="rf-arena-mode-btn" [class.is-selected]="spinWeighted()">
                                                                ⚖️ Ponderada
                                                            </button>
                                                            <button type="button" (click)="onSpinWeightedToggle(false)"
                                                                    class="rf-arena-mode-btn" [class.is-selected]="!spinWeighted()">
                                                                🎯 Igual (1:1)
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                                                        <button type="button" (click)="selectRandomWinners()" class="rf-btn-white-hero w-full min-h-14 text-base">
                                                            🎡 Girar Ruleta Aquí
                                                        </button>
                                                        <a [href]="'/live/' + raffleId + '?winners=' + spinWinnerCount() + '&weighted=' + (spinWeighted() ? '1' : '0')" target="_blank" class="rf-arena-ghost-btn w-full">
                                                            📺 Abrir en Live
                                                        </a>
                                                    </div>
                                                </div>
                                            }

                                            <!-- Ganadoras ya seleccionadas -->
                                            @if (allWinners().length > 0) {
                                                <div class="rf-arena-subpanel space-y-4">
                                                    <div class="flex items-center justify-between gap-2">
                                                        <p class="text-xs font-black uppercase tracking-[0.16em] text-amber-200">
                                                            Ganadoras Seleccionadas ({{ allWinners().length }})
                                                        </p>
                                                        @if (raffle()?.status !== 'Completed') {
                                                            <button type="button" (click)="resetDraws()" [disabled]="resetting()"
                                                                    class="text-xs font-black bg-white/20 hover:bg-white/30 border border-white/40 text-white px-3 py-1 rounded-full cursor-pointer">
                                                                {{ resetting() ? '⏳...' : '🔄 Reiniciar' }}
                                                            </button>
                                                        }
                                                    </div>

                                                    <div class="space-y-2">
                                                        @for (w of allWinners(); track w.id; let idx = $index) {
                                                            <div class="flex items-center justify-between gap-3 p-3 bg-white/15 rounded-2xl border border-white/30">
                                                                <div class="flex items-center gap-2.5 min-w-0">
                                                                    <span class="text-xl">👑</span>
                                                                    <span class="font-black text-base text-white truncate">#{{ idx + 1 }} {{ w.client.name }}</span>
                                                                </div>
                                                                <span class="text-[11px] font-black bg-white text-pink-900 px-2.5 py-0.5 rounded-full shrink-0">
                                                                    {{ w.qualifyingOrders }} {{ isTandaRule() ? 'tandas' : 'compras' }}
                                                                </span>
                                                            </div>
                                                        }
                                                    </div>

                                                    @if (raffle()?.status !== 'Completed') {
                                                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                                                            <button type="button" (click)="announceWinner()" [disabled]="announcing()" class="rf-arena-gold-btn w-full">
                                                                @if (announcing()) {
                                                                    <span>⏳ Anunciando...</span>
                                                                } @else {
                                                                    <span>📢 Finalizar y Anunciar</span>
                                                                }
                                                            </button>
                                                            <button type="button" (click)="generateAndDownload()" class="rf-arena-ghost-btn w-full !min-h-12 text-sm">
                                                                📸 Imagen para Historias
                                                            </button>
                                                        </div>
                                                    } @else {
                                                        <div class="p-4 bg-white/15 border border-white/30 rounded-2xl text-center space-y-2">
                                                            <p class="text-xs font-black text-amber-200 uppercase tracking-widest">Sorteo Finalizado ✨</p>
                                                            <button type="button" (click)="generateAndDownload()"
                                                                    class="text-xs font-black text-white underline underline-offset-4 cursor-pointer">
                                                                📥 Descargar imagen de ganadoras
                                                            </button>
                                                        </div>
                                                    }
                                                </div>
                                            }
                                        </div>
                                    }
                                </div>
                            </div>

                            <!-- Social Canvas Section -->
                            @if (showImageCanvas()) {
                                <div class="rf-panel">
                                    <div class="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                                        <div class="space-y-4">
                                            <h2 class="text-3xl font-black text-pink-950 font-display">Arte de Victoria 🎨</h2>
                                            <p class="text-pink-800 font-semibold text-sm">Imagen lista para compartir a tus ganadoras en redes sociales.</p>
                                            <div class="flex flex-wrap gap-3">
                                                <button type="button" (click)="downloadSocialImage()" class="rf-btn-primary">
                                                    📥 Descargar PNG
                                                </button>
                                                <button type="button" (click)="showImageCanvas.set(false)" class="rf-btn-soft">
                                                    Cerrar
                                                </button>
                                            </div>
                                        </div>
                                        <div>
                                            <canvas #socialCanvas class="w-full rounded-3xl shadow-xl border-4 border-pink-200"></canvas>
                                        </div>
                                    </div>
                                </div>
                            }

                            <!-- History Section -->
                            @if (draws().length > 0) {
                                <div class="space-y-4">
                                    <h3 class="text-xl font-black text-pink-950 font-display flex items-center gap-2">
                                        <span>📜</span> Historial de Giros ({{ draws().length }})
                                    </h3>
                                    <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                                        @for (d of draws(); track d.id) {
                                            <div class="rf-panel !p-4">
                                                <p class="text-base font-black text-pink-950">{{ d.winner?.name || 'Participante' }}</p>
                                                <p class="text-[11px] font-bold text-pink-600 uppercase tracking-wider mt-1">
                                                    {{ getDrawDate(d.drawDate) }} • {{ d.selectionMethod }}
                                                </p>
                                                @if (d.notes) {
                                                    <p class="text-xs text-pink-800 italic mt-2 bg-pink-50 border border-pink-200 p-2.5 rounded-xl">"{{ d.notes }}"</p>
                                                }
                                            </div>
                                        }
                                    </div>
                                </div>
                            }
                        </div>
                    }
                }
            </div>
        </div>

        @if (showAnimation() && raffle()) {
            <app-raffle-animation
                #raffleAnim
                [participants]="animationParticipants()"
                [animationType]="animType"
                [winnerNames]="animationWinnerNames()"
                [customTitle]="raffle()?.name"
                (close)="onAnimationClose()"
                (startRequested)="handleStartRequested()">
            </app-raffle-animation>
        }

        <canvas #socialCanvas class="hidden" style="display: none;"></canvas>
    `
})
export class RaffleDetailComponent implements OnInit, OnDestroy {
    private readonly raffleService = inject(RaffleService);
    private readonly toast = inject(ToastService);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);

    private previewTimer: ReturnType<typeof setTimeout> | null = null;
    private autoOpenWheel = false;

    raffle = signal<RaffleDetailDto | null>(null);
    participants = signal<RaffleParticipantDto[]>([]);
    draws = signal<RaffleDrawDto[]>([]);
    loading = signal(true);
    refreshing = signal(false);
    evaluating = signal(false);
    selecting = signal(false);
    announcing = signal(false);
    saving = signal(false);
    deleting = signal(false);
    resetting = signal(false);
    isNew = signal(false);
    manualWinnerId = signal<number | null>(null);
    showAnimation = signal(false);
    animationWinnerNames = signal<string[]>([]);
    animationParticipants = signal<{ id: string; name: string }[]>([]);
    animationWinners = signal<string[]>([]);
    showImageCanvas = signal(false);

    spinWinnerCount = signal(1);
    spinWeighted = signal(true);

    evaluatingPreview = signal(false);
    liveCandidates = signal<RaffleCandidatePreviewDto[]>([]);
    previewQualifiedCount = signal(0);
    previewTicketsCount = signal(0);

    searchTerm = signal('');
    filteredParticipants = computed(() => {
        const term = this.searchTerm().toLowerCase().trim();
        const parts = this.participants();
        if (!term) return parts;
        return parts.filter(p => p.client.name.toLowerCase().includes(term));
    });

    currentStep = signal(1);

    previewWheelParticipants = computed(() => {
        const live = this.liveCandidates();
        if (live.length > 0) {
            return live.slice(0, 24).map(c => ({ id: c.clientId.toString(), name: c.name }));
        }
        const saved = this.participants();
        if (saved.length > 0) {
            return saved.slice(0, 24).map(p => ({ id: p.clientId.toString(), name: p.client.name }));
        }
        return [
            { id: '1', name: 'Saldaña Maru' },
            { id: '2', name: 'Wendy Garcia' },
            { id: '3', name: 'Melanye Gari' },
            { id: '4', name: 'Rubi Vara' }
        ];
    });

    activeTicketsTotal = computed(() => {
        const weighted = this.spinWeighted();
        return this.availableParticipants().reduce((sum, p) => sum + (weighted ? Math.max(1, p.qualifyingOrders || 1) : 1), 0);
    });

    @ViewChild('socialCanvas') socialCanvas!: ElementRef<HTMLCanvasElement>;
    @ViewChild('raffleAnim') raffleAnim?: RaffleAnimationComponent;

    get animType(): 'roulette' | 'slot' | 'confetti' | 'elimination' {
        const t = this.raffle()?.animationType;
        if (t === 'slot' || t === 'confetti' || t === 'elimination') return t;
        return 'roulette';
    }

    allWinners = (): RaffleParticipantDto[] => this.participants().filter(p => p.isWinner);
    availableParticipants = (): RaffleParticipantDto[] => this.participants().filter(p => !p.isWinner);
    isTandaRule = (): boolean => (this.form.eligibilityRule || '').toLowerCase() === 'tandacount';

    form = {
        name: '',
        description: '',
        imageUrl: '',
        socialShareImageUrl: '',
        animationType: 'roulette',
        eligibilityRule: 'purchaseCount',
        requiredPurchases: 2,
        minOrderTotal: 0,
        clientFilter: 'all',
        useWeightedRandom: true,
        winnerCount: 1,
        dateRangeStart: '',
        dateRangeEnd: '',
        raffleDate: ''
    };

    public raffleId: string | null = null;

    ngOnInit() {
        this.route.paramMap.subscribe(params => {
            this.raffleId = params.get('id');
            const qp = this.route.snapshot.queryParamMap;
            this.autoOpenWheel = qp.get('openWheel') === '1';

            if (this.raffleId === 'new') {
                this.isNew.set(true);
                this.loading.set(false);
                const now = new Date();
                this.form.raffleDate = this.toLocalDateTimeInput(now);
                this.applyPresetFromQueryParams(qp);
                this.runLivePreview();
            } else {
                this.isNew.set(false);
                this.loadRaffle();
            }
        });
    }

    ngOnDestroy() {
        if (this.previewTimer) clearTimeout(this.previewTimer);
    }

    private toLocalDateTimeInput(date: Date): string {
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }

    private applyPresetFromQueryParams(qp: { get(name: string): string | null }) {
        const preset = qp.get('preset');
        if (!preset) return;

        if (preset === 'tandas') {
            const minTandas = Math.max(1, Number(qp.get('minTandas') || 2));
            const winners = Math.max(1, Number(qp.get('winners') || 1));
            const weighted = qp.get('weighted') !== '0';
            this.form.eligibilityRule = 'tandaCount';
            this.form.requiredPurchases = minTandas;
            this.form.winnerCount = winners;
            this.form.useWeightedRandom = weighted;
            this.form.animationType = 'roulette';
            this.form.name = `Ruleta Clientas en ${minTandas}+ Tandas 💖`;
            this.form.description = `Sorteo especial para las clientas que han participado en ${minTandas} o más tandas reales.`;
            this.currentStep.set(2);
        } else if (preset === 'compras-1') {
            this.form.eligibilityRule = 'purchaseCount';
            this.form.requiredPurchases = 10;
            this.form.winnerCount = 3;
            this.form.useWeightedRandom = true;
            this.form.animationType = 'roulette';
            this.form.name = 'Ruleta 1 · Top Clientas con más Pedidos 👑';
            this.form.description = 'Sorteo VIP para las clientas con más compras entregadas.';
        } else if (preset === 'compras-2') {
            this.form.eligibilityRule = 'purchaseCount';
            this.form.requiredPurchases = 5;
            this.form.winnerCount = 3;
            this.form.useWeightedRandom = true;
            this.form.animationType = 'roulette';
            this.form.name = 'Ruleta 2 · Clientas Frecuentes 💎';
            this.form.description = 'Sorteo para clientas frecuentes con 5 o más compras.';
        } else if (preset === 'compras-3') {
            this.form.eligibilityRule = 'purchaseCount';
            this.form.requiredPurchases = 2;
            this.form.winnerCount = 3;
            this.form.useWeightedRandom = true;
            this.form.animationType = 'roulette';
            this.form.name = 'Ruleta 3 · Comunidad con Compras 🌸';
            this.form.description = 'Sorteo para clientas con 2 o más pedidos entregados.';
        }
        this.spinWinnerCount.set(this.form.winnerCount);
        this.spinWeighted.set(this.form.useWeightedRandom);
    }

    setEligibilityMode(rule: 'purchaseCount' | 'tandaCount') {
        this.form.eligibilityRule = rule;
        if (rule === 'tandaCount') {
            if (!this.form.requiredPurchases || this.form.requiredPurchases < 1) {
                this.form.requiredPurchases = 2;
            } else if (this.isNew() && this.form.requiredPurchases === 1) {
                this.form.requiredPurchases = 2;
            }
            if (this.isNew() && !this.form.name) {
                this.form.name = `Ruleta Clientas en ${this.form.requiredPurchases}+ Tandas 💖`;
            }
        }
        this.schedulePreview();
    }

    setWeightedMode(weighted: boolean) {
        this.form.useWeightedRandom = weighted;
        this.spinWeighted.set(weighted);
        this.schedulePreview();
    }

    adjustFormWinnerCount(delta: number) {
        const next = Math.max(1, Math.min(500, (Number(this.form.winnerCount) || 1) + delta));
        this.form.winnerCount = next;
        this.syncSpinCountFromForm();
    }

    syncSpinCountFromForm() {
        const parsed = Math.max(1, Math.floor(Number(this.form.winnerCount) || 1));
        this.form.winnerCount = parsed;
        const maxAvail = this.availableParticipants().length;
        this.spinWinnerCount.set(maxAvail > 0 ? Math.min(parsed, maxAvail) : parsed);
    }

    adjustRequiredCount(delta: number) {
        this.form.requiredPurchases = Math.max(1, Math.min(100, (Number(this.form.requiredPurchases) || 1) + delta));
        this.schedulePreview();
    }

    adjustSpinWinnerCount(delta: number) {
        const max = Math.max(1, this.availableParticipants().length);
        const next = Math.max(1, Math.min(max, this.spinWinnerCount() + delta));
        this.spinWinnerCount.set(next);
    }

    onSpinWinnerCountChange(val: number | string) {
        const max = Math.max(1, this.availableParticipants().length);
        const parsed = Math.max(1, Math.min(max, Math.floor(Number(val) || 1)));
        this.spinWinnerCount.set(parsed);
    }

    onSpinWeightedToggle(weighted: boolean) {
        this.spinWeighted.set(weighted);
        this.form.useWeightedRandom = weighted;
        if (!this.isNew() && this.raffleId) {
            this.raffleService.updateRaffle(this.raffleId, {
                useWeightedRandom: weighted,
                maxEntriesPerClient: weighted ? undefined : 1
            }).subscribe({
                next: (updated) => this.raffle.set(updated),
                error: () => {}
            });
        }
    }

    schedulePreview() {
        if (this.previewTimer) clearTimeout(this.previewTimer);
        this.previewTimer = setTimeout(() => this.runLivePreview(), 250);
    }

    runLivePreview() {
        this.evaluatingPreview.set(true);
        this.raffleService.previewCandidates({
            eligibilityRule: this.form.eligibilityRule || 'purchaseCount',
            requiredPurchases: Math.max(1, Math.floor(Number(this.form.requiredPurchases) || 1)),
            minOrderTotal: !this.isTandaRule() && this.form.minOrderTotal > 0 ? this.form.minOrderTotal : undefined,
            dateRangeStart: this.form.dateRangeStart ? new Date(this.form.dateRangeStart).toISOString() : undefined,
            dateRangeEnd: this.form.dateRangeEnd ? new Date(this.form.dateRangeEnd).toISOString() : undefined,
            clientSegmentFilter: this.form.clientFilter || 'all',
            excludeBlacklisted: true,
            useWeightedRandom: this.form.useWeightedRandom,
            maxEntriesPerClient: this.form.useWeightedRandom ? undefined : 1
        }).subscribe({
            next: (res) => {
                this.liveCandidates.set(res.candidates);
                this.previewQualifiedCount.set(res.totalQualified);
                this.previewTicketsCount.set(res.totalTickets);
                this.evaluatingPreview.set(false);
            },
            error: () => {
                this.evaluatingPreview.set(false);
            }
        });
    }

    onSearchChange(event: Event) {
        const input = event.target as HTMLInputElement;
        this.searchTerm.set(input.value);
    }

    isPreselected(clientId: number): boolean {
        const raffle = this.raffle();
        if (!raffle || !raffle.preselectedWinnerIds) return false;
        const ids = raffle.preselectedWinnerIds.split(',').map(s => parseInt(s.trim(), 10));
        return ids.includes(clientId);
    }

    togglePreselected(clientId: number) {
        if (!this.raffleId) return;
        const raffle = this.raffle();
        if (!raffle) return;

        let ids = raffle.preselectedWinnerIds
            ? raffle.preselectedWinnerIds.split(',').map(s => parseInt(s.trim(), 10)).filter(id => !isNaN(id))
            : [];
        if (ids.includes(clientId)) {
            ids = ids.filter(id => id !== clientId);
        } else {
            ids.push(clientId);
        }

        const newPreselected = ids.join(',');
        this.raffleService.updateRaffle(this.raffleId, { preselectedWinnerIds: newPreselected }).subscribe({
            next: () => this.loadRaffle()
        });
    }

    loadRaffle() {
        if (!this.raffleId) return;
        this.loading.set(true);
        this.raffleService.getRaffleById(this.raffleId).subscribe({
            next: (data) => {
                this.raffle.set(data);
                this.participants.set(data.participants || []);
                this.draws.set(data.draws || []);
                this.form.name = data.name;
                this.form.description = data.description || '';
                this.form.imageUrl = data.imageUrl || '';
                this.form.socialShareImageUrl = data.socialShareImageUrl || '';
                this.form.animationType = data.animationType || 'roulette';
                this.form.eligibilityRule = data.eligibilityRule || 'purchaseCount';
                this.form.requiredPurchases = data.requiredPurchases || (this.isTandaRule() ? 2 : 1);
                this.form.winnerCount = data.winnerCount || 1;
                this.form.minOrderTotal = data.minOrderTotal || 0;
                this.form.useWeightedRandom = data.useWeightedRandom ?? (data.maxEntriesPerClient !== 1);

                if (data.clientSegmentFilter && data.clientSegmentFilter !== 'all') {
                    this.form.clientFilter = data.clientSegmentFilter;
                } else if (data.newClientsOnly && data.frequentClientsOnly) {
                    this.form.clientFilter = 'newAndFrequent';
                } else if (data.newClientsOnly) {
                    this.form.clientFilter = 'new';
                } else if (data.frequentClientsOnly) {
                    this.form.clientFilter = 'frequent';
                } else if (data.vipOnly) {
                    this.form.clientFilter = 'vip';
                } else {
                    this.form.clientFilter = 'all';
                }

                this.form.dateRangeStart = data.dateRangeStart ? this.toLocalDateTimeInput(new Date(data.dateRangeStart)) : '';
                this.form.dateRangeEnd = data.dateRangeEnd ? this.toLocalDateTimeInput(new Date(data.dateRangeEnd)) : '';
                this.form.raffleDate = this.toLocalDateTimeInput(new Date(data.raffleDate));

                const availableCount = (data.participants || []).filter(p => !p.isWinner).length;
                const remainingPlanned = Math.max(1, (data.winnerCount || 1) - (data.participants || []).filter(p => p.isWinner).length);
                this.spinWinnerCount.set(availableCount > 0 ? Math.min(remainingPlanned, availableCount) : (data.winnerCount || 1));
                this.spinWeighted.set(this.form.useWeightedRandom);

                this.previewQualifiedCount.set(data.participants?.length || 0);
                this.previewTicketsCount.set(
                    (data.participants || []).reduce((acc, p) => acc + (this.form.useWeightedRandom ? Math.max(1, p.qualifyingOrders || 1) : 1), 0)
                );

                this.loading.set(false);
                this.refreshing.set(false);

                if (this.autoOpenWheel && availableCount > 0 && data.status !== 'Completed') {
                    this.autoOpenWheel = false;
                    this.selectRandomWinners();
                }
            },
            error: () => {
                this.toast.error('Error al cargar el sorteo');
                this.loading.set(false);
                this.refreshing.set(false);
            }
        });
    }

    saveRaffle() {
        if (!this.form.name || !this.form.raffleDate) {
            this.toast.error('Nombre y fecha son requeridos');
            return;
        }

        const dto: CreateRaffleDto = {
            name: this.form.name.trim(),
            description: this.form.description,
            imageUrl: this.form.imageUrl,
            socialShareImageUrl: this.form.socialShareImageUrl,
            animationType: this.form.animationType,
            eligibilityRule: this.form.eligibilityRule,
            requiredPurchases: Math.max(1, Math.floor(Number(this.form.requiredPurchases) || 1)),
            winnerCount: Math.max(1, Math.floor(Number(this.form.winnerCount) || 1)),
            minOrderTotal: !this.isTandaRule() && this.form.minOrderTotal > 0 ? this.form.minOrderTotal : undefined,
            clientSegmentFilter: this.form.clientFilter,
            newClientsOnly: this.form.clientFilter === 'new' || this.form.clientFilter === 'newAndFrequent',
            frequentClientsOnly: this.form.clientFilter === 'frequent' || this.form.clientFilter === 'newAndFrequent',
            vipOnly: this.form.clientFilter === 'vip',
            useWeightedRandom: this.form.useWeightedRandom,
            maxEntriesPerClient: this.form.useWeightedRandom ? undefined : 1,
            dateRangeStart: this.form.dateRangeStart ? new Date(this.form.dateRangeStart).toISOString() : undefined,
            dateRangeEnd: this.form.dateRangeEnd ? new Date(this.form.dateRangeEnd).toISOString() : undefined,
            raffleDate: new Date(this.form.raffleDate).toISOString()
        };

        this.saving.set(true);

        if (this.isNew()) {
            this.raffleService.createRaffle(dto).pipe(
                switchMap(created =>
                    this.raffleService.evaluateRaffle(created.id).pipe(
                        map(() => created.id)
                    )
                )
            ).subscribe({
                next: (createdId) => {
                    this.toast.success('Sorteo creado y participantes cargados ✨');
                    this.saving.set(false);
                    this.router.navigate(['/admin/raffles', createdId]);
                },
                error: (err) => {
                    this.toast.error(err.error?.message || 'Error al crear el sorteo');
                    this.saving.set(false);
                }
            });
        } else if (this.raffleId) {
            this.raffleService.updateRaffle(this.raffleId, dto as UpdateRaffleDto).pipe(
                switchMap(updated =>
                    this.raffleService.evaluateRaffle(updated.id).pipe(
                        map(() => updated.id)
                    )
                )
            ).subscribe({
                next: () => {
                    this.toast.success('Sorteo y participantes actualizados ✨');
                    this.saving.set(false);
                    this.loadRaffle();
                },
                error: (err) => {
                    this.toast.error(err.error?.message || 'Error al actualizar');
                    this.saving.set(false);
                }
            });
        }
    }

    activateRaffle() {
        if (!this.raffleId) return;
        this.raffleService.updateRaffle(this.raffleId, { status: 'Active' }).subscribe({
            next: (updated) => {
                this.raffle.set(updated);
                this.toast.success('Sorteo activado 💖');
            },
            error: () => this.toast.error('Error al activar')
        });
    }

    evaluateRaffle() {
        if (!this.raffleId) return;
        this.evaluating.set(true);
        this.raffleService.evaluateRaffle(this.raffleId).subscribe({
            next: (result) => {
                this.participants.set(result.qualifiedParticipants);
                this.previewQualifiedCount.set(result.totalQualified);
                const avail = result.qualifiedParticipants.filter(p => !p.isWinner).length;
                if (avail > 0 && this.spinWinnerCount() > avail) {
                    this.spinWinnerCount.set(avail);
                }
                this.toast.success(`${result.totalQualified} clientas califican ✨`);
                this.evaluating.set(false);
            },
            error: (err) => {
                this.toast.error(err.error?.message || 'Error al evaluar');
                this.evaluating.set(false);
            }
        });
    }

    resetDraws() {
        if (!this.raffleId || this.resetting()) return;
        if (!confirm('¿Reiniciar las ganadoras seleccionadas de este sorteo para volver a girar la ruleta?')) return;

        this.resetting.set(true);
        this.raffleService.resetDraws(this.raffleId).subscribe({
            next: () => {
                this.toast.success('Sorteo reiniciado, listo para girar de nuevo 🎡');
                this.resetting.set(false);
                this.loadRaffle();
            },
            error: (err) => {
                this.toast.error(err.error?.message || 'Error al reiniciar');
                this.resetting.set(false);
            }
        });
    }

    goToStep(step: number) {
        if (step > this.currentStep()) {
            if (this.currentStep() === 1 && !this.form.name.trim()) {
                this.toast.error('El nombre es obligatorio');
                return;
            }
        }

        const outDir = step > this.currentStep() ? -36 : 36;
        const inDir = step > this.currentStep() ? 36 : -36;

        gsap.to(`#step-${this.currentStep()}`, {
            x: outDir,
            opacity: 0,
            duration: 0.2,
            ease: 'power2.in',
            onComplete: () => {
                this.currentStep.set(step);
                gsap.fromTo(
                    `#step-${step}`,
                    { x: inDir, opacity: 0 },
                    { x: 0, opacity: 1, duration: 0.3, ease: 'power2.out' }
                );
            }
        });

        if (step === 2) {
            this.runLivePreview();
        }
    }

    selectRandomWinners() {
        const available = this.availableParticipants();
        if (!this.raffleId || available.length === 0) {
            this.toast.error('No hay participantes disponibles para girar');
            return;
        }

        this.animationParticipants.set(available.map(p => ({ id: p.clientId.toString(), name: p.client.name })));
        this.animationWinnerNames.set([]);
        this.showAnimation.set(true);
    }

    handleStartRequested() {
        if (!this.raffleId) return;

        const isTandaShuffle = this.raffle()?.shuffleTandaTurns;
        const count = Math.max(1, Math.min(this.availableParticipants().length, this.spinWinnerCount()));
        const useWeightedRandom = this.spinWeighted();

        if (isTandaShuffle) {
            this.raffleService.shuffleTandaTurns(this.raffleId, { selectionMethod: 'tandaShuffle' }).subscribe({
                next: (res) => {
                    const winnerNames = [...res.turnAssignments]
                        .sort((a, b) => a.newTurn - b.newTurn)
                        .map(t => t.clientName);
                    this.animationWinnerNames.set(winnerNames.length > 0 ? winnerNames : ['Tanda']);
                    this.raffleAnim?.setWinnerAndStart(this.animationWinnerNames());
                    this.loadRaffle();
                    this.toast.success('¡Turnos de tanda mezclados!');
                },
                error: (err) => {
                    this.toast.error(err.error?.message || 'Error al mezclar tanda');
                    this.showAnimation.set(false);
                }
            });
        } else {
            this.raffleService.selectWinner(this.raffleId, {
                selectionMethod: 'random',
                count,
                useWeightedRandom
            }).subscribe({
                next: (draws) => {
                    const winnerNames = draws.map(d => d.winner?.name || 'Ganadora');
                    this.animationWinnerNames.set(winnerNames);
                    this.raffleAnim?.setWinnerAndStart(winnerNames);
                    this.refreshing.set(true);
                },
                error: (err) => {
                    this.toast.error(err.error?.message || 'Error al seleccionar ganadoras');
                    this.showAnimation.set(false);
                }
            });
        }
    }

    generateAndDownload() {
        this.drawSocialCanvas();
        setTimeout(() => this.downloadSocialImage(), 300);
    }

    selectManualWinner() {
        if (!this.raffleId || !this.manualWinnerId()) return;
        this.selecting.set(true);
        const dto: SelectWinnerDto = {
            selectionMethod: 'manual',
            manualWinnerClientId: this.manualWinnerId()!
        };
        this.raffleService.selectWinner(this.raffleId, dto).subscribe({
            next: (draws) => {
                const winnerNames = draws.map(d => d.winner?.name || 'Ganadora');
                this.toast.success(`${winnerNames[0]} seleccionada`);
                this.refreshing.set(true);
                this.loadRaffle();
                this.manualWinnerId.set(null);
                setTimeout(() => {
                    this.animationParticipants.set(this.participants().map(p => ({ id: p.clientId.toString(), name: p.client.name })));
                    this.animationWinnerNames.set(winnerNames);
                    this.showAnimation.set(true);
                    setTimeout(() => this.raffleAnim?.setWinnerAndStart(winnerNames), 400);
                }, 400);
            },
            error: (err) => {
                this.toast.error(err.error?.message || 'Error al seleccionar');
                this.selecting.set(false);
            }
        });
    }

    showWinnerAnimation(winnerNames: string[]) {
        this.animationParticipants.set(this.participants().map(p => ({ id: p.clientId.toString(), name: p.client.name })));
        this.animationWinners.set(winnerNames);
        this.animationWinnerNames.set(winnerNames);
        this.showAnimation.set(true);
    }

    onAnimationClose() {
        this.showAnimation.set(false);
        this.animationWinnerNames.set([]);
        this.animationWinners.set([]);
        this.refreshing.set(true);
        this.loadRaffle();
    }

    announceWinner() {
        if (!this.raffleId) return;
        this.announcing.set(true);
        this.raffleService.announceWinner(this.raffleId).subscribe({
            next: () => {
                this.toast.success('Ganadoras anunciadas exitosamente ✨');
                this.announcing.set(false);
                this.refreshing.set(true);
                this.loadRaffle();
            },
            error: () => {
                this.toast.error('Error al anunciar');
                this.announcing.set(false);
            }
        });
    }

    generateSocialImage() {
        this.showImageCanvas.set(true);
        setTimeout(() => this.drawSocialCanvas(), 100);
    }

    drawSocialCanvas() {
        const canvas = this.socialCanvas.nativeElement;
        const ctx = canvas.getContext('2d')!;
        const dpr = window.devicePixelRatio || 1;

        canvas.width = 1080 * dpr;
        canvas.height = 1080 * dpr;
        canvas.style.width = '100%';
        canvas.style.height = 'auto';
        ctx.scale(dpr, dpr);

        const W = 1080, H = 1080;

        const bgGrad = ctx.createLinearGradient(0, 0, W, H);
        bgGrad.addColorStop(0, '#fce7f3');
        bgGrad.addColorStop(0.5, '#fdf2f8');
        bgGrad.addColorStop(1, '#faf5ff');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        ctx.globalAlpha = 0.4;
        const orb1 = ctx.createRadialGradient(850, 200, 0, 850, 200, 300);
        orb1.addColorStop(0, '#f9a8d4');
        orb1.addColorStop(1, 'transparent');
        ctx.fillStyle = orb1;
        ctx.fillRect(0, 0, W, H);

        const orb2 = ctx.createRadialGradient(200, 850, 0, 200, 850, 250);
        orb2.addColorStop(0, '#c4b5fd');
        orb2.addColorStop(1, 'transparent');
        ctx.fillStyle = orb2;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;

        const cardPadding = 80;
        const cardW = W - cardPadding * 2;
        const cardH = H - cardPadding * 2;

        ctx.beginPath();
        ctx.roundRect(cardPadding, cardPadding, cardW, cardH, 40);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.fill();
        ctx.strokeStyle = '#f9a8d4';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.beginPath();
        ctx.roundRect(cardPadding + 20, cardPadding + 20, cardW - 40, cardH - 40, 30);
        ctx.strokeStyle = '#fbcfe8';
        ctx.lineWidth = 1;
        ctx.stroke();

        const pinkGrad = ctx.createLinearGradient(W / 2 - 200, 0, W / 2 + 200, 0);
        pinkGrad.addColorStop(0, '#db2777');
        pinkGrad.addColorStop(0.5, '#ec4899');
        pinkGrad.addColorStop(1, '#db2777');

        ctx.fillStyle = pinkGrad;
        ctx.font = 'bold 28px "Poppins", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✨ REGI BAZAR ✨', W / 2, 195);

        const winners = this.allWinners();
        ctx.fillStyle = '#be185d';
        ctx.font = '900 76px "Poppins", sans-serif';
        ctx.fillText(winners.length === 1 ? 'GANADORA' : 'GANADORAS', W / 2, 295);

        ctx.fillStyle = '#f9a8d4';
        ctx.fillRect(W / 2 - 120, 325, 240, 4);

        ctx.fillStyle = '#831843';
        ctx.font = 'italic 600 30px "Poppins", sans-serif';
        ctx.fillText(this.raffle()?.name || 'Sorteo Especial', W / 2, 390);

        if (winners.length > 0) {
            const fontSize = winners.length <= 2 ? 64 : winners.length <= 5 ? 44 : 32;
            const lineStep = winners.length <= 2 ? 78 : winners.length <= 5 ? 58 : 44;
            const startY = winners.length === 1 ? 545 : Math.max(465, 580 - ((winners.length - 1) * lineStep) / 2);

            winners.slice(0, 8).forEach((w, i) => {
                ctx.shadowColor = 'rgba(236, 72, 153, 0.35)';
                ctx.shadowBlur = 14;
                ctx.fillStyle = i === 0 ? '#db2777' : '#be185d';
                ctx.font = `900 ${fontSize}px "Poppins", sans-serif`;
                ctx.fillText(`${winners.length > 1 ? `#${i + 1} ` : ''}${w.client.name.toUpperCase()}`, W / 2, startY + i * lineStep);
                ctx.shadowBlur = 0;
            });
        }

        ctx.font = '600 22px "Poppins", sans-serif';
        ctx.fillStyle = '#9d174d';
        ctx.fillText('Nuevo Laredo, Tamps.', W / 2, 885);

        ctx.font = '600 20px "Poppins", sans-serif';
        ctx.fillStyle = '#db2777';
        ctx.fillText('#REGIBAZAR', W / 2, 922);

        ctx.font = '500 18px "Poppins", sans-serif';
        ctx.fillStyle = '#831843';
        ctx.globalAlpha = 0.65;
        const todayText = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
        ctx.fillText(todayText, W / 2, 958);
        ctx.globalAlpha = 1;
    }

    downloadSocialImage() {
        const canvas = this.socialCanvas.nativeElement;
        const link = document.createElement('a');
        link.download = `sorteo-${this.raffle()?.name || 'ganadoras'}-${Date.now()}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
        this.toast.success('Imagen descargada ✨');
    }

    confirmDelete() {
        const status = this.raffle()?.status;
        let msg = '¿Estás segura de eliminar este sorteo? Se borrarán todas las participantes y registros. Esta acción no se puede deshacer.';
        if (status === 'Active') {
            msg = '⚠️ Este sorteo está ACTIVO. Se eliminarán todas las participantes evaluadas y el sorteo. ¿Continuar?';
        } else if (status === 'Completed') {
            msg = '🏆 Este sorteo ya tiene ganadora anunciada. Se eliminará todo incluyendo las ganadoras. ¿Continuar?';
        }
        if (confirm(msg)) {
            this.deleteRaffle();
        }
    }

    deleteRaffle() {
        if (!this.raffleId) return;
        this.deleting.set(true);
        this.raffleService.deleteRaffle(this.raffleId).subscribe({
            next: () => {
                this.toast.success('Sorteo eliminado');
                this.router.navigate(['/admin/raffles']);
            },
            error: (err) => {
                this.toast.error(err.error?.message || 'Error al eliminar');
                this.deleting.set(false);
            }
        });
    }

    getDrawDate(dateStr: string): string {
        return new Date(dateStr).toLocaleDateString('es-MX', {
            day: 'numeric', month: 'short', year: 'numeric'
        });
    }

    goBack() {
        this.router.navigate(['/admin/raffles']);
    }
}
