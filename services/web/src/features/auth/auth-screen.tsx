import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { readFailure } from '@/app/failure.ts'
import type { Failure } from '@/app/failure.ts'
import { useAppDispatch, useFailureText } from '@/app/hooks.ts'
import type { ErrorCode } from '@/app/i18n/index.ts'
import { screensReset } from '@/app/screens.ts'
import { signedIn } from '@/app/session-slice.ts'
import { FieldError, FormError } from '@/shared/ui/field-error.tsx'
import { ChartIcon, ChevronRightIcon, EyeIcon, EyeOffIcon, KeyIcon, LockIcon, MailIcon, PenIcon, UserIcon } from '@/shared/ui/icons.tsx'
import { useLoginMutation, useRegisterMutation } from './auth-api.ts'
import { checkLogin, checkRegister, registerFieldOf } from './auth-rules.ts'
import type { FieldErrors, LoginFields, RegisterFormFields } from './auth-rules.ts'
import './auth.css'

type Mode = 'login' | 'register'

/** The modes are tabs, not buttons, so each form has exactly one button named after what it does. */
export function AuthScreen({ initialMode = 'login' }: { initialMode?: Mode }) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<Mode>(initialMode)
  const titleId = useId()
  const loginTab = useId()
  const registerTab = useId()
  const panel = useId()

  return (
    <section className="card auth" aria-labelledby={titleId}>
      <AuthPitch />
      <div className="auth-main">
        <div className="auth-head">
          <h1 id={titleId}>{mode === 'login' ? t('auth.title') : t('auth.titleSignUp')}</h1>
          <p className="muted auth-welcome">{mode === 'login' ? t('auth.welcomeSignIn') : t('auth.welcomeRegister')}</p>
        </div>
        <div className="tabs" role="tablist" aria-label={t('auth.modes')}>
          <button id={loginTab} type="button" role="tab" aria-selected={mode === 'login'} aria-controls={panel} onClick={() => setMode('login')}>
            {t('auth.signIn')}
          </button>
          <button id={registerTab} type="button" role="tab" aria-selected={mode === 'register'} aria-controls={panel} onClick={() => setMode('register')}>
            {t('auth.register')}
          </button>
        </div>
        <div id={panel} role="tabpanel" aria-labelledby={mode === 'login' ? loginTab : registerTab}>
          {mode === 'login' ? <LoginForm /> : <RegisterForm />}
        </div>
        <p className="muted auth-note">{t('auth.pitchNote')}</p>
      </div>
    </section>
  )
}

