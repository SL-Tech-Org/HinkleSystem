import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Component, ElementRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FirebaseError } from 'firebase/app';
import { createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { FormsModule, NgForm } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { employeeRegistrationAuth, LanguageService, MessageKey } from 'shared';

interface Employee {
  employeeId?: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
}

interface EmployeeForm {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  password: string;
}

@Component({
  selector: 'app-employees',
  imports: [FormsModule],
  templateUrl: './employees.html',
  styleUrl: './employees.css'
})
export class Employees implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(LanguageService);

  readonly text = this.i18n.text;

  @ViewChild('employeeDialog')
  private employeeDialog?: ElementRef<HTMLDialogElement>;

  @ViewChild('addEmployeeButton')
  private addEmployeeButton?: ElementRef<HTMLButtonElement>;

  readonly employees = signal<Employee[]>([]);
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);

  private readonly loadErrorKey = signal<MessageKey | null>(null);
  readonly loadErrorMessage = this.i18n.message(this.loadErrorKey);

  private readonly formErrorKey = signal<MessageKey | null>(null);
  readonly formErrorMessage = this.i18n.message(this.formErrorKey);

  private readonly noticeKey = signal<MessageKey | null>(null);
  readonly noticeMessage = this.i18n.message(this.noticeKey);

  draft: EmployeeForm = this.emptyDraft();

  ngOnInit(): void {
    void this.loadEmployees();
  }

  openAddEmployee(): void {
    this.draft = this.emptyDraft();
    this.formErrorKey.set(null);
    this.noticeKey.set(null);
    this.employeeDialog?.nativeElement.showModal();
  }

  closeDialog(): void {
    const dialog = this.employeeDialog?.nativeElement;

    if (dialog?.open) {
      dialog.close();
    }

    this.addEmployeeButton?.nativeElement.focus();
  }

  closeOnBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeDialog();
    }
  }

  async loadEmployees(): Promise<void> {
    this.isLoading.set(true);
    this.loadErrorKey.set(null);

    try {
      const employees = await firstValueFrom(
        this.http.get<Employee[]>('/api/employees')
      );

      this.employees.set(employees);
    } catch {
      this.loadErrorKey.set('employeeLoadError');
    } finally {
      this.isLoading.set(false);
    }
  }

  async submitEmployee(form: NgForm): Promise<void> {
    if (this.isSaving()) {
      return;
    }

    if (form.invalid) {
      form.control.markAllAsTouched();
      document
        .querySelector<HTMLElement>('.employee-dialog input.ng-invalid')
        ?.focus();
      return;
    }

    this.isSaving.set(true);
    this.formErrorKey.set(null);
    this.noticeKey.set(null);

    try {
      const email = this.draft.email.trim().toLowerCase();

      // This named Firebase Auth instance is separate from the owner's
      // session, so creating the employee does not sign out the owner.
      let employeeUser = employeeRegistrationAuth.currentUser;

      if (employeeUser && employeeUser.email?.toLowerCase() !== email) {
        await signOut(employeeRegistrationAuth);
        employeeUser = null;
      }

      if (!employeeUser) {
        const credential = await createUserWithEmailAndPassword(
          employeeRegistrationAuth,
          email,
          this.draft.password
        );
        employeeUser = credential.user;
      }

      const employeeIdToken = await employeeUser.getIdToken(true);
      const headers = new HttpHeaders().set(
        'X-Employee-ID-Token',
        `Bearer ${employeeIdToken}`
      );

      // The auth interceptor supplies the owner's Authorization token.
      // The request body intentionally contains no email or password.
      const created = await firstValueFrom(
        this.http.post<Employee>(
          '/api/employees/register',
          {
            firstName: this.draft.firstName.trim(),
            lastName: this.draft.lastName.trim(),
            phoneNumber: this.draft.phoneNumber.trim()
          },
          { headers }
        )
      );

      this.employees.update(current => [...current, created]);
      this.closeDialog();
      this.noticeKey.set('employeeCreated');

      // Clear only the secondary employee session.
      void signOut(employeeRegistrationAuth).catch(() => { });
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 503) {
        await signOut(employeeRegistrationAuth);
      }
      this.handleCreateError(error);
    } finally {
      this.isSaving.set(false);
    }
  }

  private handleCreateError(error: unknown): void {
    if (error instanceof FirebaseError) {
      switch (error.code) {
        case 'auth/email-already-in-use':
          this.formErrorKey.set('employeeEmailExists');
          return;
        case 'auth/invalid-email':
          this.formErrorKey.set('emailInvalid');
          return;
        case 'auth/weak-password':
          this.formErrorKey.set('employeePasswordInvalid');
          return;
        default:
          this.formErrorKey.set('employeeCreateError');
          return;
      }
    }

    if (error instanceof HttpErrorResponse && error.status === 409) {
      this.formErrorKey.set('employeeEmailExists');
      return;
    }

    this.formErrorKey.set('employeeCreateError');
  }

  private emptyDraft(): EmployeeForm {
    return {
      firstName: '',
      lastName: '',
      email: '',
      phoneNumber: '',
      password: ''
    };
  }
}