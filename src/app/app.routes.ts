import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
    {
        path: 'login',
        loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent)
    },
    {
        path: 'tanda-view/:token',
        loadComponent: () => import('./features/client/tanda-view/tanda-view.component').then(m => m.TandaViewComponent)
    },
    {
        // Fuera del layout admin para que el show ocupe toda la pantalla; exige la misma sesión.
        path: 'admin/ruletas',
        loadComponent: () => import('./features/admin/ruletas/ruletas.component').then(m => m.RuletasComponent),
        canActivate: [authGuard]
    },
    {
        path: 'admin',
        loadComponent: () => import('./features/admin/layout/layout.component').then(m => m.LayoutComponent),
        canActivate: [authGuard],
        children: [
            {
                path: '',
                loadComponent: () => import('./features/admin/dashboard/dashboard.component').then(m => m.DashboardComponent)
            },
            {
                path: 'orders',
                loadComponent: () => import('./features/admin/orders/orders.component').then(m => m.OrdersComponent)
            },
            {
                path: 'orders/cash-sales',
                loadComponent: () => import('./features/admin/orders/cash-sales/cash-sales.component').then(m => m.CashSalesComponent)
            },
            {
                path: 'order-consolidations',
                loadComponent: () => import('./features/admin/orders/order-consolidations/order-consolidations.component').then(m => m.OrderConsolidationsComponent)
            },
            {
                path: 'inventory',
                loadComponent: () => import('./features/admin/inventory/inventory.component').then(m => m.InventoryComponent)
            },
            {
                path: 'labels',
                loadComponent: () => import('./features/admin/labels/label-designer.component').then(m => m.LabelDesignerComponent)
            },
            {
                path: 'capture',
                loadComponent: () => import('./features/admin/orders/capture-order/capture-order').then(m => m.CaptureOrderComponent)
            },
            {
                path: 'send-links',
                loadComponent: () => import('./features/admin/orders/send-links/send-links.component').then(m => m.SendLinksComponent)
            },
            {
                path: 'live/import',
                loadComponent: () => import('./features/admin/live/live-import.component').then(m => m.LiveImportComponent)
            },
            {
                path: 'live/:id/review',
                loadComponent: () => import('./features/admin/live/live-review.component').then(m => m.LiveReviewComponent)
            },
            {
                path: 'clients',
                loadComponent: () => import('./features/admin/clients/clients.component').then(m => m.ClientsComponent)
            },
            {
                path: 'clients/duplicates',
                loadComponent: () => import('./features/admin/clients/duplicates/duplicates.component').then(m => m.ClientsDuplicatesComponent)
            },
            {
                path: 'clients/facebook-import',
                loadComponent: () => import('./features/admin/clients/facebook-import/facebook-import.component').then(m => m.FacebookImportComponent)
            },
            {
                path: 'clients/:id',
                loadComponent: () => import('./features/admin/clients/client-profile/client-profile.component').then(m => m.ClientProfileComponent)
            },
            {
                path: 'routes',
                loadComponent: () => import('./features/admin/routes/routes.component').then(m => m.RoutesComponent)
            },
            {
                path: 'routes/new',
                loadComponent: () => import('./features/admin/routes/route-builder/route-builder.component').then(m => m.RouteBuilderComponent)
            },
            {
                path: 'routes/:id/edit',
                loadComponent: () => import('./features/admin/routes/route-builder/route-builder.component').then(m => m.RouteBuilderComponent)
            },
            {
                path: 'suppliers',
                loadComponent: () => import('./features/admin/suppliers/suppliers.component').then(m => m.SuppliersComponent)
            },
            {
                path: 'financials',
                loadComponent: () => import('./features/admin/financials/financials.component').then(m => m.FinancialsComponent)
            },
            {
                path: 'reports',
                loadComponent: () => import('./features/admin/reports/reports.component').then(m => m.ReportsComponent)
            },
            {
                path: 'sales-periods',
                loadComponent: () => import('./features/admin/sales-periods/sales-periods.component').then(m => m.SalesPeriodsComponent)
            },
            {
                path: 'cami',
                loadComponent: () => import('./features/admin/cami/cami-panel.component').then(m => m.CamiPanelComponent)
            },
            {
                path: 'glow-up',
                loadComponent: () => import('./features/admin/glow-up/glow-up.component').then(m => m.GlowUpComponent)
            },
            {
                path: 'tandas',
                loadComponent: () => import('./features/admin/tandas/tandas.component').then(m => m.TandasComponent)
            },
            {
                path: 'tandas/:id',
                loadComponent: () => import('./features/admin/tandas/tanda-detail.component').then(m => m.TandaDetailComponent)
            },
            {
                path: 'live',
                loadComponent: () => import('./features/admin/live/live-import.component').then(m => m.LiveImportComponent)
            },
            {
                path: 'live/:id/review',
                loadComponent: () => import('./features/admin/live/live-review.component').then(m => m.LiveReviewComponent)
            },
            {
                path: 'raffles',
                loadComponent: () => import('./features/admin/raffles/raffles.component').then(m => m.RafflesComponent)
            },
            {
                path: 'raffles/:id',
                loadComponent: () => import('./features/admin/raffles/raffle-detail/raffle-detail.component').then(m => m.RaffleDetailComponent)
            },
            {
                path: 'muro-ganadoras',
                loadComponent: () => import('./features/admin/winners-wall/regipuntos-explorer.component').then(m => m.RegipuntosExplorerComponent)
            }
        ]
    },

    {
        path: 'pedido/:token',
        loadComponent: () => import('./features/client/order-view/order-view.component').then(m => m.OrderViewComponent)
    },
    {
        path: 'caja/:token',
        loadComponent: () => import('./features/client/inventory-tag-redirect/inventory-tag-redirect.component').then(m => m.InventoryTagRedirectComponent)
    },
    {
        path: 'live/:id',
        loadComponent: () => import('./features/live/live-view/live-view.component').then(m => m.LiveViewComponent)
    },
    {
        path: 'repartidor/:token/corte',
        loadComponent: () => import('./features/driver/route-settlement/route-settlement.component').then(m => m.RouteSettlementComponent)
    },
    {
        path: 'repartidor/:token',
        loadComponent: () => import('./features/driver/route-view/route-view.component').then(m => m.RouteViewComponent)
    },
    { path: '', redirectTo: '/admin', pathMatch: 'full' },
    { path: '**', redirectTo: '/admin' }
];
