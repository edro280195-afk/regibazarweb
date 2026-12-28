import {
  Component,
  OnInit,
  OnDestroy,
  AfterViewInit,
  signal,
  computed,
  HostListener
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import gsap from 'gsap';
import { ApiService } from '../../../core/services/api.service';
import { SignalRService } from '../../../core/services/signalr.service';
import { ToastService } from '../../../core/services/toast.service';
import { PushNotificationService } from '../../../core/services/push-notification.service';
import { interpretMercadoPagoPayment } from '../../../core/utils/mercadopago-payment.util';
import type { MercadoPagoPaymentInterpretation } from '../../../core/utils/mercadopago-payment.util';
import { environment } from '../../../../environments/environment';
import {
  PINK_XMAS_ICONS,
  PinkXmasIconKey,
  PinkSnowfieldController,
  VectorCelebrationController,
  buildDriverSantaCarMarkerUrl,
  buildLightStringSvg,
  buildPinkHomeMarkerUrl,
  buildPinkXmasDefsSvg,
  buildSnowCapSvg,
  clamp01,
  drawGiftBoxScene,
  getPinkChristmasMapStyles,
  playMagicChristmasChime
} from './pink-christmas-art';

const API_BASE = environment.apiUrl.replace(/\/api\/?$/, '');
const BASE_MESSENGER_URL = 'https://m.me/regi.bazar.852309';

interface TimelineStep {
  label: string;
  date: Date | null;
  done: boolean;
  active: boolean;
  iconKey: PinkXmasIconKey;
}

@Component({
  selector: 'app-order-view',
  standalone: true,
  imports: [CommonModule, FormsModule],
  styleUrl: './order-view.component.css',
  template: `
    <div class="rb-client-page">
      <!-- Gradientes SVG compartidos del tema Navidad Rosa -->
      <div [innerHTML]="defsSvg"></div>

      <!-- Nieve cristalina ambiental y motor de celebración vectorial (0 emojis) -->
      <canvas id="rb-ambient-snow" class="rb-ambient-snow" aria-hidden="true"></canvas>
      <canvas id="rb-celebration-fx" class="rb-celebration-fx" aria-hidden="true"></canvas>

      <!-- Sello flotante navideño (solo desktop / pantallas amplias) -->
      <div class="fixed top-5 right-5 z-30 pointer-events-none hidden sm:block">
        <div class="rb-desktop-pin">
          <span class="flex flex-col items-center leading-none">
            <span [innerHTML]="icon('bowPin')"></span>
            <small class="text-[8px] font-black tracking-[0.14em] uppercase mt-0.5">REGI</small>
          </span>
        </div>
      </div>

      <!-- Ceremonia de Entrada: El Regalito Mágico 3D en Canvas -->
      @if (order() && !isUnboxed()) {
        <div
          id="unboxing-overlay"
          class="rb-unboxing-overlay"
          [class.is-opening]="isOpeningGift()"
        >
          <canvas
            id="unboxing-gift-canvas"
            class="rb-unboxing-canvas"
            (click)="openBox()"
          ></canvas>

          <div
            class="rb-unboxing-badge inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/90 border-2 border-white shadow-md text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#b81962]"
          >
            <span [innerHTML]="icon('sparklePink')"></span>
            <span>Entrega Especial · Navidad</span>
            <span [innerHTML]="icon('sparkleGold')"></span>
          </div>

          <div class="flex-1 pointer-events-none"></div>

          <div class="rb-unboxing-card" (click)="openBox()">
            <div class="font-script text-[26px] leading-none text-[#ff4d94] mb-1">
              Feliz Navidad
            </div>
            <h2 class="font-headings text-[23px] leading-tight text-[#581845] mb-1.5">
              ¡Tienes un pedido de <em class="not-italic text-[#ec3b87]">Regi Bazar</em>!
            </h2>
            <p class="text-[12.5px] font-semibold text-[#9e5c85] mb-3.5 leading-snug">
              Toca para descubrir el detalle de tu pedido navideño.
            </p>

            @if (order(); as giftOrd) {
              @if (giftOrd.paymentVisible !== false && giftOrd.balanceDue > 0) {
                <div
                  class="inline-flex items-center gap-1.5 mb-3.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#fff0f7] to-[#f5eaff] border border-[#f6c4dc] text-[11px] font-extrabold text-[#b81962]"
                >
                  <span [innerHTML]="icon('gemPoints')"></span>
                  <span>Saldo pendiente: {{ giftOrd.balanceDue | currency:'MXN':'symbol-narrow' }}</span>
                </div>
              }
            }

            <button
              type="button"
              class="rb-btn-xmas w-full"
              (click)="$event.stopPropagation(); openBox()"
            >
              <span [innerHTML]="icon('sparkleCream')"></span>
              <span>Abrir mi pedido</span>
            </button>
            <p class="mt-2.5 text-[10.5px] font-bold text-[#9e5c85]/90">
              Toca la cajita para abrir · Confirma pedidos pendientes
            </p>
          </div>
        </div>
      }

      <!-- Guirnalda superior interactiva de foquitos C9 pastel -->
      <div
        class="rb-top-garland"
        (click)="onGarlandClick($event)"
        [innerHTML]="garlandSvg()"
      ></div>

      <!-- Contenido Principal (Mobile-First 320-440px -> Desktop) -->
      <div class="relative z-10 max-w-md mx-auto px-4 pt-3 pb-10">

        @if (loading()) {
          <div class="flex flex-col items-center justify-center min-h-[64svh] text-center rb-fade-up">
            <div class="w-24 h-24 rounded-[30px] border-[3px] border-white bg-gradient-to-br from-white via-[#ffe0f0] to-[#eed8ff] shadow-lg grid place-items-center mb-5">
              <div class="rb-spin-flake" [innerHTML]="icon('snowflakeLg')"></div>
            </div>
            <h2 class="font-headings text-2xl text-[#581845] mb-1.5">Preparando tu pedido...</h2>
            <p class="text-[13px] font-semibold text-[#9e5c85]">
              Estamos trayendo los detalles de tu compra navideña.
            </p>
          </div>
        }

        @if (expired()) {
          <div class="flex flex-col items-center justify-center min-h-[64svh] text-center rb-fade-up px-3">
            <div class="w-28 h-28 rounded-[34px] border-[3px] border-white bg-gradient-to-br from-white via-[#ffe0f0] to-[#eed8ff] shadow-lg grid place-items-center mb-5" [innerHTML]="icon('snowGlobeExpired')"></div>
            <h2 class="font-headings text-[26px] text-[#581845] mb-2">Enlace expirado</h2>
            <p class="text-[13px] font-semibold text-[#9e5c85] leading-relaxed mb-5 max-w-xs">
              Este enlace ya cerró su ventana de consulta. Contacta a tu vendedora si necesitas ayuda con tu pedido.
            </p>
            <a [href]="messengerUrl" target="_blank" rel="noopener" class="rb-btn-messenger max-w-[260px]">
              <span [innerHTML]="icon('messenger')"></span>
              <span>Escribir a Regi Bazar</span>
            </a>
          </div>
        }

        @if (notFound()) {
          <div class="flex flex-col items-center justify-center min-h-[64svh] text-center rb-fade-up px-3">
            <div class="w-28 h-28 rounded-[34px] border-[3px] border-white bg-gradient-to-br from-white via-[#ffe0f0] to-[#eed8ff] shadow-lg grid place-items-center mb-5" [innerHTML]="icon('magnifierStar')"></div>
            <h2 class="font-headings text-[26px] text-[#581845] mb-2">Pedido no encontrado</h2>
            <p class="text-[13px] font-semibold text-[#9e5c85] leading-relaxed mb-5 max-w-xs">
              Verifica que el enlace esté completo o pídele a tu vendedora que te lo reenvíe.
            </p>
            <a [href]="messengerUrl" target="_blank" rel="noopener" class="rb-btn-messenger max-w-[260px]">
              <span [innerHTML]="icon('messenger')"></span>
              <span>Pedir ayuda</span>
            </a>
          </div>
        }

        @if (order(); as o) {
          <!-- Encabezado Navideño -->
          <header id="view-header" class="text-center mb-4 rb-fade-up relative">
            <div class="rb-header-crest" [innerHTML]="icon('bowHero')"></div>

            <div class="inline-flex items-center justify-center gap-1.5 mb-1">
              <span [innerHTML]="icon('sparklePink')"></span>
              <span class="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#ec3b87]">
                Tu Pedido Navideño
              </span>
              <span [innerHTML]="icon('sparkleLilac')"></span>
            </div>

            <h1 class="font-headings text-[28px] leading-tight text-[#581845] tracking-tight">
              {{ greeting() }}, {{ o.clientName }}!
            </h1>

            <p class="text-[12.5px] font-bold text-[#9e5c85] mt-1.5 max-w-xs mx-auto leading-snug">
              @if (o.publicViewMode === 'DeliveredWithBalance') {
                ¡Tu regalito ya llegó, solo falta liquidar tu saldo!
              } @else if (o.status === 'Delivered') {
                ¡Tu regalito llegó! Esperamos que te encante tanto como a nosotras.
              } @else if (o.publicViewMode === 'Tracking') {
                Tu pedido va en camino y puedes seguirlo en vivo aquí.
              } @else if (o.status === 'NotDelivered') {
                Hubo un pequeño detalle con tu entrega, aquí te ayudamos.
              } @else if (o.status === 'Postponed') {
                Tu entrega quedó pendiente de reprogramar con mucho cariño.
              } @else if (o.status === 'Canceled') {
                Este pedido fue cancelado. Si necesitas ayuda, contáctanos.
              } @else {
                Aquí está el detalle de tu compra navideña con mucho amor.
              }
            </p>

            <div class="flex flex-col items-center gap-2.5 mt-3">
              @if (o.scheduledDeliveryDate && o.status !== 'Canceled') {
                <div class="bg-white/90 backdrop-blur-md border-2 border-white rounded-[20px] px-4 py-2.5 inline-flex flex-col items-center shadow-sm">
                  <span class="inline-flex items-center gap-1.5 text-[9px] font-extrabold text-[#ec3b87] uppercase tracking-[0.18em] mb-0.5">
                    <span [innerHTML]="icon('calendarRibbon')"></span>
                    <span>Entrega Programada</span>
                  </span>
                  <strong class="font-headings text-[15px] text-[#581845]">
                    {{ o.scheduledDeliveryDate | date:"EEEE d 'de' MMMM" }}@if (hasScheduledTime(o.scheduledDeliveryDate)) { · {{ o.scheduledDeliveryDate | date:'h:mm a' }} }
                  </strong>
                  @if (o.deliveryTime) {
                    <span class="inline-flex items-center gap-1 text-[11px] font-bold text-[#7d3363] mt-1">
                      <span [innerHTML]="icon('clockSpark')"></span>
                      <span>{{ o.deliveryTime }}</span>
                    </span>
                  }
                </div>
              }

              <!-- RegiPuntos -->
              <button
                type="button"
                (click)="celebratePoints()"
                class="inline-flex items-center gap-2 bg-gradient-to-r from-[#ffe5f2] via-white to-[#f3e6ff] px-4 py-1.5 rounded-full border-2 border-white shadow-sm hover:scale-105 active:scale-95 transition-transform"
                title="Tus RegiPuntos acumulados"
              >
                <span [innerHTML]="icon('gemPoints')"></span>
                <span class="text-[11.5px] font-extrabold text-[#b81962] uppercase tracking-wider">
                  {{ regiPuntos() }} RegiPuntos
                </span>
                <span [innerHTML]="icon('sparkleGold')"></span>
              </button>
            </div>
          </header>

          <!-- Avisos de Estado de Pago (Pendiente de validar / Confirmado / Rechazado) -->
          @if (pendingPaymentReports().length > 0) {
            <div class="mb-3.5 bg-gradient-to-br from-[#fff6dc] to-[#ffeaf4] rounded-[24px] p-4 border-2 border-[#ffe39b] shadow-md rb-fade-up space-y-2.5">
              <div class="flex items-start gap-3">
                <div class="w-10 h-10 rounded-[14px] bg-white shadow-sm grid place-items-center shrink-0" [innerHTML]="icon('hourglassFrost')"></div>
                <div class="min-w-0">
                  <p class="font-extrabold text-[#581845] text-[13px] leading-tight">
                    Pago en validación por Regi Bazar
                  </p>
                  <p class="text-[11.5px] text-[#7d3363] font-semibold mt-0.5 leading-snug">
                    Ya recibimos tu aviso. En cuanto confirmemos el depósito en cuenta, tu pedido quedará marcado como pagado aquí mismo.
                  </p>
                </div>
              </div>
              <div class="space-y-1.5">
                @for (rep of pendingPaymentReports(); track rep.id) {
                  <div class="bg-white/85 rounded-[14px] px-3 py-2 border border-[#f5d8b0] flex items-center justify-between gap-2 text-xs">
                    <div class="min-w-0">
                      <span class="font-extrabold text-[#581845]">{{ rep.method }}</span>
                      @if (rep.reference) {
                        <span class="ml-1.5 font-mono text-[10.5px] text-[#b86b08] font-bold">{{ rep.reference }}</span>
                      }
                    </div>
                    <span class="font-extrabold text-[#b81962] shrink-0">{{ rep.amount | currency:'MXN':'symbol-narrow' }}</span>
                  </div>
                }
              </div>
            </div>
          } @else if (o.balanceDue <= 0 && o.amountPaid > 0 && o.status !== 'Canceled') {
            <div class="mb-3.5 bg-gradient-to-br from-[#e5fcf5] to-[#fff0f8] rounded-[24px] p-4 border-2 border-[#a9f0da] shadow-md rb-fade-up flex items-center gap-3">
              <div class="w-10 h-10 rounded-[14px] bg-white shadow-sm grid place-items-center shrink-0" [innerHTML]="icon('checkWreath')"></div>
              <div class="min-w-0">
                <p class="font-extrabold text-[#0f6b56] text-[13px] leading-tight">
                  ¡Pago confirmado por Regi Bazar!
                </p>
                <p class="text-[11.5px] text-[#1b7e67] font-semibold mt-0.5 leading-snug">
                  Tu pedido está 100% liquidado. ¡Muchas gracias por tu compra navideña!
                </p>
              </div>
            </div>
          } @else if (latestRejectedPaymentReport(); as rej) {
            <div class="mb-3.5 bg-gradient-to-br from-[#ffe6ec] to-[#fff2f6] rounded-[24px] p-4 border-2 border-[#f9adc2] shadow-md rb-fade-up flex items-start gap-3">
              <div class="w-10 h-10 rounded-[14px] bg-white shadow-sm grid place-items-center shrink-0" [innerHTML]="icon('bellAlert')"></div>
              <div class="min-w-0">
                <p class="font-extrabold text-[#a81557] text-[13px] leading-tight">
                  No pudimos confirmar tu pago reportado ({{ rej.amount | currency:'MXN':'symbol-narrow' }})
                </p>
                <p class="text-[11.5px] text-[#7d3363] font-semibold mt-1 leading-snug">
                  {{ rej.rejectionReason || 'Por favor verifica tu comprobante y vuelve a enviarlo.' }}
                </p>
              </div>
            </div>
          }

          <!-- Barra Inteligente Sticky de Saldo Restante -->
          @if (o.paymentVisible !== false && o.balanceDue > 0) {
            <div id="balance-summary" class="sticky top-2 z-30 mb-3.5" [style.opacity]="isUnboxed() ? 1 : 0">
              <div class="rb-card-xmas px-3.5 py-3 flex items-center justify-between gap-3">
                <div class="flex items-center gap-2.5 min-w-0">
                  <div class="w-11 h-11 shrink-0 rounded-[16px] bg-gradient-to-br from-[#ffe08a] via-[#ff7eb6] to-[#ec3b87] grid place-items-center shadow-sm" [innerHTML]="icon('walletGift')"></div>
                  <div class="min-w-0">
                    <p class="text-[9px] text-[#ec3b87] font-extrabold uppercase tracking-[0.14em] leading-none mb-1">
                      @if (o.publicViewMode === 'DeliveredWithBalance') {
                        Saldo pendiente
                      } @else {
                        Balance Restante
                      }
                    </p>
                    <p class="text-2xl font-headings text-[#581845] leading-none truncate">
                      {{ o.balanceDue | currency:'MXN':'symbol-narrow' }}
                    </p>
                  </div>
                </div>
                @if (activeTab() !== 'payment') {
                  <button
                    type="button"
                    (click)="selectMainTab('payment')"
                    class="rb-btn-xmas rb-btn-xmas-sm shrink-0"
                  >
                    <span [innerHTML]="icon('sparkleCream')"></span>
                    <span>{{ o.publicViewMode === 'DeliveredWithBalance' ? 'Liquidar' : 'Pagar' }}</span>
                  </button>
                }
              </div>
            </div>
          }

          <!-- Banner Urgente: Entregado con Saldo Pendiente -->
          @if (o.publicViewMode === 'DeliveredWithBalance' && o.balanceDue > 0) {
            <div class="mb-4 rounded-[28px] bg-gradient-to-br from-[#ff4d94] via-[#e02b7b] to-[#a81c74] p-5 text-white shadow-xl border-2 border-white rb-fade-up">
              <div class="flex items-start gap-3">
                <div class="w-10 h-10 rounded-[14px] bg-white/20 grid place-items-center shrink-0" [innerHTML]="icon('bellAlert')"></div>
                <div class="min-w-0 flex-1">
                  <p class="text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-[#fff2bd]">
                    Pedido entregado · acción pendiente
                  </p>
                  <h2 class="mt-1 text-xl font-headings leading-tight">
                    Tu pedido ya fue entregado
                  </h2>
                  <p class="mt-1 text-xs font-semibold text-white/95">
                    Aún tienes un saldo de {{ o.balanceDue | currency:'MXN':'symbol-narrow' }} por liquidar.
                  </p>
                </div>
              </div>
              <button
                type="button"
                (click)="selectMainTab('payment')"
                class="rb-btn-cozy-white w-full mt-4"
              >
                <span [innerHTML]="icon('cardTab')"></span>
                <span>Liquidar mi pedido ahora</span>
              </button>
            </div>
          }

          <!-- Pestañas Segmentadas Sticky -->
          <div
            id="nav-tabs"
            class="rb-nav-pill-container sticky z-20 mb-5"
            [class.top-[84px]]="o.paymentVisible !== false && o.balanceDue > 0"
            [class.top-2]="!(o.paymentVisible !== false && o.balanceDue > 0)"
            [style.opacity]="isUnboxed() ? 1 : 0"
          >
            <button
              type="button"
              class="rb-nav-pill-btn"
              [class.is-active]="activeTab() === 'details'"
              (click)="selectMainTab('details')"
            >
              <span [innerHTML]="icon('bagTab')"></span>
              <span>Pedido</span>
            </button>
            @if (o.paymentVisible !== false) {
              <button
                type="button"
                class="rb-nav-pill-btn"
                [class.is-active]="activeTab() === 'payment'"
                (click)="selectMainTab('payment')"
              >
                <span [innerHTML]="icon('cardTab')"></span>
                <span>Pagar</span>
              </button>
            }
            <button
              type="button"
              class="rb-nav-pill-btn"
              [class.is-active]="activeTab() === 'status'"
              (click)="selectMainTab('status')"
            >
              <span [innerHTML]="o.publicViewMode === 'Tracking' ? icon('routeTab') : icon('homeTab')"></span>
              <span>{{ o.publicViewMode === 'Tracking' ? 'Rastreo' : 'Estado' }}</span>
            </button>
          </div>

          <!-- ════════════ TAB: ESTADO / RASTREO ════════════ -->
          @if (activeTab() === 'status') {
            <div class="rb-fade-up space-y-5">

              <!-- Mapa en Vivo (Google Maps con tema Navidad Rosa) -->
              @if ((o.publicViewMode === 'Tracking' || o.status === 'InRoute' || o.status === 'InTransit') && (o.clientLatitude || clientCoords()?.lat)) {
                <div class="rounded-[30px] overflow-hidden border-[3.5px] border-white shadow-xl relative h-[400px] bg-[#ffeef7]">
                  <div id="client-live-map" class="absolute inset-0 z-0"></div>
                  <div class="absolute top-3 inset-x-3 z-10 flex flex-col gap-2 pointer-events-none">
                    <div class="bg-gradient-to-r from-[#ff4d94] via-[#e02b7b] to-[#b653ff] text-white px-4 py-2.5 rounded-full font-extrabold text-[10px] text-center shadow-lg border-2 border-white/60 tracking-[0.16em] uppercase inline-flex items-center justify-center gap-2">
                      <span [innerHTML]="icon('sparkleCream')"></span>
                      <span>
                        @if ((o.deliveriesAhead || 0) > 0) {
                          Tu pedido va en camino
                        } @else {
                          ¡Tu paquetito está llegando!
                        }
                      </span>
                      <span [innerHTML]="icon('sparkleCream')"></span>
                    </div>
                    <div class="pointer-events-auto bg-white/95 backdrop-blur-lg rounded-[18px] px-3.5 py-2.5 shadow-lg border-2 border-white flex items-center justify-between gap-2">
                      <div class="flex items-center gap-2.5 min-w-0">
                        <span [innerHTML]="icon('hourglassFrost')"></span>
                        <div class="min-w-0">
                          <p class="text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#ec3b87] leading-none mb-0.5">
                            Tiempo estimado
                          </p>
                          <p class="text-[17px] font-headings text-[#581845] leading-tight truncate">
                            Llega en {{ etaText() || 'Calculando...' }}
                          </p>
                        </div>
                      </div>
                      <div class="flex gap-1.5 shrink-0">
                        <button type="button" (click)="mapZoom(1)" aria-label="Acercar mapa" class="w-8 h-8 rounded-[10px] bg-[#ffe3f0] text-[#b81962] font-extrabold shadow-sm text-base">+</button>
                        <button type="button" (click)="mapZoom(-1)" aria-label="Alejar mapa" class="w-8 h-8 rounded-[10px] bg-[#ffe3f0] text-[#b81962] font-extrabold shadow-sm text-base">-</button>
                      </div>
                    </div>
                  </div>
                </div>
              }

              <!-- Cola de Entregas -->
              @if ((o.publicViewMode === 'Tracking' || o.status === 'InRoute' || o.status === 'InTransit') && o.queuePosition) {
                <div id="queue-info" class="rb-card-xmas p-5 text-center">
                  <div class="font-headings text-5xl leading-none text-[#ec3b87] mb-1.5">
                    {{ o.deliveriesAhead ?? 0 }}
                  </div>
                  <p class="text-[10px] font-extrabold uppercase text-[#ec3b87] tracking-[0.18em] mb-4">
                    @if ((o.deliveriesAhead || 0) === 0) {
                      ¡Eres la siguiente entrega!
                    } @else {
                      Entregas antes que la tuya
                    }
                  </p>
                  <div class="flex justify-center gap-2 mb-3.5 min-h-[40px] items-center">
                    @for (i of getQueueDots(o); track i.idx) {
                      <div
                        class="rounded-full transition-all duration-500"
                        [ngClass]="{
                          'w-4 h-4 bg-gradient-to-br from-[#6ef0cb] to-[#26c29a] border-2 border-white shadow-sm': i.done,
                          'w-5 h-5 bg-gradient-to-br from-[#ffe27a] to-[#b678ff] border-2 border-white shadow-md rb-pulse-ring': i.current,
                          'w-10 h-10 bg-gradient-to-br from-[#ff7eb6] to-[#ec3b87] border-[3px] border-white shadow-lg grid place-items-center': i.you,
                          'w-3 h-3 bg-[#f5d6e8] border border-white': !i.done && !i.current && !i.you
                        }"
                      >
                        @if (i.you) {
                          <span [innerHTML]="icon('heartWhite')"></span>
                        }
                      </div>
                    }
                  </div>
                  <p class="inline-flex items-center gap-1.5 text-xs text-[#9e5c85] font-bold">
                    <span [innerHTML]="icon('pinLocation')"></span>
                    <span>Eres la parada #{{ o.queuePosition }} de hoy</span>
                  </p>
                </div>
              }

              <!-- Mensaje de Estado -->
              <div class="px-5 py-4 rounded-[24px] bg-white/85 border-[1.5px] border-dashed border-[#f2a9cb] text-center">
                <p class="text-[13px] font-bold text-[#581845] leading-relaxed">
                  {{ getStatusDetailMessage(o.status, o.deliveriesAhead || 0) }}
                </p>
              </div>

              <!-- Historial del Pedido (Timeline con Medallones Navideños) -->
              <div id="tracking-timeline" class="rb-card-xmas p-6">
                <h3 class="text-[10.5px] font-extrabold text-[#ec3b87] uppercase tracking-[0.22em] mb-6 text-center">
                  Historial del Pedido
                </h3>
                <div>
                  @for (step of timelineSteps(); track $index) {
                    <div class="flex gap-3.5 relative" [class.opacity-45]="!step.done && !step.active">
                      <div class="flex flex-col items-center w-12 shrink-0">
                        <div
                          class="w-12 h-12 rounded-[17px] grid place-items-center bg-white border-2 transition-all duration-300 shadow-sm"
                          [ngClass]="{
                            'border-[#f3a6cc] bg-gradient-to-br from-[#fff5fa] to-[#ffe6f2]': step.done && !step.active,
                            'border-[#ff4d94] bg-gradient-to-br from-[#ffebf4] to-[#f5e6ff] scale-105 shadow-md ring-4 ring-[#ff4d94]/15': step.active,
                            'border-[#f4d3e3]': !step.done && !step.active
                          }"
                          [innerHTML]="icon(step.iconKey)"
                        ></div>
                        @if (!$last) {
                          <div
                            class="w-[3px] flex-grow min-h-[22px] rounded-full my-1.5"
                            [ngClass]="step.done ? 'bg-gradient-to-b from-[#ff7eb6] to-[#ffcf56]' : 'bg-[#f3dce8]'"
                          ></div>
                        }
                      </div>
                      <div class="flex-1 pt-1.5" [class.pb-5]="!$last" [class.pb-1]="$last">
                        <p class="font-extrabold text-[13.5px] leading-snug" [class.text-[#ec3b87]]="step.active" [class.text-[#581845]]="!step.active">
                          {{ step.label }}
                        </p>
                        <p class="text-[10.5px] font-bold text-[#9e5c85] uppercase tracking-wider mt-0.5">
                          {{ step.date ? (step.date | date:'MMM d, h:mm a') : 'Pendiente' }}
                        </p>
                      </div>
                    </div>
                  }
                </div>
              </div>

              <!-- Evidencia de Entrega -->
              @if (o.status === 'Delivered') {
                <div id="delivery-evidence" class="rb-fade-up space-y-4">
                  <div class="rb-card-xmas p-6 text-center bg-gradient-to-br from-[#e7fcf5] via-white to-[#ffeef7]">
                    <div [innerHTML]="snowCapDelivered"></div>
                    <div class="flex justify-center mb-2" [innerHTML]="icon('celebrateWreath')"></div>
                    <h3 class="text-[21px] font-headings text-[#0f6b56]">¡Tu pedido fue entregado!</h3>
                    @if (o.deliveredAt) {
                      <p class="text-xs text-[#27856e] font-bold mt-1">
                        Entregado el {{ o.deliveredAt | date:"EEEE d 'de' MMMM 'a las' h:mm a" }}
                      </p>
                    }
                  </div>

                  @if (o.evidenceUrls && o.evidenceUrls.length > 0) {
                    <div class="rb-card-xmas p-5">
                      <h4 class="text-[10px] font-extrabold text-[#ec3b87] uppercase tracking-[0.16em] mb-3 inline-flex items-center gap-2">
                        <span [innerHTML]="icon('photoFrame')"></span>
                        <span>Fotos de la entrega</span>
                        <span class="bg-[#ffe3f0] text-[#b81962] px-2 py-0.5 rounded-full text-[9.5px]">{{ o.evidenceUrls.length }}</span>
                      </h4>
                      <div class="grid grid-cols-3 gap-2">
                        @for (url of o.evidenceUrls; track url) {
                          <button
                            type="button"
                            (click)="evidenceLightbox.set(url)"
                            class="aspect-square rounded-[18px] overflow-hidden border-[2.5px] border-white shadow-md active:scale-95 transition-transform"
                          >
                            <img [src]="resolveImageUrl(url)" alt="Foto de entrega" class="w-full h-full object-cover" />
                          </button>
                        }
                      </div>
                    </div>
                  } @else {
                    <div class="bg-white/75 rounded-2xl p-4 border border-dashed border-[#f2a9cb] text-center">
                      <p class="text-xs text-[#9e5c85] font-bold">No se capturaron fotos en la entrega</p>
                    </div>
                  }

                  @if (o.signatureSvg) {
                    <div class="rb-card-xmas p-5">
                      <h4 class="text-[10px] font-extrabold text-[#ec3b87] uppercase tracking-[0.16em] mb-3 inline-flex items-center gap-2">
                        <span [innerHTML]="icon('signatureNib')"></span>
                        <span>Firma de quien recibió</span>
                      </h4>
                      <div class="bg-gradient-to-br from-[#fff6fb] to-[#faf2ff] rounded-[18px] p-3 border border-[#f4cde0]" [innerHTML]="sanitizeSvg(o.signatureSvg)"></div>
                      <div class="flex items-center justify-between mt-3 text-[10px] font-extrabold text-[#9e5c85] uppercase tracking-wider">
                        <span>Recibió: {{ o.signedByName || 'Sin nombre' }}</span>
                        @if (o.signedAt) {
                          <span>{{ o.signedAt | date:'d MMM, h:mm a' }}</span>
                        }
                      </div>
                    </div>
                  } @else {
                    <div class="bg-white/75 rounded-2xl p-4 border border-dashed border-[#f2a9cb] text-center">
                      <p class="text-xs text-[#9e5c85] font-bold">No se capturó firma en la entrega</p>
                    </div>
                  }
                </div>
              }

              <!-- Pedido No Entregado -->
              @if (o.status === 'NotDelivered') {
                <div id="delivery-failed" class="rb-fade-up space-y-4">
                  <div class="rb-card-xmas p-6 text-center bg-gradient-to-br from-[#ffe9f0] via-white to-[#f6eaff]">
                    <div class="flex justify-center mb-2" [innerHTML]="icon('cloudGentle')"></div>
                    <h3 class="text-xl font-headings text-[#b81962]">No se pudo entregar tu pedido</h3>
                    <p class="text-xs text-[#9e5c85] font-bold mt-1.5">No te preocupes, vamos a solucionarlo juntas.</p>
                  </div>

                  <div class="rb-card-xmas p-5">
                    <h4 class="text-[10px] font-extrabold text-[#ec3b87] uppercase tracking-[0.16em] mb-3 inline-flex items-center gap-1.5">
                      <span [innerHTML]="icon('bellAlert')"></span>
                      <span>¿Por qué no se entregó?</span>
                    </h4>
                    <div class="bg-[#fff1f6] border-l-4 border-[#ff4d94] rounded-2xl p-4">
                      <p class="text-[13px] text-[#581845] font-semibold leading-relaxed italic">
                        "{{ o.failureReason || 'El repartidor no dejó un motivo específico. Contáctanos para saber más.' }}"
                      </p>
                    </div>
                    @if (o.deliveredAt) {
                      <p class="text-[10px] text-[#9e5c85] font-extrabold uppercase tracking-wider mt-3">
                        Intento: {{ o.deliveredAt | date:"EEEE d 'de' MMMM 'a las' h:mm a" }}
                      </p>
                    }
                  </div>

                  @if (o.nonDeliveryEvidenceUrls && o.nonDeliveryEvidenceUrls.length > 0) {
                    <div class="rb-card-xmas p-5">
                      <h4 class="text-[10px] font-extrabold text-[#ec3b87] uppercase tracking-[0.16em] mb-3 inline-flex items-center gap-1.5">
                        <span [innerHTML]="icon('photoFrame')"></span>
                        <span>Evidencia del intento</span>
                      </h4>
                      <div class="grid grid-cols-3 gap-2">
                        @for (url of o.nonDeliveryEvidenceUrls; track url) {
                          <button
                            type="button"
                            (click)="evidenceLightbox.set(url)"
                            class="aspect-square rounded-[18px] overflow-hidden border-[2.5px] border-white shadow-md active:scale-95 transition-transform"
                          >
                            <img [src]="resolveImageUrl(url)" alt="Foto del intento" class="w-full h-full object-cover" />
                          </button>
                        }
                      </div>
                    </div>
                  }

                  <div class="space-y-2.5">
                    <a [href]="messengerUrl" target="_blank" rel="noopener" class="rb-btn-messenger">
                      <span [innerHTML]="icon('messenger')"></span>
                      <span>Escribirle a Regi Bazar</span>
                    </a>
                    <p class="text-center text-xs text-[#9e5c85] font-semibold px-2">
                      Te ayudamos a reagendar la entrega lo antes posible.
                    </p>
                  </div>
                </div>
              }

              @if (o.status === 'Postponed' || o.status === 'Canceled') {
                <a [href]="messengerUrl" target="_blank" rel="noopener" class="rb-btn-messenger">
                  <span [innerHTML]="icon('messenger')"></span>
                  <span>Contactar a Regi Bazar</span>
                </a>
              }
            </div>
          }

          <!-- ════════════ TAB: PAGAR ════════════ -->
          @if (activeTab() === 'payment') {
            <div class="rb-fade-up space-y-5">

              <!-- Resumen Financiero con Progreso -->
              <div class="rb-card-xmas p-5 text-center">
                <div [innerHTML]="snowCapPayment"></div>
                <p class="text-[10px] font-extrabold text-[#ec3b87] uppercase tracking-[0.16em]">
                  Saldo Restante
                </p>
                <p class="text-[38px] font-headings text-[#581845] leading-tight mt-1">
                  {{ o.balanceDue | currency:'MXN':'symbol-narrow' }}
                </p>
                <div class="flex justify-between text-[10.5px] font-bold text-[#9e5c85] mt-2">
                  <span>Abonado: {{ (o.amountPaid || 0) | currency:'MXN':'symbol-narrow' }}</span>
                  <span>Total: {{ o.total | currency:'MXN':'symbol-narrow' }}</span>
                </div>
                <div class="mt-2.5 h-2.5 rounded-full bg-[#fbe3ef] overflow-hidden border border-[#f7c7df]">
                  <div
                    class="h-full rounded-full bg-gradient-to-r from-[#ff7eb6] via-[#ff4d94] to-[#ffcf56] transition-all duration-500"
                    [style.width.%]="paidPercent()"
                  ></div>
                </div>
              </div>

              <!-- Métodos de Pago -->
              <div id="payment-methods" class="relative z-10">
                <h3 class="text-center text-[#581845] font-headings text-xl mb-0.5">Formas de Pago</h3>
                <p class="text-center text-xs text-[#9e5c85] font-semibold mb-3.5">
                  Elige cómo quieres liquidar tu saldo restante
                </p>

                <div class="grid grid-cols-2 gap-2 p-1.5 bg-white/80 backdrop-blur-md rounded-[22px] mb-4 border-2 border-white shadow-sm">
                  <button
                    type="button"
                    class="py-2.5 px-2 text-xs font-extrabold rounded-[15px] inline-flex items-center justify-center gap-1.5 transition-all"
                    [ngClass]="paymentTab() === 'card' ? 'bg-gradient-to-br from-[#6d1950] to-[#c62473] text-white shadow-[0_4px_0_#430d31]' : 'text-[#7d3363]'"
                    (click)="setPaymentTab('card')"
                  >
                    <span [innerHTML]="icon('cardTab')"></span>
                    <span>Tarjeta</span>
                  </button>
                  <button
                    type="button"
                    class="py-2.5 px-2 text-xs font-extrabold rounded-[15px] inline-flex items-center justify-center gap-1.5 transition-all"
                    [ngClass]="paymentTab() === 'transfer' ? 'bg-gradient-to-br from-[#6d1950] to-[#c62473] text-white shadow-[0_4px_0_#430d31]' : 'text-[#7d3363]'"
                    (click)="setPaymentTab('transfer')"
                  >
                    <span [innerHTML]="icon('bankSm')"></span>
                    <span>Transfer</span>
                  </button>
                  <button
                    type="button"
                    class="py-2.5 px-2 text-xs font-extrabold rounded-[15px] inline-flex items-center justify-center gap-1.5 transition-all"
                    [ngClass]="paymentTab() === 'oxxo' ? 'bg-gradient-to-br from-[#6d1950] to-[#c62473] text-white shadow-[0_4px_0_#430d31]' : 'text-[#7d3363]'"
                    (click)="setPaymentTab('oxxo')"
                  >
                    <span [innerHTML]="icon('storeSm')"></span>
                    <span>OXXO</span>
                  </button>
                  <button
                    type="button"
                    class="py-2.5 px-2 text-xs font-extrabold rounded-[15px] inline-flex items-center justify-center gap-1.5 transition-all"
                    [ngClass]="paymentTab() === 'cash' ? 'bg-gradient-to-br from-[#6d1950] to-[#c62473] text-white shadow-[0_4px_0_#430d31]' : 'text-[#7d3363]'"
                    (click)="setPaymentTab('cash')"
                  >
                    <span [innerHTML]="icon('cashSm')"></span>
                    <span>Efectivo</span>
                  </button>
                </div>

                <!-- Contenido del Método Seleccionado -->
                <div class="min-h-[150px]">
                  @switch (paymentTab()) {
                    @case ('cash') {
                      <div class="bg-gradient-to-br from-[#e7fcf5] to-[#fff4fa] rounded-[26px] p-6 border-[2.5px] border-white shadow-md rb-fade-up text-center">
                        <div class="flex justify-center mb-2.5" [innerHTML]="icon('cashRibbon')"></div>
                        <h4 class="font-extrabold text-[#0f6b56] text-[15px]">Pago en Efectivo al Entregar</h4>
                        <p class="text-xs text-[#1b7e67] font-semibold mt-2 max-w-[260px] mx-auto leading-relaxed">
                          Por favor ten el monto exacto listo ({{ o.balanceDue | currency:'MXN':'symbol-narrow' }}) para agilizar tu entrega navideña.
                        </p>
                      </div>
                    }

                    @case ('transfer') {
                      <div class="bg-gradient-to-br from-[#f3e8ff] to-[#fff5fa] rounded-[26px] p-5 border-[2.5px] border-white shadow-md rb-fade-up">
                        <div class="flex items-center gap-3 mb-4">
                          <div class="w-11 h-11 rounded-[15px] bg-white shadow-sm grid place-items-center shrink-0" [innerHTML]="icon('bankColumns')"></div>
                          <div>
                            <h4 class="font-extrabold text-[#581845] text-sm leading-tight">Transferencia SPEI</h4>
                            <span class="text-[11px] font-extrabold text-[#8b3fd8] uppercase">Citibanamex</span>
                          </div>
                        </div>
                        <div class="bg-white/85 rounded-2xl p-3.5 border border-[#f0cde2] mb-2.5">
                          <span class="block text-[9.5px] text-[#9e5c85] font-extrabold uppercase tracking-[0.12em] mb-1">
                            Número de Tarjeta
                          </span>
                          <div class="flex justify-between items-center gap-2">
                            <span class="font-mono font-extrabold text-[#581845] tracking-wider text-[13.5px]">5256 7861 3758 3898</span>
                            <button
                              type="button"
                              class="bg-gradient-to-r from-[#ff5fa2] to-[#c753ff] text-white text-[10px] font-extrabold uppercase tracking-wider px-3 py-1.5 rounded-[10px] shadow-[0_3px_0_#8a1d6f] active:translate-y-0.5 transition-all"
                              (click)="copyText('5256786137583898')"
                            >
                              Copiar
                            </button>
                          </div>
                        </div>
                        <p class="text-[11px] text-[#7d3363] text-center font-extrabold">
                          A nombre de: Yazmin Vara
                        </p>
                        <div class="mt-4 pt-3 border-t border-[#f0cde2]">
                          @if (showReportForm() !== 'Transferencia') {
                            <button
                              type="button"
                              (click)="openReportPaymentForm('Transferencia')"
                              class="rb-btn-xmas rb-btn-xmas-sm w-full"
                            >
                              <span [innerHTML]="icon('sparkleCream')"></span>
                              <span>Ya transferí — Avisar a Regi Bazar</span>
                            </button>
                          } @else {
                            <div class="bg-white/92 rounded-2xl p-3.5 border border-[#f5bed9] space-y-2.5 rb-fade-up">
                              <p class="text-xs font-extrabold text-[#581845] text-center">Avisa tu transferencia</p>
                              <div class="flex items-center gap-2">
                                <span class="text-sm font-extrabold text-[#ec3b87]">$</span>
                                <input
                                  type="number"
                                  [(ngModel)]="reportAmount"
                                  min="1"
                                  step="0.5"
                                  placeholder="Monto pagado"
                                  class="rb-input-neumorphic flex-1"
                                />
                              </div>
                              <input
                                type="text"
                                [(ngModel)]="reportNotes"
                                placeholder="Nombre de quien transfirió o referencia (opcional)"
                                class="rb-input-neumorphic w-full"
                              />
                              <label class="flex items-center justify-center gap-2 w-full text-center py-2.5 px-3 rounded-[14px] border border-dashed border-[#f39bc6] bg-[#fff4f9] text-xs font-extrabold text-[#b81962] cursor-pointer">
                                <span [innerHTML]="icon('photoFrame')"></span>
                                <span class="truncate">{{ reportFileName() || 'Adjuntar comprobante (opcional)' }}</span>
                                <input type="file" accept="image/*" class="hidden" (change)="onReportFileSelected($event)" />
                              </label>
                              <div class="flex gap-2">
                                <button
                                  type="button"
                                  (click)="showReportForm.set(null)"
                                  class="py-2.5 px-3.5 rounded-xl bg-[#fff0f7] border border-[#f4cde0] text-[#7d3363] text-xs font-extrabold"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="button"
                                  [disabled]="submittingReport()"
                                  (click)="submitPaymentReport('Transferencia')"
                                  class="rb-btn-xmas rb-btn-xmas-sm flex-1 disabled:opacity-50"
                                >
                                  {{ submittingReport() ? 'Enviando...' : 'Confirmar aviso' }}
                                </button>
                              </div>
                            </div>
                          }
                        </div>
                      </div>
                    }

                    @case ('oxxo') {
                      <div class="bg-gradient-to-br from-[#fff0ec] to-[#fff6e8] rounded-[26px] p-5 border-[2.5px] border-white shadow-md rb-fade-up">
                        <div class="flex items-center gap-3 mb-4">
                          <div class="w-11 h-11 rounded-[15px] bg-white shadow-sm grid place-items-center shrink-0" [innerHTML]="icon('storeOxxo')"></div>
                          <div>
                            <h4 class="font-extrabold text-[#581845] text-sm leading-tight">Depósito OXXO</h4>
                            <span class="text-[11px] font-extrabold text-[#d9534f] uppercase">BBVA</span>
                          </div>
                        </div>
                        <div class="bg-white/85 rounded-2xl p-3.5 border border-[#f6d0c8] mb-2.5">
                          <span class="block text-[9.5px] text-[#9e5c85] font-extrabold uppercase tracking-[0.12em] mb-1">
                            Número de Tarjeta
                          </span>
                          <div class="flex justify-between items-center gap-2">
                            <span class="font-mono font-extrabold text-[#581845] tracking-wider text-[13.5px]">4152 3144 9667 1333</span>
                            <button
                              type="button"
                              class="bg-gradient-to-r from-[#ff5fa2] to-[#ff7b72] text-white text-[10px] font-extrabold uppercase tracking-wider px-3 py-1.5 rounded-[10px] shadow-[0_3px_0_#a82442] active:translate-y-0.5 transition-all"
                              (click)="copyText('4152314496671333')"
                            >
                              Copiar
                            </button>
                          </div>
                        </div>
                        <p class="text-[11px] text-[#7d3363] text-center font-extrabold">
                          Envía foto de tu ticket a tu vendedora
                        </p>
                        <div class="mt-4 pt-3 border-t border-[#f6d0c8]">
                          @if (showReportForm() !== 'OXXO') {
                            <button
                              type="button"
                              (click)="openReportPaymentForm('OXXO')"
                              class="rb-btn-xmas rb-btn-xmas-sm w-full"
                            >
                              <span [innerHTML]="icon('sparkleCream')"></span>
                              <span>Ya deposité en OXXO — Avisar a Regi Bazar</span>
                            </button>
                          } @else {
                            <div class="bg-white/92 rounded-2xl p-3.5 border border-[#f5bed9] space-y-2.5 rb-fade-up">
                              <p class="text-xs font-extrabold text-[#581845] text-center">Avisa tu depósito OXXO</p>
                              <div class="flex items-center gap-2">
                                <span class="text-sm font-extrabold text-[#ec3b87]">$</span>
                                <input
                                  type="number"
                                  [(ngModel)]="reportAmount"
                                  min="1"
                                  step="0.5"
                                  placeholder="Monto pagado"
                                  class="rb-input-neumorphic flex-1"
                                />
                              </div>
                              <input
                                type="text"
                                [(ngModel)]="reportNotes"
                                placeholder="Folio o nota (opcional)"
                                class="rb-input-neumorphic w-full"
                              />
                              <label class="flex items-center justify-center gap-2 w-full text-center py-2.5 px-3 rounded-[14px] border border-dashed border-[#f39bc6] bg-[#fff4f9] text-xs font-extrabold text-[#b81962] cursor-pointer">
                                <span [innerHTML]="icon('photoFrame')"></span>
                                <span class="truncate">{{ reportFileName() || 'Foto de tu ticket OXXO (opcional)' }}</span>
                                <input type="file" accept="image/*" class="hidden" (change)="onReportFileSelected($event)" />
                              </label>
                              <div class="flex gap-2">
                                <button
                                  type="button"
                                  (click)="showReportForm.set(null)"
                                  class="py-2.5 px-3.5 rounded-xl bg-[#fff0f7] border border-[#f4cde0] text-[#7d3363] text-xs font-extrabold"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="button"
                                  [disabled]="submittingReport()"
                                  (click)="submitPaymentReport('OXXO')"
                                  class="rb-btn-xmas rb-btn-xmas-sm flex-1 disabled:opacity-50"
                                >
                                  {{ submittingReport() ? 'Enviando...' : 'Confirmar aviso' }}
                                </button>
                              </div>
                            </div>
                          }
                        </div>
                      </div>
                    }

                    @case ('card') {
                      <div class="bg-gradient-to-br from-[#f8ecff] to-[#fff0f8] rounded-[26px] p-5 border-[2.5px] border-white shadow-md rb-fade-up">
                        <div class="flex items-center gap-3 mb-4">
                          <div class="w-11 h-11 rounded-[15px] bg-white shadow-sm grid place-items-center shrink-0" [innerHTML]="icon('cardGlossy')"></div>
                          <div>
                            <h4 class="font-extrabold text-[#581845] text-sm leading-tight">Pago con Tarjeta</h4>
                            <span class="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[#8b3fd8] uppercase">
                              <span [innerHTML]="icon('lockShield')"></span>
                              <span>Débito o Crédito · Mercado Pago</span>
                            </span>
                          </div>
                        </div>

                        @if (mpResult()?.status === 'approved' && mpReceipt()) {
                          <div class="rb-fade-up">
                            <div class="bg-white rounded-[20px] p-4 border-2 border-[#9beed5] shadow-sm mb-3">
                              <div class="flex items-center gap-2 mb-3">
                                <span [innerHTML]="icon('checkWreath')"></span>
                                <span class="font-extrabold text-[#0f6b56] text-[15px]">Pago recibido</span>
                              </div>
                              <p class="text-xs text-[#7d3363] font-semibold leading-relaxed mb-3">
                                {{ mpResult()?.clientDescription }}
                              </p>
                              <div class="space-y-2 text-[13px]">
                                <div class="flex justify-between">
                                  <span class="text-[#9e5c85] font-semibold">Monto</span>
                                  <span class="font-extrabold text-[#b81962]">{{ mpReceipt()!.amount | currency:'MXN':'symbol-narrow' }}</span>
                                </div>
                                <div class="flex justify-between">
                                  <span class="text-[#9e5c85] font-semibold">Fecha</span>
                                  <span class="font-bold text-[#581845]">{{ mpReceipt()!.date | date:'dd/MM/yyyy HH:mm' }}</span>
                                </div>
                                <div class="flex justify-between">
                                  <span class="text-[#9e5c85] font-semibold">Referencia</span>
                                  <span class="font-mono font-bold text-[#581845] text-xs">{{ mpReceipt()!.ref }}</span>
                                </div>
                                <div class="flex justify-between">
                                  <span class="text-[#9e5c85] font-semibold">Método</span>
                                  <span class="font-bold text-[#581845]">Tarjeta</span>
                                </div>
                              </div>
                            </div>
                            <div class="bg-[#fff5fa] rounded-[20px] p-4 border border-[#f4c6de] text-center space-y-3">
                              <p class="inline-flex items-center justify-center gap-1.5 text-[13px] font-extrabold text-[#581845]">
                                <span [innerHTML]="icon('photoFrame')"></span>
                                <span>Toma captura de esta pantalla</span>
                              </p>
                              <p class="text-xs text-[#7d3363] font-semibold leading-relaxed">
                                Pago recibido, favor de notificar a Regi Bazar con esta captura de que tu pago fue realizado para confirmar de recibido.
                              </p>
                              <a [href]="messengerUrl" target="_blank" rel="noopener" class="rb-btn-messenger">
                                <span [innerHTML]="icon('messenger')"></span>
                                <span>Enviar por Messenger</span>
                              </a>
                            </div>
                          </div>
                        } @else if (mpResult()?.requiresWait) {
                          <div class="rb-fade-up text-center space-y-3 py-2" role="status" aria-live="polite">
                            <div class="flex justify-center" [innerHTML]="icon('hourglassLg')"></div>
                            <p class="font-extrabold text-[#9a5804] text-base">Resultado pendiente de confirmación</p>
                            <p class="text-xs text-[#7d3363] font-semibold leading-relaxed">{{ mpResult()?.clientDescription }}</p>
                            <div class="bg-white/80 rounded-2xl p-4 border border-[#ffe39b] space-y-3">
                              <p class="text-xs text-[#7d3363] font-semibold leading-relaxed">
                                {{ mpResult()?.clientAction }}
                              </p>
                              <a [href]="messengerUrl" target="_blank" rel="noopener" class="rb-btn-messenger">
                                <span [innerHTML]="icon('messenger')"></span>
                                <span>Consultar con Regi Bazar</span>
                              </a>
                            </div>
                          </div>
                        } @else if (mpResult()) {
                          <div class="text-center py-4 space-y-3" role="alert" aria-live="assertive">
                            <div class="flex justify-center" [innerHTML]="icon('bellAlertLg')"></div>
                            <p class="font-extrabold text-[#b81962] text-sm leading-relaxed">{{ mpResult()?.clientDescription }}</p>
                            <p class="text-xs text-[#7d3363] font-semibold leading-relaxed">{{ mpResult()?.clientAction }}</p>
                            <div class="flex flex-col gap-2 pt-1">
                              @if (mpResult()?.canRetryCard) {
                                <button type="button" class="rb-btn-xmas rb-btn-xmas-sm min-h-12" (click)="retryCardPayment()">
                                  Volver al formulario de tarjeta
                                </button>
                              }
                              @if (mpResult()?.canChangePaymentMethod) {
                                <button type="button" class="rb-btn-messenger min-h-12" (click)="setPaymentTab('transfer')">
                                  Elegir otro medio de pago
                                </button>
                              }
                              @if (!mpResult()?.canRetryCard && !mpResult()?.canChangePaymentMethod) {
                                <a [href]="messengerUrl" target="_blank" rel="noopener" class="rb-btn-messenger min-h-12">
                                  Consultar con Regi Bazar
                                </a>
                              }
                            </div>
                          </div>
                        } @else if (mpProcessing()) {
                          <div class="flex flex-col items-center py-6 gap-3">
                            <div class="rb-spin-flake" [innerHTML]="icon('snowflakeMd')"></div>
                            <p class="text-sm text-[#7d3363] font-extrabold">Procesando tu pago seguro...</p>
                          </div>
                        } @else {
                          <div>
                            @if (!mpSdkLoaded()) {
                              <div class="flex flex-col items-center py-6 gap-2.5">
                                <div class="rb-spin-flake" [innerHTML]="icon('snowflakeMd')"></div>
                                <p class="text-xs text-[#8b3fd8] font-bold">Cargando formulario seguro...</p>
                              </div>
                            }
                            <form id="mp-card-form" class="space-y-3" [class.hidden]="!mpSdkLoaded()">
                              <div id="mp-cardNumber" class="mp-iframe-field"></div>
                              <div class="flex gap-2">
                                <div id="mp-expirationDate" class="mp-iframe-field flex-1"></div>
                                <div id="mp-securityCode" class="mp-iframe-field flex-1"></div>
                              </div>
                              <input
                                type="text"
                                id="mp-cardholderName"
                                placeholder="Nombre en la tarjeta"
                                autocomplete="cc-name"
                                class="rb-input-neumorphic w-full"
                              />
                              <input
                                type="email"
                                id="mp-cardholderEmail"
                                class="hidden"
                                [value]="'cliente.pedido' + (o.id || '0') + '@regibazar.com'"
                              />
                              <select id="mp-issuer" class="hidden"></select>
                              <select id="mp-installments" class="hidden"></select>
                              @if (mpFetching()) {
                                <div class="flex items-center justify-center gap-2 py-1">
                                  <div class="w-3.5 h-3.5 border-2 border-[#e5c2ff] border-t-[#ec3b87] rounded-full animate-spin"></div>
                                  <span class="text-[11px] text-[#8b3fd8] font-bold">Identificando tarjeta...</span>
                                </div>
                              }
                              <button
                                type="submit"
                                [disabled]="mpProcessing() || mpFetching()"
                                class="rb-btn-xmas w-full disabled:opacity-50"
                              >
                                <span [innerHTML]="icon('cardGlossy')"></span>
                                <span>Pagar {{ o.balanceDue | currency:'MXN':'symbol-narrow' }}</span>
                              </button>
                            </form>
                          </div>
                        }
                      </div>
                    }
                  }
                </div>
              </div>
            </div>
          }

          <!-- ════════════ TAB: PEDIDO (TICKET + CONFIRMAR + INSTRUCCIONES + REDES) ════════════ -->
          @if (activeTab() === 'details') {
            <div class="rb-fade-up space-y-5">

              <div id="ticket-content" class="rb-card-xmas p-6 pt-7">
                <div [innerHTML]="snowCapTicket"></div>

                <h3 class="text-xl font-headings text-[#581845] mb-4 text-center flex items-center justify-center gap-2">
                  <span [innerHTML]="icon('ticketScroll')"></span>
                  <span>Tu Ticket Navideño</span>
                  <span [innerHTML]="icon('sparkleGold')"></span>
                </h3>

                <div class="space-y-3 mb-5">
                  @for (item of o.items; track item.id) {
                    <div class="flex justify-between items-center gap-3 px-3 py-2.5 rounded-2xl bg-gradient-to-r from-[#fff2f8]/80 to-white border border-[#fbe0ee] order-item">
                      <div class="flex flex-col min-w-0">
                        <span class="font-bold text-[#581845] text-[13.5px] leading-snug">
                          {{ item.productName }}
                        </span>
                        <div class="flex items-center gap-2 mt-1">
                          <span class="text-[10px] font-extrabold text-[#ec3b87] uppercase tracking-wider">
                            x{{ item.quantity }}
                          </span>
                          @if (item.variant) {
                            <span class="text-[9px] font-extrabold text-white bg-gradient-to-r from-[#ff7eb6] to-[#c084fc] px-2 py-0.5 rounded-md uppercase tracking-tight">
                              {{ item.variant }}
                            </span>
                          }
                        </div>
                      </div>
                      <span class="font-extrabold text-[#b81962] text-sm shrink-0">
                        {{ item.lineTotal | currency:'MXN':'symbol-narrow' }}
                      </span>
                    </div>
                  }
                </div>

                <div id="ticket-line" class="rb-ticket-divider"><i></i></div>

                <div id="ticket-totals" class="space-y-2.5">
                  <div class="flex justify-between text-xs font-bold text-[#9e5c85] uppercase tracking-wider">
                    <span>Subtotal</span>
                    <span>{{ o.subtotal | currency:'MXN':'symbol-narrow' }}</span>
                  </div>
                  @if (o.shippingCost > 0) {
                    <div class="flex justify-between items-center text-xs font-bold text-[#9e5c85] uppercase tracking-wider">
                      <span class="inline-flex items-center gap-1.5">
                        <span>Envío</span>
                        <span [innerHTML]="icon('scooterSleigh')"></span>
                      </span>
                      <span>{{ o.shippingCost | currency:'MXN':'symbol-narrow' }}</span>
                    </div>
                  }
                  @if (o.amountPaid > 0) {
                    <div class="flex justify-between text-xs font-bold text-[#0f6b56] uppercase tracking-wider">
                      <span>Abonado</span>
                      <span>-{{ o.amountPaid | currency:'MXN':'symbol-narrow' }}</span>
                    </div>
                  }
                  <div class="flex justify-between text-[21px] font-headings text-[#581845] pt-2.5 border-t border-[#f7d5e6]">
                    <span>Total</span>
                    <span>{{ o.total | currency:'MXN':'symbol-narrow' }}</span>
                  </div>
                </div>

                <!-- Tarjeta de Confirmación (solo cuando está Pendiente) -->
                @if (o.status === 'Pending') {
                  <div id="confirm-card" class="mt-5 bg-gradient-to-br from-[#ff7eb6] via-[#ff4d94] to-[#c048e8] rounded-[26px] p-5 text-white text-center shadow-xl border-2 border-white">
                    <div class="flex justify-center gap-1.5 mb-1">
                      <span [innerHTML]="icon('sparkleCream')"></span>
                      <span [innerHTML]="icon('sparkleGold')"></span>
                    </div>
                    <h3 class="text-xl font-headings mb-1">¡Todo se ve increíble!</h3>
                    <p class="text-[11.5px] font-semibold opacity-95 mb-4">
                      Confirma tu pedido para empezar a prepararlo y empacarlo con mucho cariño.
                    </p>
                    <button
                      id="confirm-btn"
                      type="button"
                      (click)="confirmOrder($event)"
                      class="rb-btn-cozy-white w-full"
                    >
                      <span [innerHTML]="icon('sparklePink')"></span>
                      <span>Sí, confirmar pedido</span>
                    </button>
                  </div>
                }
              </div>

              <!-- Instrucciones de Entrega -->
              <div class="rb-card-xmas p-5 space-y-2">
                <h4 class="text-[10px] font-extrabold text-[#ec3b87] uppercase tracking-[0.16em] inline-flex items-center gap-1.5">
                  <span [innerHTML]="icon('pinLocation')"></span>
                  <span>Instrucciones de entrega</span>
                  @if (savingInstructions()) {
                    <span class="w-2 h-2 bg-[#ff4d94] rounded-full animate-ping"></span>
                  }
                </h4>

                @if (isEditingInstructions()) {
                  <textarea
                    [(ngModel)]="localInstructions"
                    rows="3"
                    inputmode="text"
                    enterkeyhint="done"
                    class="rb-input-neumorphic w-full"
                    placeholder="Escribe aquí señas particulares de tu domicilio..."
                  ></textarea>
                  <div class="flex gap-2 mt-3">
                    <button type="button" (click)="saveInstructions()" class="rb-btn-xmas rb-btn-xmas-sm flex-1">
                      Guardar cambios
                    </button>
                    <button
                      type="button"
                      (click)="isEditingInstructions.set(false)"
                      class="px-4 py-2 bg-[#fff0f7] border border-[#f4cde0] text-[#7d3363] font-extrabold rounded-[14px] text-xs uppercase tracking-wider"
                    >
                      Cerrar
                    </button>
                  </div>
                } @else {
                  <div (click)="startEditingInstructions()" class="cursor-pointer min-h-[54px] flex flex-col justify-center">
                    <p class="text-[13px] text-[#581845] font-semibold italic leading-relaxed">
                      {{ o.deliveryInstructions || 'Toca para agregar referencias de tu domicilio' }}
                    </p>
                    <span class="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-[#ec3b87] mt-2 uppercase tracking-wider">
                      <span [innerHTML]="icon('pencilSpark')"></span>
                      <span>Editar instrucciones</span>
                    </span>
                  </div>
                }
              </div>

              <!-- Invitación Social -->
              <div class="bg-gradient-to-br from-[#b81962] via-[#e63c8b] to-[#9a4ce0] rounded-[28px] p-6 text-white text-center shadow-xl border-2 border-white/90 relative overflow-hidden">
                <div class="flex justify-center mb-1.5" [innerHTML]="icon('cameraFlash')"></div>
                <h3 class="text-[21px] font-headings mb-1.5">¡Presume tu estilo navideño!</h3>
                <p class="text-[11.5px] font-semibold opacity-95 mb-5 leading-relaxed">
                  Etiquétanos en tus historias de Facebook o Instagram al recibir tu pedido y gana <strong>RegiPuntos extra</strong>.
                </p>
                <div class="flex justify-center gap-3.5 relative z-10">
                  <a
                    href="https://www.facebook.com/regi.bazar.852309"
                    target="_blank"
                    rel="noopener"
                    aria-label="Facebook Regi Bazar"
                    class="w-12 h-12 bg-white/20 backdrop-blur-md border border-white/50 rounded-2xl grid place-items-center hover:scale-110 transition-transform"
                    [innerHTML]="icon('facebook')"
                  ></a>
                  <a
                    href="https://www.instagram.com/"
                    target="_blank"
                    rel="noopener"
                    aria-label="Instagram Regi Bazar"
                    class="w-12 h-12 bg-white/20 backdrop-blur-md border border-white/50 rounded-2xl grid place-items-center hover:scale-110 transition-transform"
                    [innerHTML]="icon('instagram')"
                  ></a>
                </div>
              </div>
            </div>
          }

          <!-- Firma Navideña al Pie -->
          <footer class="text-center mt-10 mb-6 flex flex-col items-center gap-1">
            <div class="inline-flex items-center gap-2">
              <span [innerHTML]="icon('snowflakeSmPink')"></span>
              <span class="font-script text-[#b81962] text-[28px] leading-none">
                Hecho con cariño para ti
              </span>
              <span [innerHTML]="icon('snowflakeSmLilac')"></span>
            </div>
            <span class="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#9e5c85]">
              Regi Bazar · Navidad
            </span>
          </footer>

          <!-- Modal de Chat en Vivo -->
          @if (isChatOpen()) {
            <div class="fixed inset-0 z-[75] flex items-center justify-center p-4 rb-fade-up">
              <div class="absolute inset-0 bg-[#581845]/45 backdrop-blur-sm" (click)="isChatOpen.set(false)"></div>

              <div class="relative w-full max-w-sm bg-[#fffafd] rounded-[30px] shadow-2xl border-[3px] border-white overflow-hidden flex flex-col h-[72svh]">
                <div class="bg-gradient-to-r from-[#ff5fa2] via-[#d91c70] to-[#9b4ae2] px-4 py-4 shrink-0 flex items-center justify-between text-white">
                  <div class="flex items-center gap-2.5">
                    <div class="w-10 h-10 rounded-[14px] bg-white/20 grid place-items-center" [innerHTML]="icon('chatBubble')"></div>
                    <div>
                      <h3 class="font-headings text-lg leading-tight">Soporte & Entregas</h3>
                      <p class="text-[9.5px] font-bold uppercase tracking-[0.12em] opacity-90">Chat navideño del pedido</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    (click)="isChatOpen.set(false)"
                    aria-label="Cerrar chat"
                    class="w-9 h-9 rounded-full bg-white/20 text-white grid place-items-center hover:bg-white/30 transition-colors"
                    [innerHTML]="icon('closeX')"
                  ></button>
                </div>

                <div id="modal-chat-box" class="flex-1 overflow-y-auto p-4 space-y-3.5 bg-gradient-to-b from-[#fff5fa] to-[#fdf8ff]">
                  <div class="flex justify-center mb-2">
                    <div class="bg-[#f4e6ff] border border-[#e2c8ff] rounded-full px-3.5 py-1.5 inline-flex items-center gap-1.5">
                      <span [innerHTML]="icon('lockShield')"></span>
                      <p class="text-[9.5px] text-[#7e33c7] font-extrabold uppercase tracking-wider">
                        Chat Seguro & Monitoreado
                      </p>
                    </div>
                  </div>

                  @if (chatMessages().length === 0) {
                    <div class="h-full flex flex-col justify-center items-center opacity-70 py-10">
                      <div class="mb-2.5" [innerHTML]="icon('chatBubblePink')"></div>
                      <p class="text-[#7d3363] font-bold text-center text-xs">
                        ¡Escríbenos si tienes cualquier duda sobre tu entrega!
                      </p>
                    </div>
                  }

                  @for (m of chatMessages(); track m.id) {
                    <div
                      class="flex flex-col max-w-[85%]"
                      [ngClass]="m.sender === 'Client' ? 'ml-auto items-end' : 'mr-auto items-start'"
                    >
                      @if (m.sender !== 'Client') {
                        <span class="text-[9px] font-extrabold uppercase text-[#ec3b87] ml-2 mb-0.5 tracking-wider">
                          {{ m.sender === 'Admin' ? 'Soporte Regi Bazar' : 'Repartidor en ruta' }}
                        </span>
                      }
                      <div
                        class="px-3.5 py-2.5 shadow-sm text-[13px] font-semibold leading-relaxed"
                        [ngClass]="m.sender === 'Client'
                          ? 'bg-gradient-to-br from-[#ff5fa2] to-[#d91c70] text-white rounded-[18px] rounded-br-[5px]'
                          : 'bg-white text-[#581845] rounded-[18px] rounded-bl-[5px] border border-[#f4cde0]'"
                      >
                        {{ m.text }}
                      </div>
                    </div>
                  }
                </div>

                <div class="p-3 bg-white border-t border-[#fae0ee]">
                  <div class="flex gap-2 items-center">
                    <input
                      type="text"
                      inputmode="text"
                      enterkeyhint="send"
                      [(ngModel)]="newChatMessage"
                      (keyup.enter)="sendChatMessage()"
                      class="rb-input-neumorphic flex-1 !rounded-full !py-2.5 !px-4"
                      placeholder="Escribe un mensaje..."
                    />
                    <button
                      type="button"
                      (click)="sendChatMessage()"
                      [disabled]="!newChatMessage.trim() || sendingChat()"
                      aria-label="Enviar mensaje"
                      class="rb-btn-xmas rb-btn-xmas-sm !w-11 !h-11 !p-0 !rounded-full shrink-0 disabled:opacity-50"
                      [innerHTML]="icon('sendStar')"
                    ></button>
                  </div>
                </div>
              </div>
            </div>
          }

          <!-- Toast de Acción -->
          @if (toastVisible()) {
            <div class="fixed bottom-6 left-0 right-0 z-[100] flex justify-center pointer-events-none px-4">
              <div class="rb-fade-up pointer-events-auto">
                <div class="bg-[#491238]/95 backdrop-blur-md text-white text-xs sm:text-sm font-bold px-5 py-3 rounded-full shadow-2xl inline-flex items-center gap-2 border border-[#ffc6e4]/50">
                  <span [innerHTML]="icon('sparkleGold')"></span>
                  <span class="max-w-[calc(100vw-5rem)] break-words text-center">{{ toastMessage() }}</span>
                </div>
              </div>
            </div>
          }

          <!-- Lightbox de Evidencia -->
          @if (evidenceLightbox()) {
            <div
              class="fixed inset-0 z-[80] bg-[#2f0d24]/92 backdrop-blur-sm flex items-center justify-center p-4"
              (click)="evidenceLightbox.set(null)"
            >
              <img
                [src]="resolveImageUrl(evidenceLightbox()!)"
                alt="Foto de entrega"
                class="max-w-full max-h-full rounded-[26px] shadow-2xl object-contain border-[3px] border-white/80"
                (click)="$event.stopPropagation()"
              />
              <button
                type="button"
                aria-label="Cerrar foto"
                class="absolute top-5 right-5 w-11 h-11 rounded-full bg-white/20 text-white grid place-items-center"
                (click)="evidenceLightbox.set(null)"
                [innerHTML]="icon('closeX')"
              ></button>
            </div>
          }

          <!-- Botón Flotante de Chat -->
          <button
            id="chat-fab"
            type="button"
            aria-label="Abrir chat de soporte"
            (click)="isChatOpen.set(true); unreadMessages.set(false)"
            class="rb-chat-fab"
          >
            <span [innerHTML]="icon('chatBubble')"></span>
            @if (unreadMessages()) {
              <span class="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#ffcf56] rounded-full border-2 border-white shadow-sm rb-pulse-ring"></span>
            }
          </button>
        }
      </div>
    </div>
  `
})
export class OrderViewComponent implements OnInit, OnDestroy, AfterViewInit {
  private accessToken = '';
  private subs: Subscription[] = [];

  order = signal<any | null>(null);
  isUnboxed = signal(true);
  isOpeningGift = signal(false);

  loading = signal(true);
  expired = signal(false);
  notFound = signal(false);

  // Seguimiento en vivo
  driverLocation = signal<{ latitude: number; longitude: number } | null>(null);
  clientCoords = signal<{ lat: number; lng: number } | null>(null);
  etaText = signal<string>('');

  // Pagos y reportes
  paymentTab = signal<'cash' | 'transfer' | 'oxxo' | 'card'>('transfer');
  mpSdkLoaded = signal(false);
  mpProcessing = signal(false);
  mpFetching = signal(false);
  mpResult = signal<MercadoPagoPaymentInterpretation | null>(null);
  mpReceipt = signal<{ amount: number; date: Date; ref: string } | null>(null);
  private mp: any = null;
  private cardFormInstance: any = null;

  showReportForm = signal<'Transferencia' | 'OXXO' | null>(null);
  reportAmount = 0;
  reportNotes = '';
  reportFile: File | null = null;
  reportFileName = signal<string>('');
  submittingReport = signal(false);

  pendingPaymentReports = computed(() => {
    const reports = this.order()?.paymentReports || [];
    return reports.filter((r: any) => r.status === 'Pending');
  });

  latestRejectedPaymentReport = computed(() => {
    const reports = this.order()?.paymentReports || [];
    return reports.find((r: any) => r.status === 'Rejected') || null;
  });

  paidPercent = computed(() => {
    const o = this.order();
    if (!o || !o.total || o.total <= 0) return 0;
    const paid = Math.max(0, o.total - (o.balanceDue || 0));
    return Math.min(100, Math.round((paid / o.total) * 100));
  });

  // UI & Modales
  toastVisible = signal(false);
  toastMessage = signal('');
  private toastTimeout: any;

  evidenceLightbox = signal<string | null>(null);
  timelineSteps = signal<TimelineStep[]>([]);

  isEditingInstructions = signal(false);
  savingInstructions = signal(false);
  localInstructions = '';

  activeTab = signal<'status' | 'payment' | 'details'>('details');
  isChatOpen = signal(false);

  chatMessages = signal<any[]>([]);
  newChatMessage = '';
  sendingChat = signal(false);
  unreadMessages = signal(false);

  regiPuntos = computed(() => {
    const o = this.order();
    if (!o) return 0;
    return o.clientPoints ?? Math.floor((o.total || 0) / 10);
  });

  countdownText = signal<string>('');
  private countdownInterval: any;
  private pushPollInterval: any;
  private hasLoadedOrder = false;

  // Arte SVG Navidad Rosa (cacheado como SafeHtml para rendimiento óptimo)
  readonly defsSvg: SafeHtml;
  readonly snowCapTicket: SafeHtml;
  readonly snowCapPayment: SafeHtml;
  readonly snowCapDelivered: SafeHtml;
  garlandSvg = signal<SafeHtml>('');
  private iconCache = new Map<PinkXmasIconKey, SafeHtml>();

  // Controladores Canvas 2D (nieve ambiental, celebración vectorial y ceremonia del regalito)
  private snowfield: PinkSnowfieldController | null = null;
  private celebrationFx: VectorCelebrationController | null = null;
  private giftRafId: number | null = null;
  private giftOpeningStart = 0;
  private giftProgress = 0;

  // Google Maps
  private map: any = null;
  private routePolyline: any = null;
  private driverMarker: any = null;
  private homeMarker: any = null;
  private geofenceCircle: any = null;
  private geofenceTriggered = false;

  get messengerUrl(): string {
    const o = this.order();
    if (!o) return BASE_MESSENGER_URL;
    return `${BASE_MESSENGER_URL}?ref=order_${o.id}`;
  }

  constructor(
    private route: ActivatedRoute,
    private api: ApiService,
    private signalr: SignalRService,
    private toast: ToastService,
    private push: PushNotificationService,
    private sanitizer: DomSanitizer
  ) {
    this.defsSvg = this.sanitizer.bypassSecurityTrustHtml(buildPinkXmasDefsSvg());
    this.snowCapTicket = this.sanitizer.bypassSecurityTrustHtml(buildSnowCapSvg(340, 17, true));
    this.snowCapPayment = this.sanitizer.bypassSecurityTrustHtml(buildSnowCapSvg(340, 31, false));
    this.snowCapDelivered = this.sanitizer.bypassSecurityTrustHtml(buildSnowCapSvg(340, 88, false));

    (Object.keys(PINK_XMAS_ICONS) as PinkXmasIconKey[]).forEach((k) => {
      this.iconCache.set(k, this.sanitizer.bypassSecurityTrustHtml(PINK_XMAS_ICONS[k]));
    });
  }

  icon(key: PinkXmasIconKey): SafeHtml {
    return this.iconCache.get(key) ?? '';
  }

  sanitizeSvg(svg: string): SafeHtml {
    if (!svg) return '';
    return this.sanitizer.bypassSecurityTrustHtml(svg);
  }

  resolveImageUrl(url: string): string {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  @HostListener('window:resize')
  onResize(): void {
    this.refreshGarland();
    this.snowfield?.resize();
    this.celebrationFx?.resize();
    this.resizeGiftCanvas();
  }

  ngOnInit(): void {
    this.accessToken = this.route.snapshot.paramMap.get('token') || '';
    this.refreshGarland();

    if (!this.accessToken) {
      this.notFound.set(true);
      this.loading.set(false);
      return;
    }

    this.loadOrder();
    this.loadMpSecurityScript();
    this.initSignalR(this.accessToken);
    this.initPush();
  }

  ngAfterViewInit(): void {
    if (typeof window === 'undefined') return;
    const snowEl = document.getElementById('rb-ambient-snow') as HTMLCanvasElement | null;
    if (snowEl) {
      this.snowfield = new PinkSnowfieldController(snowEl);
      this.snowfield.start();
    }
    const fxEl = document.getElementById('rb-celebration-fx') as HTMLCanvasElement | null;
    if (fxEl) {
      this.celebrationFx = new VectorCelebrationController(fxEl);
    }
  }

  ngOnDestroy(): void {
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    if (this.countdownInterval) clearInterval(this.countdownInterval);
    if (this.pushPollInterval) clearInterval(this.pushPollInterval);
    this.subs.forEach((s) => s.unsubscribe());
    this.subs = [];
    this.stopGiftLoop();
    this.snowfield?.destroy();
    this.celebrationFx?.destroy();
    this.unmountCardForm();
  }

  private refreshGarland(): void {
    const w = typeof window !== 'undefined' ? Math.min(window.innerWidth, 1280) : 430;
    this.garlandSvg.set(this.sanitizer.bypassSecurityTrustHtml(buildLightStringSvg(w)));
  }

  onGarlandClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    const clickedBulb = target?.closest('.xm-blb') as Element | null;
    if (!clickedBulb) return;
    const container = clickedBulb.closest('.rb-top-garland');
    if (!container) return;
    const bulbs = Array.from(container.querySelectorAll('.xm-blb'));
    const idx = bulbs.indexOf(clickedBulb);
    if (idx < 0) return;

    bulbs.forEach((b, j) => {
      setTimeout(() => {
        b.classList.remove('xm-wave');
        void (b as HTMLElement).getBoundingClientRect();
        b.classList.add('xm-wave');
      }, Math.abs(j - idx) * 65);
    });
    playMagicChristmasChime();
  }

  selectMainTab(tab: 'status' | 'payment' | 'details'): void {
    const prev = this.activeTab();
    if (prev === 'payment' && tab !== 'payment' && this.paymentTab() === 'card') {
      this.unmountCardForm();
    }
    this.activeTab.set(tab);
    if (tab === 'payment' && this.paymentTab() === 'card') {
      this.onCardTabSelected();
    }
    if (tab === 'status') {
      const o = this.order();
      if (o && (o.publicViewMode === 'Tracking' || o.status === 'InRoute' || o.status === 'InTransit')) {
        setTimeout(() => this.initMap(), 120);
      }
    }
  }

  celebratePoints(): void {
    this.celebrationFx?.burst(0.5, 0.3, 30);
    playMagicChristmasChime();
    this.showToast(`Tienes ${this.regiPuntos()} RegiPuntos acumulados en Regi Bazar`);
  }

  // ── Ceremonia 3D del Regalito Mágico (Canvas) ──

  private resizeGiftCanvas(): void {
    if (typeof document === 'undefined') return;
    const canvas = document.getElementById('unboxing-gift-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext('2d');
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private startGiftLoop(): void {
    if (typeof window === 'undefined' || this.giftRafId !== null) return;
    this.giftProgress = 0;
    this.isOpeningGift.set(false);
    setTimeout(() => {
      this.resizeGiftCanvas();
      const tick = (now: number) => {
        if (this.isUnboxed()) {
          this.stopGiftLoop();
          return;
        }
        const canvas = document.getElementById('unboxing-gift-canvas') as HTMLCanvasElement | null;
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          const ctx = canvas.getContext('2d');
          if (ctx && rect.width && rect.height) {
            if (canvas.width === 0 || canvas.height === 0) {
              this.resizeGiftCanvas();
            }
            if (this.isOpeningGift()) {
              const elapsed = (now - this.giftOpeningStart) / 1000;
              this.giftProgress = clamp01(elapsed / 1.9);
              if (this.giftProgress >= 1) {
                this.finishGiftOpening();
                return;
              }
            }
            drawGiftBoxScene(
              ctx,
              rect.width,
              rect.height,
              now * 0.001,
              this.giftProgress,
              this.order()?.clientName || 'Ti'
            );
          }
        }
        this.giftRafId = requestAnimationFrame(tick);
      };
      this.giftRafId = requestAnimationFrame(tick);
    }, 30);
  }

  private stopGiftLoop(): void {
    if (this.giftRafId !== null) {
      cancelAnimationFrame(this.giftRafId);
      this.giftRafId = null;
    }
  }

  openBox(): void {
    const o = this.order();
    if (!o || this.isOpeningGift() || this.isUnboxed()) return;

    // Confirmación automática al abrir el regalito (si estaba pendiente o pospuesto)
    if (o.status === 'Pending' || o.status === 'Postponed') {
      this.api.publicConfirmOrder(this.accessToken).subscribe({
        next: (res) => {
          this.showToast(res.message || '¡Pedido confirmado!');
          this.order.update((prev) => (prev ? { ...prev, status: 'Confirmed' } : null));
          this.buildTimeline('Confirmed');
        },
        error: (err) => {
          console.error('[AutoConfirm] Error al confirmar pedido al abrir regalo:', err);
        }
      });
    }

    this.isOpeningGift.set(true);
    this.giftOpeningStart = performance.now();
    setTimeout(() => playMagicChristmasChime(), 340);
  }

  private finishGiftOpening(): void {
    const o = this.order();
    this.stopGiftLoop();
    this.isUnboxed.set(true);
    this.isOpeningGift.set(false);
    try {
      sessionStorage.setItem(`regibazar_unboxed_${this.accessToken}`, 'true');
      if (o?.id) sessionStorage.setItem(`regibazar_unboxed_${o.id}`, 'true');
    } catch {
      // Ignorar si sessionStorage no está disponible en modo privado estricto.
    }
    this.celebrationFx?.burst(0.5, 0.42, 52);
    setTimeout(() => this.animateTicketReveal(), 60);
  }

  private animateTicketReveal(): void {
    const items = document.querySelectorAll('.order-item');
    const line = document.querySelector('#ticket-line');
    const totals = document.querySelector('#ticket-totals');
    if (!items.length || !line || !totals) return;

    const tl = gsap.timeline();
    tl.fromTo(
      items,
      { opacity: 0, x: -16, scale: 0.96 },
      { opacity: 1, x: 0, scale: 1, duration: 0.42, stagger: 0.08, ease: 'back.out(1.4)' }
    );
    tl.fromTo(line, { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.6, ease: 'expo.out' }, '-=0.25');
    tl.fromTo(totals, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' }, '-=0.3');
  }

  // ── Push & SignalR ──

  private initPush(): void {
    this.push.requestPermission().then((granted) => {
      if (granted) {
        this.pushPollInterval = setInterval(() => {
          const ord = this.order();
          if (ord) {
            this.push.subscribeToNotifications('client', { clientId: ord.id });
            clearInterval(this.pushPollInterval);
            this.pushPollInterval = null;
          }
        }, 1000);
      }
    });
  }

  private initSignalR(token: string): void {
    this.signalr.connect().then(() => {
      this.signalr.joinOrder(token);
    });

    this.subs.push(
      this.signalr.deliveryUpdate$.subscribe(() => {
        this.loadOrder();
        this.showToast('¡Tu pedido tiene una actualización!');
      }),
      this.signalr.orderDataChanged$.subscribe(() => this.loadOrder()),
      this.signalr.locationUpdate$.subscribe((loc: any) => {
        this.driverLocation.set(loc);
        const o = this.order();
        if (o && (o.publicViewMode === 'Tracking' || o.status === 'InRoute' || o.status === 'InTransit')) {
          if (this.map) {
            this.updateMap();
          } else if (o.clientLatitude || this.clientCoords()?.lat) {
            setTimeout(() => this.initMap(), 250);
          }
        }
      }),
      this.signalr.clientChatUpdate$.subscribe((msg) => {
        this.chatMessages.update((msgs) => {
          if (msgs.find((m) => m.id === msg.id)) return msgs;
          return [...msgs, msg];
        });
        if (!this.isChatOpen()) {
          this.unreadMessages.set(true);
          this.showToast('¡Tienes un mensaje nuevo en el chat!');
        }
        this.scrollToBottomChat();
      })
    );
  }

  // ── Carga de Pedido & Textos (0 emojis) ──

  greeting(): string {
    const hr = new Date().getHours();
    if (hr < 12) return '¡Buenos días';
    if (hr < 19) return '¡Buenas tardes';
    return '¡Buenas noches';
  }

  hasScheduledTime(value?: string | null): boolean {
    if (!value) return false;
    const date = new Date(value);
    return !Number.isNaN(date.getTime()) && (date.getHours() !== 0 || date.getMinutes() !== 0);
  }

  getStatusDetailMessage(status: string, deliveriesAhead: number): string {
    switch (status) {
      case 'Pending':
        return 'Tu pedido está listo; confírmalo para comenzar a empacarlo con todo el cariño de esta temporada.';
      case 'Confirmed':
        return '¡Pedido confirmado! Estamos preparando y revisando cada pieza para tu entrega navideña.';
      case 'Shipped':
        return 'Tu paquetito ya está armado, envuelto y listo para salir en la próxima ruta.';
      case 'InRoute':
        if (deliveriesAhead > 0) {
          return `Tu pedido va en camino. El repartidor visita ${deliveriesAhead} entregas antes que la tuya.`;
        }
        return '¡Prepárate, eres la siguiente parada!';
      case 'InTransit':
        return '¡Prepárate! El repartidor se dirige directo a tu domicilio.';
      case 'Delivered':
        return 'Tu pedido fue entregado. Muchas gracias por celebrar esta Navidad con Regi Bazar.';
      case 'NotDelivered':
        return 'No se logró completar la entrega. Contáctanos y con gusto la reagendamos.';
      case 'Postponed':
        return 'Tu entrega quedó pendiente de reprogramar. Escríbenos y te ayudamos.';
      case 'Canceled':
        return 'Este pedido ha sido cancelado y ya no tiene entregas pendientes.';
      default:
        return 'Estamos procesando tu pedido, pronto tendrás novedades.';
    }
  }

  loadOrder(): void {
    this.api.publicGetOrder(this.accessToken).subscribe({
      next: (data) => {
        this.order.set(data);
        this.driverLocation.set(data.driverLocation ?? null);
        this.buildTimeline(data.status);
        this.loading.set(false);
        this.loadChat();

        if (data.estimatedArrival) {
          this.etaText.set(this.formatEtaFromDate(data.estimatedArrival));
        }

        if (!this.hasLoadedOrder) {
          const orderId = (data as any)?.id;
          const alreadyUnboxed =
            sessionStorage.getItem(`regibazar_unboxed_${this.accessToken}`) ||
            (orderId ? sessionStorage.getItem(`regibazar_unboxed_${orderId}`) : null);

          if (!alreadyUnboxed) {
            this.isUnboxed.set(false);
            this.startGiftLoop();
          } else {
            this.isUnboxed.set(true);
            setTimeout(() => {
              this.animateTicketReveal();
              if (data.status === 'Delivered') {
                this.celebrationFx?.burst(0.5, 0.45, 48);
              }
            }, 380);
          }

          this.activeTab.set(this.getPreferredTab(data));
          this.hasLoadedOrder = true;
        } else if (
          data.publicViewMode === 'Tracking' ||
          data.status === 'Delivered' ||
          data.status === 'NotDelivered'
        ) {
          this.activeTab.set('status');
        }

        if (data.expiresAt && data.publicAccessUntil !== null) {
          if (!data.scheduledDeliveryDate) {
            const date = new Date(data.expiresAt);
            date.setDate(date.getDate() - 1);
            data.scheduledDeliveryDate = date.toISOString();
          }
          this.startCountdown(data.publicAccessUntil || data.expiresAt);
        } else if (this.countdownInterval) {
          clearInterval(this.countdownInterval);
          this.countdownText.set('');
        }

        if (data.publicViewMode === 'Tracking' || data.status === 'InRoute' || data.status === 'InTransit') {
          if (data.clientLatitude || this.clientCoords()?.lat) {
            setTimeout(() => this.initMap(), 260);
          } else if (data.clientAddress) {
            this.geocodeClientAddress(data.clientAddress);
          }
          this.geofenceTriggered = false;
        }
      },
      error: (err) => {
        this.loading.set(false);
        if (err.status === 410) {
          this.expired.set(true);
        } else {
          this.notFound.set(true);
        }
      }
    });
  }

  private getPreferredTab(data: { publicViewMode?: string | null; status?: string }): 'status' | 'payment' | 'details' {
    if (
      data.publicViewMode === 'Tracking' ||
      data.status === 'InRoute' ||
      data.status === 'InTransit' ||
      data.status === 'Delivered' ||
      data.status === 'NotDelivered' ||
      data.status === 'Postponed'
    ) {
      return 'status';
    }
    return 'details';
  }

  buildTimeline(status: string): void {
    const o = this.order();
    if (!o) return;

    if (status === 'Canceled') {
      this.timelineSteps.set([
        { label: 'Pedido Registrado', date: o.createdAt ? new Date(o.createdAt) : null, done: true, active: false, iconKey: 'tlPending' },
        { label: 'Pedido Cancelado', date: new Date(), done: false, active: true, iconKey: 'tlFailed' }
      ]);
      return;
    }

    if (status === 'NotDelivered') {
      this.timelineSteps.set([
        { label: 'Pedido Registrado', date: o.createdAt ? new Date(o.createdAt) : null, done: true, active: false, iconKey: 'tlPending' },
        { label: 'Entrega Fallida', date: o.deliveredAt ? new Date(o.deliveredAt) : new Date(), done: false, active: true, iconKey: 'tlFailed' }
      ]);
      return;
    }

    if (status === 'Postponed') {
      this.timelineSteps.set([
        { label: 'Pedido Registrado', date: o.createdAt ? new Date(o.createdAt) : null, done: true, active: false, iconKey: 'tlPending' },
        { label: 'Pendiente de Reprogramar', date: null, done: false, active: true, iconKey: 'tlPostponed' }
      ]);
      return;
    }

    const states = ['Pending', 'Confirmed', 'Shipped', 'InRoute', 'InTransit', 'Delivered'];
    let currentIdx = states.indexOf(status);
    if (currentIdx === -1) currentIdx = 0;
    if (status === 'InTransit') currentIdx = 3;

    this.timelineSteps.set([
      {
        label: 'Pedido Recibido',
        date: o.createdAt ? new Date(o.createdAt) : null,
        done: currentIdx > 0,
        active: currentIdx === 0,
        iconKey: 'tlPending'
      },
      {
        label: 'Confirmado por Ti',
        date: currentIdx >= 1 ? new Date() : null,
        done: currentIdx > 1,
        active: currentIdx === 1,
        iconKey: 'tlConfirmed'
      },
      {
        label: 'Empacado Navideño',
        date: currentIdx >= 2 ? new Date() : null,
        done: currentIdx > 2,
        active: currentIdx === 2,
        iconKey: 'tlShipped'
      },
      {
        label: 'En Camino a Tu Casa',
        date: currentIdx >= 3 ? new Date() : null,
        done: currentIdx > 3 || status === 'InTransit',
        active: currentIdx === 3 || status === 'InTransit',
        iconKey: 'tlInRoute'
      },
      {
        label: 'Entregado con Amor',
        date: currentIdx >= 5 ? (o.deliveredAt ? new Date(o.deliveredAt) : new Date()) : null,
        done: currentIdx === 5,
        active: currentIdx === 5,
        iconKey: 'tlDelivered'
      }
    ]);
  }

  // ── Confirmación del Pedido ──

  confirmOrder(event?: MouseEvent | TouchEvent): void {
    let originX = 0.5;
    let originY = 0.5;

    if (event) {
      const btn = event.currentTarget as HTMLElement | null;
      if (btn) {
        const rect = btn.getBoundingClientRect();
        originX = (rect.left + rect.width / 2) / window.innerWidth;
        originY = (rect.top + rect.height / 2) / window.innerHeight;
      }
    }

    if (!confirm('¿Segura que deseas confirmar tu pedido?')) return;

    this.api.publicConfirmOrder(this.accessToken).subscribe({
      next: (res) => {
        this.celebrationFx?.burst(originX, originY, 56);
        playMagicChristmasChime();
        this.showToast(res.message || '¡Pedido confirmado con mucho cariño!');

        const card = document.querySelector('#confirm-card');
        if (card) {
          gsap.to(card, {
            opacity: 0,
            y: 36,
            scale: 0.92,
            duration: 0.45,
            delay: 0.35,
            onComplete: () => this.loadOrder()
          });
        } else {
          this.loadOrder();
        }
      },
      error: (err) => {
        this.showToast(err.error?.message || 'Error al confirmar el pedido');
        gsap.to('#confirm-btn', { x: -8, duration: 0.08, repeat: 3, yoyo: true });
      }
    });
  }

  // ── Chat en Vivo ──

  loadChat(): void {
    this.api.publicGetChat(this.accessToken).subscribe((msgs) => {
      this.chatMessages.set(msgs);
      this.scrollToBottomChat();
    });
  }

  sendChatMessage(): void {
    if (!this.newChatMessage.trim() || this.sendingChat()) return;
    this.sendingChat.set(true);
    this.api.publicSendChatMessage(this.accessToken, this.newChatMessage).subscribe({
      next: (msg) => {
        this.chatMessages.update((msgs) => {
          if (msgs.find((m) => m.id === msg.id)) return msgs;
          return [...msgs, msg];
        });
        this.newChatMessage = '';
        this.sendingChat.set(false);
        this.scrollToBottomChat();
      },
      error: () => {
        this.sendingChat.set(false);
        this.showToast('No se pudo enviar el mensaje. Intenta de nuevo.');
      }
    });
  }

  scrollToBottomChat(): void {
    setTimeout(() => {
      const box = document.getElementById('modal-chat-box');
      if (box) box.scrollTop = box.scrollHeight;
    }, 80);
  }

  // ── Google Maps en Vivo (Tema Navidad Rosa) ──

  private geocodeClientAddress(address: string): void {
    if (typeof (window as any).google === 'undefined') {
      setTimeout(() => this.geocodeClientAddress(address), 500);
      return;
    }
    const raw = address.trim();
    const full = raw.toLowerCase().includes('nuevo laredo')
      ? `${raw}, Tamaulipas, México`
      : `${raw}, Nuevo Laredo, Tamaulipas, México`;
    const geocoder = new (window as any).google.maps.Geocoder();
    geocoder.geocode({ address: full, region: 'mx' }, (results: any, status: string) => {
      if (status === 'OK' && results?.[0]) {
        this.clientCoords.set({
          lat: results[0].geometry.location.lat(),
          lng: results[0].geometry.location.lng()
        });
        setTimeout(() => this.initMap(), 200);
      }
    });
  }

  private initMap(): void {
    if (typeof (window as any).google === 'undefined') return;
    const el = document.getElementById('client-live-map');
    if (!el) return;

    // Si Angular destruyó y recreó el div al cambiar de pestaña, reinicializamos limpiamente
    if (this.map && this.map.getDiv?.() === el) {
      this.updateMap();
      return;
    }

    this.driverMarker = null;
    this.homeMarker = null;
    this.routePolyline = null;
    this.geofenceCircle = null;

    this.map = new (window as any).google.maps.Map(el, {
      zoom: 15,
      disableDefaultUI: true,
      gestureHandling: 'greedy',
      styles: getPinkChristmasMapStyles()
    });

    this.updateMap();
  }

  private updateMap(): void {
    if (!this.map) return;
    const o = this.order();
    const loc = this.driverLocation();
    const coords = this.clientCoords();

    const clientLat = o?.clientLatitude || coords?.lat;
    const clientLng = o?.clientLongitude || coords?.lng;
    if (!o || !clientLat || !clientLng) return;

    const gmaps = (window as any).google.maps;
    const dest = new gmaps.LatLng(clientLat, clientLng);

    if (!this.homeMarker) {
      this.homeMarker = new gmaps.Marker({
        position: dest,
        map: this.map,
        icon: {
          url: buildPinkHomeMarkerUrl(),
          scaledSize: new gmaps.Size(42, 50),
          anchor: new gmaps.Point(21, 48)
        },
        zIndex: 10
      });
    }

    if (!this.geofenceCircle) {
      this.geofenceCircle = new gmaps.Circle({
        strokeColor: '#ff4d94',
        strokeOpacity: 0.78,
        strokeWeight: 2,
        fillColor: '#ffc6e2',
        fillOpacity: 0.34,
        map: this.map,
        center: dest,
        radius: 300
      });
    }

    if (!loc || !loc.latitude) {
      this.map.panTo(dest);
      if (!this.etaText()) this.etaText.set('Calculando...');
      return;
    }

    const origin = new gmaps.LatLng(loc.latitude, loc.longitude);
    const distMeters = this.getHaversineDistance(loc.latitude, loc.longitude, clientLat, clientLng);

    if (distMeters <= 300 && (o.deliveriesAhead || 0) === 0 && !this.geofenceTriggered) {
      this.geofenceTriggered = true;
      playMagicChristmasChime();
      this.celebrationFx?.burst(0.5, 0.38, 54);
      this.showToast('¡Tu repartidor ha llegado a tu zona!');
    }

    if (!this.driverMarker) {
      this.driverMarker = new gmaps.Marker({
        position: origin,
        map: this.map,
        icon: {
          url: buildDriverSantaCarMarkerUrl(),
          scaledSize: new gmaps.Size(46, 46),
          anchor: new gmaps.Point(23, 23)
        },
        zIndex: 100
      });
    } else {
      this.animateMarker(this.driverMarker, this.driverMarker.getPosition(), origin);
    }

    this.etaText.set(this.formatApproxEta(distMeters, o.deliveriesAhead || 0));
    this.routePolyline?.setMap(null);
    this.routePolyline = new gmaps.Polyline({
      path: [origin, dest],
      map: this.map,
      strokeColor: '#ec3b87',
      strokeWeight: 5,
      strokeOpacity: 0.85
    });

    const bounds = new gmaps.LatLngBounds();
    bounds.extend(origin);
    bounds.extend(dest);
    this.map.fitBounds(bounds, { top: 120, bottom: 40, left: 26, right: 26 });
  }

  mapZoom(delta: number): void {
    if (!this.map) return;
    const currentZoom = this.map.getZoom() || 15;
    this.map.setZoom(currentZoom + delta);
  }

  private getHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  private formatApproxEta(meters: number, deliveriesAhead = 0): string {
    const drivingMinutes = Math.max(5, Math.round((meters / 1000 / 25) * 60));
    const minutes = drivingMinutes + Math.max(0, deliveriesAhead) * 10;
    return `${minutes} min aprox.`;
  }

  private formatEtaFromDate(estimatedArrival: string): string {
    const remainingMinutes = Math.max(1, Math.round((new Date(estimatedArrival).getTime() - Date.now()) / 60000));
    return `${remainingMinutes} min aprox.`;
  }

  private animateMarker(marker: any, start: any, end: any): void {
    if (!start || !end) {
      marker.setPosition(end);
      return;
    }
    let startTime = 0;
    const duration = 1400;
    const gmaps = (window as any).google.maps;

    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const lat = start.lat() + (end.lat() - start.lat()) * progress;
      const lng = start.lng() + (end.lng() - start.lng()) * progress;
      marker.setPosition(new gmaps.LatLng(lat, lng));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  getQueueDots(o: any): { you: boolean; current: boolean; done: boolean; idx: number }[] {
    if (!o.totalDeliveries || !o.queuePosition) return [];
    const maxDots = Math.min(o.totalDeliveries, 10);
    const currentQueueGlobal = o.queuePosition - (o.deliveriesAhead || 0);
    const dots: { you: boolean; current: boolean; done: boolean; idx: number }[] = [];
    for (let i = 1; i <= maxDots; i++) {
      const isYou = i === o.queuePosition;
      const isCurrent = i === currentQueueGlobal && !isYou;
      const isDone = i < currentQueueGlobal && !isYou;
      dots.push({ you: isYou, current: isCurrent, done: isDone, idx: i });
    }
    return dots;
  }

  // ── Mercado Pago CardForm (Checkout API + security.js) ──

  setPaymentTab(tab: 'cash' | 'transfer' | 'oxxo' | 'card'): void {
    if (this.paymentTab() === 'card' && tab !== 'card') {
      this.unmountCardForm();
      this.mpResult.set(null);
      this.mpReceipt.set(null);
    }
    this.showReportForm.set(null);
    this.paymentTab.set(tab);
    if (tab === 'card') {
      this.onCardTabSelected();
    }
  }

  private loadMpSecurityScript(): void {
    if (typeof document === 'undefined') return;
    if (document.getElementById('mp-security-script')) return;
    const script = document.createElement('script');
    script.id = 'mp-security-script';
    script.src = 'https://www.mercadopago.com/v2/security.js';
    script.setAttribute('view', 'checkout');
    script.async = true;
    document.body.appendChild(script);
  }

  private loadMpScript(): Promise<void> {
    return new Promise((resolve, reject) => {
      if ((window as any).MercadoPago) {
        resolve();
        return;
      }
      const existing = document.getElementById('mp-sdk-script');
      if (existing) {
        existing.addEventListener('load', () => resolve());
        existing.addEventListener('error', () => reject(new Error('Script MP falló')));
        return;
      }
      const script = document.createElement('script');
      script.id = 'mp-sdk-script';
      script.src = 'https://sdk.mercadopago.com/js/v2';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('No se pudo cargar el SDK de Mercado Pago'));
      document.body.appendChild(script);
    });
  }

  private async onCardTabSelected(): Promise<void> {
    this.loadMpSecurityScript();
    if (!this.mpSdkLoaded()) {
      try {
        await this.loadMpScript();
        this.mp = new (window as any).MercadoPago(environment.mpPublicKey, { locale: 'es-MX' });
        this.mpSdkLoaded.set(true);
      } catch (err) {
        console.error('[MP] Error al cargar SDK:', err);
        this.showToast('Error al cargar el formulario de pago');
        return;
      }
    }
    setTimeout(() => this.mountCardForm(), 150);
  }

  private mountCardForm(): void {
    const o = this.order();
    if (!o || !this.mp || this.cardFormInstance) return;
    if (!document.getElementById('mp-card-form')) return;

    this.cardFormInstance = this.mp.cardForm({
      amount: String(o.balanceDue),
      iframe: true,
      form: {
        id: 'mp-card-form',
        cardNumber: { id: 'mp-cardNumber', placeholder: 'Número de tarjeta' },
        expirationDate: { id: 'mp-expirationDate', placeholder: 'MM/AA' },
        securityCode: { id: 'mp-securityCode', placeholder: 'CVV' },
        cardholderName: { id: 'mp-cardholderName', placeholder: 'Nombre en la tarjeta' },
        issuer: { id: 'mp-issuer', placeholder: 'Banco emisor' },
        installments: { id: 'mp-installments', placeholder: 'Cuotas' },
        cardholderEmail: { id: 'mp-cardholderEmail', placeholder: 'Tu correo electrónico' }
      },
      callbacks: {
        onFormMounted: (error: any) => {
          if (error) console.error('[MP] Form mount error:', error);
        },
        onSubmit: (event: Event) => {
          event.preventDefault();
          this.submitCardPayment();
        },
        onFetching: (_resource: string) => {
          this.mpFetching.set(true);
          return () => {
            this.mpFetching.set(false);
          };
        }
      }
    });
  }

  private unmountCardForm(): void {
    if (this.cardFormInstance) {
      try {
        this.cardFormInstance.unmount();
      } catch {
        // Ignorar si el DOM ya fue removido.
      }
      this.cardFormInstance = null;
    }
  }

  private submitCardPayment(): void {
    if (!this.cardFormInstance) return;

    const data = this.cardFormInstance.getCardFormData();
    const emailInput = document.getElementById('mp-cardholderEmail') as HTMLInputElement | null;
    const nameInput = document.getElementById('mp-cardholderName') as HTMLInputElement | null;
    const payerEmail = (data.cardholderEmail || emailInput?.value || '').trim();
    const cardholderName = (nameInput?.value || '').trim();

    if (!data.token) {
      this.showToast('Completa los datos de tu tarjeta');
      return;
    }

    const deviceSessionId = (window as any).MP_DEVICE_SESSION_ID || undefined;
    this.mpProcessing.set(true);

    this.api
      .publicCardPayment(this.accessToken, {
        cardToken: data.token,
        paymentMethodId: data.paymentMethodId,
        issuerId: data.issuerId ?? null,
        installments: Number(data.installments) || 1,
        payerEmail,
        cardholderName: cardholderName || undefined,
        deviceSessionId
      })
      .subscribe({
        next: (result) => {
          this.mpProcessing.set(false);
          const interpretation = interpretMercadoPagoPayment(result.status, result.statusDetail);
          this.mpResult.set(interpretation);
          console.info('[MP] Resultado del pago:', {
            status: interpretation.status,
            statusDetail: interpretation.code,
            category: interpretation.category,
            technicalDescription: interpretation.technicalDescription,
            merchantAction: interpretation.merchantAction
          });

          if (interpretation.status === 'approved') {
            this.mpReceipt.set({
              amount: result.amount,
              date: new Date(),
              ref: result.paymentId ? `MP-${result.paymentId}` : '-'
            });
            this.celebrationFx?.burst(0.5, 0.45, 56);
            playMagicChristmasChime();
            this.loadOrder();
          }
          this.unmountCardForm();
        },
        error: (err: unknown) => {
          this.mpProcessing.set(false);
          console.error('[MP] Error en pago con tarjeta:', err);
          this.mpResult.set(this.interpretCardPaymentError(err));
          this.unmountCardForm();
        }
      });
  }

  private interpretCardPaymentError(error: unknown): MercadoPagoPaymentInterpretation {
    const errorRecord = this.toRecord(error);
    const responseBody = this.toRecord(errorRecord?.['error']) ?? errorRecord;
    const status = this.readString(responseBody?.['status']);
    const statusDetail =
      this.readString(responseBody?.['statusDetail']) ??
      this.readString(responseBody?.['status_detail']);

    if (status || statusDetail) {
      return interpretMercadoPagoPayment(status, statusDetail);
    }

    const fallback = interpretMercadoPagoPayment('error', null);
    return {
      ...fallback,
      status: 'error',
      clientDescription: 'No pudimos confirmar el resultado del pago.',
      clientAction: 'Antes de volver a intentarlo, verifica si hubo un cargo. Si el problema continúa, consulta con Regi Bazar.',
      technicalDescription: 'No se recibió una respuesta interpretable para el intento de pago.',
      merchantAction: 'Consultar el estado del pago antes de crear otro intento.',
      canRetryCard: false,
      canChangePaymentMethod: false
    };
  }

  private toRecord(value: unknown): Record<string, unknown> | null {
    return typeof value === 'object' && value !== null
      ? value as Record<string, unknown>
      : null;
  }

  private readString(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  }

  retryCardPayment(): void {
    this.mpResult.set(null);
    this.mpReceipt.set(null);
    setTimeout(() => this.mountCardForm(), 150);
  }

  // ── Reportes Manuales de Pago (Transferencia / OXXO) ──

  openReportPaymentForm(method: 'Transferencia' | 'OXXO'): void {
    this.reportAmount = Number(this.order()?.balanceDue || 0);
    this.reportNotes = '';
    this.reportFile = null;
    this.reportFileName.set('');
    this.showReportForm.set(method);
  }

  onReportFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] || null;
    this.reportFile = file;
    this.reportFileName.set(file ? file.name : '');
  }

  submitPaymentReport(method: 'Transferencia' | 'OXXO'): void {
    if (this.submittingReport()) return;
    if (!this.reportAmount || this.reportAmount <= 0) {
      this.showToast('Indica el monto que pagaste');
      return;
    }

    const fd = new FormData();
    fd.append('method', method);
    fd.append('amount', String(this.reportAmount));
    if (this.reportNotes.trim()) fd.append('notes', this.reportNotes.trim());
    if (this.reportFile) fd.append('file', this.reportFile);

    this.submittingReport.set(true);
    this.api.publicReportOrderPayment(this.accessToken, fd).subscribe({
      next: () => {
        this.submittingReport.set(false);
        this.showReportForm.set(null);
        this.reportFile = null;
        this.reportFileName.set('');
        this.celebrationFx?.burst(0.5, 0.45, 48);
        playMagicChristmasChime();
        this.showToast('¡Aviso enviado! Regi Bazar confirmará tu pago pronto');
        this.loadOrder();
      },
      error: (err) => {
        this.submittingReport.set(false);
        this.showToast(err?.error?.message || 'No se pudo enviar tu aviso. Intenta de nuevo.');
      }
    });
  }

  // ── Utilidades (Copiar, Toast, Instrucciones, Countdown) ──

  copyText(val: string): void {
    navigator.clipboard.writeText(val).then(() => {
      this.showToast('Número de tarjeta copiado');
    });
  }

  showToast(msg: string): void {
    this.toastMessage.set(msg);
    this.toastVisible.set(true);
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => this.toastVisible.set(false), 3000);
  }

  startEditingInstructions(): void {
    this.localInstructions = this.order()?.deliveryInstructions || '';
    this.isEditingInstructions.set(true);
  }

  saveInstructions(): void {
    if (!this.accessToken) return;
    this.savingInstructions.set(true);

    this.api.publicUpdateInstructions(this.accessToken, this.localInstructions).subscribe({
      next: () => {
        this.order.update((prev) =>
          prev ? { ...prev, deliveryInstructions: this.localInstructions } : null
        );
        this.isEditingInstructions.set(false);
        this.savingInstructions.set(false);
        this.showToast('Instrucciones guardadas');
      },
      error: () => {
        this.savingInstructions.set(false);
        this.showToast('No se pudieron guardar las instrucciones');
      }
    });
  }

  private startCountdown(expiresAt: string): void {
    if (this.countdownInterval) clearInterval(this.countdownInterval);
    const targetDate = new Date(expiresAt).getTime();

    const update = () => {
      const distance = targetDate - Date.now();
      if (distance < 0) {
        this.countdownText.set('¡Llegó el gran día!');
        clearInterval(this.countdownInterval);
        return;
      }
      const days = Math.floor(distance / (1000 * 60 * 60 * 24));
      const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);
      let text = '';
      if (days > 0) text += `${days}d `;
      text += `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
      this.countdownText.set(text);
    };

    update();
    this.countdownInterval = setInterval(update, 1000);
  }
}
