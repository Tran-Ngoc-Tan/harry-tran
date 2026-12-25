import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useBaseUrl from '@docusaurus/useBaseUrl';
import { ArrowRight, Check, Mail, Phone, X } from 'react-feather';

const INITIAL_FORM = {
  name: '',
  email: '',
  phone: '',
  message: '',
  website: '',
};

const EMAIL_PATTERN = {
  test(value) {
    if (typeof value !== 'string' || value.length < 3 || value.length > 254) {
      return false;
    }
    if (/\s/.test(value)) return false;
    const atIdx = value.indexOf('@');
    if (atIdx <= 0 || atIdx !== value.lastIndexOf('@')) return false;
    const domain = value.slice(atIdx + 1);
    const dotIdx = domain.lastIndexOf('.');
    return dotIdx > 0 && dotIdx < domain.length - 1;
  },
};

export default function ContactModal({ isOpen, onClose }) {
  const avatarUrl = useBaseUrl('/img/brand/harry_avatar.jpg');
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState('');
  const [errorFallbackEmail, setErrorFallbackEmail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const nameInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    const focusTimer = window.setTimeout(() => {
      if (!submitted) {
        nameInputRef.current?.focus();
      }
    }, 60);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, onClose, submitted]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const handleFieldChange = (field) => (event) => {
    const { value } = event.target;
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: false }));
    }
    if (errorMessage) {
      setErrorMessage('');
      setErrorFallbackEmail(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) {
      return;
    }

    const name = formData.name.trim();
    const email = formData.email.trim();
    const phone = formData.phone.trim();
    const message = formData.message.trim();

    const nextErrors = {};
    const missingLabels = [];

    if (!name || name.length > 120) {
      nextErrors.name = true;
      missingLabels.push('Name');
    }

    if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
      nextErrors.email = true;
      missingLabels.push('valid Email');
    }

    if (phone.length > 40) {
      nextErrors.phone = true;
      missingLabels.push('Phone (40 chars max)');
    }

    if (!message || message.length > 5000) {
      nextErrors.message = true;
      missingLabels.push('Message');
    }

    if (missingLabels.length > 0) {
      setFieldErrors(nextErrors);
      setErrorMessage(`Please provide: ${missingLabels.join(', ')}.`);
      setErrorFallbackEmail(false);
      return;
    }

    setSubmitting(true);
    setErrorMessage('');
    setErrorFallbackEmail(false);

    try {
      const contactApiUrl =
        typeof window !== 'undefined' &&
        window.location.hostname.endsWith('.github.io')
          ? 'https://tranngoctan.io.vn/api/contact'
          : '/api/contact';

      const response = await fetch(contactApiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          email,
          phone,
          message,
          website: formData.website,
        }),
      });

      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (!response.ok || !data?.ok) {
        setErrorMessage(
          data?.error ||
            'Unable to send your message right now. Please try again or email me directly.',
        );
        setErrorFallbackEmail(true);
        return;
      }

      setSubmitted(true);
    } catch {
      setErrorMessage(
        'Network error while sending your message. Please try again or email me directly.',
      );
      setErrorFallbackEmail(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormData(INITIAL_FORM);
    setFieldErrors({});
    setErrorMessage('');
    setErrorFallbackEmail(false);
    setSubmitted(false);
  };

  return createPortal(
    <div
      className="contact-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-heading"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="contact-modal">
        <button
          type="button"
          className="contact-modal__close"
          aria-label="Close contact modal"
          onClick={onClose}
        >
          <X size={18} strokeWidth={2.3} aria-hidden="true" />
        </button>

        {/* Band 1: Avatar Placeholder & Contact Header */}
        <section className="contact-modal__top">
          <div className="contact-modal__header-content">
            <div className="contact-modal__medallion-wrap">
              <div className="contact-modal__medallion">
                <img
                  src={avatarUrl}
                  alt="Tan Ngoc Tran (Harry Tran)"
                  className="contact-modal__avatar"
                />
              </div>
            </div>

            <div className="contact-modal__info">
              <div>
                <div className="contact-modal__kicker">
                  <span className="contact-modal__kicker-bar" aria-hidden="true" />
                  <span>Get In Touch</span>
                </div>
                <h2 id="contact-modal-heading" className="contact-modal__heading">
                  <span className="contact-modal__heading-line">
                    Let&apos;s deliver the best product
                  </span>
                  <span className="contact-modal__heading-line">
                    to your customers together
                  </span>
                </h2>
              </div>

              <ul className="contact-modal__links">
                <li>
                  <a href="mailto:tan.tran1992@outlook.com">
                    <span className="contact-modal__link-icon" aria-hidden="true">
                      <Mail size={16} strokeWidth={2} />
                    </span>
                    <span>tan.tran1992@outlook.com</span>
                  </a>
                </li>
                <li>
                  <a href="tel:+84792162177">
                    <span className="contact-modal__link-icon" aria-hidden="true">
                      <Phone size={16} strokeWidth={2} />
                    </span>
                    <span>+84 792 162 177</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Band 2: Full-Width Brand-Gradient Contact Form */}
        <section className="contact-modal__bottom">
          <div className="contact-modal__ring contact-modal__ring--bl-outer" aria-hidden="true" />
          <div className="contact-modal__ring contact-modal__ring--bl-inner" aria-hidden="true" />
          <div className="contact-modal__ring contact-modal__ring--tr" aria-hidden="true" />

          <div className="contact-modal__form-wrap">
            {submitted ? (
              <div className="contact-modal__success" role="status">
                <div className="contact-modal__success-icon" aria-hidden="true">
                  <Check size={22} strokeWidth={2.5} />
                </div>
                <h3>Thanks for reaching out!</h3>
                <p>
                  Your message has been sent. I&apos;ll get back to you soon.
                </p>
                <button
                  type="button"
                  className="contact-modal__reset"
                  onClick={handleReset}
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form className="contact-modal__form" onSubmit={handleSubmit} noValidate>
                {/* Honeypot field to catch automated bots */}
                <input
                  type="text"
                  name="website"
                  value={formData.website}
                  onChange={handleFieldChange('website')}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="sr-only"
                />

                <div className="contact-modal__field">
                  <label htmlFor="contact-modal-name">
                    Name <span aria-hidden="true">*</span>
                  </label>
                  <input
                    ref={nameInputRef}
                    id="contact-modal-name"
                    name="name"
                    type="text"
                    required
                    maxLength={120}
                    placeholder="Your full name"
                    value={formData.name}
                    onChange={handleFieldChange('name')}
                    className={`contact-modal__input${fieldErrors.name ? ' is-error' : ''}`}
                  />
                </div>

                <div className="contact-modal__row">
                  <div className="contact-modal__field">
                    <label htmlFor="contact-modal-email">
                      Email <span aria-hidden="true">*</span>
                    </label>
                    <input
                      id="contact-modal-email"
                      name="email"
                      type="email"
                      required
                      maxLength={254}
                      placeholder="you@company.com"
                      value={formData.email}
                      onChange={handleFieldChange('email')}
                      className={`contact-modal__input${fieldErrors.email ? ' is-error' : ''}`}
                    />
                  </div>

                  <div className="contact-modal__field">
                    <label htmlFor="contact-modal-phone">Phone</label>
                    <input
                      id="contact-modal-phone"
                      name="phone"
                      type="tel"
                      maxLength={40}
                      placeholder="+84 ..."
                      value={formData.phone}
                      onChange={handleFieldChange('phone')}
                      className={`contact-modal__input${fieldErrors.phone ? ' is-error' : ''}`}
                    />
                  </div>
                </div>

                <div className="contact-modal__field">
                  <label htmlFor="contact-modal-message">
                    Message <span aria-hidden="true">*</span>
                  </label>
                  <textarea
                    id="contact-modal-message"
                    name="message"
                    rows={3}
                    required
                    maxLength={5000}
                    placeholder="Share your timeline, team goals, or project scope..."
                    value={formData.message}
                    onChange={handleFieldChange('message')}
                    className={`contact-modal__input contact-modal__textarea${fieldErrors.message ? ' is-error' : ''}`}
                  />
                </div>

                <div className="contact-modal__actions">
                  <div className="contact-modal__error" role="alert">
                    {errorMessage && (
                      <span>
                        {errorMessage}
                        {errorFallbackEmail && (
                          <>
                            {' '}
                            <a href="mailto:tan.tran1992@outlook.com">
                              tan.tran1992@outlook.com
                            </a>
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="contact-modal__submit"
                  >
                    <span>{submitting ? 'Sending...' : 'Send Message'}</span>
                    <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      </div>
    </div>,
    document.body,
  );
}
