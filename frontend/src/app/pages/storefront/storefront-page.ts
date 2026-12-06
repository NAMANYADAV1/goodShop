import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AssistantAnswer, AssistantChatMessage } from '../../models/assistant.models';
import { CartLine } from '../../models/cart.models';
import { FulfillmentStatus, SellerOrder, SellerOrderItem } from '../../models/order.models';
import { CreateOrderResponse, PaymentResponse } from '../../models/payment.models';
import { CreateProductRequest, Product } from '../../models/product.models';
import { AdminSeller, CreateSellerRequest, StoreUser } from '../../models/user.models';
import { AdminService } from '../../services/admin.service';
import { AssistantService } from '../../services/assistant.service';
import { AuthService } from '../../services/auth.service';
import { CartService } from '../../services/cart.service';
import { OrderService } from '../../services/order.service';
import { ProductService } from '../../services/product.service';
import { SellerService } from '../../services/seller.service';

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: { name: string; email: string };
  theme: { color: string };
  handler: (response: PaymentResponse) => void;
  modal: { ondismiss: () => void };
}

interface RazorpayInstance {
  open(): void;
  on(event: 'payment.failed', handler: (response: { error: { description?: string } }) => void): void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

@Component({
  selector: 'app-storefront-page',
  imports: [FormsModule, CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './storefront-page.html',
  styleUrl: './storefront-page.css',
})
export class StorefrontPage implements OnDestroy, OnInit {
  products: Product[] = [];
  sellerProducts: Product[] = [];
  sellerOrders: SellerOrder[] = [];
  removingProductIds = new Set<number>();
  adminProducts: Product[] = [];
  removingAdminProductIds = new Set<number>();
  adminSellers: AdminSeller[] = [];
  user: StoreUser | null = null;
  categories: string[] = ['All'];
  activeCategory = 'All';
  searchTerm = '';
  cartOpen = false;
  sellerOpen = false;
  adminSellersOpen = false;
  adminProductsOpen = false;
  isLoading = true;
  isCheckingOut = false;
  message = '';
  errorMessage = '';
  assistantOpen = false;
  assistantDraft = '';
  assistantBusy = false;
  assistantTyping = false;
  assistantMessages: { sender: 'assistant' | 'you'; text: string }[] = [
    { sender: 'assistant', text: 'Ask me about products in the catalog or your order status. I use store data to answer.' },
  ];
  private assistantTypingTimer: ReturnType<typeof setInterval> | null = null;
  sellerProduct: CreateProductRequest = {
    name: '',
    description: '',
    category: 'Accessories',
    price: 0,
    stock: 1,
    imageUrl: '',
  };
  newSeller: CreateSellerRequest = { name: '', email: '', password: '' };
  sellerError = '';
  adminError = '';
  isLoadingSellerProducts = false;
  isLoadingSellerOrders = false;
  isAddingProduct = false;
  editingProductId: number | null = null;
  updatingOrderItemId: number | null = null;
  isLoadingAdminSellers = false;
  isLoadingAdminProducts = false;
  isAddingSeller = false;
  updatingAdminSellerId: number | null = null;

  constructor(
    private readonly auth: AuthService,
    private readonly assistantApi: AssistantService,
    private readonly adminApi: AdminService,
    private readonly cartStore: CartService,
    private readonly orderApi: OrderService,
    private readonly productApi: ProductService,
    private readonly sellerApi: SellerService,
    private readonly router: Router,
  ) {
    this.user = auth.savedUser;
  }

  get cart(): CartLine[] {
    return this.cartStore.items;
  }

  set cart(items: CartLine[]) {
    this.cartStore.items = items;
  }

  get shippingAddress(): string {
    return this.cartStore.shippingAddress;
  }

  set shippingAddress(address: string) {
    this.cartStore.shippingAddress = address;
  }

  ngOnInit(): void {
    this.loadProducts();
  }

  private loadProducts(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.productApi.getProducts().subscribe({
      next: (products) => {
        this.products = products;
        this.refreshCategories();
        this.isLoading = false;
      },
      error: () => {
        this.errorMessage = 'We could not load the collection. Check that the API and database are running.';
        this.isLoading = false;
      },
    });
  }

  ngOnDestroy(): void {
    this.stopAssistantTyping();
  }

  get visibleProducts(): Product[] {
    const query = this.searchTerm.trim().toLowerCase();
    return this.products.filter((product) => {
      const inCategory = this.activeCategory === 'All' || product.category === this.activeCategory;
      const matchesSearch = !query || `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(query);
      return inCategory && matchesSearch;
    });
  }

  get cartCount(): number {
    return this.cart.reduce((count, item) => count + item.quantity, 0);
  }

  get cartTotal(): number {
    return this.cart.reduce((total, item) => total + item.product.price * item.quantity, 0);
  }

  addToCart(product: Product): void {
    const current = this.cart.find((item) => item.product.id === product.id);
    if (current) {
      if (current.quantity >= product.stock) {
        this.errorMessage = 'That is all the available stock for this item.';
        return;
      }
      current.quantity += 1;
    } else {
      this.cart.push({ product, quantity: 1 });
    }
    this.errorMessage = '';
    this.message = `${product.name} added to your bag`;
    this.cartOpen = true;
  }

  changeQuantity(productId: number, change: number): void {
    const item = this.cart.find((line) => line.product.id === productId);
    if (!item) return;
    const nextQuantity = item.quantity + change;
    if (nextQuantity < 1) {
      this.cart = this.cart.filter((line) => line.product.id !== productId);
      return;
    }
    if (nextQuantity > item.product.stock) {
      this.errorMessage = 'That is all the available stock for this item.';
      return;
    }
    item.quantity = nextQuantity;
    this.errorMessage = '';
  }

  signOut(): void {
    this.stopAssistantTyping();
    this.assistantBusy = false;
    this.assistantTyping = false;
    this.auth.clearSession();
    this.user = null;
    this.sellerOpen = false;
    this.adminSellersOpen = false;
    this.adminProductsOpen = false;
    this.assistantOpen = false;
    this.assistantDraft = '';
    this.assistantMessages = [
      { sender: 'assistant', text: 'Ask me about products in the catalog or your order status. I use store data to answer.' },
    ];
    this.message = 'You have been signed out.';
    void this.router.navigateByUrl('/');
  }

  sendAssistantMessage(): void {
    const question = this.assistantDraft.trim();
    if (!question || this.assistantBusy) return;

    this.assistantMessages.push({ sender: 'you', text: question });
    this.assistantDraft = '';
    this.assistantBusy = true;
    const history: AssistantChatMessage[] = this.assistantMessages
      .slice(1, -1)
      .slice(-10)
      .map((message) => ({
        role: message.sender === 'you' ? 'user' : 'assistant',
        content: message.text,
      }));
    this.assistantApi.ask(question, history).subscribe({
      next: (response: AssistantAnswer) => {
        this.revealAssistantAnswer(response.answer);
      },
      error: (error: HttpErrorResponse) => {
        this.assistantMessages.push({
          sender: 'assistant',
          text: this.readError(error, 'The store assistant is temporarily unavailable. Please try again.'),
        });
        this.assistantBusy = false;
      },
    });
  }

  private revealAssistantAnswer(answer: string): void {
    const words = answer.match(/\S+\s*/g) ?? [answer];
    const messageIndex = this.assistantMessages.push({ sender: 'assistant', text: '' }) - 1;
    let wordIndex = 0;
    this.assistantTyping = true;
    this.assistantTypingTimer = setInterval(() => {
      this.assistantMessages[messageIndex].text += words[wordIndex];
      wordIndex += 1;
      if (wordIndex === words.length) {
        this.stopAssistantTyping();
        this.assistantTyping = false;
        this.assistantBusy = false;
      }
    }, 45);
  }

  private stopAssistantTyping(): void {
    if (this.assistantTypingTimer !== null) {
      clearInterval(this.assistantTypingTimer);
      this.assistantTypingTimer = null;
    }
  }

  openSellerStudio(): void {
    this.sellerOpen = true;
    this.isLoadingSellerProducts = true;
    this.isLoadingSellerOrders = true;
    this.sellerError = '';
    this.sellerApi.getProducts().subscribe({
      next: (products) => {
        this.sellerProducts = products;
        this.isLoadingSellerProducts = false;
      },
      error: (error: HttpErrorResponse) => {
        this.sellerError = this.readError(error, 'We could not load your listings.');
        this.isLoadingSellerProducts = false;
      },
    });
    this.sellerApi.getOrders().subscribe({
      next: (orders) => {
        this.sellerOrders = orders;
        this.isLoadingSellerOrders = false;
      },
      error: (error: HttpErrorResponse) => {
        this.sellerError = this.readError(error, 'We could not load orders to fulfill.');
        this.isLoadingSellerOrders = false;
      },
    });
  }

  submitSellerProduct(): void {
    if (this.isAddingProduct) return;
    this.isAddingProduct = true;
    this.sellerError = '';
    const editingId = this.editingProductId;
    const request = editingId === null
      ? this.sellerApi.createProduct(this.sellerProduct)
      : this.sellerApi.updateProduct(editingId, this.sellerProduct);
    request.subscribe({
      next: (product) => {
        this.products = editingId === null
          ? [...this.products, product].sort((a, b) => a.id - b.id)
          : this.products.map((item) => item.id === product.id ? product : item);
        this.sellerProducts = editingId === null
          ? [product, ...this.sellerProducts]
          : this.sellerProducts.map((item) => item.id === product.id ? product : item);
        this.refreshCategories();
        this.resetSellerProductForm();
        this.message = editingId === null
          ? `${product.name} is now listed in the shop.`
          : `${product.name} has been updated.`;
        this.isAddingProduct = false;
      },
      error: (error: HttpErrorResponse) => {
        this.sellerError = this.readError(
          error,
          editingId === null ? 'We could not add this product.' : 'We could not update this product.',
        );
        this.isAddingProduct = false;
      },
    });
  }

  editProduct(product: Product): void {
    if (!product.isActive) return;
    this.editingProductId = product.id;
    this.sellerProduct = {
      name: product.name,
      description: product.description,
      category: product.category,
      price: product.price,
      stock: product.stock,
      imageUrl: product.imageUrl,
    };
    this.sellerError = '';
  }

  cancelProductEdit(): void {
    this.resetSellerProductForm();
    this.sellerError = '';
  }

  removeProduct(product: Product): void {
    if (!product.isActive || this.removingProductIds.has(product.id)
      || !window.confirm(`Remove ${product.name} from the shop? Existing orders will be kept.`)) return;

    this.sellerError = '';
    this.removingProductIds = new Set(this.removingProductIds).add(product.id);
    this.sellerApi.removeProduct(product.id).subscribe({
      next: () => {
        this.products = this.products.filter((item) => item.id !== product.id);
        this.cart = this.cart.filter((item) => item.product.id !== product.id);
        this.sellerProducts = this.sellerProducts.map((item) =>
          item.id === product.id ? { ...item, isActive: false } : item,
        );
        if (this.editingProductId === product.id) this.resetSellerProductForm();
        const remaining = new Set(this.removingProductIds);
        remaining.delete(product.id);
        this.removingProductIds = remaining;
        this.refreshCategories();
        this.message = `${product.name} was removed from the shop.`;
      },
      error: (error: HttpErrorResponse) => {
        this.sellerError = this.readError(error, 'We could not remove this product.');
        const remaining = new Set(this.removingProductIds);
        remaining.delete(product.id);
        this.removingProductIds = remaining;
      },
    });
  }

  nextFulfillmentStatus(status: FulfillmentStatus): FulfillmentStatus | null {
    switch (status) {
      case 'Order received': return 'Confirmed';
      case 'Confirmed': return 'Packed';
      case 'Packed': return 'Out for delivery';
      case 'Out for delivery': return 'Delivered';
      case 'Delivered': return null;
    }
  }

  advanceOrderItem(order: SellerOrder, item: SellerOrderItem): void {
    const nextStatus = this.nextFulfillmentStatus(item.fulfillmentStatus);
    if (!nextStatus || this.updatingOrderItemId !== null) return;

    this.updatingOrderItemId = item.id;
    this.sellerError = '';
    this.sellerApi.updateOrderItemStatus(order.id, item.id, nextStatus).subscribe({
      next: (updatedItem) => {
        this.sellerOrders = this.sellerOrders.map((sellerOrder) => ({
          ...sellerOrder,
          items: sellerOrder.items.map((orderItem) =>
            orderItem.id === updatedItem.id ? updatedItem : orderItem,
          ),
        }));
        this.updatingOrderItemId = null;
      },
      error: (error: HttpErrorResponse) => {
        this.sellerError = this.readError(error, 'We could not update this order status.');
        this.updatingOrderItemId = null;
      },
    });
  }

  openAdminSellers(): void {
    this.adminProductsOpen = false;
    this.adminSellersOpen = true;
    this.isLoadingAdminSellers = true;
    this.adminError = '';
    this.adminApi.getSellers().subscribe({
      next: (sellers) => {
        this.adminSellers = sellers;
        this.isLoadingAdminSellers = false;
      },
      error: (error: HttpErrorResponse) => {
        this.adminError = this.readError(error, 'We could not load seller accounts.');
        this.isLoadingAdminSellers = false;
      },
    });
  }

  openAdminProducts(): void {
    this.adminSellersOpen = false;
    this.adminProductsOpen = true;
    this.isLoadingAdminProducts = true;
    this.adminError = '';
    this.adminApi.getProducts().subscribe({
      next: (products) => {
        this.adminProducts = products;
        this.isLoadingAdminProducts = false;
      },
      error: (error: HttpErrorResponse) => {
        this.adminError = this.readError(error, 'We could not load products for administration.');
        this.isLoadingAdminProducts = false;
      },
    });
  }

  removeAdminProduct(product: Product): void {
    if (!product.isActive || this.removingAdminProductIds.has(product.id)
      || !window.confirm(`Remove ${product.name} from the storefront? Existing orders will be kept.`)) return;

    this.adminError = '';
    this.removingAdminProductIds = new Set(this.removingAdminProductIds).add(product.id);
    this.adminApi.removeProduct(product.id).subscribe({
      next: () => {
        this.adminProducts = this.adminProducts.map((item) =>
          item.id === product.id ? { ...item, isActive: false } : item,
        );
        this.products = this.products.filter((item) => item.id !== product.id);
        this.cart = this.cart.filter((item) => item.product.id !== product.id);
        const remaining = new Set(this.removingAdminProductIds);
        remaining.delete(product.id);
        this.removingAdminProductIds = remaining;
        this.refreshCategories();
        this.message = `${product.name} was removed from the storefront.`;
      },
      error: (error: HttpErrorResponse) => {
        this.adminError = this.readError(error, 'We could not remove this product.');
        const remaining = new Set(this.removingAdminProductIds);
        remaining.delete(product.id);
        this.removingAdminProductIds = remaining;
      },
    });
  }

  submitNewSeller(): void {
    if (this.isAddingSeller) return;
    this.isAddingSeller = true;
    this.adminError = '';
    this.adminApi.createSeller(this.newSeller).subscribe({
      next: (seller) => {
        this.adminSellers = [...this.adminSellers, seller].sort((a, b) => a.name.localeCompare(b.name));
        this.newSeller = { name: '', email: '', password: '' };
        this.message = `${seller.name} was added as a seller.`;
        this.isAddingSeller = false;
      },
      error: (error: HttpErrorResponse) => {
        this.adminError = this.readError(error, 'We could not add this seller.');
        this.isAddingSeller = false;
      },
    });
  }

  deactivateSeller(seller: AdminSeller): void {
    if (!seller.isActive || this.updatingAdminSellerId !== null
      || !window.confirm(`Deactivate ${seller.name}'s seller account?`)) return;
    this.updatingAdminSellerId = seller.id;
    this.adminError = '';
    this.adminApi.deactivateSeller(seller.id).subscribe({
      next: () => {
        this.adminSellers = this.adminSellers.map((item) =>
          item.id === seller.id ? { ...item, isActive: false } : item,
        );
        this.message = `${seller.name}'s seller account was deactivated.`;
        this.updatingAdminSellerId = null;
        this.loadProducts();
      },
      error: (error: HttpErrorResponse) => {
        this.adminError = this.readError(error, 'We could not deactivate this seller.');
        this.updatingAdminSellerId = null;
      },
    });
  }

  reactivateSeller(seller: AdminSeller): void {
    if (seller.isActive || this.updatingAdminSellerId !== null) return;
    this.updatingAdminSellerId = seller.id;
    this.adminError = '';
    this.adminApi.reactivateSeller(seller.id).subscribe({
      next: () => {
        this.adminSellers = this.adminSellers.map((item) =>
          item.id === seller.id ? { ...item, isActive: true } : item,
        );
        this.message = `${seller.name}'s seller account was reactivated.`;
        this.updatingAdminSellerId = null;
        this.loadProducts();
      },
      error: (error: HttpErrorResponse) => {
        this.adminError = this.readError(error, 'We could not reactivate this seller.');
        this.updatingAdminSellerId = null;
      },
    });
  }

  showOrders(): void {
    if (!this.user) {
      void this.router.navigateByUrl('/sign-in');
      return;
    }
    void this.router.navigateByUrl('/orders');
  }

  checkout(): void {
    if (!this.cart.length || this.isCheckingOut) return;
    if (!this.user) {
      this.cartOpen = false;
      void this.router.navigateByUrl('/sign-in');
      return;
    }
    if (this.shippingAddress.trim().length < 10) {
      this.errorMessage = 'Please enter a complete shipping address.';
      return;
    }

    this.isCheckingOut = true;
    this.errorMessage = '';
    this.orderApi.createOrder(this.shippingAddress, this.cart).subscribe({
      next: (order) => this.openPayment(order),
      error: (error: HttpErrorResponse) => {
        this.errorMessage = this.readError(error, 'Checkout could not be started.');
        this.isCheckingOut = false;
      },
    });
  }

  private async openPayment(order: CreateOrderResponse): Promise<void> {
    try {
      await this.loadRazorpay();
      if (!window.Razorpay) throw new Error('Razorpay checkout did not load.');
      const payment = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'goodShop',
        description: 'Thoughtful things, made for everyday',
        order_id: order.razorpayOrderId,
        prefill: { name: this.user?.name ?? '', email: this.user?.email ?? '' },
        theme: { color: '#283b32' },
        handler: (response) => this.finishPayment(response),
        modal: { ondismiss: () => (this.isCheckingOut = false) },
      });
      payment.on('payment.failed', (response) => {
        this.isCheckingOut = false;
        this.errorMessage = response.error.description ?? 'Payment was not completed. You can try again.';
      });
      payment.open();
    } catch (error) {
      this.isCheckingOut = false;
      this.errorMessage = error instanceof Error ? error.message : 'Payment checkout could not be opened.';
    }
  }

  private finishPayment(payment: PaymentResponse): void {
    this.orderApi.verifyPayment(payment).subscribe({
      next: () => {
        this.cart = [];
        this.shippingAddress = '';
        this.cartOpen = false;
        this.isCheckingOut = false;
        this.errorMessage = '';
        this.message = 'Payment received. Your order is confirmed.';
        void this.router.navigateByUrl('/orders');
      },
      error: (error: HttpErrorResponse) => {
        this.isCheckingOut = false;
        this.errorMessage = this.readError(error, 'We could not confirm your payment. Please contact support.');
      },
    });
  }

  private loadRazorpay(): Promise<void> {
    if (window.Razorpay) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Could not load Razorpay checkout. Please try again.'));
      document.body.appendChild(script);
    });
  }

  private readError(error: HttpErrorResponse, fallback: string): string {
    if (typeof error.error?.message === 'string') return error.error.message;
    return typeof error.error?.detail === 'string' ? error.error.detail : fallback;
  }

  private refreshCategories(): void {
    const available = [...new Set(this.products.map((product) => product.category))].sort((a, b) => a.localeCompare(b));
    this.categories = ['All', ...available];
    if (!this.categories.includes(this.activeCategory)) this.activeCategory = 'All';
  }

  private resetSellerProductForm(): void {
    this.editingProductId = null;
    this.sellerProduct = {
      name: '',
      description: '',
      category: 'Accessories',
      price: 0,
      stock: 1,
      imageUrl: '',
    };
  }
}
