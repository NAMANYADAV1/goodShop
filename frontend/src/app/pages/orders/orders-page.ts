import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { StoreOrder } from '../../models/order.models';
import { AuthService } from '../../services/auth.service';
import { OrderService } from '../../services/order.service';

@Component({
  selector: 'app-orders-page',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './orders-page.html',
  styleUrl: './orders-page.css',
})
export class OrdersPage implements OnInit {
  orders: StoreOrder[] = [];
  isLoading = true;
  errorMessage = '';

  constructor(
    private readonly auth: AuthService,
    private readonly orderApi: OrderService,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    this.refreshOrders();
  }

  refreshOrders(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.orderApi.getOrders().subscribe({
      next: (orders) => {
        this.orders = orders;
        this.isLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = typeof error.error?.message === 'string'
          ? error.error.message
          : 'We could not load your order history. Please try again.';
        this.isLoading = false;
      },
    });
  }

  signOut(): void {
    this.auth.clearSession();
    void this.router.navigateByUrl('/');
  }
}
