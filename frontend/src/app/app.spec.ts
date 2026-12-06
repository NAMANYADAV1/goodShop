import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { AdminService } from './services/admin.service';
import { AssistantService } from './services/assistant.service';
import { AuthService } from './services/auth.service';
import { CartService } from './services/cart.service';
import { SellerService } from './services/seller.service';
import { SignInPage } from './pages/sign-in/sign-in-page';
import { SignUpPage } from './pages/sign-up/sign-up-page';
import { StorefrontPage } from './pages/storefront/storefront-page';
import { OrdersPage } from './pages/orders/orders-page';
import { CreateProductRequest } from './models/product.models';
import { routes } from './app.routes';

describe('App', () => {
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [StorefrontPage, SignInPage, SignUpPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    }).compileComponents();
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('should create the storefront', () => {
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();
    httpTesting.expectOne('http://localhost:5054/api/products').flush([]);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the storefront heading', () => {
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();
    httpTesting.expectOne('http://localhost:5054/api/products').flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Everyday,');
  });

  it('reveals assistant answers one word at a time', fakeAsync(() => {
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();
    httpTesting.expectOne('http://localhost:5054/api/products').flush([]);

    fixture.componentInstance.assistantDraft = 'Recommend a product';
    fixture.componentInstance.sendAssistantMessage();
    httpTesting.expectOne('http://localhost:5054/api/assistant/ask')
      .flush({ answer: 'Try the woven basket.' });

    expect(fixture.componentInstance.assistantMessages.at(-1)?.text).toBe('');
    tick(45);
    expect(fixture.componentInstance.assistantMessages.at(-1)?.text).toBe('Try ');
    tick(135);
    expect(fixture.componentInstance.assistantMessages.at(-1)?.text).toBe('Try the woven basket.');
    expect(fixture.componentInstance.assistantBusy).toBeFalse();
  }));

  it('shows an Orders button in the storefront header', () => {
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();
    httpTesting.expectOne('http://localhost:5054/api/products').flush([]);
    fixture.detectChanges();

    const ordersButton = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
    ).find((button) => button.textContent.trim() === 'Orders');
    expect(ordersButton).toBeTruthy();
  });

  it('redirects guests who open orders directly to sign-in', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/orders');
    expect(router.url).toBe('/sign-in');
  });

  it('sends the selected role when registering a seller', () => {
    const auth = TestBed.inject(AuthService);
    auth.register('Test Seller', 'seller@example.com', 'strong-password', 'seller').subscribe((response) => {
      expect(response.role).toBe('seller');
    });

    const request = httpTesting.expectOne('http://localhost:5054/api/auth/register');
    expect(request.request.body.role).toBe('seller');
    request.flush({
      token: 'test-token',
      name: 'Test Seller',
      email: 'seller@example.com',
      role: 'seller',
    });
  });

  it('signs in from the dedicated sign-in page and stores the session', async () => {
    const fixture = TestBed.createComponent(SignInPage);
    fixture.componentInstance.email = 'customer@example.com';
    fixture.componentInstance.password = 'strong-password';
    fixture.componentInstance.submit();

    const request = httpTesting.expectOne('http://localhost:5054/api/auth/login');
    expect(request.request.body).toEqual({ email: 'customer@example.com', password: 'strong-password' });
    request.flush({
      token: 'customer-token',
      name: 'Store Customer',
      email: 'customer@example.com',
      role: 'customer',
    });
    await fixture.whenStable();

    expect(sessionStorage.getItem('atelier-store-token')).toBe('customer-token');
    expect(TestBed.inject(Router).url).toBe('/');
  });

  it('registers from the dedicated sign-up page', async () => {
    const fixture = TestBed.createComponent(SignUpPage);
    fixture.componentInstance.name = 'Test Seller';
    fixture.componentInstance.email = 'seller@example.com';
    fixture.componentInstance.password = 'strong-password';
    fixture.componentInstance.role = 'seller';
    fixture.componentInstance.submit();

    const request = httpTesting.expectOne('http://localhost:5054/api/auth/register');
    expect(request.request.body.role).toBe('seller');
    request.flush({
      token: 'seller-token',
      name: 'Test Seller',
      email: 'seller@example.com',
      role: 'seller',
    });
    await fixture.whenStable();

    expect(sessionStorage.getItem('atelier-store-token')).toBe('seller-token');
  });

  it('keeps the bag and shipping address when authentication changes the page', () => {
    const cart = TestBed.inject(CartService);
    cart.items = [{
      product: {
        id: 9,
        name: 'Woven basket',
        description: 'A handwoven storage basket.',
        category: 'Home',
        price: 1200,
        stock: 5,
        imageUrl: 'https://example.com/basket.jpg',
        isActive: true,
      },
      quantity: 1,
    }];
    cart.shippingAddress = '123 Store Street, Sample City';

    const signInFixture = TestBed.createComponent(SignInPage);
    signInFixture.destroy();
    const storefrontFixture = TestBed.createComponent(StorefrontPage);
    storefrontFixture.detectChanges();
    httpTesting.expectOne('http://localhost:5054/api/products').flush([]);

    expect(storefrontFixture.componentInstance.cartCount).toBe(1);
    expect(storefrontFixture.componentInstance.shippingAddress).toBe('123 Store Street, Sample City');
  });

  it('posts assistant questions and recent conversation to the AI endpoint', () => {
    const assistant = TestBed.inject(AssistantService);
    assistant.ask('Show me bags under 2000', [{ role: 'user', content: 'I need a tote' }]).subscribe((response) => {
      expect(response.answer).toContain('Everyday Tote');
    });

    const request = httpTesting.expectOne('http://localhost:5054/api/assistant/ask');
    expect(request.request.method).toBe('POST');
    expect(request.request.body.question).toBe('Show me bags under 2000');
    expect(request.request.body.history).toEqual([{ role: 'user', content: 'I need a tote' }]);
    request.flush({ answer: 'From the current catalog: Everyday Tote.' });
  });

  it('creates seller products using the signed-in seller token', () => {
    sessionStorage.setItem('atelier-store-token', 'seller-token');
    const sellerApi = TestBed.inject(SellerService);
    const product: CreateProductRequest = {
      name: 'Woven basket',
      description: 'A handwoven storage basket.',
      category: 'Home',
      price: 1200,
      stock: 5,
      imageUrl: 'https://example.com/basket.jpg',
    };
    sellerApi.createProduct(product).subscribe((created) => {
      expect(created.id).toBe(9);
    });

    const request = httpTesting.expectOne('http://localhost:5054/api/seller/products');
    expect(request.request.method).toBe('POST');
    expect(request.request.headers.get('Authorization')).toBe('Bearer seller-token');
    expect(request.request.body).toEqual(product);
    request.flush({ id: 9, ...product });
  });

  it('updates and removes only through the seller product endpoints', () => {
    sessionStorage.setItem('atelier-store-token', 'seller-token');
    const sellerApi = TestBed.inject(SellerService);
    const product: CreateProductRequest = {
      name: 'Woven basket',
      description: 'A handwoven storage basket.',
      category: 'Home',
      price: 1250,
      stock: 7,
      imageUrl: 'https://example.com/basket.jpg',
    };

    sellerApi.updateProduct(9, product).subscribe((updated) => expect(updated.price).toBe(1250));
    const updateRequest = httpTesting.expectOne('http://localhost:5054/api/seller/products/9');
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.headers.get('Authorization')).toBe('Bearer seller-token');
    updateRequest.flush({ id: 9, ...product, isActive: true });

    sellerApi.removeProduct(9).subscribe();
    const removeRequest = httpTesting.expectOne('http://localhost:5054/api/seller/products/9');
    expect(removeRequest.request.method).toBe('DELETE');
    expect(removeRequest.request.headers.get('Authorization')).toBe('Bearer seller-token');
    removeRequest.flush(null);
  });

  it('lists seller orders and advances an order item status', () => {
    sessionStorage.setItem('atelier-store-token', 'seller-token');
    const sellerApi = TestBed.inject(SellerService);
    sellerApi.getOrders().subscribe((orders) => expect(orders[0].id).toBe(21));

    const ordersRequest = httpTesting.expectOne('http://localhost:5054/api/seller/orders');
    expect(ordersRequest.request.method).toBe('GET');
    ordersRequest.flush([{
      id: 21,
      createdAt: '2026-12-06T10:00:00Z',
      shippingAddress: 'Seller-visible shipping address',
      items: [{
        id: 3,
        productId: 9,
        productName: 'Woven basket',
        unitPrice: 1200,
        quantity: 1,
        fulfillmentStatus: 'Order received',
      }],
    }]);

    sellerApi.updateOrderItemStatus(21, 3, 'Confirmed').subscribe((item) => {
      expect(item.fulfillmentStatus).toBe('Confirmed');
    });
    const statusRequest = httpTesting.expectOne('http://localhost:5054/api/seller/orders/21/items/3/status');
    expect(statusRequest.request.method).toBe('PATCH');
    expect(statusRequest.request.body).toEqual({ status: 'Confirmed' });
    statusRequest.flush({
      id: 3,
      productId: 9,
      productName: 'Woven basket',
      unitPrice: 1200,
      quantity: 1,
      fulfillmentStatus: 'Confirmed',
    });
  });

  it('moves seller fulfillment through the allowed sequence', () => {
    const fixture = TestBed.createComponent(StorefrontPage);
    const component = fixture.componentInstance;
    expect(component.nextFulfillmentStatus('Order received')).toBe('Confirmed');
    expect(component.nextFulfillmentStatus('Confirmed')).toBe('Packed');
    expect(component.nextFulfillmentStatus('Packed')).toBe('Out for delivery');
    expect(component.nextFulfillmentStatus('Out for delivery')).toBe('Delivered');
    expect(component.nextFulfillmentStatus('Delivered')).toBeNull();
  });

  it('shows sellers edit and remove controls for their own listings', async () => {
    sessionStorage.setItem('atelier-store-token', 'seller-token');
    sessionStorage.setItem('atelier-store-user', JSON.stringify({
      name: 'Store Seller',
      email: 'seller@example.com',
      role: 'seller',
    }));
    spyOn(window, 'confirm').and.returnValue(true);

    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();
    httpTesting.expectOne('http://localhost:5054/api/products').flush([]);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.seller-tools-button') as HTMLButtonElement).click();
    httpTesting.expectOne('http://localhost:5054/api/seller/products').flush([{
      id: 9,
      name: 'Woven basket',
      description: 'A handwoven storage basket.',
      category: 'Home',
      price: 1200,
      stock: 5,
      imageUrl: 'https://example.com/basket.jpg',
      isActive: true,
    }]);
    httpTesting.expectOne('http://localhost:5054/api/seller/orders').flush([]);
    fixture.detectChanges();

    const editButton = fixture.nativeElement.querySelector('.seller-product-actions button') as HTMLButtonElement;
    expect(editButton.textContent).toContain('Edit');
    editButton.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.editingProductId).toBe(9);
    expect(fixture.componentInstance.sellerProduct.name).toBe('Woven basket');
    expect((fixture.nativeElement.querySelector('[name="productName"]') as HTMLInputElement).value)
      .toBe('Woven basket');
    expect(fixture.nativeElement.textContent).toContain('Edit product');

    (fixture.nativeElement.querySelector('.seller-product-actions .seller-remove') as HTMLButtonElement).click();
    const removeRequest = httpTesting.expectOne('http://localhost:5054/api/seller/products/9');
    expect(removeRequest.request.method).toBe('DELETE');
    removeRequest.flush(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.seller-product-copy').textContent).toContain('Removed');
  });

  it('lets admins remove products from the catalog UI', () => {
    sessionStorage.setItem('atelier-store-token', 'admin-token');
    sessionStorage.setItem('atelier-store-user', JSON.stringify({
      name: 'Store Admin',
      email: 'admin@example.com',
      role: 'admin',
    }));
    spyOn(window, 'confirm').and.returnValue(true);

    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();
    httpTesting.expectOne('http://localhost:5054/api/products').flush([{
      id: 9,
      name: 'Woven basket',
      description: 'A handwoven storage basket.',
      category: 'Home',
      price: 1200,
      stock: 5,
      imageUrl: 'https://example.com/basket.jpg',
      isActive: true,
    }]);
    fixture.detectChanges();

    const manageProductsButton = fixture.nativeElement.querySelectorAll('.seller-tools-button')[0] as HTMLButtonElement;
    expect(manageProductsButton.textContent).toContain('Manage products');
    manageProductsButton.click();
    httpTesting.expectOne('http://localhost:5054/api/admin/products').flush([{
      id: 9,
      name: 'Woven basket',
      description: 'A handwoven storage basket.',
      category: 'Home',
      price: 1200,
      stock: 5,
      imageUrl: 'https://example.com/basket.jpg',
      isActive: true,
    }]);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.admin-product-item .seller-remove') as HTMLButtonElement).click();
    const removeRequest = httpTesting.expectOne('http://localhost:5054/api/admin/products/9');
    expect(removeRequest.request.method).toBe('DELETE');
    expect(removeRequest.request.headers.get('Authorization')).toBe('Bearer admin-token');
    removeRequest.flush(null);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.admin-product-item').textContent).toContain('Removed');
    expect(fixture.nativeElement.querySelector('.product-card')).toBeNull();
  });

  it('creates and deactivates seller accounts with the admin token', () => {
    sessionStorage.setItem('atelier-store-token', 'admin-token');
    const adminApi = TestBed.inject(AdminService);
    adminApi.createSeller({ name: 'New Seller', email: 'new@example.com', password: 'strong-password' }).subscribe((seller) => {
      expect(seller.isActive).toBeTrue();
    });

    const createRequest = httpTesting.expectOne('http://localhost:5054/api/admin/sellers');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.headers.get('Authorization')).toBe('Bearer admin-token');
    createRequest.flush({ id: 12, name: 'New Seller', email: 'new@example.com', isActive: true });

    adminApi.deactivateSeller(12).subscribe();
    const deactivateRequest = httpTesting.expectOne('http://localhost:5054/api/admin/sellers/12');
    expect(deactivateRequest.request.method).toBe('DELETE');
    expect(deactivateRequest.request.headers.get('Authorization')).toBe('Bearer admin-token');
    deactivateRequest.flush(null);

    adminApi.reactivateSeller(12).subscribe();
    const reactivateRequest = httpTesting.expectOne('http://localhost:5054/api/admin/sellers/12/reactivate');
    expect(reactivateRequest.request.method).toBe('POST');
    expect(reactivateRequest.request.headers.get('Authorization')).toBe('Bearer admin-token');
    reactivateRequest.flush(null);
  });

  it("lets admins reactivate a seller and reloads that seller's active listings", () => {
    sessionStorage.setItem('atelier-store-token', 'admin-token');
    sessionStorage.setItem('atelier-store-user', JSON.stringify({
      name: 'Store Admin',
      email: 'admin@example.com',
      role: 'admin',
    }));

    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();
    httpTesting.expectOne('http://localhost:5054/api/products').flush([]);
    fixture.detectChanges();

    (fixture.nativeElement.querySelectorAll('.seller-tools-button')[1] as HTMLButtonElement).click();
    httpTesting.expectOne('http://localhost:5054/api/admin/sellers').flush([{
      id: 12,
      name: 'New Seller',
      email: 'new@example.com',
      isActive: false,
    }]);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.seller-reactivate') as HTMLButtonElement).click();
    const reactivateRequest = httpTesting.expectOne('http://localhost:5054/api/admin/sellers/12/reactivate');
    expect(reactivateRequest.request.method).toBe('POST');
    reactivateRequest.flush(null);
    httpTesting.expectOne('http://localhost:5054/api/products').flush([{
      id: 9,
      name: 'Woven basket',
      description: 'A handwoven storage basket.',
      category: 'Home',
      price: 1200,
      stock: 5,
      imageUrl: 'https://example.com/basket.jpg',
      isActive: true,
    }]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.admin-seller-item .seller-status').textContent).toContain('Active');
    expect(fixture.nativeElement.querySelector('.product-card h3').textContent).toContain('Woven basket');
  });

  it('shows a labeled sign-out button and clears the local session when clicked', () => {
    sessionStorage.setItem('atelier-store-token', 'customer-token');
    sessionStorage.setItem('atelier-store-user', JSON.stringify({
      name: 'Store Customer',
      email: 'customer@example.com',
      role: 'customer',
    }));
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();
    httpTesting.expectOne('http://localhost:5054/api/products').flush([]);
    fixture.detectChanges();

    const signOutButton = fixture.nativeElement.querySelector('.signout-button') as HTMLButtonElement;
    expect(signOutButton.textContent).toContain('Sign out');
    signOutButton.click();

    expect(sessionStorage.getItem('atelier-store-token')).toBeNull();
    expect(sessionStorage.getItem('atelier-store-user')).toBeNull();
    expect(fixture.componentInstance.user).toBeNull();
  });

  it('shows order status and item totals on the order history page', () => {
    sessionStorage.setItem('atelier-store-token', 'customer-token');
    const fixture = TestBed.createComponent(OrdersPage);
    fixture.detectChanges();
    httpTesting.expectOne('http://localhost:5054/api/orders').flush([{
      id: 21,
      total: 1200,
      status: 'Paid',
      fulfillmentStatus: 'Confirmed',
      shippingAddress: 'Customer address hidden from this page',
      createdAt: '2026-12-06T10:00:00Z',
      items: [{
        productId: 9,
        productName: 'Woven basket',
        unitPrice: 1200,
        quantity: 1,
        fulfillmentStatus: 'Confirmed',
      }],
    }]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Order #21');
    expect(fixture.nativeElement.textContent).toContain('Paid');
    expect(fixture.nativeElement.textContent).toContain('Fulfillment: Confirmed');
    expect(fixture.nativeElement.textContent).toContain('Confirmed');
    expect(fixture.nativeElement.textContent).toContain('Woven basket');
    expect(fixture.nativeElement.textContent).toContain('₹1,200');
  });
});
