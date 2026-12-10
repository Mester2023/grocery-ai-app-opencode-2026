import { Routes } from '@angular/router';
import { CheckoutComponent } from './pages/checkout/checkout.component';
import { OrderTrackerComponent } from './pages/order-tracker/order-tracker.component';
import { ShopComponent } from './pages/shop/shop.component';

export const routes: Routes = [
  { path: '', component: ShopComponent, pathMatch: 'full' },
  { path: 'checkout', component: CheckoutComponent },
  { path: 'track', component: OrderTrackerComponent },
  { path: 'track/:orderNumber', component: OrderTrackerComponent },
  { path: '**', redirectTo: '' },
];
