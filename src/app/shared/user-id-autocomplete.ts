import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { catchError, EMPTY, finalize, map, merge, of, Subject, switchMap, timer } from 'rxjs';
import { AdminService } from '../core/admin.service';
import { UserSuggestion } from './models/admin';

@Component({
  selector: 'app-user-id-autocomplete',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './user-id-autocomplete.html',
  styleUrl: './user-id-autocomplete.css',
})
export class UserIdAutocomplete implements OnInit {
  readonly control = input.required<FormControl<string>>();
  readonly inputId = input.required<string>();
  readonly options = signal<UserSuggestion[]>([]);
  readonly open = signal(false);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly active = signal(-1);
  private readonly api = inject(AdminService);
  private readonly element = inject(ElementRef<HTMLElement>);
  private readonly destroy = inject(DestroyRef);
  private readonly searches = new Subject<string | null>();
  private focused = false;

  ngOnInit(): void {
    merge(this.control().valueChanges.pipe(map(() => null)), this.searches).pipe(
      // Switch immediately, including below three characters, so stale requests cannot win.
      switchMap(value => {
        this.options.set([]); this.active.set(-1); this.failed.set(false); this.loading.set(false);
        const term = value?.trim() ?? '';
        if (!this.focused || term.length < 3) { this.open.set(false); return EMPTY; }
        this.open.set(true); this.loading.set(true);
        return timer(350).pipe(
          switchMap(() => this.api.suggestions(term)),
          catchError(() => { this.failed.set(true); return of<UserSuggestion[]>([]); }),
          finalize(() => this.loading.set(false)),
        );
      }),
      takeUntilDestroyed(this.destroy),
    ).subscribe(options => this.options.set(options));
  }

  search(value: string): void {
    this.focused = true;
    this.searches.next(value);
  }

  focus(): void {
    this.focused = true;
    this.searches.next(this.control().value);
  }

  close(): void {
    this.open.set(false);
    this.searches.next(null);
  }

  select(option: UserSuggestion): void {
    this.control().setValue(option.username, { emitEvent: false });
    this.control().markAsDirty();
    this.close();
  }

  keydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.open()) {
      event.preventDefault(); event.stopPropagation(); this.close();
    } else if (event.key === 'Enter' && this.open() && this.active() >= 0) {
      event.preventDefault(); event.stopPropagation(); this.select(this.options()[this.active()]);
    } else if (event.key === 'Enter' && this.open()) {
      this.close();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.open()) { this.searches.next(this.control().value); return; }
      const count = this.options().length;
      if (count) {
        const next = this.active() < 0 ? (event.key === 'ArrowDown' ? 0 : count - 1)
          : (this.active() + (event.key === 'ArrowDown' ? 1 : -1) + count) % count;
        this.active.set(next);
        this.element.nativeElement.querySelector(`#${this.inputId()}-option-${next}`)?.scrollIntoView?.({ block: 'nearest' });
      }
    }
  }

  @HostListener('focusout', ['$event'])
  focusout(event: FocusEvent): void {
    if (!this.element.nativeElement.contains(event.relatedTarget as Node | null)) {
      this.focused = false; this.control().markAsTouched(); this.close();
    }
  }

  @HostListener('document:pointerdown', ['$event'])
  outside(event: PointerEvent): void {
    if (!this.element.nativeElement.contains(event.target as Node | null)) this.close();
  }
}
