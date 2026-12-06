import React from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';

export default function HeroSection() {
  const portraitImage = useBaseUrl('/img/brand/harry_hero_cutout.png');
  const resumeHref = useBaseUrl('/about');

  return (
    <main id="hero" className="home-hero">
      <div className="home-hero__inner">
        <div className="home-hero__content">
          <p className="home-hero__role">
            <span className="home-hero__role-bar" aria-hidden="true" />
            <span>Technical Project Manager / Scrum Master</span>
          </p>

          <h1 className="home-hero__title">
            Driving Tech Delivery Through Data-Driven &amp; AI Innovation.
          </h1>

          <p className="home-hero__description">
            Empowering engineering teams, optimizing Agile workflows, and
            delivering high-impact IT projects with measurable metrics
          </p>

          <div className="home-hero__actions">
            <a
              href={resumeHref}
              className="home-hero__cta"
            >
              View my Resume
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </a>
          </div>
        </div>

        <div className="home-hero__portrait">
          <div className="home-hero__portrait-backdrop" aria-hidden="true" />
          <img
            src={portraitImage}
            alt="Tan (Harry) Tran, Technical Project Manager and Scrum Master"
            width="511"
            height="760"
          />
        </div>
      </div>
    </main>
  );
}
