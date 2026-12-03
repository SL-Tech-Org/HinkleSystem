import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { of, throwError, Subject } from 'rxjs';
import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import { AuthService } from '../lib/auth/auth';
import { AuthorizationService } from '../lib/auth/authorization.service';
import { CurrentUserResponse, Role } from '../lib/auth/role';

describe('AuthorizationService', () => {

    let service: AuthorizationService;

    const firebaseUser = signal<{ uid: string } | null>(null);

    const authServiceMock = {
        user: firebaseUser.asReadonly(),
        waitForAuth: vi.fn(),
        getCurrentUser: vi.fn()
    };

    const httpClientMock = {
        get: vi.fn()
    };

    function authenticate(role: Role): CurrentUserResponse {

        const currentUser = {
            firebaseUid: 'test-uid',
            role
        };

        firebaseUser.set({ uid: 'test-uid' });

        authServiceMock.getCurrentUser.mockImplementation(
            () => firebaseUser()
        );

        httpClientMock.get.mockReturnValue(
            of(currentUser)
        );

        return currentUser;
    }

    beforeEach(() => {

        vi.resetAllMocks();

        firebaseUser.set(null);

        authServiceMock.waitForAuth.mockResolvedValue(undefined);

        authServiceMock.getCurrentUser.mockImplementation(
            () => firebaseUser()
        );

        TestBed.configureTestingModule({
            providers: [
                AuthorizationService,
                {
                    provide: AuthService,
                    useValue: authServiceMock
                },
                {
                    provide: HttpClient,
                    useValue: httpClientMock
                }
            ]
        });

        service = TestBed.inject(AuthorizationService);
    });

    it('should create the authorization service', () => {
        expect(service).toBeTruthy();
    });

    it('should start without an authorized user', () => {
        expect(service.user()).toBeNull();
    });

    it('should return null for an unauthenticated visitor', async () => {

        const result = await service.loadCurrentUser();

        expect(result).toBeNull();

        expect(httpClientMock.get).not.toHaveBeenCalled();
    });

    it.each([
        Role.CUSTOMER,
        Role.EMPLOYEE,
        Role.OWNER
    ])('should load the authenticated %s role', async (role) => {

        const expectedUser = authenticate(role);

        const result = await service.loadCurrentUser();

        expect(httpClientMock.get).toHaveBeenCalledWith(
            '/api/auth/current-user'
        );

        expect(result).toEqual(expectedUser);
        expect(service.user()).toEqual(expectedUser);
        expect(service.hasRole(role)).toBe(true);
    });

    it('should restrict a customer to customer permissions', async () => {

        authenticate(Role.CUSTOMER);

        await service.loadCurrentUser();

        expect(service.hasRole(Role.CUSTOMER)).toBe(true);
        expect(service.hasRole(Role.EMPLOYEE)).toBe(false);
        expect(service.hasRole(Role.OWNER)).toBe(false);
    });

    it('should not grant owner permissions to an employee', async () => {

        authenticate(Role.EMPLOYEE);

        await service.loadCurrentUser();

        expect(service.hasRole(Role.EMPLOYEE)).toBe(true);
        expect(service.hasRole(Role.OWNER)).toBe(false);
        expect(service.hasRole(Role.CUSTOMER)).toBe(false);
    });

    it('should grant employee permissions to an owner', async () => {

        authenticate(Role.OWNER);

        await service.loadCurrentUser();

        expect(service.hasRole(Role.OWNER)).toBe(true);
        expect(service.hasRole(Role.EMPLOYEE)).toBe(true);
        expect(service.hasRole(Role.CUSTOMER)).toBe(false);
    });

    it('should support checking multiple allowed roles', async () => {

        authenticate(Role.OWNER);

        await service.loadCurrentUser();

        expect(
            service.hasAnyRole([
                Role.CUSTOMER,
                Role.EMPLOYEE
            ])
        ).toBe(true);

        expect(
            service.hasAnyRole([Role.CUSTOMER])
        ).toBe(false);
    });

    it('should reject an empty allowed-role list', async () => {

        authenticate(Role.OWNER);

        await service.loadCurrentUser();

        expect(service.hasAnyRole([])).toBe(false);
    });

    it('should clear authorization information', async () => {

        authenticate(Role.OWNER);

        await service.loadCurrentUser();

        service.clear();

        expect(service.user()).toBeNull();
        expect(service.hasRole(Role.OWNER)).toBe(false);
    });

    it('should reject permissions from a different Firebase user', async () => {

        authenticate(Role.OWNER);

        await service.loadCurrentUser();

        firebaseUser.set({ uid: 'different-uid' });

        expect(service.hasRole(Role.OWNER)).toBe(false);
    });

    it('should automatically clear permissions after logout', async () => {

        authenticate(Role.OWNER);

        await service.loadCurrentUser();

        firebaseUser.set(null);

        TestBed.tick();

        expect(service.user()).toBeNull();
    });

    it('should automatically clear permissions after account switching', async () => {

        authenticate(Role.OWNER);

        await service.loadCurrentUser();

        firebaseUser.set({ uid: 'new-user' });

        TestBed.tick();

        expect(service.user()).toBeNull();
    });

    it('should reject a response belonging to another user', async () => {

        authenticate(Role.CUSTOMER);

        httpClientMock.get.mockReturnValue(
            of({
                firebaseUid: 'different-uid',
                role: Role.OWNER
            })
        );

        const result = await service.loadCurrentUser();

        expect(result).toBeNull();
        expect(service.user()).toBeNull();
    });

    it('should propagate backend errors without granting permissions', async () => {

        authenticate(Role.OWNER);

        httpClientMock.get.mockReturnValue(
            throwError(() => new Error('Forbidden'))
        );

        await expect(
            service.loadCurrentUser()
        ).rejects.toThrow('Forbidden');

        expect(service.user()).toBeNull();
    });

    it('should reject stale responses received after logout', async () => {

        authenticate(Role.OWNER);

        const response = new Subject<CurrentUserResponse>();

        httpClientMock.get.mockReturnValue(response);

        const pending = service.loadCurrentUser();

        await vi.waitFor(() => {
            expect(httpClientMock.get).toHaveBeenCalled();
        });

        firebaseUser.set(null);

        response.next({
            firebaseUid: 'test-uid',
            role: Role.OWNER
        });

        response.complete();

        expect(await pending).toBeNull();
        expect(service.user()).toBeNull();
    });
});
