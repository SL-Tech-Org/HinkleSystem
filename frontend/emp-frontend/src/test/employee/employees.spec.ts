
import { FirebaseError } from 'firebase/app';
import { employeeRegistrationAuth } from 'shared';import { provideHttpClient } from '@angular/common/http';
import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NgForm } from '@angular/forms';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Employees } from '../../app/pages/employees/employees';

describe('Employees page', () => {
    let fixture: ReturnType<typeof TestBed.createComponent<Employees>>;
    let component: Employees;
    let http: HttpTestingController;

    beforeEach(async () => {
        // Use English text so assertions match the E2E language setting.
        localStorage.setItem('hinkle.language', 'en');

        await TestBed.configureTestingModule({
            imports: [Employees],
            providers: [
                provideHttpClient(),
                provideHttpClientTesting()
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(Employees);
        component = fixture.componentInstance;
        http = TestBed.inject(HttpTestingController);

        // Render the page; ngOnInit starts the initial employee-list request.
        fixture.detectChanges();

        // Give the initial page load an empty employee list.
        http.expectOne('/api/employees').flush([]);
        await fixture.whenStable();
        fixture.detectChanges();
    });

    afterEach(() => {
        // Fail the test if any HTTP request was left unanswered.
        http.verify();
    });

    it('loads and displays employees', async () => {
        // Arrange: prepare an employee returned by the API.
        const employees = [{
            employeeId: 'employee-1',
            firstName: 'Ada',
            lastName: 'Lovelace',
            email: 'ada@example.com',
            phoneNumber: '514-555-0100'
        }];

        // Act: request the list again and return the employee.
        const loading = component.loadEmployees();
        http.expectOne('/api/employees').flush(employees);
        await loading;
        fixture.detectChanges();

        // Assert: the employee appears in a card.
        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('.employee-card')?.textContent)
            .toContain('Ada Lovelace');
        expect(host.querySelector('.employee-card')?.textContent)
            .toContain('ada@example.com');
    });

    it('shows an error and lets the owner retry loading', async () => {
        // Act: make the list request fail.
        const loading = component.loadEmployees();
        http.expectOne('/api/employees').flush(
            {},
            { status: 500, statusText: 'Server Error' }
        );
        await loading;
        fixture.detectChanges();

        // Assert: the page shows an alert and a retry button.
        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('[role="alert"]')?.textContent)
            .toContain('Unable to load employees');
        expect(host.querySelector('.secondary-button')).not.toBeNull();

        // Act: click retry and return an empty list.
        host.querySelector<HTMLButtonElement>('.secondary-button')!.click();
        const retry = http.expectOne('/api/employees');
        retry.flush([]);
        await fixture.whenStable();
        fixture.detectChanges();

        // Assert: the load error is gone after a successful retry.
        expect(host.querySelector('[role="alert"]')).toBeNull();
    });

    it('opens the add-employee dialog and resets the draft', () => {
        // Arrange: set a draft value that should be cleared when opening.
        component.draft.firstName = 'Old value';

        const host = fixture.nativeElement as HTMLElement;
        const dialog = host.querySelector<HTMLDialogElement>('dialog')!;
        const showModal = vi.fn();

        // jsdom does not implement the browser dialog method, so replace it.
        Object.defineProperty(dialog, 'showModal', {
            configurable: true,
            value: showModal
        });

        // Act: open the add-employee dialog.
        component.openAddEmployee();

        // Assert: the dialog was asked to open and the form was reset.
        expect(showModal).toHaveBeenCalledOnce();
        expect(component.draft.firstName).toBe('');
        expect(component.draft.email).toBe('');
        expect(component.draft.password).toBe('');
    });

    it('marks an invalid form as touched and does not start saving', async () => {
        // Arrange: make a form mock that reports invalid.
        const markAllAsTouched = vi.fn();
        const form = {
            invalid: true,
            control: { markAllAsTouched }
        } as unknown as NgForm;

        // Act: submit the invalid form.
        await component.submitEmployee(form);

        // Assert: validation is requested and saving never begins.
        expect(markAllAsTouched).toHaveBeenCalledOnce();
        expect(component.isSaving()).toBe(false);
    });
  
    it('displays an empty state when there are no employees', () => {
        const host = fixture.nativeElement as HTMLElement;

        expect(host.querySelector('.empty-state')).not.toBeNull();
        expect(host.querySelector('.empty-state')?.textContent)
            .toContain(component.text().employeesEmptyTitle);

        expect(host.querySelectorAll('.employee-card')).toHaveLength(0);
    });

    it('displays a loading message while retrieving employees', async () => {
        const loading = component.loadEmployees();

        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;

        expect(component.isLoading()).toBe(true);

        expect(host.querySelector('.page-message')?.textContent)
            .toContain(component.text().employeesLoading);

        http.expectOne('/api/employees').flush([]);

        await loading;
        fixture.detectChanges();

        expect(component.isLoading()).toBe(false);
        expect(host.querySelector('.page-message')).toBeNull();
    });

    it('displays the employee initials and contact links', async () => {
        const loading = component.loadEmployees();

        http.expectOne('/api/employees').flush([{
            employeeId: 'employee-1',
            firstName: 'Ada',
            lastName: 'Lovelace',
            email: 'ada@example.com',
            phoneNumber: '514-555-0100'
        }]);

        await loading;
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;

        expect(host.querySelector('.avatar')?.textContent?.trim())
            .toBe('A');

        expect(host.querySelector('.status')?.textContent?.trim())
            .toBe(component.text().employeeActive);

        expect(host.querySelector('a[href="mailto:ada@example.com"]'))
            .not.toBeNull();

        expect(host.querySelector('a[href="tel:514-555-0100"]'))
            .not.toBeNull();
    });

    it('closes the registration dialog and restores focus', () => {
        const host = fixture.nativeElement as HTMLElement;
        const dialog = host.querySelector<HTMLDialogElement>('dialog')!;

        dialog.setAttribute('open', '');

        const close = vi.fn(() => dialog.removeAttribute('open'));

        Object.defineProperty(dialog, 'close', {
            configurable: true,
            value: close
        });

        const addButton = host.querySelector<HTMLButtonElement>(
            '.page-header .primary-button'
        )!;

        const focus = vi.spyOn(addButton, 'focus');

        dialog.querySelector<HTMLButtonElement>('.icon-button')!.click();

        expect(close).toHaveBeenCalledOnce();
        expect(dialog.open).toBe(false);
        expect(focus).toHaveBeenCalled();

        focus.mockRestore();
    });

    it('closes the registration dialog when clicking the backdrop', () => {
        const host = fixture.nativeElement as HTMLElement;
        const dialog = host.querySelector<HTMLDialogElement>('dialog')!;

        dialog.setAttribute('open', '');

        const close = vi.fn(() => dialog.removeAttribute('open'));

        Object.defineProperty(dialog, 'close', {
            configurable: true,
            value: close
        });

        dialog.dispatchEvent(new MouseEvent('click', {
            bubbles: true
        }));

        expect(close).toHaveBeenCalledOnce();
        expect(dialog.open).toBe(false);
    });

    it('keeps the registration dialog open when clicking inside it', () => {
        const host = fixture.nativeElement as HTMLElement;
        const dialog = host.querySelector<HTMLDialogElement>('dialog')!;

        dialog.setAttribute('open', '');

        const close = vi.fn();

        Object.defineProperty(dialog, 'close', {
            configurable: true,
            value: close
        });

        dialog.querySelector('.dialog-content')!.dispatchEvent(
            new MouseEvent('click', {
                bubbles: true
            })
        );

        expect(close).not.toHaveBeenCalled();
        expect(dialog.open).toBe(true);
    });

    it('displays required field errors when submitting an empty form', async () => {
        const host = fixture.nativeElement as HTMLElement;

        host.querySelector('form')!.dispatchEvent(
            new Event('submit', {
                bubbles: true,
                cancelable: true
            })
        );

        await fixture.whenStable();
        fixture.detectChanges();

        expect(host.querySelector('#first-name-error')?.textContent)
            .toContain(component.text().firstRequired);

        expect(host.querySelector('#last-name-error')?.textContent)
            .toContain(component.text().lastRequired);

        expect(host.querySelector('#email-error')?.textContent)
            .toContain(component.text().emailRequired);

        expect(host.querySelector('#phone-error')?.textContent)
            .toContain(component.text().phoneRequired);

        expect(host.querySelector('#password-error')?.textContent)
            .toContain(component.text().passwordRequired);

        expect(component.isSaving()).toBe(false);

        http.expectNone('/api/employees/register');
    });

    it('displays validation errors for incorrectly formatted employee information', async () => {
        const host = fixture.nativeElement as HTMLElement;

        const invalidFields: Record<string, string> = {
            '#employee-first-name': 'A',
            '#employee-last-name': 'B',
            '#employee-email': 'invalid-email',
            '#employee-phone': '123',
            '#employee-password': 'short'
        };

        for (const [selector, value] of Object.entries(invalidFields)) {
            const input = host.querySelector<HTMLInputElement>(selector)!;

            input.value = value;
            input.dispatchEvent(new Event('input', {
                bubbles: true
            }));
            input.dispatchEvent(new Event('blur'));
        }

        await fixture.whenStable();
        fixture.detectChanges();

        expect(host.querySelector('#first-name-error')?.textContent)
            .toContain(component.text().firstInvalid);

        expect(host.querySelector('#last-name-error')?.textContent)
            .toContain(component.text().lastInvalid);

        expect(host.querySelector('#email-error')?.textContent)
            .toContain(component.text().emailInvalid);

        expect(host.querySelector('#phone-error')?.textContent)
            .toContain(component.text().phoneInvalid);

        expect(host.querySelector('#password-error')?.textContent)
            .toContain(component.text().employeePasswordInvalid);

        http.expectNone('/api/employees/register');
    });
    it('prevents another submission while an employee is being saved', async () => {
        component.isSaving.set(true);

        const markAllAsTouched = vi.fn();

        const form = {
            invalid: true,
            control: { markAllAsTouched }
        } as unknown as NgForm;

        await component.submitEmployee(form);

        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        const submit = host.querySelector<HTMLButtonElement>(
            'button[type="submit"]'
        )!;

        expect(submit.disabled).toBe(true);
        expect(submit.textContent)
            .toContain(component.text().employeeSaving);

        expect(markAllAsTouched).not.toHaveBeenCalled();

        http.expectNone('/api/employees/register');

        component.isSaving.set(false);
        fixture.detectChanges();

        expect(submit.disabled).toBe(false);
    });

     // Pretend the employee is already signed in, so the page never calls Firebase to sign up.
    function useSignedInEmployee(getIdToken = vi.fn().mockResolvedValue('employee-token')) {
        Object.defineProperty(employeeRegistrationAuth, 'currentUser', {
            configurable: true,
            writable: true,
            value: { email: 'ada@example.com', getIdToken }
        });
        component.draft.email = 'ada@example.com';
        return vi.spyOn(employeeRegistrationAuth, 'signOut').mockResolvedValue();
    }

    const validForm = { invalid: false } as NgForm;

    it('registers the employee and adds them to the list', async () => {
        const signOut = useSignedInEmployee();

        const submission = component.submitEmployee(validForm);
        const request = await vi.waitFor(() => http.expectOne('/api/employees/register'));
        expect(request.request.headers.get('X-Employee-ID-Token')).toBe('Bearer employee-token');
        request.flush({ firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com', phoneNumber: '514-555-0100' });
        await submission;

        expect(component.employees()).toHaveLength(1);
        expect(signOut).toHaveBeenCalled();
    });

    it.each([409, 500, 503])('shows an error when registration returns %s', async status => {
        useSignedInEmployee();

        const submission = component.submitEmployee(validForm);
        const request = await vi.waitFor(() => http.expectOne('/api/employees/register'));
        request.flush({}, { status, statusText: 'Error' });
        await submission;

        expect(component.formErrorMessage()).toBeTruthy();
        expect(component.employees()).toHaveLength(0);
        expect(component.isSaving()).toBe(false);
    });

    it('signs out the deleted account after a 503', async () => {
        const signOut = useSignedInEmployee();

        const submission = component.submitEmployee(validForm);
        const request = await vi.waitFor(() => http.expectOne('/api/employees/register'));
        request.flush({}, { status: 503, statusText: 'Error' });
        await submission;

        expect(signOut).toHaveBeenCalled();
    });

    it.each([
        'auth/email-already-in-use',
        'auth/invalid-email',
        'auth/weak-password',
        'auth/network-request-failed'
    ])('shows an error for %s', async code => {
        useSignedInEmployee(vi.fn().mockRejectedValue(new FirebaseError(code, 'Firebase error')));

        await component.submitEmployee(validForm);

        expect(component.formErrorMessage()).toBeTruthy();
        http.expectNone('/api/employees/register');
    });
});