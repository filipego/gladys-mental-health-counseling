"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { useEffect, useRef, useState } from "react";
import type { SubmitHandler } from "react-hook-form";
import Script from "next/script";

import { Button } from "@/app/components/Button";
import { Heading } from "@/app/components/Heading";
import { TextLink } from "@/app/components/TextLink";
import { ChoicePills } from "./ChoicePills";
import { FormAlert } from "./FormAlert";
import { FormField, FormTextarea } from "./FormField";
import { LoadingDots } from "./LoadingDots";
import styles from "./ConsultationForm.module.css";
import {
  consultationSchema,
  type ConsultationFormData,
} from "@/lib/consultation-schema";
import { defaultLocale, type Locale } from "@/lib/i18n";

// Google reCAPTCHA v3 site key (public). Without it the form sends without a spam check.
const recaptchaSiteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;

declare global {
  interface Window {
    grecaptcha?: {
      ready: (callback: () => void) => void;
      execute: (siteKey: string, options: { action: string }) => Promise<string>;
    };
  }
}

/** Asks Google for a fresh, invisible spam-check token. No visitor ever clicks anything. */
function getRecaptchaToken(siteKey: string) {
  return new Promise<string | undefined>((resolve) => {
    const timer = window.setTimeout(() => resolve(undefined), 15_000);
    const done = (token?: string) => {
      window.clearTimeout(timer);
      resolve(token);
    };
    const grecaptcha = window.grecaptcha;
    if (!grecaptcha) return done();
    grecaptcha.ready(() => {
      grecaptcha.execute(siteKey, { action: "consultation" }).then(done, () => done());
    });
  });
}

export type ConsultationFormCopy = {
  aboutHeading?: string;
  sessionHeading?: string;
  beforeSpeakHeading?: string;
  firstNameLabel?: string;
  contactMethodLabel?: string;
  emailLabel?: string;
  phoneLabel?: string;
  supportForLabel?: string;
  meetingLabel?: string;
  languageLabel?: string;
  availabilityLabel?: string;
  availabilityHint?: string;
  messageLabel?: string;
  messageHint?: string;
  consentText?: string;
  submitLabel?: string;
  privacyLabel?: string;
  privacyHref?: string;
  validationSummary?: string;
  deliveryUnavailableMessage?: string;
  successEyebrow?: string;
  successHeading?: string;
  successBody?: string;
  resetLabel?: string;
};

const defaults: Required<ConsultationFormCopy> = {
  aboutHeading: "About you",
  sessionHeading: "The session",
  beforeSpeakHeading: "Before we speak (optional)",
  firstNameLabel: "First name",
  contactMethodLabel: "How would you like me to contact you?",
  emailLabel: "Email address",
  phoneLabel: "Phone number",
  supportForLabel: "Who is the support for?",
  meetingLabel: "How would you prefer to meet?",
  languageLabel: "Preferred language",
  availabilityLabel: "When are you usually available for a call?",
  availabilityHint: "Include your time zone if you're outside New York.",
  messageLabel: "Anything you'd like me to know before we speak?",
  messageHint: "A sentence or two is enough. Please leave out medical records and sensitive personal details.",
  consentText: "I understand that this form is for consultation requests and should not be used for emergencies. Sending it does not establish a therapist-client relationship.",
  submitLabel: "Request my consultation",
  privacyLabel: "Read the privacy notice.",
  privacyHref: "#privacy-note",
  validationSummary: "Please check the highlighted fields.",
  deliveryUnavailableMessage: "Your request couldn't be sent. Your answers are still here. Please try again.",
  successEyebrow: "Request received",
  successHeading: "Your consultation request has been received.",
  successBody: "I'll contact you by your preferred method to arrange a time for our free 15-minute call. Please note that your consultation has not been scheduled yet, and submitting this request does not establish a therapist-client relationship.",
  resetLabel: "Start a new request",
};

