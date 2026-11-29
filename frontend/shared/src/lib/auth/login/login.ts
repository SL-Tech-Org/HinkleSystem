import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../auth';

@Component({
    selector: 'lib-login',
    imports: [FormsModule],
    templateUrl: './login.html',
    styleUrl: './login.css',
})
export class Login {
    private readonly authService = inject(AuthService);

    email = '';
    password = '';
    errorMessage = '';
    successMessage = '';
    isLoading = false;

    async login(): Promise<void> {
        this.errorMessage = '';
        this.successMessage = '';
        this.isLoading = true;

        try {
            await this.authService.login(this.email, this.password);
            this.successMessage = 'Login successful!';
            this.password = '';
        } catch {
            this.errorMessage = 'Unable to log in. Please check your credentials and try again.';
        } finally {
            this.isLoading = false;
        }
    }
}