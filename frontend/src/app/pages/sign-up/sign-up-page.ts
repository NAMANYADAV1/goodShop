import { HttpErrorResponse } from '@angular/common/http';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthResponse } from '../../models/user.models';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-sign-up-page',
  imports: [FormsModule, RouterLink],
  templateUrl: './sign-up-page.html',
  styleUrl: '../auth-page.css',
})
export class SignUpPage {
  name = '';
  email = '';
  password = '';
  role: 'customer' | 'seller' = 'customer';
  errorMessage = '';
  isSubmitting = false;

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  submit(): void {
    if (this.isSubmitting) return;
    this.isSubmitting = true;
    this.errorMessage = '';
    this.auth.register(this.name, this.email, this.password, this.role).subscribe({
      next: (response: AuthResponse) => {
        this.auth.saveSession(response);
        void this.router.navigateByUrl('/', { replaceUrl: true });
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = this.readError(error, 'Could not create your account. Please try again.');
        this.isSubmitting = false;
      },
    });
  }

  private readError(error: HttpErrorResponse, fallback: string): string {
    if (typeof error.error?.message === 'string') return error.error.message;
    return typeof error.error?.detail === 'string' ? error.error.detail : fallback;
  }
}
