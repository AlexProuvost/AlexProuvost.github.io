import { gsap, ScrollTrigger } from '@/motion/gsap';
import { scrollToTarget } from '@/motion/loop';

/**
 * Formulaire de contact (components/sections/contact/ContactForm.tsx) : nom, email, projet.
 *  - Validation en direct : la coche apparaît dès qu'un champ est bon ; une erreur ne s'affiche qu'en quittant
 *    le champ (ou à l'envoi), puis disparaît dès qu'elle est corrigée.
 *  - Brouillon : ce qui est tapé est gardé dans le navigateur (localStorage) et retrouvé au retour.
 *  - Envoi en arrière-plan : Formspree, puis FormSubmit s'il échoue. Réussi : le formulaire s'efface et
 *    « Merci {prénom}. » s'étire en grand. Raté partout : erreur avec « Réessayer ».
 *  - Bouton « Copier » de l'email (en-tête de la section).
 * Boutons des offres ([data-quote="i"]) : remplissent le type de projet (champ caché, repris dans l'objet de l'email
 * et le récapitulatif) puis défilent jusqu'au formulaire. `data-message` : le début du message, d'après ce que le
 * visiteur a fait dans la démo. Il ne remplace jamais un texte qu'il a écrit lui-même.
 */

type Copy = {
  errors: Record<string, string>;
  counter: string;
  draftSaved: string;
  draftRestored: string;
  subject: string;
  successTitle: string;
  successText: string;
  typeLabel: string;
  types: string[];
};

type FieldName = 'name' | 'email' | 'message';
type Control = HTMLInputElement | HTMLTextAreaElement;

const DRAFT_KEY = 'alex-contact-draft-v2';
const DRAFT_MAX_AGE = 30 * 24 * 3600 * 1000;
const TEXT_FIELDS: FieldName[] = ['name', 'email', 'message'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/;

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const fill = (tpl: string, vars: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

/** Un envoi. Échoue si le service refuse, tombe ou tarde trop. */
const post = async (url: string, payload: Record<string, string>) => {
  const relay = url.includes('formsubmit.co');
  // Les autres réglages en « _ » ne parlent qu'à FormSubmit : ailleurs ils finiraient dans l'email
  const body = relay
    ? payload
    : Object.fromEntries(Object.entries(payload).filter(([k]) => k === '_subject' || !k.startsWith('_')));
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
    // FormSubmit met parfois 20 s à répondre : couper trop tôt afficherait un échec alors que le message est parti
    signal: AbortSignal.timeout?.(relay ? 60000 : 15000),
  });
  if (!res.ok) throw new Error(String(res.status));
  const json = (await res.json().catch(() => ({}))) as { success?: string | boolean };
  if (String(json.success) === 'false') throw new Error('refused');
};

const storage = {
  get(): Record<string, string> | null {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      const d = JSON.parse(raw) as Record<string, string> & { t?: number };
      if (!d.t || Date.now() - Number(d.t) > DRAFT_MAX_AGE) return null;
      return d;
    } catch {
      return null;
    }
  },
  set(d: Record<string, unknown>) {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch {
      /* navigation privée : tant pis */
    }
  },
  clear() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* rien */
    }
  },
};

const scrollToEl = (el: Element, offset: number, duration: number, done?: () => void) =>
  scrollToTarget(window.scrollY + el.getBoundingClientRect().top - offset, duration, done);

