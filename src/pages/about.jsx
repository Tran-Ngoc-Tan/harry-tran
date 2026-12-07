import React from 'react';
import ResumeLayout, { ResumeAvatar, ResumeDownloadButton, ResumeWatermark } from '../components/homepage/ResumeLayout';
import { Award, Briefcase, Code, Linkedin, Mail, MapPin, Phone, Target } from 'react-feather';

export default function AboutPage() {
  return (
<ResumeLayout>

<div className="resume-page-content">
  <section className="resume-hero-grid" aria-labelledby="resume-title">
    <aside className="resume-profile-card" aria-label="Contact information">
      <div className="resume-avatar-frame"><ResumeAvatar /></div>
      <p className="resume-profile-name">Tan Ngoc Tran <span>(Harry Tran)</span></p>
      <p className="resume-profile-role">Software Development Project Manager / Scrum Master</p>

      <div className="resume-profile-links" aria-label="Contact and social profiles">
        <span className="resume-profile-location">
          <MapPin aria-hidden="true" />
          <span>District 2, Ho Chi Minh City, Vietnam</span>
        </span>
        <a href="mailto:tan.tran1992@outlook.com" aria-label="Email Tan Ngoc Tran">
          <Mail aria-hidden="true" />
          <span>{'tan.tran1992@outlook.com'}</span>
        </a>
        <a href="tel:+84792162177" aria-label="Call Tan Ngoc Tran">
          <Phone aria-hidden="true" />
          <span>+84 792 162 177</span>
        </a>
        <a
          href="https://www.linkedin.com/in/tranngoctan/"
          target="_blank"
          rel="noreferrer"
          aria-label="LinkedIn profile for Tan Ngoc Tran"
        >
          <Linkedin aria-hidden="true" />
          <span>LinkedIn</span>
        </a>
      </div>
    </aside>

    <div className="resume-intro">
      <p className="resume-kicker">About / Resume</p>
      <h1 id="resume-title">Hello There! <span aria-hidden="true">👋</span><br />I'm Tan (Harry) Tran</h1>
      <p className="resume-intro-copy">{"Project Manager with ~10 years leading software and technology projects end to end, from initiation through go-live and closure. Experienced in Agile, Scrum, and Hybrid delivery; multi-team and cross-border coordination; risk and change management; capacity and budget forecasting; and stakeholder reporting. PSM I certified."}</p>
      <ResumeDownloadButton />
    </div>
  </section>

  <section className="resume-metrics" aria-label="Career highlights">
    <div className="resume-metric"><strong>~10 Years</strong><span>Experience in Technology &amp; Project Management</span></div>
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
    </div>

    <div className="resume-timeline">
      <article className="resume-timeline-card">
        <ResumeWatermark image="/img/brand/nab-mark.png" className="resume-company-watermark--nab" />
        <div className="resume-timeline-heading">
          <div>
            <p className="resume-timeline-company">NAB Innovation Centre Vietnam</p>
            <h3>Scrum Master / Project Engagement</h3>
          </div>
          <div className="resume-timeline-date-group">
            <span className="resume-date">April 2024 - Present</span>
            <span className="resume-duration">2 years 7 months</span>
          </div>
        </div>
        <h4>Responsibilities</h4>
        <ul>
          <li>Served as Scrum Master for <strong>three squads</strong>, including two geographically distributed <strong>DevOps teams</strong> and one <strong>Business Run team</strong>, supporting a combined workforce of <strong>42 members</strong> within the Digital Technology Tower.</li>
          <li>Facilitated backlog refinement, sprint planning, maintaining well-prioritised work to ensure delivery outcomes and alignment with NAB Agile delivery standards. Coordinated release engagement and align the post-release follow-up across the domain.</li>
          <li>Acted as the primary point of contact for cross-squad delivery engagements, coordinating dependencies, release planning, risk management, and stakeholder alignment to support the successful delivery of strategic initiatives.</li>
          <li>Managed multi-squad capacity planning, resource forecasting, and project demand management activities, ensuring accurate timesheet compliance, effective budget utilisation, and reliable delivery forecasting across multiple initiatives. Self-develop a solution that consolidated <strong>capacity, forecast, and timesheet tracking</strong> across <strong>Confluence, Excel, and Clarity</strong>, reducing manual admin and improving data accuracy and planning visibility.</li>
          <li>Led the development and delivery of the <strong>Digital Engage Mission Control Dashboard</strong> within <strong>two months</strong>, alongside core Scrum Master responsibilities. With AI-assisted, quickly build a scalable reporting solution, which provided Engineering Managers with daily visibility of security risks and remediation targets, strengthening governance, system stability, and cyber resilience of the domain's systems.</li>
        </ul>
        <h4>Achievements</h4>
        <ul>
          <li>Delivered sprint commitments <strong>above 90%</strong> and reduced unplanned work to <strong>below 7%</strong> per sprint in FY26.</li>
          <li>The <strong>DevOps Delivery Dashboard</strong> gives leadership instant visibility of squad performance, team capacity, forecasts, and timesheet compliance. Reduced quarterly presentation preparation from <strong>2 days to 1 hour</strong> of metric review, and eliminated <strong>2 hours</strong> of manual sprint reporting, as the data is now ready at every sprint end.</li>
          <li>The <strong>Mission Control Dashboard</strong> provides Engineering Managers with actionable visibility of domain-wide vulnerabilities and security risks to accelerate remediation. Consolidated <strong>25</strong> separate dashboards into a single platform, reducing monitoring effort by approximately <strong>1 hour per day</strong> per Engineering Manager.</li>
          <li>Received recognition from the Engineering Manager, Team Lead, and team members for supporting the team with planning, tracking work progress, and enhancing their engineering experience.</li>
        </ul>
      </article>

      <article className="resume-timeline-card">
        <ResumeWatermark image="/img/brand/parcel-perform-mark.png" />
        <div className="resume-timeline-heading">
          <div>
            <p className="resume-timeline-company">Parcel Perform</p>
            <h3>Technical Project Manager</h3>
          </div>
          <div className="resume-timeline-date-group">
            <span className="resume-date">June 2022 - April 2024</span>
            <span className="resume-duration">1 year 10 months</span>
          </div>
        </div>
        <h4>Responsibilities</h4>
        <ul>
          <li>Managed a cross-functional team of <strong>up to 17 people</strong> working across <strong>eight domains</strong>, including Public API, Data Structure, Inbound Integration, Pre-calculated Fields, SLA Calculation, and Statistic Charts.</li>
          <li>Prioritised the squad backlog based on capacity, with a focus on timely, high-quality delivery.</li>
          <li>Set and monitored squad velocity, bug rate, estimation deviation, and timeline deviation.</li>
          <li>Maintained a risk register, identified mitigations before epic development, and tracked risks and issues through delivery.</li>
        </ul>
        <h4>Achievements</h4>
        <ul>
          <li>Ensured smooth deployment of shared services across squads and coordinated post-deployment incident handling.</li>
          <li>Maintained squad velocity at a stable pace.</li>
        </ul>
        <h4>Key Learnings</h4>
        <ul>
          <li>Spotify Squad / Tribe / Chapter model.</li>
          <li>XP and Lean practices focused on critical-path work.</li>
          <li>Product software development, incident handling, and supporting team morale through work-life balance and one-to-one meetings.</li>
        </ul>
      </article>

      <article className="resume-timeline-card">
        <ResumeWatermark image="/img/brand/fpt-software-mark.png" />
        <div className="resume-timeline-heading">
          <div>
            <p className="resume-timeline-company">FPT Software HCM</p>
            <h3>Project Manager</h3>
          </div>
          <div className="resume-timeline-date-group">
            <span className="resume-date">March 2019 - May 2022</span>
            <span className="resume-duration">3 years 2 months</span>
          </div>
        </div>
        <p>Led end-to-end delivery of <strong>7 software projects</strong> across finance, e-commerce, and digital factory domains for customers in Europe and the US, managing teams of <strong>up to 25 members</strong> and two concurrent projects. Used Waterfall, Agile/Scrum, and Hybrid models under CMMI Level 5 processes.</p>
        <h4>Responsibilities</h4>
        <ul>
          <li><strong className="resume-item-label">Initiation:</strong> Worked with customers and business stakeholders to define scope, goals, success criteria, and technical feasibility before project kick-off.</li>
          <li><strong className="resume-item-label">Planning:</strong> Built project plans covering schedule, resources, budget, estimates, and risk assessment; set quality targets and delivery metrics.</li>
          <li><strong className="resume-item-label">Requirements:</strong> Ran requirements gathering on customer sites in Europe and the US, and kept requirements traceable through design, development, and testing.</li>
          <li><strong className="resume-item-label">Execution:</strong> Led cross-functional teams (Developers, QA, BA, DevOps) and customer-side stakeholders. Tracked progress, dependencies, issues, and change requests, and escalated risks early.</li>
          <li><strong className="resume-item-label">Quality and acceptance:</strong> Coordinated testing and user acceptance testing (UAT) with customers, and tracked Leakage, Correction Cost, Defect Rate, and Timeliness.</li>
          <li><strong className="resume-item-label">Go-live and handover:</strong> Managed deployment, user training, and handover on customer sites, then post-release support and project closure.</li>
          <li><strong className="resume-item-label">Governance:</strong> Provided regular status reports to customers and FPT management using Jira and Confluence, and ran project closure and lessons-learned reviews.</li>
          <li><strong className="resume-item-label">People and process:</strong> Coached two junior project managers and applied CMMI Level 5 processes.</li>
        </ul>
        <h4>Achievements</h4>
        <ul>
          <li>Delivered <strong>7 projects on time and within scope</strong>, saving <strong>5-7% of budget</strong> on each project.</li>
          <li>Named <strong>Best Performer in 2019 and 2020</strong>.</li>
          <li>Earned the PSM I certificate in 2020.</li>
        </ul>
        <div className="resume-timeline-heading resume-timeline-heading--subrole">
          <div>
            <h3>Senior Software Developer</h3>
          </div>
          <div className="resume-timeline-date-group">
            <span className="resume-date">April 2018 - March 2019</span>
            <span className="resume-duration">11 months</span>
          </div>
        </div>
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
