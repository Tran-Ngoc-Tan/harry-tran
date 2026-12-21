import React from 'react';
import Layout from '@theme/Layout';
import useBaseUrl from '@docusaurus/useBaseUrl';
import Header from './Header';

export default function ResumeLayout({ children }) {
  return (
    <Layout
      title="Resume | Tan Ngoc Tran"
      description="Technical project management experience, achievements, and education for Tan Ngoc Tran."
      wrapperClassName="homepage resume-page flex min-h-screen flex-col bg-slate-950 font-sans"
      noFooter
    >
      <Header showThemeToggle showResumeLink={false} />
      <main className="resume-main">
        <article className="resume-document">{children}</article>
      </main>
      <footer className="resume-footer">
        <span>© Tan Ngoc Tran</span>
        <a href="mailto:tan.tran1992@outlook.com">Let's connect</a>
      </footer>
    </Layout>
  );
}

export function ResumeAvatar() {
  const imageUrl = useBaseUrl('/img/brand/harry_avatar.jpg');
  return <img src={imageUrl} alt="Tan Ngoc Tran (Harry Tran)" />;
}

export function ResumeWatermark({ image, className = '' }) {
  const imageUrl = useBaseUrl(image);
  const classes = className
    ? `resume-company-watermark ${className}`
    : 'resume-company-watermark';
  return <img className={classes} src={imageUrl} alt="" aria-hidden="true" />;
}

export function ResumeDownloadButton() {
  const cvUrl = useBaseUrl('/cv/Tan-Ngoc-Tran-CV-Dec-2026.pdf?v=20261221');
  return (
    <a
      className="resume-download-button"
      href={cvUrl}
      download="Tan-Ngoc-Tran-CV-Dec-2026.pdf"
    >
      <span>Download my CV</span>
      <span aria-hidden="true">↓</span>
    </a>
  );
}
