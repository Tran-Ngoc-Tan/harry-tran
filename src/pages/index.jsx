import React from 'react';
import Layout from '@theme/Layout';
import Head from '@docusaurus/Head';

import Header from '../components/homepage/Header';
import HeroSection from '../components/homepage/HeroSection';

export default function Homepage() {
  return (
    <Layout
      description="Technical Project Manager & Scrum Master empowering engineering teams, optimizing Agile workflows, and delivering high-impact IT projects with measurable metrics."
      wrapperClassName="homepage home-one-page flex min-h-0 flex-col"
      noFooter
    >
      <Head>
        <meta name="keywords" content="Tan Tran, Harry Tran, Technical Project Manager, Scrum Master, Agile Delivery, IT Project Management, PMBOK, AI Innovation" />
      </Head>

      <Header showThemeToggle />
      <HeroSection />
    </Layout>
  );
}
