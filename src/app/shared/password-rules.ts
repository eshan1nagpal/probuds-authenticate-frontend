import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-password-rules',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="password-rules" [id]="rulesId()">
      <span class="rules-title">Your new password needs</span>
      <ul>
        @for (rule of rules; track rule.label) {
          <li [class.rule-met]="rule.matches(password())">
            <i class="bi" [class.bi-check-circle-fill]="rule.matches(password())"
              [class.bi-circle]="!rule.matches(password())" aria-hidden="true"></i>
            <span class="visually-hidden">{{ rule.matches(password()) ? 'Met: ' : 'Required: ' }}</span>{{ rule.label }}
          </li>
        }
      </ul>
      <p>Your new password must be different from your last five passwords.</p>
    </div>
  `,
})
export class PasswordRules {
  readonly password = input.required<string>();
  readonly rulesId = input('password-rules');
  readonly rules = [
    { label: 'At least 8 characters', matches: (value: string) => [...value].length >= 8 },
    { label: 'One uppercase letter (A–Z)', matches: (value: string) => /[A-Z]/.test(value) },
    { label: 'One lowercase letter (a–z)', matches: (value: string) => /[a-z]/.test(value) },
    { label: 'One number (0–9)', matches: (value: string) => /[0-9]/.test(value) },
    { label: 'One special character: ! @ # $ % ^ &', matches: (value: string) => /[!@#$%^&]/.test(value) },
  ];
}
