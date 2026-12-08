import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards';
import { ShopLayout } from './layout/shop.layout';
import { AdminLayout } from './layout/admin.layout';

const VENTAS = ['Administrador', 'Vendedor'];
const BODEGA = ['Administrador', 'Bodeguero'];
const GESTION = ['Administrador', 'Vendedor', 'Bodeguero'];
const ADMIN = ['Administrador'];

export const routes: Routes = [
  {
    path: '',
    component: ShopLayout,
    children: [
      { path: '', title: 'Catálogo · TechStore Pro', loadComponent: () => import('./pages/store/catalog.page').then((m) => m.CatalogPage) },
      { path: 'producto/:id', title: 'Producto · TechStore Pro', loadComponent: () => import('./pages/store/product.page').then((m) => m.ProductPage) },
      { path: 'carrito', title: 'Carrito y compra · TechStore Pro', loadComponent: () => import('./pages/store/cart.page').then((m) => m.CartPage) },
      { path: 'ingresar', title: 'Ingresar · TechStore Pro', loadComponent: () => import('./pages/auth/login.page').then((m) => m.LoginPage) },
      { path: 'registro', title: 'Crear cuenta · TechStore Pro', loadComponent: () => import('./pages/auth/register.page').then((m) => m.RegisterPage) },
      {
        path: 'cuenta',
        canActivate: [authGuard],
        loadComponent: () => import('./pages/account/account.layout').then((m) => m.AccountLayout),
        children: [
          { path: '', title: 'Mi cuenta · TechStore Pro', loadComponent: () => import('./pages/account/summary.page').then((m) => m.SummaryPage) },
          { path: 'pedidos', title: 'Mis pedidos · TechStore Pro', loadComponent: () => import('./pages/account/orders.page').then((m) => m.OrdersPage) },
          { path: 'pedidos/:id', title: 'Pedido · TechStore Pro', loadComponent: () => import('./pages/account/order.page').then((m) => m.OrderPage) },
          { path: 'favoritos', title: 'Mis favoritos · TechStore Pro', loadComponent: () => import('./pages/account/favorites.page').then((m) => m.FavoritesPage) },
          { path: 'direcciones', title: 'Mis direcciones · TechStore Pro', loadComponent: () => import('./pages/account/addresses.page').then((m) => m.AddressesPage) },
          { path: 'devoluciones', title: 'Devoluciones · TechStore Pro', loadComponent: () => import('./pages/account/returns.page').then((m) => m.ReturnsPage) },
          { path: 'perfil', title: 'Mi perfil · TechStore Pro', loadComponent: () => import('./pages/account/profile.page').then((m) => m.ProfilePage) },
        ],
      },
    ],
  },
  {
    path: 'gestion',
    component: AdminLayout,
    canActivate: [roleGuard],
    data: { roles: GESTION },
    children: [
      { path: '', title: 'Panel · Gestión', loadComponent: () => import('./pages/admin/dashboard.page').then((m) => m.DashboardPage) },
      { path: 'ventas', title: 'Órdenes de venta · Gestión', canActivate: [roleGuard], data: { roles: VENTAS }, loadComponent: () => import('./pages/admin/sales.page').then((m) => m.SalesPage) },
      { path: 'ventas/:id', title: 'Orden de venta · Gestión', canActivate: [roleGuard], data: { roles: VENTAS }, loadComponent: () => import('./pages/admin/sale.page').then((m) => m.SalePage) },
      { path: 'compras', title: 'Órdenes de compra · Gestión', canActivate: [roleGuard], data: { roles: BODEGA }, loadComponent: () => import('./pages/admin/purchases.page').then((m) => m.PurchasesPage) },
      { path: 'compras/nueva', title: 'Nueva orden de compra · Gestión', canActivate: [roleGuard], data: { roles: BODEGA }, loadComponent: () => import('./pages/admin/purchase-new.page').then((m) => m.PurchaseNewPage) },
      { path: 'compras/:id', title: 'Orden de compra · Gestión', canActivate: [roleGuard], data: { roles: BODEGA }, loadComponent: () => import('./pages/admin/purchase.page').then((m) => m.PurchasePage) },
      { path: 'kardex', title: 'Kardex · Gestión', canActivate: [roleGuard], data: { roles: BODEGA }, loadComponent: () => import('./pages/admin/kardex.page').then((m) => m.KardexPage) },
      { path: 'kardex/:id', title: 'Kardex · Gestión', canActivate: [roleGuard], data: { roles: BODEGA }, loadComponent: () => import('./pages/admin/kardex.page').then((m) => m.KardexPage) },
      { path: 'inventario', title: 'Inventario · Gestión', canActivate: [roleGuard], data: { roles: BODEGA }, loadComponent: () => import('./pages/admin/inventory.page').then((m) => m.InventoryPage) },
      { path: 'recepciones', title: 'Recepciones · Gestión', canActivate: [roleGuard], data: { roles: BODEGA }, loadComponent: () => import('./pages/admin/receipts.page').then((m) => m.ReceiptsPage) },
      { path: 'productos', title: 'Productos · Gestión', canActivate: [roleGuard], data: { roles: VENTAS }, loadComponent: () => import('./pages/admin/products.page').then((m) => m.ProductsPage) },
      { path: 'resenas', title: 'Reseñas · Gestión', canActivate: [roleGuard], data: { roles: VENTAS }, loadComponent: () => import('./pages/admin/reviews.page').then((m) => m.ReviewsPage) },
      { path: 'devoluciones', title: 'Devoluciones · Gestión', canActivate: [roleGuard], data: { roles: VENTAS }, loadComponent: () => import('./pages/admin/returns-admin.page').then((m) => m.ReturnsAdminPage) },
      { path: 'usuarios', title: 'Usuarios · Gestión', canActivate: [roleGuard], data: { roles: ADMIN }, loadComponent: () => import('./pages/admin/users.page').then((m) => m.UsersPage) },
      { path: 'roles', title: 'Roles · Gestión', canActivate: [roleGuard], data: { roles: ADMIN }, loadComponent: () => import('./pages/admin/roles.page').then((m) => m.RolesPage) },
      { path: 'bases-distribuidas', title: 'Bases distribuidas · Gestión', loadComponent: () => import('./pages/admin/distributed.page').then((m) => m.DistributedPage) },
      { path: ':recurso', title: 'Catálogo · Gestión', canActivate: [roleGuard], data: { roles: GESTION }, loadComponent: () => import('./pages/admin/crud.page').then((m) => m.CrudPage) },
    ],
  },
  { path: '**', redirectTo: '' },
];
