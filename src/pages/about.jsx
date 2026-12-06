import React from 'react';
import ResumeLayout, { ResumeAvatar, ResumeDownloadButton, ResumeWatermark } from '../components/homepage/ResumeLayout';
import { Award, Briefcase, Code, GitHub, Linkedin, Mail, MapPin, Phone, Target } from 'react-feather';

export default function AboutPage() {
  return (
<ResumeLayout>

<div className="resume-page-content">
  <section className="resume-hero-grid" aria-labelledby="resume-title">
    <aside className="resume-profile-card" aria-label="Contact information">
      <div className="resume-avatar-frame"><ResumeAvatar /></div>
      <p className="resume-profile-name">Tan Ngoc Tran <span>(Harry Tran)</span></p>
      <p className="resume-profile-role">Software Development Project Manager / Scrum Master</p>
      <p className="resume-profile-location"><MapPin aria-hidden="true" /> District 2, Ho Chi Minh City, Vietnam</p>

      <div className="resume-profile-links" aria-label="Contact and social profiles">
        <a href="mailto:tan.tran1992@outlook.com" aria-label="Email Tan Ngoc Tran">
          <Mail aria-hidden="true" /><span>{'tan.tran1992@outlook.com'}</span>
        </a>
        <a href="tel:+84792162177" aria-label="Call Tan Ngoc Tran">
          <Phone aria-hidden="true" /><span>+84 792 162 177</span>
        </a>
        <span className="resume-social-unavailable" title="LinkedIn profile URL has not been provided">
          <Linkedin aria-hidden="true" /><span>LinkedIn</span>
        </span>
        <a href="https://github.com/rokkiz" target="_blank" rel="noreferrer" aria-label="GitHub profile for rokkiz">
          <GitHub aria-hidden="true" /><span>GitHub</span>
        </a>
      </div>

      <ResumeDownloadButton />
    </aside>

    <div className="resume-intro">
      <p className="resume-kicker">About / Resume</p>
      <h1 id="resume-title">Hello There! <span aria-hidden="true">👋</span><br />I'm Tan (Harry) Tran</h1>
      <p className="resume-intro-copy">{"Project Manager with ~10 years leading software and technology projects end to end, from initiation through go-live and closure. Experienced in Agile, Scrum, and Hybrid delivery; multi-team and cross-border coordination; risk and change management; capacity and budget forecasting; and stakeholder reporting. PSM I certified."}</p>
      <p className="resume-status"><span aria-hidden="true" />Available for Technical PM &amp; Agile Consulting / Full-time Roles</p>
    </div>
  </section>

  <section className="resume-metrics" aria-label="Career highlights">
    <div className="resume-metric"><strong>~10 Years</strong><span>Technology &amp; Project Management</span></div>
    <div className="resume-metric"><strong>42 Members</strong><span>Across 3 squads at NAB</span></div>
    <div className="resume-metric"><strong>PSM I</strong><span>Professional Scrum Master Certified</span></div>
  </section>

  <section className="resume-section" aria-labelledby="resume-skills-title">
    <div className="resume-section-heading">
      <p className="resume-kicker">Capabilities</p>
      <h2 id="resume-skills-title">Skills &amp; Domain Expertise</h2>
      <p>Delivery methods, management practices, and tools used across software, banking, finance, and digital transformation.</p>
    </div>

    <div className="resume-skills-grid">
      <article className="resume-skill-card">
        <div className="resume-skill-card-heading"><Target aria-hidden="true" /><h3>Agile &amp; Project Management</h3></div>
        <ul className="resume-skill-tags">
          <li>Scrum</li><li>XP</li><li>SAFe</li><li>Kanban</li><li>Capacity Forecasting</li>
          <li>Release Coordination</li><li>Risk Management</li><li>Delivery Metrics</li>
          <li>Stakeholder Engagement</li><li>Project Planning &amp; Closure</li>
          <li>Budget &amp; Cost Tracking</li><li>Change Management</li><li>Security Compliance</li>
        </ul>
      </article>

      <article className="resume-skill-card">
        <div className="resume-skill-card-heading"><Code aria-hidden="true" /><h3>Tech Stack &amp; Tools</h3></div>
        <ul className="resume-skill-tags">
          <li>Jira</li><li>Confluence</li><li>Clarity</li><li>Excel</li><li>AI-assisted tooling</li>
          <li>Application Security</li><li>Rally</li><li>Power BI</li><li>SNAB</li>
          <li>Jenkins</li><li>MS Project</li><li>Azure DevOps</li><li>ServiceNow</li>
        </ul>
      </article>
    </div>
  </section>

  <section className="resume-section" aria-labelledby="resume-experience-title">
    <div className="resume-section-heading">
      <p className="resume-kicker">Career</p>
      <h2 id="resume-experience-title">Experience &amp; Education</h2>
      <p>A timeline of my project leadership, engineering work, and academic background.</p>
    </div>

    <div className="resume-timeline">
      <article className="resume-timeline-card">
        <ResumeWatermark image="/img/brand/nab-mark.png" />
        <div className="resume-timeline-heading"><div><p className="resume-timeline-company">NAB Innovation Centre Vietnam</p><h3>Scrum Master / Project Engagement</h3></div><span className="resume-date">April 2024 - Present</span></div>
        <p>Lead three squads—two geographically distributed DevOps teams and one Business Run team—supporting 42 people across NAB's Digital Technology Tower.</p>
        <h4>Responsibilities</h4>
        <ul>
          <li>Facilitated backlog refinement and sprint planning, aligned delivery with NAB Agile standards, and coordinated release engagement and post-release follow-up.</li>
          <li>Coordinated cross-squad dependencies, release planning, risks, and stakeholder alignment for strategic initiatives.</li>
          <li>Forecast multi-squad capacity, resources, and demand; consolidated capacity, forecast, and timesheet tracking across Confluence, Excel, and Clarity.</li>
          <li>Delivered the Digital Engage Mission Control Dashboard in two months, giving Engineering Managers daily visibility into security risks and remediation targets.</li>
        </ul>
        <h4>Achievements</h4>
        <ul>
          <li>Delivered sprint commitments above 90% and kept unplanned work below 7% per sprint in FY26.</li>
          <li>The DevOps Delivery Dashboard cut quarterly metric preparation from two days to one hour and removed two hours of manual sprint reporting.</li>
          <li>Consolidated 25 security dashboards into Mission Control, saving Engineering Managers about one monitoring hour per day.</li>
          <li>Recognized by Engineering Managers, team leads, and peers for improving planning, delivery tracking, and the engineering experience.</li>
        </ul>
      </article>

      <article className="resume-timeline-card">
        <ResumeWatermark image="/img/brand/parcel-perform-mark.png" />
        <div className="resume-timeline-heading"><div><p className="resume-timeline-company">Parcel Perform</p><h3>Technical Project Manager</h3></div><span className="resume-date">June 2022 - April 2024</span></div>
        <h4>Responsibilities</h4>
        <ul>
          <li>Managed a cross-functional team of up to 17 people working across eight domains, including Public API, Data Structure, Inbound Integration, Pre-calculated Fields, SLA Calculation, and Statistic Charts.</li>
          <li>Prioritized the squad backlog based on capacity, with a focus on timely, high-quality delivery.</li>
          <li>Set and monitored squad velocity, bug rate, estimation deviation, and timeline deviation.</li>
          <li>Maintained a risk register, identified mitigations before epic development, and tracked risks and issues through delivery.</li>
        </ul>
        <h4>Achievements</h4>
        <ul><li>Ensured smooth deployment of shared services across squads and coordinated post-deployment incident handling.</li><li>Maintained squad velocity at a stable pace.</li></ul>
        <h4>Key Learnings</h4>
        <ul><li>Spotify Squad / Tribe / Chapter model.</li><li>XP and Lean practices focused on critical-path work.</li><li>Product software development, incident handling, and supporting team morale through work-life balance and one-to-one meetings.</li></ul>
      </article>

      <article className="resume-timeline-card">
        <ResumeWatermark image="/img/brand/fpt-software-mark.png" />
        <div className="resume-timeline-heading"><div><p className="resume-timeline-company">FPT Software HCM</p><h3>Project Manager</h3></div><span className="resume-date">March 2019 - May 2022</span></div>
        <p>Led seven end-to-end software projects in finance, e-commerce, and digital factory domains for customers in Europe and the US, managing teams of up to 25 across two concurrent projects under Waterfall, Agile/Scrum, and Hybrid models aligned with CMMI Level 5.</p>
        <h4>Responsibilities</h4>
        <ul>
          <li>Defined project scope, goals, success criteria, and technical feasibility with customers and business stakeholders.</li>
          <li>Built project plans for schedules, resources, budgets, estimates, risks, quality targets, and delivery metrics.</li>
          <li>Led requirements gathering at customer sites in Europe and the US, keeping requirements traceable through design, development, and testing.</li>
          <li>Led cross-functional teams through execution, UAT, deployment, user training, handover, post-release support, and project closure.</li>
          <li>Reported status to customers and FPT management, ran lessons-learned reviews, and coached two junior project managers.</li>
        </ul>
        <h4>Achievements</h4>
        <ul><li>Delivered all seven projects on time and within scope, saving 5–7% of budget on each.</li><li>Named Best Performer in 2019 and 2020.</li><li>Earned the PSM I certification in 2020.</li></ul>
      </article>

      <article className="resume-timeline-card">
        <ResumeWatermark image="/img/brand/fpt-software-mark.png" />
        <div className="resume-timeline-heading"><div><p className="resume-timeline-company">FPT Software HCM</p><h3>Senior Software Developer</h3></div><span className="resume-date">April 2018 - March 2019</span></div>
        <ul>
          <li>Worked onsite at a customer factory in the United States, researching ways to transfer data from legacy factory tools to the Predix cloud.</li>
          <li>Worked with OPC UA server software including Ignition, Kepware, Indusoft, and Iconics.</li>
          <li>Supported industrial digital transformation using GE Predix, Siemens MindSphere, PTC ThingWorx, and AWS.</li>
        </ul>
      </article>

      <article className="resume-timeline-card">
        <div className="resume-timeline-heading"><div><p className="resume-timeline-company">Inspectorio Inc.</p><h3>IoT R&amp;D Engineer</h3></div><span className="resume-date">March 2017 - March 2018</span></div>
        <ul>
          <li>Researched IoT systems spanning devices, gateways, and cloud services.</li>
          <li>Tested BLE beacons and gateways for garment tracking in a factory use case.</li>
          <li>Researched sensors for factory monitoring, including temperature, humidity, and motion sensors.</li>
        </ul>
      </article>
    </div>
  </section>

  <section className="resume-section" aria-labelledby="resume-education-title">
    <div className="resume-section-heading">
      <p className="resume-kicker">Education</p>
      <h2 id="resume-education-title">Education</h2>
    </div>
    <div className="resume-education-grid">
      <article className="resume-education-card"><Award aria-hidden="true" /><div><h3>Manchester Metropolitan University</h3><p>Manchester, United Kingdom · 2015 - 2016</p><span>MSc, Industrial Communication and Automation · Distinction</span></div></article>
      <article className="resume-education-card"><Briefcase aria-hidden="true" /><div><h3>Ho Chi Minh City University of Technology (BKHCM)</h3><p>Ho Chi Minh City, Vietnam · 2010 - 2015</p><span>Bachelor of Engineering, Automation and Control System · Good</span></div></article>
    </div>
  </section>
</div>

</ResumeLayout>
  );
}