// Used where the Spanish Prismic fields are empty, and for labels that only live here
const spanishDefaults: Required<ConsultationFormCopy> = {
  aboutHeading: "Sobre usted",
  sessionHeading: "La sesión",
  beforeSpeakHeading: "Antes de hablar (opcional)",
  firstNameLabel: "Nombre",
  contactMethodLabel: "¿Cómo prefiere que me comunique con usted?",
  emailLabel: "Correo electrónico",
  phoneLabel: "Número de teléfono",
  supportForLabel: "¿Para quién es el apoyo?",
  meetingLabel: "¿Cómo prefiere reunirse?",
  languageLabel: "Idioma preferido",
  availabilityLabel: "¿Cuándo suele estar disponible para una llamada?",
  availabilityHint: "Incluya su zona horaria si está fuera de Nueva York.",
  messageLabel: "¿Hay algo que le gustaría que yo supiera antes de hablar?",
  messageHint: "Una o dos oraciones son suficientes. Por favor, no incluya expedientes médicos ni datos personales delicados.",
  consentText: "Entiendo que este formulario es para solicitar una consulta y no debe usarse en emergencias. Enviarlo no establece una relación entre terapeuta y cliente.",
  submitLabel: "Solicitar mi consulta",
  privacyLabel: "Lea el aviso de privacidad.",
  privacyHref: "#privacy-note",
  validationSummary: "Por favor, revise los campos señalados.",
  deliveryUnavailableMessage: "No se pudo enviar su solicitud. Sus respuestas siguen aquí. Por favor, inténtelo de nuevo.",
  successEyebrow: "Solicitud recibida",
  successHeading: "Su solicitud de consulta ha sido recibida.",
  successBody: "Me comunicaré con usted por el medio que prefiera para acordar un horario para nuestra llamada gratuita de 15 minutos. Tenga en cuenta que su consulta aún no ha sido programada y que enviar esta solicitud no establece una relación entre terapeuta y cliente.",
  resetLabel: "Comenzar una nueva solicitud",
};

const formText = {
  "en-us": {
    optional: "(optional)",
    sending: "Sending your request…",
    recaptchaNote: ["This site is protected by reCAPTCHA and the Google ", "Privacy Policy", " and ", "Terms of Service", " apply."],
    googleHl: "en",
    captchaFailed: "We couldn't complete the security check. Your answers are still here. Please try again.",
    options: {
      email: "Email", phone: "Phone",
      myself: "Myself", teenager: "My child or teen", parent: "Me as a parent", unsure: "I'm not sure yet",
      inPerson: "In person", online: "Online", meetEither: "Either",
      english: "English", spanish: "Spanish", languageEither: "Either",
    },
    // English errors come from the shared schema
    errors: {} as Partial<Record<keyof ConsultationFormData, string>>,
  },
  "es-us": {
    optional: "(opcional)",
    sending: "Enviando su solicitud…",
    recaptchaNote: ["Este sitio está protegido por reCAPTCHA y se aplican la ", "Política de privacidad", " y las ", "Condiciones del servicio", " de Google."],
    googleHl: "es",
    captchaFailed: "No pudimos completar la verificación de seguridad. Sus respuestas siguen aquí. Por favor, inténtelo de nuevo.",
    options: {
      email: "Correo electrónico", phone: "Teléfono",
      myself: "Para mí", teenager: "Mi hijo o hija (niño o adolescente)", parent: "Para mí como madre o padre", unsure: "Aún no lo sé",
      inPerson: "En persona", online: "En línea", meetEither: "Cualquiera",
      english: "Inglés", spanish: "Español", languageEither: "Cualquiera",
    },
    errors: {
      firstName: "Escriba su nombre.",
      contactBy: "Elija correo electrónico o teléfono.",
      email: "Escriba un correo electrónico válido para poder comunicarme con usted.",
      phone: "Escriba un número de teléfono para poder comunicarme con usted.",
      supportFor: "Elija para quién busca apoyo. Puede seleccionar “Aún no lo sé”.",
      understand: "Por favor, confirme que ha leído esta declaración.",
    } as Partial<Record<keyof ConsultationFormData, string>>,
  },
} as const;

