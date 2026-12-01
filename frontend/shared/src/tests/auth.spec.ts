import { TestBed } from '@angular/core/testing';
import { AuthService } from '../lib/auth/auth';
import { describe, beforeEach, it, expect } from 'vitest';

describe('Auth', () => {
  let service: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AuthService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