function AuthPitch() {
  const { t } = useTranslation()
  const benefits = [
    { icon: <PenIcon />, title: t('auth.benefitWriteTitle'), text: t('auth.benefitWriteText') },
    { icon: <KeyIcon size={18} />, title: t('auth.benefitShareTitle'), text: t('auth.benefitShareText') },
    { icon: <ChartIcon />, title: t('auth.benefitResultsTitle'), text: t('auth.benefitResultsText') },
  ]
  return (
    <div className="auth-pitch">
      <p className="auth-brand">
        <span className="auth-mark" aria-hidden="true">
          Q
        </span>
        {t('app.name')}
      </p>
      <div className="auth-pitch-text">
        <p className="auth-pitch-title">{t('auth.pitchTitle')}</p>
        <p className="auth-pitch-lead">{t('auth.pitchText')}</p>
      </div>
      <ul className="auth-benefits" aria-label={t('auth.benefits')}>
        {benefits.map((benefit) => (
          <li key={benefit.title} className="auth-benefit">
            <span className="auth-benefit-icon" aria-hidden="true">
              {benefit.icon}
            </span>
            <span className="auth-benefit-title">{benefit.title}</span>
            <span className="auth-benefit-text">{benefit.text}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

type FieldProps = {
  label: string
  type: 'email' | 'password' | 'text'
  value: string
  onChange: (value: string) => void
  error: ErrorCode | string | null | undefined
  autoComplete: string
  hint?: string
  placeholder?: string
}

const FIELD_ICONS = {
  email: <MailIcon />,
  password: <LockIcon size={18} />,
  text: <UserIcon />,
} as const

function Field({ label, type, value, onChange, error, autoComplete, hint, placeholder }: FieldProps) {
  const { t } = useTranslation()
  const id = useId()
  const errorText = useFailureText()
  const [shown, setShown] = useState(false)
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint === undefined ? null : hintId, error ? errorId : null].filter(Boolean).join(' ')
  const isPassword = type === 'password'
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={isPassword ? 'input-adorned with-action' : 'input-adorned'}>
        <span className="input-icon" aria-hidden="true">
          {FIELD_ICONS[type]}
        </span>
        <input
          id={id}
          type={isPassword && shown ? 'text' : type}
          value={value}
          autoComplete={autoComplete}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy === '' ? undefined : describedBy}
          onChange={(event) => onChange(event.target.value)}
        />
        {isPassword && (
          // Named by its words, not an aria-label: a label would make it a second match for "Password".
          <button type="button" className="icon-button ghost-icon input-action" aria-controls={id} aria-pressed={shown} onClick={() => setShown(!shown)}>
            {shown ? <EyeOffIcon /> : <EyeIcon />}
            <span className="visually-hidden">{t('auth.showPassword')}</span>
          </button>
        )}
      </div>
      {hint !== undefined && (
        <p className="hint" id={hintId}>
          {hint}
        </p>
      )}
      {error ? <FieldError id={errorId}>{errorText(error)}</FieldError> : null}
    </div>
  )
}

function LoginForm() {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const errorText = useFailureText()
  const [login, { isLoading }] = useLoginMutation()
  const [fields, setFields] = useState<LoginFields>({ email: '', password: '' })
  const [errors, setErrors] = useState<FieldErrors<LoginFields>>({})
  const [failure, setFailure] = useState<Failure | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found = checkLogin(fields)
    setErrors(found)
    setFailure(null)
    if (Object.keys(found).length > 0) return
    try {
      // The screen behind the form (the one asked for) shows once signed in.
      dispatch(signedIn(await login(fields).unwrap()))
    } catch (error) {
      setFailure(readFailure(error))
    }
  }

  return (
    <form className="form" noValidate onSubmit={(event) => void submit(event)}>
      <Field label={t('auth.email')} type="email" autoComplete="email" placeholder={t('auth.emailPlaceholder')} value={fields.email} error={errors.email} onChange={(email) => setFields({ ...fields, email })} />
      <Field
        label={t('auth.password')}
        type="password"
        autoComplete="current-password"
        placeholder={t('auth.passwordPlaceholder')}
        value={fields.password}
        error={errors.password}
        onChange={(password) => setFields({ ...fields, password })}
      />
      {failure !== null && <FormError>{errorText(failure)}</FormError>}
      <button className="button primary auth-submit" type="submit" disabled={isLoading}>
        {t('auth.signIn')}
        <ChevronRightIcon />
      </button>
    </form>
  )
}

function RegisterForm() {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const errorText = useFailureText()
  const [register, { isLoading }] = useRegisterMutation()
  const [fields, setFields] = useState<RegisterFormFields>({ displayName: '', email: '', password: '', confirmPassword: '' })
  const [errors, setErrors] = useState<FieldErrors<RegisterFormFields>>({})
  const [failure, setFailure] = useState<Failure | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found = checkRegister(fields)
    setErrors(found)
    setFailure(null)
    if (Object.keys(found).length > 0) return
    try {
      const { displayName, email, password } = fields
      const session = await register({ displayName, email, password }).unwrap()
      dispatch(signedIn(session))
      // AC-1.1.3
      dispatch(screensReset([{ name: 'home' }, { name: 'my-quizzes' }]))
    } catch (error) {
      const read = readFailure(error)
      const field = registerFieldOf(read.code)
      if (field !== null && read.code !== null) setErrors({ [field]: read.code as ErrorCode })
      else setFailure(read)
    }
  }

  return (
    <form className="form" noValidate onSubmit={(event) => void submit(event)}>
      <Field
        label={t('auth.displayName')}
        type="text"
        autoComplete="nickname"
        placeholder={t('auth.displayNamePlaceholder')}
        value={fields.displayName}
        error={errors.displayName}
        onChange={(displayName) => setFields({ ...fields, displayName })}
      />
      <Field label={t('auth.email')} type="email" autoComplete="email" placeholder={t('auth.emailPlaceholder')} value={fields.email} error={errors.email} onChange={(email) => setFields({ ...fields, email })} />
      <Field
        label={t('auth.password')}
        type="password"
        autoComplete="new-password"
        placeholder={t('auth.newPasswordPlaceholder')}
        hint={t('auth.passwordHint')}
        value={fields.password}
        error={errors.password}
        onChange={(password) => setFields({ ...fields, password })}
      />
      <Field
        label={t('auth.confirmPassword')}
        type="password"
        autoComplete="new-password"
        placeholder={t('auth.confirmPasswordPlaceholder')}
        value={fields.confirmPassword}
        error={errors.confirmPassword}
        onChange={(confirmPassword) => setFields({ ...fields, confirmPassword })}
      />
      {failure !== null && <FormError>{errorText(failure)}</FormError>}
      <button className="button primary auth-submit" type="submit" disabled={isLoading}>
        {t('auth.register')}
        <ChevronRightIcon />
      </button>
    </form>
  )
}