export function ConsultationForm({
  copy: incomingCopy,
  lang = defaultLocale,
}: {
  copy?: ConsultationFormCopy;
  lang?: Locale;
}) {
  const copy = { ...(lang === "es-us" ? spanishDefaults : defaults), ...incomingCopy };
  const text = formText[lang];
  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ConsultationFormData>({
    resolver: zodResolver(consultationSchema),
    defaultValues: { contactBy: undefined, supportFor: undefined, understand: false },
    mode: "onSubmit",
  });
  const contactBy = useWatch({ control, name: "contactBy" });
  const supportFor = useWatch({ control, name: "supportFor" });
  const meet = useWatch({ control, name: "meet" });
  const language = useWatch({ control, name: "language" });
  const [status, setStatus] = useState<"idle" | "success" | "error" | "captcha">("idle");
  const successRef = useRef<HTMLDivElement>(null);

  // The message is much shorter than the form, so bring it into view instead of leaving the page scrolled past it
  useEffect(() => {
    const success = successRef.current;
    if (status !== "success" || !success) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    success.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    success.focus({ preventScroll: true });
  }, [status]);

  const resetForm = () => {
    reset({ contactBy: undefined, supportFor: undefined, understand: false });
    setStatus("idle");
  };

  const onSubmit: SubmitHandler<ConsultationFormData> = async (values) => {
    setStatus("idle");
    if (
      process.env.NODE_ENV === "development" &&
      new URLSearchParams(window.location.search).get("consultation-preview") ===
        "success"
    ) {
      setStatus("success");
      return;
    }
    // Google's invisible spam check: runs in the background when the visitor presses send
    let recaptchaToken: string | undefined;
    if (recaptchaSiteKey) {
      recaptchaToken = await getRecaptchaToken(recaptchaSiteKey);
      if (!recaptchaToken) {
        setStatus("captcha");
        return;
      }
    }
    try {
      const response = await fetch("/api/consultation", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...values, lang, recaptchaToken }),
      });
      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as { kind?: string } | null;
        setStatus(result?.kind === "captcha-failed" ? "captcha" : "error");
        return;
      }
      setStatus("success");
    } catch {
      setStatus("error");
    }
  };

  if (status === "success") {
    return (
      <div className={styles.success} ref={successRef} role="status" aria-live="polite" tabIndex={-1}>
        <span className={styles.successMark} aria-hidden="true">✓</span>
        <div className={styles.successCopy}>
          <p className={styles.successEyebrow}>{copy.successEyebrow}</p>
          <Heading as="h2" color="inverse" size="sm">{copy.successHeading}</Heading>
          <p>{copy.successBody}</p>
          <Button className={styles.successAction} type="button" variant="inverse" onClick={resetForm}>
            {copy.resetLabel}
          </Button>
        </div>
      </div>
    );
  }

  const errorCount = Object.keys(errors).length;
  const errorText = (field: keyof ConsultationFormData) =>
    errors[field] ? (text.errors[field] ?? errors[field]?.message) : undefined;
  return (
    <form className={styles.root} noValidate onSubmit={handleSubmit(onSubmit)}>
      <section className={styles.band}>
        {errorCount > 0 ? <FormAlert>{copy.validationSummary}</FormAlert> : null}
        <Heading as="h2" className={styles.title} color="inverse" size="sm">{copy.aboutHeading}</Heading>
        <div className={styles.grid}>
          <FormField id="firstName" label={copy.firstNameLabel} autoComplete="given-name" {...register("firstName")} error={errorText("firstName")} />
          <fieldset>
            <legend className={styles.legend}>{copy.contactMethodLabel}</legend>
            <ChoicePills name="contactBy" value={contactBy} onChange={(value) => setValue("contactBy", value as ConsultationFormData["contactBy"], { shouldValidate: true })} options={[{ value: "email", label: text.options.email }, { value: "phone", label: text.options.phone }]} describedBy={errors.contactBy ? "contactBy-error" : undefined} invalid={Boolean(errors.contactBy)} />
            {errors.contactBy ? <p className={styles.error} id="contactBy-error">{errorText("contactBy")}</p> : null}
          </fieldset>
          <FormField id="email" label={copy.emailLabel} type="email" autoComplete="email" required={contactBy === "email"} {...register("email")} error={errorText("email")} />
          <FormField id="phone" label={copy.phoneLabel} type="tel" autoComplete="tel" required={contactBy === "phone"} {...register("phone")} error={errorText("phone")} />
        </div>
      </section>
      <section className={styles.band}>
        <Heading as="h2" className={styles.title} color="inverse" size="sm">{copy.sessionHeading}</Heading>
        <div className={styles.grid}>
          <fieldset><legend className={styles.legend}>{copy.supportForLabel}</legend><ChoicePills name="supportFor" value={supportFor} onChange={(value) => setValue("supportFor", value as ConsultationFormData["supportFor"], { shouldValidate: true })} options={[{ value: "myself", label: text.options.myself }, { value: "teenager", label: text.options.teenager }, { value: "parent", label: text.options.parent }, { value: "unsure", label: text.options.unsure }]} />{errors.supportFor ? <p className={styles.error}>{errorText("supportFor")}</p> : null}</fieldset>
          <fieldset><legend className={styles.legend}>{copy.meetingLabel} <span className={styles.hint}>{text.optional}</span></legend><ChoicePills name="meet" value={meet} onChange={(value) => setValue("meet", value as ConsultationFormData["meet"])} options={[{ value: "in-person", label: text.options.inPerson }, { value: "online", label: text.options.online }, { value: "either", label: text.options.meetEither }]} /></fieldset>
          <fieldset><legend className={styles.legend}>{copy.languageLabel} <span className={styles.hint}>{text.optional}</span></legend><ChoicePills name="language" value={language} onChange={(value) => setValue("language", value as ConsultationFormData["language"])} options={[{ value: "english", label: text.options.english }, { value: "spanish", label: text.options.spanish }, { value: "either", label: text.options.languageEither }]} /></fieldset>
          <FormField id="availability" label={<>{copy.availabilityLabel} <span className={styles.hint}>{text.optional}</span></>} {...register("availability")} hint={copy.availabilityHint} error={errorText("availability")} />
        </div>
      </section>
      <section className={styles.band}><Heading as="h2" className={styles.title} color="inverse" size="sm">{copy.beforeSpeakHeading}</Heading><div className={styles.grid}><FormTextarea id="message" label={copy.messageLabel} {...register("message")} hint={copy.messageHint} error={errorText("message")} /></div></section>
      <div className={styles.foot}>
        <label className={styles.check}><input type="checkbox" {...register("understand")} /><span>{copy.consentText}</span></label>
        {errors.understand ? <p className={styles.error}>{errorText("understand")}</p> : null}
        {status === "error" ? <FormAlert>{copy.deliveryUnavailableMessage}</FormAlert> : null}
        {status === "captcha" ? <FormAlert>{text.captchaFailed}</FormAlert> : null}
        <div className={styles.actions}><Button className={styles.submit} type="submit" variant="inverse" disabled={isSubmitting}>{isSubmitting ? <>{text.sending} <LoadingDots /></> : copy.submitLabel}</Button><TextLink href={copy.privacyHref} tone="light" className={styles.privacy} {...(copy.privacyHref.startsWith("#") ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{copy.privacyLabel}</TextLink></div>
        {recaptchaSiteKey ? (
          <>
            <Script src={`https://www.google.com/recaptcha/api.js?render=${recaptchaSiteKey}&hl=${text.googleHl}`} strategy="afterInteractive" />
            <p className={styles.recaptchaNote}>
              {text.recaptchaNote[0]}
              <a href={`https://policies.google.com/privacy?hl=${text.googleHl}`} target="_blank" rel="noopener noreferrer">{text.recaptchaNote[1]}</a>
              {text.recaptchaNote[2]}
              <a href={`https://policies.google.com/terms?hl=${text.googleHl}`} target="_blank" rel="noopener noreferrer">{text.recaptchaNote[3]}</a>
              {text.recaptchaNote[4]}
            </p>
          </>
        ) : null}
      </div>
    </form>
  );
}
