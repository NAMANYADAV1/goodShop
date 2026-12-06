import { Component, inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { AuthService } from './services/auth.service';
import { OrdersPage } from './pages/orders/orders-page';
import { SignInPage } from './pages/sign-in/sign-in-page';
import { SignUpPage } from './pages/sign-up/sign-up-page';
import { StorefrontPage } from './pages/storefront/storefront-page';

const requireSignedIn: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.savedUser ? true : router.createUrlTree(['/sign-in']);
};

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: StorefrontPage },
  { path: 'sign-in', component: SignInPage },
  { path: 'sign-up', component: SignUpPage },
  { path: 'orders', component: OrdersPage, canActivate: [requireSignedIn] },
  { path: '**', redirectTo: '' },
];