export function initContactForm(): () => void {
  const form = document.querySelector<HTMLFormElement>('[data-contact-form]');
  const card = form?.closest<HTMLElement>('[data-contact-card]');
  if (!form || !card) return () => {};

  const copy = JSON.parse(form.dataset.copy ?? '{}') as Copy;
  const endpoints = JSON.parse(form.dataset.endpoints ?? '[]') as string[];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const msgMin = Number(form.querySelector('textarea')?.minLength) || 20;
  const msgMax = Number(form.querySelector('textarea')?.maxLength) || 2000;

  const summary = form.querySelector<HTMLElement>('[data-summary]');
  const failure = form.querySelector<HTMLElement>('[data-form-error]');
  const counter = form.querySelector<HTMLElement>('[data-counter]');
  const draftNote = form.querySelector<HTMLElement>('[data-draft]');
  const draftText = form.querySelector<HTMLElement>('[data-draft-text]');
  const subject = form.querySelector<HTMLInputElement>('[data-subject]');
  const typeInput = form.querySelector<HTMLInputElement>('[data-type]');
  const success = card.querySelector<HTMLElement>('[data-form-success]');

  // La validation maison remplace les bulles du navigateur (elles restent actives sans JS)
  form.noValidate = true;

  const control = (name: FieldName) => form.elements.namedItem(name) as Control | null;
  const wrap = (el: Element) => el.closest<HTMLElement>('[data-field]');
  let submitted = false;

  /* ── Validation ── */
  const errorFor = (name: FieldName): string => {
    const v = control(name)?.value.trim() ?? '';
    switch (name) {
      case 'name':
        return v.length >= 2 ? '' : copy.errors.name;
      case 'email':
        if (!v) return copy.errors.email;
        return EMAIL_RE.test(v) ? '' : copy.errors.emailFormat;
      case 'message':
        if (!v) return copy.errors.message;
        return v.length >= msgMin ? '' : fill(copy.errors.messageShort, { min: String(msgMin) });
    }
  };

  const setState = (name: FieldName, state: 'idle' | 'valid' | 'invalid', msg = '') => {
    const el = control(name);
    const box = el && wrap(el);
    if (!el || !box) return;
    box.dataset.state = state;
    el.setAttribute('aria-invalid', String(state === 'invalid'));
    const err = box.querySelector<HTMLElement>('[data-error]');
    // En sortie d'erreur, le texte reste le temps que la ligne se replie
    if (err && state === 'invalid') err.innerHTML = `<span>${escapeHtml(msg)}</span>`;
  };

  /** live : en tapant (on récompense tout de suite, on ne gronde qu'après avoir quitté le champ) */
  const check = (name: FieldName, mode: 'live' | 'blur' | 'force') => {
    const el = control(name);
    if (!el) return true;
    const msg = errorFor(name);
    const filled = el.value.trim() !== '';
    const wasInvalid = wrap(el)?.dataset.state === 'invalid';
    if (!msg) setState(name, filled ? 'valid' : 'idle');
    else if (mode === 'force' || wasInvalid || (mode === 'blur' && filled) || (mode === 'live' && submitted))
      setState(name, 'invalid', msg);
    else setState(name, 'idle');
    if (summary && !summary.hidden && form.querySelectorAll('[data-state="invalid"]').length === 0)
      summary.hidden = true;
    return !msg;
  };

  /* ── Message : compteur et hauteur automatique ── */
  const message = control('message') as HTMLTextAreaElement | null;
  const updateMessage = () => {
    if (!message) return;
    const n = message.value.trim().length;
    if (counter) {
      counter.textContent = fill(copy.counter, { n: String(message.value.length), max: String(msgMax) });
      counter.toggleAttribute('data-ok', n >= msgMin);
    }
    message.style.height = 'auto';
    message.style.height = `${message.scrollHeight + 1}px`;
  };

  /* ── Brouillon ── */
  let saveTimer = 0;
  let noteTimer = 0;
  const showDraft = (text: string, persist = false) => {
    if (!draftNote || !draftText) return;
    draftText.textContent = text;
    draftNote.setAttribute('data-show', '');
    window.clearTimeout(noteTimer);
    if (!persist) noteTimer = window.setTimeout(() => draftNote.removeAttribute('data-show'), 2600);
  };
  const readValues = () => {
    const d: Record<string, string> = {};
    TEXT_FIELDS.forEach((n) => (d[n] = control(n)?.value ?? ''));
    d.type = typeInput?.value ?? '';
    return d;
  };
  const saveDraft = () => {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      const d = readValues();
      if (!TEXT_FIELDS.some((n) => d[n].trim())) {
        storage.clear();
        return;
      }
      storage.set({ ...d, t: Date.now() });
      showDraft(copy.draftSaved);
    }, 500);
  };
  const resetStates = () => {
    TEXT_FIELDS.forEach((n) => setState(n, 'idle'));
    submitted = false;
    if (summary) summary.hidden = true;
    if (failure) failure.hidden = true;
  };
  const clearDraft = () => {
    storage.clear();
    form.reset();
    resetStates();
    updateMessage();
    draftNote?.removeAttribute('data-show');
  };
  const restoreDraft = () => {
    const d = storage.get();
    if (!d) return;
    TEXT_FIELDS.forEach((n) => {
      const el = control(n);
      if (el && typeof d[n] === 'string') el.value = d[n];
    });
    if (typeInput && copy.types.includes(d.type)) typeInput.value = d.type;
    // Seules les coches s'affichent au retour, pas les erreurs
    TEXT_FIELDS.forEach((n) => {
      if (control(n)?.value.trim() && !errorFor(n)) setState(n, 'valid');
    });
    showDraft(copy.draftRestored, true);
  };

  /* ── Écrans ── */
  const animateHeight = (swap: () => void) => {
    const h0 = card.offsetHeight;
    swap();
    const h1 = card.offsetHeight;
    if (reduced) {
      ScrollTrigger.refresh();
      return;
    }
    gsap.fromTo(
      card,
      { height: h0 },
      {
        height: h1,
        duration: 0.9,
        ease: 'expo.inOut',
        clearProps: 'height',
        onComplete: () => ScrollTrigger.refresh(),
      },
    );
  };

  const scrollToCard = () => {
    const top = card.getBoundingClientRect().top;
    if (top > 80 && top < window.innerHeight * 0.4) return;
    scrollToEl(card, 140, 1.2);
  };

  const showSuccess = (d: Record<string, string>) => {
    if (!success) return;
    const first = d.name.trim().split(/\s+/)[0] ?? '';
    const title = success.querySelector<HTMLElement>('[data-success-title]');
    const text = success.querySelector<HTMLElement>('[data-success-text]');
    const recap = success.querySelector<HTMLElement>('[data-recap]');
    if (title) title.textContent = fill(copy.successTitle, { name: first });
    if (text)
      text.innerHTML = escapeHtml(fill(copy.successText, { email: '\u0000' })).replace(
        '\u0000',
        `<strong>${escapeHtml(d.email.trim())}</strong>`,
      );
    // Récapitulatif : seulement s'il y a quelque chose à rappeler (le type de projet choisi depuis une offre)
    if (recap) {
      recap.innerHTML = d.type ? `<dt>${escapeHtml(copy.typeLabel)}</dt><dd>${escapeHtml(d.type)}</dd>` : '';
      if (recap.parentElement) recap.parentElement.hidden = !d.type;
    }

    const swap = () => {
      form.hidden = true;
      success.hidden = false;
      // Le formulaire est vidé une fois remplacé
      form.reset();
      resetStates();
      updateMessage();
    };
    const reveal = () => {
      success.focus({ preventScroll: true });
      if (reduced) return;
      gsap
        .timeline()
        .from(title, { fontStretch: '62%', duration: 1.3, ease: 'expo.out' }, 0)
        .from(
          success.querySelectorAll('[data-success-item]:not([hidden])'),
          { y: 30, autoAlpha: 0, duration: 1, stagger: 0.08, ease: 'expo.out', clearProps: 'all' },
          0.2,
        );
    };

    if (reduced) {
      animateHeight(swap);
      reveal();
      scrollToCard();
      return;
    }

    const tl = gsap.timeline();
    tl.to(form.querySelectorAll('[data-form-in]'), {
      autoAlpha: 0,
      duration: 0.3,
      stagger: 0.05,
      ease: 'power1.in',
    }).add(() => {
      gsap.set(form.querySelectorAll('[data-form-in]'), { clearProps: 'transform,opacity,visibility' });
      animateHeight(swap);
      reveal();
      scrollToCard();
    });
  };

  const showForm = () => {
    if (!success) return;
    animateHeight(() => {
      success.hidden = true;
      form.hidden = false;
      form.removeAttribute('data-state');
    });
    if (!reduced)
      gsap.from(form.querySelectorAll('[data-form-in]'), {
        y: 30,
        autoAlpha: 0,
        duration: 0.9,
        stagger: 0.05,
        delay: 0.2,
        ease: 'expo.out',
        clearProps: 'all',
      });
    scrollToCard();
    window.setTimeout(() => control('name')?.focus({ preventScroll: true }), reduced ? 0 : 700);
  };

  /* ── Envoi ── */
  const onSubmit = async (e: SubmitEvent) => {
    e.preventDefault();
    if (form.dataset.state === 'sending') return;
    const trap = form.querySelector<HTMLInputElement>('[data-honey]');
    if (trap?.value) return; // robot

    submitted = true;
    const invalid = TEXT_FIELDS.filter((n) => !check(n, 'force'));
    if (invalid.length) {
      if (summary) summary.hidden = false;
      invalid.forEach((n) => {
        const el = control(n);
        const box = el && wrap(el);
        if (!box) return;
        box.removeAttribute('data-shake');
        void box.offsetWidth;
        box.setAttribute('data-shake', '');
      });
      const first = control(invalid[0]);
      if (first) scrollToEl(first, 180, 0.9, () => first.focus({ preventScroll: true }));
      return;
    }

    const d = readValues();
    // Objet : « Nouveau projet · type · nom », sans le type s'il n'a pas été choisi
    if (subject)
      subject.value = fill(copy.subject, { type: d.type, name: d.name.trim() })
        .replace(/ · +· /, ' · ')
        .trim();

    const payload: Record<string, string> = {};
    new FormData(form).forEach((v, k) => {
      if (typeof v === 'string' && k !== trap?.name) payload[k] = v.trim();
    });
    if (!payload.type) delete payload.type;

    form.dataset.state = 'sending';
    if (failure) failure.hidden = true;
    try {
      // Le premier service qui accepte suffit ; si tous échouent, la dernière erreur remonte
      await endpoints.reduce(
        (tried, url) => tried.catch(() => post(url, payload)),
        Promise.reject<void>(new Error('no endpoint')),
      );
      form.dataset.state = 'success';
      window.clearTimeout(saveTimer);
      storage.clear();
      draftNote?.removeAttribute('data-show');
      showSuccess(d);
    } catch {
      form.dataset.state = 'error';
      if (failure) {
        failure.hidden = false;
        if (!reduced) gsap.from(failure, { autoAlpha: 0, y: 10, duration: 0.6, ease: 'expo.out', clearProps: 'all' });
      }
    } finally {
      ScrollTrigger.refresh();
    }
  };

  /* ── Écoutes ── */
  const onInput = (e: Event) => {
    const name = (e.target as HTMLElement).getAttribute('name') as FieldName | null;
    if (name && TEXT_FIELDS.includes(name)) check(name, 'live');
    if (name === 'message') updateMessage();
    saveDraft();
  };
  const onBlur = (e: FocusEvent) => {
    const name = (e.target as HTMLElement).getAttribute?.('name') as FieldName | null;
    if (!name || !TEXT_FIELDS.includes(name)) return;
    check(name, 'blur');
  };
  const onAnimEnd = (e: AnimationEvent) => {
    (e.target as HTMLElement).closest('[data-field]')?.removeAttribute('data-shake');
  };
  const onClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-draft-clear]')) {
      clearDraft();
      control('name')?.focus();
    } else if (target.closest('[data-form-again]')) showForm();
  };

  // Offres → formulaire, type de projet et début du message remplis
  let suggested = '';
  const onQuote = (e: Event) => {
    const link = (e.target as HTMLElement).closest<HTMLElement>('[data-quote]');
    if (!link) return;
    e.preventDefault();
    if (form.hidden) showForm();
    const type = copy.types[Number(link.dataset.quote)];
    if (typeInput && type) typeInput.value = type;
    const text = link.dataset.message;
    if (message && text && (!message.value.trim() || message.value === suggested)) {
      message.value = suggested = text;
      check('message', 'live');
      updateMessage();
    }
    saveDraft();
    scrollToEl(form, 140, 1.6, () => control('name')?.focus({ preventScroll: true }));
  };

  /* ── Copier l'email ── */
  const copyBtn = document.querySelector<HTMLButtonElement>('[data-copy-email]');
  const copyLabel = copyBtn?.querySelector<HTMLElement>('[data-copy-label]');
  const copyIdle = copyLabel?.textContent ?? '';
  let copyTimer = 0;
  const onCopy = async () => {
    if (!copyBtn || !copyLabel) return;
    const email = copyBtn.dataset.copyEmail ?? '';
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      // Ancienne méthode : un champ temporaire sélectionné
      const ta = document.createElement('textarea');
      ta.value = email;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        /* rien */
      }
      ta.remove();
    }
    copyLabel.textContent = copyBtn.dataset.copied ?? '✓';
    copyBtn.setAttribute('data-done', '');
    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      copyLabel.textContent = copyIdle;
      copyBtn.removeAttribute('data-done');
    }, 1800);
  };
  copyBtn?.addEventListener('click', onCopy);

  restoreDraft();
  updateMessage();

  form.addEventListener('submit', onSubmit);
  form.addEventListener('input', onInput);
  form.addEventListener('focusout', onBlur);
  form.addEventListener('animationend', onAnimEnd);
  card.addEventListener('click', onClick);
  document.addEventListener('click', onQuote);
  return () => {
    copyBtn?.removeEventListener('click', onCopy);
    window.clearTimeout(copyTimer);
    window.clearTimeout(saveTimer);
    window.clearTimeout(noteTimer);
    form.removeEventListener('submit', onSubmit);
    form.removeEventListener('input', onInput);
    form.removeEventListener('focusout', onBlur);
    form.removeEventListener('animationend', onAnimEnd);
    card.removeEventListener('click', onClick);
    document.removeEventListener('click', onQuote);
  };
}
