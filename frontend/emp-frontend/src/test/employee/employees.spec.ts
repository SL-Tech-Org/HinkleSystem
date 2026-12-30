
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