import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_BASE_URL } from '../core/api';
import { UserIdAutocomplete } from './user-id-autocomplete';

const options = [{ username: 'alice', name: 'Alice' }, { username: 'alicia', name: 'Alicia' }];
describe('User ID autocomplete', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      { provide: API_BASE_URL, useValue: '/api' }] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { http.verify(); vi.useRealTimers(); });
  function create() {
    const fixture = TestBed.createComponent(UserIdAutocomplete);
    const control = new FormControl('', { nonNullable: true });
    fixture.componentRef.setInput('control', control); fixture.componentRef.setInput('inputId', 'test-user'); fixture.detectChanges();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    input.dispatchEvent(new Event('focus'));
    function type(value: string) { input.value = value; input.dispatchEvent(new Event('input')); fixture.detectChanges(); }
    function key(value: string) { const event = new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true }); input.dispatchEvent(event); fixture.detectChanges(); return event; }
    return { fixture, control, input, type, key };
  }
  function request() { return http.expectOne(r => r.url === '/api/admin/user-suggestions'); }

  it('starts at three characters, debounces and cancels old requests immediately', () => {
    const { fixture, type, control } = create();
    type('al'); vi.advanceTimersByTime(500); http.expectNone(r => r.url === '/api/admin/user-suggestions');
    type('ali'); vi.advanceTimersByTime(349); http.expectNone(r => r.url === '/api/admin/user-suggestions');
    vi.advanceTimersByTime(1); const first = request(); expect(first.request.params.get('search')).toBe('ali');
    type('alic'); expect(first.cancelled).toBe(true);
    vi.advanceTimersByTime(350); request().flush(options); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Alice');
    control.setValue(''); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('[role=listbox]')).toBeNull();
    type('ali'); vi.advanceTimersByTime(350); const pending = request();
    type('al'); expect(pending.cancelled).toBe(true);
    vi.advanceTimersByTime(500); http.expectNone(r => r.url === '/api/admin/user-suggestions');
  });
  it('supports keyboard selection and prevents Enter from submitting the search form', () => {
    const { fixture, type, key, control, input } = create();
    type('ali'); vi.advanceTimersByTime(350); request().flush(options); fixture.detectChanges();
    key('ArrowDown'); expect(input.getAttribute('aria-activedescendant')).toBe('test-user-option-0');
    key('ArrowDown'); expect(input.getAttribute('aria-activedescendant')).toBe('test-user-option-1');
    key('ArrowUp'); expect(key('Enter').defaultPrevented).toBe(true);
    expect(control.value).toBe('alice'); expect(control.dirty).toBe(true);
    expect(input.getAttribute('aria-expanded')).toBe('false');
    vi.advanceTimersByTime(350); http.expectNone(r => r.url === '/api/admin/user-suggestions');
  });
  it('handles empty results, failures and retry without blocking manual ID entry', () => {
    const { fixture, type, input } = create();
    type('zzz'); vi.advanceTimersByTime(350); request().flush([]); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No users found');
    type('alic'); vi.advanceTimersByTime(350); request().flush({}, { status: 500, statusText: 'Failure' }); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Unable to load suggestions');
    type('alice'); vi.advanceTimersByTime(350); request().flush(options); fixture.detectChanges();
    (fixture.nativeElement.querySelector('[role=option]') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(input.value).toBe('alice'); expect(input.getAttribute('aria-expanded')).toBe('false');
  });
  it('closes and cancels on Escape, outside click and focus leaving the field', () => {
    const { fixture, type, key, input } = create();
    type('ali'); vi.advanceTimersByTime(350); const first = request();
    key('Escape'); expect(first.cancelled).toBe(true);
    type('alic'); document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    vi.advanceTimersByTime(350); http.expectNone(r => r.url === '/api/admin/user-suggestions');
    type('alice'); input.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body })); fixture.detectChanges();
    vi.advanceTimersByTime(350); http.expectNone(r => r.url === '/api/admin/user-suggestions');
    expect(input.getAttribute('aria-expanded')).toBe('false');
  });
});
